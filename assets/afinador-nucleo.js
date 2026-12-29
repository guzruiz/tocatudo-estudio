/* TOCATU Afinador: núcleo (sem tela, sem áudio). Roda igual no navegador e no Node, para poder ser testado.
   - Detector: descobre a frequência de um trecho de som (método de McLeod, com autocorrelação por FFT).
   - Tracker: transforma as leituras em estado de afinador (qual corda, quantos cents, afinada ou não).
   Sem dependências. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TocatuNucleo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- contas de nota ----------
  function midiToFreq(m, a4) { return (a4 || 440) * Math.pow(2, (m - 69) / 12); }
  function freqToMidi(f, a4) { return 69 + 12 * Math.log(f / (a4 || 440)) / Math.LN2; }
  function cents(f, alvo) { return 1200 * Math.log(f / alvo) / Math.LN2; }

  // ---------- FFT (radix 2, no lugar) ----------
  function FFT(n) {
    this.n = n;
    var bits = Math.round(Math.log(n) / Math.LN2), i, b, r;
    this.rev = new Uint32Array(n);
    for (i = 0; i < n; i++) { r = 0; for (b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r >>> 0; }
    this.cos = new Float64Array(n >> 1); this.sin = new Float64Array(n >> 1);
    for (i = 0; i < (n >> 1); i++) { this.cos[i] = Math.cos(2 * Math.PI * i / n); this.sin[i] = Math.sin(2 * Math.PI * i / n); }
  }
  FFT.prototype.run = function (re, im) {
    var n = this.n, rev = this.rev, cos = this.cos, sin = this.sin, i, j, k, t, size, half, step, a, b, tr, ti;
    for (i = 0; i < n; i++) { j = rev[i]; if (j > i) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (size = 2; size <= n; size <<= 1) {
      half = size >> 1; step = n / size;
      for (i = 0; i < n; i += size) {
        for (j = 0, k = 0; j < half; j++, k += step) {
          a = i + j; b = a + half;
          tr = re[b] * cos[k] + im[b] * sin[k];
          ti = im[b] * cos[k] - re[b] * sin[k];
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        }
      }
    }
  };

  // ---------- Detector ----------
  /** Tamanho da janela (potência de 2) para a taxa de amostragem. grave = true usa o dobro (baixo, contrabaixo, cromático). */
  function janela(fs, grave) {
    var w = 1024;
    while (w < fs * 0.07) w <<= 1;          // 4096 em 44,1 e 48 kHz; 2048 em 22 kHz
    return grave ? w << 1 : w;
  }

  function Detector(fs, tamanho) {
    this.fs = fs; this.W = tamanho; this.N = tamanho * 2; this.meio = tamanho >> 1;
    this.fft = new FFT(this.N);
    this.re = new Float64Array(this.N); this.im = new Float64Array(this.N);
    this.x = new Float64Array(tamanho);
    this.nsdf = new Float64Array(this.meio + 2);
    this.y = new Float64Array(this.N);       // trecho filtrado (segunda passada)
    this.corte = 0.9;                        // primeiro pico acima de 90% do maior
  }

  /** Filtro de 2ª ordem (fórmulas do "Audio EQ Cookbook"). tipo: 'lp' passa-baixas, 'hp' passa-altas. */
  function biquad(tipo, fc, fs, Q) {
    var w = 2 * Math.PI * fc / fs, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al, b0, b1, b2;
    if (tipo === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; }
    return [b0 / a0, b1 / a0, b2 / a0, -2 * c / a0, (1 - al) / a0];
  }
  function filtrar(y, n, k) {
    var b0 = k[0], b1 = k[1], b2 = k[2], a1 = k[3], a2 = k[4], x1 = 0, x2 = 0, y1 = 0, y2 = 0, i, x0, y0;
    for (i = 0; i < n; i++) { x0 = y[i]; y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x0; y2 = y1; y1 = y0; y[i] = y0; }
  }

  /** Leitura completa em duas passadas. A primeira acha a nota no som inteiro. A segunda repete só com as
      primeiras parciais (filtro em 3,2 vezes a nota): em corda de verdade as parciais altas soam um pouco
      acima do múltiplo exato e puxariam a leitura para cima. O filtro também tira ruído. */
  Detector.prototype.medir = function (buf, fmin, fmax) {
    var r1 = this.detectar(buf, fmin, fmax);
    if (!r1.freq || r1.clareza < 0.55) return { freq: 0, clareza: r1.clareza, rms: r1.rms };
    var fc = r1.freq * 3.2;
    if (fc > this.fs * 0.42) return r1;
    var n = Math.min(buf.length, this.N), ini = buf.length - n, y = this.y, i;
    for (i = 0; i < n; i++) y[i] = buf[ini + i];
    filtrar(y, n, biquad('hp', r1.freq * 0.62, this.fs, 0.5412));     // tira ronco e zumbido abaixo da nota
    filtrar(y, n, biquad('hp', r1.freq * 0.62, this.fs, 1.3066));
    filtrar(y, n, biquad('lp', fc, this.fs, 0.5412));
    filtrar(y, n, biquad('lp', fc, this.fs, 1.3066));
    var r2 = this.detectar(n === this.N ? y : y.subarray(0, n), r1.freq / 1.07, r1.freq * 1.07);
    if (r2.freq) return { freq: r2.freq, clareza: r2.clareza, rms: r1.rms, bruta: r1.clareza };
    return { freq: 0, clareza: r1.clareza, rms: r1.rms };
  };

  /** buf: amostras (usa as últimas W). Devolve {freq, clareza, rms}; freq = 0 quando não há nota clara. */
  Detector.prototype.detectar = function (buf, fmin, fmax) {
    var W = this.W, N = this.N, re = this.re, im = this.im, x = this.x, nsdf = this.nsdf, fs = this.fs, meio = this.meio;
    var ini = buf.length - W, i, v, media = 0, e = 0;
    if (ini < 0) return { freq: 0, clareza: 0, rms: 0 };
    for (i = 0; i < W; i++) media += buf[ini + i];
    media /= W;
    for (i = 0; i < W; i++) { v = buf[ini + i] - media; x[i] = v; re[i] = v; e += v * v; }
    var rms = Math.sqrt(e / W);
    if (!(rms > 1e-6)) return { freq: 0, clareza: 0, rms: rms || 0 };
    for (i = W; i < N; i++) re[i] = 0;
    for (i = 0; i < N; i++) im[i] = 0;
    this.fft.run(re, im);
    for (i = 0; i < N; i++) { re[i] = re[i] * re[i] + im[i] * im[i]; im[i] = 0; }
    this.fft.run(re, im);                    // espectro de potência -> autocorrelação (vezes N)

    // NSDF de McLeod: n(t) = 2 r(t) / m(t), com m(t) calculado de forma incremental
    var m = 2 * e, t;
    nsdf[0] = 1;
    for (t = 1; t <= meio + 1; t++) {
      m -= x[t - 1] * x[t - 1] + x[W - t] * x[W - t];
      nsdf[t] = m > 1e-12 ? 2 * (re[t] / N) / m : 0;
    }

    var tMin = Math.max(2, Math.floor(fs / fmax) - 1), tMax = Math.min(meio, Math.ceil(fs / fmin) + 1);
    // pula o primeiro lóbulo (em volta de t = 0)
    t = 1;
    while (t < tMax && nsdf[t] > 0) t++;
    // máximos de cada trecho positivo (valor já interpolado: em nota aguda o pico cai entre duas amostras)
    var picosT = [], picosV = [], maior = 0, melhorT = -1, melhorV = 0, dentro = false, p;
    for (; t <= tMax; t++) {
      if (nsdf[t] > 0) {
        if (!dentro) { dentro = true; melhorT = -1; melhorV = 0; }
        if (nsdf[t] > melhorV && nsdf[t] >= nsdf[t - 1] && nsdf[t] >= nsdf[t + 1]) { melhorV = nsdf[t]; melhorT = t; }
      } else if (dentro) {
        dentro = false;
        if (melhorT >= tMin) { p = this.parabola(melhorT); picosT.push(p[0]); picosV.push(p[1]); if (p[1] > maior) maior = p[1]; }
      }
    }
    if (dentro && melhorT >= tMin && melhorT < tMax) { p = this.parabola(melhorT); picosT.push(p[0]); picosV.push(p[1]); if (p[1] > maior) maior = p[1]; }
    if (!picosT.length) return { freq: 0, clareza: 0, rms: rms };

    var lim = this.corte * maior, k = 0;
    while (k < picosT.length - 1 && picosV[k] < lim) k++;
    var T = picosT[k], clareza = Math.min(1, picosV[k]);

    // refino: usa os picos de 2T, 4T, 8T... (o erro de leitura do pico divide pelo múltiplo)
    var mult = 2, centro, a, b, bt, bv, q;
    while (true) {
      centro = T * mult;
      if (centro > meio - 2) break;
      a = Math.max(2, Math.floor(centro - Math.max(2, T * 0.2)));
      b = Math.min(meio, Math.ceil(centro + Math.max(2, T * 0.2)));
      bt = -1; bv = -2;
      for (t = a; t <= b; t++) if (nsdf[t] > bv && nsdf[t] >= nsdf[t - 1] && nsdf[t] >= nsdf[t + 1]) { bv = nsdf[t]; bt = t; }
      if (bt < 0 || bv < clareza * 0.9) break;
      q = this.parabola(bt);
      T = q[0] / mult;
      mult *= 2;
    }
    return { freq: fs / T, clareza: clareza, rms: rms };
  };

  /** Ajusta uma parábola nos 3 pontos em volta do pico. Devolve [posição, valor]. */
  Detector.prototype.parabola = function (t) {
    var n = this.nsdf, a = n[t - 1], b = n[t], c = n[t + 1], den = a - 2 * b + c;
    if (!den) return [t, b];
    var d = 0.5 * (a - c) / den;
    if (d > 1) d = 1; else if (d < -1) d = -1;
    return [t + d, b - 0.25 * (a - c) * d];
  };

  // ---------- Porta de ruído ----------
  /** Decide se uma leitura vale como nota, comparando com o som ambiente.
      - piso: volume do ambiente (desce na hora, sobe devagar). A nota precisa passar 1,8 vez o piso.
      - Aquecimento: nos primeiros instantes depois de ligar o microfone nada vale; serve para medir o ambiente.
      - Se o ambiente tem um som constante com altura definida (zumbido de tomada, por exemplo), a nota precisa
        passar 5 vezes o piso: perto do zumbido a leitura erra de oitava e mostraria a corda errada.
      - Um som de 50 ou 60 Hz (ou o dobro) com volume parado por 1 segundo é zumbido de tomada: vira ambiente. */
  function Porta() { this.piso = 1; this.tonal = 0; this.n = 0; this.aq = 0; this.sil = 0; this.zn = 0; this.zr = 0; this.barrada = false; }
  function deTomada(f) {
    for (var k = 1; k <= 2; k++) if (Math.abs(f / k - 50) < 0.3 || Math.abs(f / k - 60) < 0.36) return true;
    return false;
  }
  Porta.prototype.vale = function (r) {
    if (this.aq < 5) {
      if (++this.n > 2) {
        if (r.rms > 1e-5) { this.piso = Math.min(this.piso, r.rms); this.aq++; }
        else if (++this.sil >= 5) { this.piso = 1e-4; this.aq = 5; }      // microfone em silêncio total: o ambiente é zero
      }
      return false;
    }
    this.piso = Math.max(1e-4, Math.min(this.piso * 1.004, r.rms));
    var claro = r.freq > 0 && r.clareza >= 0.85;
    if (r.rms <= this.piso * 1.8) this.tonal = claro ? Math.min(30, this.tonal + 1) : Math.max(0, this.tonal - 1);
    var ok = r.freq > 0 && r.clareza >= 0.9 && r.rms > Math.max(0.001, this.piso * (this.tonal >= 8 ? 5 : 1.8));
    this.barrada = !ok && claro && this.tonal >= 8 && r.rms > this.piso * 1.8;      // tinha nota, mas o zumbido não deixou valer
    if (ok && deTomada(r.freq)) {
      if (this.zn && Math.abs(r.rms / this.zr - 1) < 0.08) this.zn++; else { this.zn = 1; this.zr = r.rms; }
      if (this.zn >= 26) { this.piso = Math.max(this.piso, r.rms); this.tonal = 30; this.zn = 0; ok = false; }
    } else this.zn = 0;
    return ok;
  };

  // ---------- Tracker ----------
  /** cordas: [{m: nota MIDI, o: nota MIDI da outra corda do par (opcional)}]. Lista vazia = modo cromático. */
  function Tracker(o) {
    o = o || {};
    this.a4 = o.a4 || 440;
    this.cordas = o.cordas || [];
    this.sel = -1;                 // corda travada à mão (-1 = automático)
    this.tol = o.tol || 4;         // cents para considerar afinada
    this.tolSai = 9;               // cents para tirar o "afinada"
    this.segura = 550;             // ms dentro da tolerância para marcar
    this.espera = 1300;            // ms sem som para voltar ao repouso
    this.zera();
  }
  Tracker.prototype.zera = function () {
    this.afinadas = this.cordas.map(function () { return false; });
    this.idx = -1; this.hist = []; this.bruta = 0; this.estavel = 0; this.pend = -1; this.pendN = 0;
    this.desde = 0; this.fora = 0; this.ultimo = -1e9; this.tudo = false;
    this.vista = { ativo: false, idx: -1, cents: 0, freq: 0, midi: 0, noTom: false, oitava: 0, par: false, afinadas: this.afinadas, marcou: -1, tudo: false };
  };
  Tracker.prototype.alvo = function (i) { return midiToFreq(this.cordas[i].m, this.a4); };

  /** Desvio de f para a corda i, em cents. Em par de oitava, vale a corda do par que estiver mais perto. */
  Tracker.prototype.desvio = function (i, f) {
    var s = this.cordas[i], c = cents(f, midiToFreq(s.m, this.a4)), par = false, c2;
    if (s.o != null) { c2 = cents(f, midiToFreq(s.o, this.a4)); if (Math.abs(c2) < Math.abs(c)) { c = c2; par = true; } }
    return { cents: c, par: par };
  };
  /** Qual corda combina com a frequência f (no automático). Em empate, vale a nota principal da corda e não a
      corda fina de um par em oitava (na viola caipira, o Si3 é a nota do 2º par e também a oitava do 5º). */
  Tracker.prototype.casar = function (f) {
    var melhor = -1, mc = 1e9, mp = 1e9, par = false, i, d, p;
    for (i = 0; i < this.cordas.length; i++) {
      d = this.desvio(i, f);
      p = Math.abs(d.cents) + (d.par ? 8 : 0);
      if (p < mp) { mp = p; mc = d.cents; melhor = i; par = d.par; }
    }
    return { idx: melhor, cents: mc, par: par };
  };

  /** Uma leitura do detector. f = 0 quando não houve nota. agora em ms. Devolve o estado para a tela. */
  Tracker.prototype.ler = function (f, agora) {
    var v = this.vista, i;
    v.marcou = -1;
    if (!f) {
      this.estavel = 0; this.bruta = 0;
      if (v.ativo && agora - this.ultimo > this.espera) { v.ativo = false; v.noTom = false; this.hist.length = 0; this.desde = 0; }
      return v;
    }
    // precisa de duas leituras seguidas parecidas (corta estalos e fala)
    if (this.bruta && Math.abs(cents(f, this.bruta)) < 70) this.estavel++; else this.estavel = 1;
    this.bruta = f;
    if (this.estavel < 2) return v;

    var idx, c, oit = 0, par = false, crom = !this.cordas.length;
    if (crom) {
      var mi = Math.round(freqToMidi(f, this.a4));
      idx = mi; c = cents(f, midiToFreq(mi, this.a4));
    } else if (this.sel >= 0) {
      idx = this.sel;
      var d = this.desvio(idx, f);
      c = d.cents; par = d.par;
      if (Math.abs(c) > 600) {                 // harmônico ou oitava: aceita se cair perto de uma oitava do alvo
        var kk = Math.round(c / 1200), r = c - kk * 1200;
        if (kk !== 0 && Math.abs(r) <= 50) { c = r; oit = kk; }
      }
    } else {
      var cs = this.casar(f);
      idx = cs.idx; c = cs.cents; par = cs.par;
      if (this.idx >= 0 && idx !== this.idx && this.idx < this.cordas.length) {
        // só troca de corda se a nova estiver bem mais perto, por duas leituras seguidas
        var at = this.desvio(this.idx, f);
        if (Math.abs(c) + 60 > Math.abs(at.cents)) { idx = this.idx; c = at.cents; par = at.par; this.pend = -1; this.pendN = 0; }
        else if (this.pend === idx) { if (++this.pendN < 2) return v; }
        else { this.pend = idx; this.pendN = 1; return v; }
      } else { this.pend = -1; this.pendN = 0; }
    }
    if (idx !== this.idx) { this.idx = idx; this.hist.length = 0; this.desde = 0; this.fora = 0; this.pend = -1; this.pendN = 0; }
    this.ultimo = agora;

    // mediana dos últimos 350 ms
    this.hist.push([agora, c]);
    while (this.hist.length && agora - this.hist[0][0] > 350) this.hist.shift();
    var ord = this.hist.map(function (h) { return h[1]; }).sort(function (a, b) { return a - b; });
    var med = ord.length % 2 ? ord[(ord.length - 1) >> 1] : (ord[ord.length / 2 - 1] + ord[ord.length / 2]) / 2;

    v.ativo = true; v.idx = idx; v.cents = med; v.freq = f; v.oitava = oit; v.par = par;
    v.midi = Math.round(freqToMidi(f, this.a4));
    v.noTom = Math.abs(med) <= this.tol;

    if (v.noTom) {
      if (!this.desde) this.desde = agora;
      this.fora = 0;
      if (!crom && !this.afinadas[idx] && agora - this.desde >= this.segura) {
        this.afinadas[idx] = true; v.marcou = idx;
        var todas = true;
        for (i = 0; i < this.afinadas.length; i++) if (!this.afinadas[i]) todas = false;
        if (todas && !this.tudo) { this.tudo = true; v.tudo = true; }
      }
    } else {
      this.desde = 0;
      if (!crom && this.afinadas[idx] && Math.abs(med) > this.tolSai) {
        if (++this.fora >= 4) { this.afinadas[idx] = false; this.tudo = false; v.tudo = false; this.fora = 0; }
      } else this.fora = 0;
    }
    return v;
  };

  return { FFT: FFT, Detector: Detector, Tracker: Tracker, Porta: Porta, janela: janela, midiToFreq: midiToFreq, freqToMidi: freqToMidi, cents: cents };
});
