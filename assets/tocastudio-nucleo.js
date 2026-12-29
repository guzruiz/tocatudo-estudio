/* tocastudio by tocatu.com: núcleo de áudio (sem tela). Código próprio da TOCATU. Roda igual no navegador, dentro de um Worker e no Node (testes).
   - separa(): separa uma música em voz, bateria, baixo e outros instrumentos, bloco a bloco.
     O som vira espectro (STFT), a rede estima o tamanho de cada faixa em cada frequência, e uma máscara reparte o
     espectro original entre as faixas. Como as máscaras somam 1, as faixas somadas devolvem a música.
     A rede usa os pesos do Spleeter (Deezer, licença MIT, treinados no acervo licenciado deles), em arquivos .onnx.
     Quem roda a rede é o ONNX Runtime, entregue de fora: roda(magnitudes, bins).
   - acordes(), tom(), andamento(): análise simples do áudio para mostrar acordes, tom e BPM junto com a música.
   - wav(): monta um arquivo WAV de 16 bits para baixar ou guardar.
   Tudo acontece no aparelho da pessoa. Nenhum áudio é enviado para servidor nenhum. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TocastudioNucleo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TAXA = 44100, NFFT = 4096, SALTO = 1024, QUADROS = 512, BINS = NFFT / 2 + 1, BORDA = NFFT - SALTO;
  var FAIXAS = ['voz', 'bateria', 'baixo', 'resto'];          // "resto" = os outros instrumentos (violão, guitarra, teclado...)
  var MODELOS = { voz: 'spleeter-vocals.onnx', bateria: 'spleeter-drums.onnx', baixo: 'spleeter-bass.onnx', resto: 'spleeter-other.onnx' };
  var BINS_REDE = 1536;                                       // a rede olha até uns 16 kHz; acima disso vale a média da máscara

  // ---------- FFT (tamanho potência de 2) ----------
  var planos = {};
  function plano(n) {
    if (planos[n]) return planos[n];
    var rev = new Uint32Array(n), bits = Math.round(Math.log2(n)), i, j, k, cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
    for (i = 0; i < n; i++) { j = 0; for (k = 0; k < bits; k++) j |= ((i >> k) & 1) << (bits - 1 - k); rev[i] = j; }
    for (i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    return (planos[n] = { rev: rev, cos: cos, sin: sin });
  }
  /** FFT no lugar, tamanho potência de 2. inv = true faz a inversa (sem dividir por n). */
  function fft2(re, im, n, inv) {
    var p = plano(n), rev = p.rev, cos = p.cos, sin = p.sin, i, j, k, tam, meio, passo, tr, ti, wr, wi, a, b;
    for (i = 0; i < n; i++) { j = rev[i]; if (j > i) { tr = re[i]; re[i] = re[j]; re[j] = tr; ti = im[i]; im[i] = im[j]; im[j] = ti; } }
    for (tam = 2; tam <= n; tam <<= 1) {
      meio = tam >> 1; passo = n / tam;
      for (i = 0; i < n; i += tam) for (j = 0, k = 0; j < meio; j++, k += passo) {
        wr = cos[k]; wi = inv ? sin[k] : -sin[k]; a = i + j; b = a + meio;
        tr = re[b] * wr - im[b] * wi; ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  }
  var janelas = {};
  function hann(n) { if (!janelas[n]) { var w = new Float64Array(n); for (var i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); janelas[n] = w; } return janelas[n]; }

  /**
   * Separa uma música. esq/dir: Float32Array a 44,1 kHz.
   * roda(mag, bins) => Promise<{voz, bateria, baixo, resto}>: recebe as magnitudes [2 canais][1][512 quadros][bins]
   * e devolve a estimativa de cada faixa no mesmo formato.
   * avisa(feito de 0 a 1). parar() => true interrompe. opc.dois: só voz + todo o resto. opc.bins: frequências que a rede olha.
   * Devolve {nome: [Int16Array esq, Int16Array dir]}.
   */
  function separa(esq, dir, roda, avisa, parar, opc) {
    opc = opc || {};
    var F = opc.bins || BINS_REDE, n = esq.length, canais = [esq, dir], w = hann(NFFT), nomes = opc.dois ? ['voz', 'resto'] : FAIXAS,
      quadros = Math.ceil((BORDA + n) / SALTO), blocos = Math.ceil(quadros / QUADROS), tam = QUADROS * SALTO + BORDA,
      re = new Float64Array(NFFT), im = new Float64Array(NFFT), sr = [new Float32Array(QUADROS * BINS), new Float32Array(QUADROS * BINS)], si = [new Float32Array(QUADROS * BINS), new Float32Array(QUADROS * BINS)],
      mag = new Float32Array(2 * QUADROS * F), den = new Float32Array(F), mv = new Float32Array(F), saida = {}, acc = {}, b = 0;
    nomes.forEach(function (q) { saida[q] = [new Int16Array(n), new Int16Array(n)]; acc[q] = [new Float32Array(tam), new Float32Array(tam)]; });
    function bloco() {
      if (parar && parar()) return Promise.reject(new Error('parou'));
      if (b >= blocos) return Promise.resolve(saida);
      var q0 = b * QUADROS, nq = Math.min(QUADROS, quadros - q0), c, t, i, k, p, x, ini, o, om;
      mag.fill(0);
      for (c = 0; c < 2; c++) {                      // som -> espectro
        x = canais[c];
        for (t = 0; t < nq; t++) {
          ini = (q0 + t) * SALTO - BORDA;
          for (i = 0; i < NFFT; i++) { p = ini + i; re[i] = p >= 0 && p < n ? x[p] * w[i] : 0; im[i] = 0; }
          fft2(re, im, NFFT, false);
          o = t * BINS; for (k = 0; k < BINS; k++) { sr[c][o + k] = re[k]; si[c][o + k] = im[k]; }
          om = (c * QUADROS + t) * F; for (k = 0; k < F; k++) mag[om + k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
        }
      }
      return roda(mag, F).then(function (est) {
        var e = FAIXAS.map(function (q) { return est[q]; }), j, v, g, media, a, alvo, firme, dest, eq;
        for (c = 0; c < 2; c++) for (t = 0; t < nq; t++) {
          om = (c * QUADROS + t) * F; o = t * BINS;
          for (k = 0; k < F; k++) { v = 1e-10; for (j = 0; j < 4; j++) v += e[j][om + k] * e[j][om + k]; den[k] = v; }
          for (j = 0; j < nomes.length; j++) {       // máscara da faixa -> espectro da faixa -> som
            media = 0;
            if (opc.dois && j === 1) { for (k = 0; k < F; k++) { mv[k] = 1 - mv[k]; media += mv[k]; } }
            else { eq = e[j]; for (k = 0; k < F; k++) { mv[k] = (eq[om + k] * eq[om + k] + 2.5e-11) / den[k]; media += mv[k]; } }
            media /= F;
            for (k = 0; k < BINS; k++) { g = k < F ? mv[k] : media; re[k] = sr[c][o + k] * g; im[k] = si[c][o + k] * g; }
            for (k = 1; k < NFFT / 2; k++) { re[NFFT - k] = re[k]; im[NFFT - k] = -im[k]; }
            fft2(re, im, NFFT, true);
            a = acc[nomes[j]][c]; alvo = t * SALTO;
            for (i = 0; i < NFFT; i++) a[alvo + i] += re[i] / NFFT * w[i];
          }
        }
        firme = b === blocos - 1 ? tam : nq * SALTO; ini = q0 * SALTO - BORDA;
        nomes.forEach(function (q) {
          for (c = 0; c < 2; c++) {
            a = acc[q][c]; dest = saida[q][c];
            for (i = 0; i < firme; i++) { p = ini + i; if (p >= 0 && p < n) { v = Math.round(a[i] / 1.5 * 32767); dest[p] = v > 32767 ? 32767 : v < -32768 ? -32768 : v; } }
            a.copyWithin(0, firme, tam); a.fill(0, tam - firme);
          }
        });
        b++; if (avisa) avisa(b / blocos);
        return bloco();
      });
    }
    return bloco();
  }

  // ---------- acordes, tom e andamento ----------
  var NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  /** Croma (energia de cada uma das 12 notas) a cada "passo" segundos. mono: Float32Array a 44,1 kHz. */
  function croma(mono, passo) {
    var N = 8192, w = hann(N), salto = Math.round(passo * TAXA), quadros = Math.max(1, Math.floor((mono.length - N) / salto) + 1), re = new Float64Array(N), im = new Float64Array(N), out = [], t, i, f, k, e, midi, cl, mapa = new Int8Array(N / 2).fill(-1), graves = new Float32Array(N / 2);
    for (k = 1; k < N / 2; k++) { f = k * TAXA / N; if (f >= 55 && f <= 2000) { midi = 69 + 12 * Math.log2(f / 440); mapa[k] = ((Math.round(midi) % 12) + 12) % 12; graves[k] = f < 260 ? 1 : 0; } }
    for (t = 0; t < quadros; t++) {
      for (i = 0; i < N; i++) { re[i] = (mono[t * salto + i] || 0) * w[i]; im[i] = 0; }
      fft2(re, im, N, false);
      cl = new Float32Array(24);                 // 12 notas de tudo + 12 notas só dos graves (ajuda a achar o baixo do acorde)
      for (k = 1; k < N / 2; k++) if (mapa[k] >= 0) { e = Math.sqrt(re[k] * re[k] + im[k] * im[k]); cl[mapa[k]] += e; if (graves[k]) cl[12 + mapa[k]] += e; }
      out.push(cl);
    }
    return out;
  }
  var FORMAS = [['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['m7', [0, 3, 7, 10]], ['maj7', [0, 4, 7, 11]]];
  /**
   * Acordes ao longo da música: [{t: início em s, f: fim, a: 'Am'}]. Compara o croma com as formas de acorde e
   * só troca de acorde quando o novo ganha com folga (evita o pisca-pisca). nivel: 'facil' (só maior e menor) ou 'medio' (com sétimas).
   */
  function acordes(mono, nivel) {
    var passo = 0.2, cr = croma(mono, passo), formas = nivel === 'facil' ? FORMAS.slice(0, 2) : FORMAS, L = cr.length, cand = [], r, f, i, t, k, s, norma, j;
    for (r = 0; r < 12; r++) for (f = 0; f < formas.length; f++) cand.push({ a: NOTAS[r] + formas[f][0], r: r, ints: formas[f][1], extra: formas[f][1].length > 3 });
    // suaviza no tempo (média de 1,4 s) para pegar o acorde e não a nota de passagem
    var suave = [], jan = 3;
    for (t = 0; t < L; t++) { var c = new Float32Array(24); for (j = Math.max(0, t - jan); j <= Math.min(L - 1, t + jan); j++) for (k = 0; k < 24; k++) c[k] += cr[j][k]; suave.push(c); }
    var pontos = [], forca = [];
    for (t = 0; t < L; t++) {
      var c2 = suave[t], tot = 0, p = new Float32Array(cand.length);
      for (k = 0; k < 12; k++) tot += c2[k];
      forca.push(tot);
      for (i = 0; i < cand.length; i++) {
        s = 0; norma = cand[i].ints.length;
        for (k = 0; k < norma; k++) s += c2[(cand[i].r + cand[i].ints[k]) % 12];
        s = s / Math.sqrt(norma) + 0.35 * c2[12 + cand[i].r] - (cand[i].extra ? 0.06 * tot : 0);      // tônica no grave conta a favor; sétima só se aparecer mesmo
        p[i] = tot > 0 ? s / tot : 0;
      }
      pontos.push(p);
    }
    // caminho mais provável com custo para trocar de acorde (Viterbi)
    var custo = 0.12, n = cand.length, ant = new Float32Array(n), de = [], melhor, mi;
    for (t = 0; t < L; t++) {
      var novo = new Float32Array(n), vem = new Int16Array(n); melhor = -1e9; mi = 0;
      for (i = 0; i < n; i++) if (ant[i] > melhor) { melhor = ant[i]; mi = i; }
      for (i = 0; i < n; i++) { if (ant[i] >= melhor - custo) { novo[i] = ant[i] + pontos[t][i]; vem[i] = i; } else { novo[i] = melhor - custo + pontos[t][i]; vem[i] = mi; } }
      de.push(vem); ant = novo;
    }
    melhor = -1e9; mi = 0; for (i = 0; i < n; i++) if (ant[i] > melhor) { melhor = ant[i]; mi = i; }
    var seq = new Int16Array(L); for (t = L - 1; t >= 0; t--) { seq[t] = mi; mi = de[t][mi]; }
    var maxF = 0; for (t = 0; t < L; t++) maxF = Math.max(maxF, forca[t]);
    var out = [], atual = null;
    for (t = 0; t < L; t++) {
      var nome = forca[t] < maxF * 0.04 ? '' : cand[seq[t]].a;       // silêncio: sem acorde
      if (!atual || atual.a !== nome) { if (atual) atual.f = t * passo; atual = { t: t * passo, f: 0, a: nome }; out.push(atual); }
    }
    if (atual) atual.f = mono.length / TAXA;
    // junta trechos curtos demais (menos de 0,6 s) ao vizinho
    for (i = out.length - 2; i >= 1; i--) if (out[i].f - out[i].t < 0.6) { out[i - 1].f = out[i].f; out.splice(i, 1); }
    for (i = out.length - 1; i >= 1; i--) if (out[i].a === out[i - 1].a) { out[i - 1].f = out[i].f; out.splice(i, 1); }
    return out;
  }
  var MAIOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MENOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  /** Tom da música (perfis de Krumhansl): 'Em', 'G'... */
  function tom(mono) {
    var cr = croma(mono, 1), soma = new Float64Array(12), t, k, r, melhor = -2, nome = '';
    for (t = 0; t < cr.length; t++) for (k = 0; k < 12; k++) soma[k] += cr[t][k];
    function corr(perfil, rot) { var mx = 0, my = 0, sxy = 0, sx = 0, sy = 0, i, a, b; for (i = 0; i < 12; i++) { mx += soma[(i + rot) % 12]; my += perfil[i]; } mx /= 12; my /= 12; for (i = 0; i < 12; i++) { a = soma[(i + rot) % 12] - mx; b = perfil[i] - my; sxy += a * b; sx += a * a; sy += b * b; } return sxy / Math.sqrt(sx * sy || 1); }
    for (r = 0; r < 12; r++) { var a = corr(MAIOR, r), b = corr(MENOR, r); if (a > melhor) { melhor = a; nome = NOTAS[r]; } if (b > melhor) { melhor = b; nome = NOTAS[r] + 'm'; } }
    return nome;
  }
  /** Andamento em BPM (60 a 200), pela repetição dos ataques do som. */
  function andamento(mono) {
    var salto = 512, n = Math.floor(mono.length / salto), env = new Float32Array(n), i, j, e, ant = 0, lim = Math.min(n, Math.round(90 * TAXA / salto));
    for (i = 0; i < n; i++) { e = 0; for (j = 0; j < salto; j++) { var v = mono[i * salto + j]; e += v * v; } e = Math.log(1 + 1000 * e / salto); env[i] = Math.max(0, e - ant); ant = e; }
    var melhor = 0, bpm = 0, b, atraso, s, taxaEnv = TAXA / salto;
    for (b = 60; b <= 200; b += 0.5) {
      atraso = 60 / b * taxaEnv; s = 0;
      for (i = 0; i + 2 * atraso < lim; i++) s += env[i] * (env[Math.round(i + atraso)] + 0.5 * env[Math.round(i + 2 * atraso)]);
      s *= 1 - Math.abs(b - 115) / 400;           // entre dobro e metade, prefere perto de 115
      if (s > melhor) { melhor = s; bpm = b; }
    }
    return Math.round(bpm);
  }

  /** Grade de tempo: BPM fino (com décimos) e onde cai o primeiro tempo forte (segundos). Usa os ataques do som. */
  function grade(mono, bpm) {
    var salto = 512, n = Math.floor(mono.length / salto), env = new Float32Array(n), grave = new Float32Array(n), i, j, e, g, ant = 0, antg = 0, lp = 0;
    for (i = 0; i < n; i++) {
      e = 0; g = 0;
      for (j = 0; j < salto; j++) { var v = mono[i * salto + j]; e += v * v; lp += (v - lp) * 0.02; g += lp * lp; }
      e = Math.log(1 + 1000 * e / salto); g = Math.log(1 + 4000 * g / salto);
      env[i] = Math.max(0, e - ant); grave[i] = Math.max(0, g - antg); ant = e; antg = g;
    }
    var taxaEnv = TAXA / salto, melhor = -1, bF = bpm || 100, fase = 0, b, f, s, k, p;
    for (b = (bpm || 100) - 1.5; b <= (bpm || 100) + 1.5; b += 0.05) {
      var per = 60 / b * taxaEnv;
      for (f = 0; f < per; f += 1) {
        s = 0; for (k = 0; (p = Math.round(f + k * per)) < n; k++) s += env[p] + 0.5 * (env[p + 1] || 0);
        if (s > melhor) { melhor = s; bF = b; fase = f; }
      }
    }
    var perB = 60 / bF * taxaEnv, perS = 60 / bF, forte = 0, melhorF = -1, passoC = perS / 2, cr = croma(mono, passoC), salC = Math.round(passoC * TAXA);
    function quadroC(tau) { return Math.max(0, Math.min(cr.length - 1, Math.round((tau * TAXA - 4096) / salC))); }
    function muda(tk) {                                  // quanto a harmonia muda neste tempo (acordes trocam no começo do compasso)
      var a = cr[quadroC(tk + 0.3 * perS)], z = cr[quadroC(tk - 0.7 * perS)], ab = 0, aa = 0, bb = 0;
      for (var c = 0; c < 12; c++) { ab += a[c] * z[c]; aa += a[c] * a[c]; bb += z[c] * z[c]; }
      return aa && bb ? 1 - ab / Math.sqrt(aa * bb) : 0;
    }
    var somaM = [0, 0, 0, 0], somaG = [0, 0, 0, 0], tG = 0, tM = 0;
    for (k = 0; (p = Math.round(fase + k * perB)) < n; k++) { var x = muda(p / taxaEnv), y = grave[p] + (grave[p + 1] || 0); somaM[k % 4] += x; somaG[k % 4] += y; tM += x; tG += y; }
    for (var q = 0; q < 4; q++) {                        // qual dos 4 tempos é o primeiro do compasso: onde a harmonia muda e o grave bate
      s = (tM ? somaM[q] / tM : 0) + 0.5 * (tG ? somaG[q] / tG : 0);
      if (s > melhorF) { melhorF = s; forte = q; }
    }
    var ini = (fase + forte * perB) / taxaEnv, passo = 4 * 60 / bF;
    while (ini - passo >= -0.02) ini -= passo;
    return { bpm: Math.round(bF * 100) / 100, inicio: Math.max(0, Math.round(ini * 1000) / 1000) };
  }

  /** Arquivo WAV de 16 bits (estéreo) a partir de dois canais Float32Array ou Int16Array. Devolve ArrayBuffer. */
  function wav(esq, dir, taxa) {
    var n = esq.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf), i, o = 44, int16 = esq instanceof Int16Array;
    function txt(p, s) { for (var k = 0; k < s.length; k++) v.setUint8(p + k, s.charCodeAt(k)); }
    txt(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, taxa || TAXA, true); v.setUint32(28, (taxa || TAXA) * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 4, true);
    for (i = 0; i < n; i++, o += 4) {
      v.setInt16(o, int16 ? esq[i] : Math.max(-32768, Math.min(32767, Math.round(esq[i] * 32767))), true);
      v.setInt16(o + 2, int16 ? dir[i] : Math.max(-32768, Math.min(32767, Math.round(dir[i] * 32767))), true);
    }
    return buf;
  }
  function paraInt16(x) { var o = new Int16Array(x.length); for (var i = 0; i < x.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))); return o; }

  return { TAXA: TAXA, NFFT: NFFT, SALTO: SALTO, QUADROS: QUADROS, BINS_REDE: BINS_REDE, FAIXAS: FAIXAS, MODELOS: MODELOS, separa: separa, croma: croma, acordes: acordes, tom: tom, andamento: andamento, grade: grade, wav: wav, paraInt16: paraInt16 };
});
