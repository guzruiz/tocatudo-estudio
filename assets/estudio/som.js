/* tocastudio by tocatu.com: processadores de áudio (AudioWorklet). Código próprio da TOCATU.
   - ts-faixa: toca os clipes de uma faixa de áudio guardada em Int16. Velocidade e tom mudam em tempo real:
     phase vocoder (fases travadas nos picos do espectro) estica o som sem mudar o tom, e uma troca de taxa
     no fim muda o tom. Sem mudança (100% e tom original) o som passa direto, amostra por amostra.
   - ts-grava: manda o som do microfone em blocos (com o número do quadro) para a página gravar. */
'use strict';
var N = 2048, HS = 512, NB = N / 2 + 1, MASK = 8191, JAN = new Float32Array(N), NORMA = 1 / 1.5, DOISPI = 2 * Math.PI;
for (var i0 = 0; i0 < N; i0++) JAN[i0] = 0.5 - 0.5 * Math.cos(DOISPI * i0 / N);
var REV = new Uint16Array(N), COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2);
(function () {
  var b = Math.round(Math.log(N) / Math.LN2), i, j, k;
  for (i = 0; i < N; i++) { j = 0; for (k = 0; k < b; k++) j |= ((i >> k) & 1) << (b - 1 - k); REV[i] = j; }
  for (i = 0; i < N / 2; i++) { COS[i] = Math.cos(DOISPI * i / N); SIN[i] = Math.sin(DOISPI * i / N); }
})();
/** FFT complexa no lugar (tamanho N). inv = true faz a inversa sem dividir por N. */
function fft(re, im, inv) {
  var i, j, tam, meio, passo, k, a, b, tr, ti, wr, wi;
  for (i = 0; i < N; i++) { j = REV[i]; if (j > i) { tr = re[i]; re[i] = re[j]; re[j] = tr; ti = im[i]; im[i] = im[j]; im[j] = ti; } }
  for (tam = 2; tam <= N; tam <<= 1) {
    meio = tam >> 1; passo = N / tam;
    for (i = 0; i < N; i += tam) for (j = 0, k = 0; j < meio; j++, k += passo) {
      wr = COS[k]; wi = inv ? SIN[k] : -SIN[k]; a = i + j; b = a + meio;
      tr = re[b] * wr - im[b] * wi; ti = re[b] * wi + im[b] * wr;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
}
function embrulha(x) { return x - DOISPI * Math.round(x / DOISPI); }

class Faixa extends AudioWorkletProcessor {
  constructor(opcoes) {
    super();
    this.clipes = []; this.tocando = false; this.prox = null; this.r = 1; this.p = 1; this.direto = true; this.lpos = 0;
    this.bl = new Float32Array(N); this.br = new Float32Array(N); this.re = new Float64Array(N); this.im = new Float64Array(N);
    this.mag = [new Float32Array(NB), new Float32Array(NB)]; this.fa = [new Float32Array(NB), new Float32Array(NB)];
    this.faAnt = [new Float32Array(NB), new Float32Array(NB)]; this.fs = [new Float32Array(NB), new Float32Array(NB)];
    this.pico = new Int16Array(NB); this.ola = [new Float32Array(MASK + 1), new Float32Array(MASK + 1)];
    this.port.onmessage = (e) => this.msg(e.data || {});
    var o = opcoes && opcoes.processorOptions;           // exportação: clipes e começo já vêm na criação
    if (o && o.clipes) this.msg({ tipo: 'clipes', clipes: o.clipes });
    if (o && o.toca) this.msg({ tipo: 'toca', quando: o.toca.quando, pos: o.toca.pos, vel: o.toca.vel, tom: o.toca.tom });
  }
  msg(m) {
    if (m.tipo === 'clipes') {
      this.clipes = (m.clipes || []).map(function (c) {
        var ini = Math.round(c.ini * sampleRate), dur = Math.round(c.dur * sampleRate);
        return { e: c.e, d: c.d || c.e, ini: ini, fim: ini + dur, de: Math.round(c.de * sampleRate), g: c.ganho == null ? 1 : c.ganho, fi: Math.max(1, Math.round((c.fi || 0) * sampleRate)), fo: Math.max(1, Math.round((c.fo || 0) * sampleRate)) };
      });
    } else if (m.tipo === 'toca') this.prox = { f: Math.round(m.quando * sampleRate), pos: m.pos * sampleRate, r: m.vel || 1, p: Math.pow(2, (m.tom || 0) / 12) };
    else if (m.tipo === 'para') { this.tocando = false; this.prox = null; }
  }
  /** Soma os clipes no trecho [ini, ini+n) da linha do tempo (em amostras) e escreve em L/R a partir de o. */
  preenche(ini, n, L, R, o) {
    var fim = ini + n, c, a, b, k, s, x, g, cl = this.clipes, q, t;
    for (k = 0; k < n; k++) { L[o + k] = 0; R[o + k] = 0; }
    for (q = 0; q < cl.length; q++) {
      c = cl[q]; a = Math.max(ini, c.ini); b = Math.min(fim, c.fim);
      if (b <= a) continue;
      for (t = a; t < b; t++) {
        x = t - c.ini; s = c.de + x;
        if (s < 0 || s >= c.e.length) continue;
        g = c.g;
        if (x < c.fi) g *= x / c.fi;
        if (c.fim - t < c.fo) g *= (c.fim - t) / c.fo;
        k = o + t - ini;
        L[k] += c.e[s] * g / 32768; R[k] += c.d[s] * g / 32768;
      }
    }
  }
  comeca(o) {
    this.tocando = true; this.r = Math.max(0.25, Math.min(4, o.r)); this.p = Math.max(0.5, Math.min(2, o.p));
    this.direto = Math.abs(this.r - 1) < 1e-4 && Math.abs(this.p - 1) < 1e-4;
    this.lpos = o.pos;
    if (this.direto) return;
    var s = this.p / this.r;
    this.ha = HS / s;                                    // passo de leitura: o som estica s vezes
    this.apos = o.pos - N / 2 - 3 * this.ha;             // 3 janelas antes, para o primeiro som sair já completo
    this.nq = 0; this.rp = N / 2 + 3 * HS; this.primeiro = true;
    this.ola[0].fill(0); this.ola[1].fill(0);
  }
  /** Uma janela do phase vocoder: lê, analisa, trava as fases nos picos, recria e soma na saída esticada. */
  quadro() {
    var re = this.re, im = this.im, bl = this.bl, br = this.br, i, k, e = 0;
    this.preenche(Math.floor(this.apos), N, bl, br, 0);
    for (i = 0; i < N; i++) e += Math.abs(bl[i]) + Math.abs(br[i]);
    var base = this.nq * HS, L = this.ola[0], R = this.ola[1];
    for (i = N - HS; i < N; i++) { L[(base + i) & MASK] = 0; R[(base + i) & MASK] = 0; }
    if (e < 1e-7) { this.primeiro = true; this.nq++; this.apos += this.ha; return; }
    for (i = 0; i < N; i++) { re[i] = bl[i] * JAN[i]; im[i] = br[i] * JAN[i]; }
    fft(re, im, false);
    var zr, zi, nr, ni, c, mag, fa, fs, fant, p = this.pico, np, ha = this.ha, j, ini, fim, cosv, sinv;
    for (k = 0; k < NB; k++) {                          // dois canais reais numa FFT complexa: separa os espectros
      j = (N - k) & (N - 1); zr = re[k]; zi = im[k]; nr = re[j]; ni = im[j];
      var lr = (zr + nr) / 2, li = (zi - ni) / 2, rr = (zi + ni) / 2, ri = (nr - zr) / 2;
      this.mag[0][k] = Math.sqrt(lr * lr + li * li); this.fa[0][k] = Math.atan2(li, lr);
      this.mag[1][k] = Math.sqrt(rr * rr + ri * ri); this.fa[1][k] = Math.atan2(ri, rr);
    }
    for (c = 0; c < 2; c++) {
      mag = this.mag[c]; fa = this.fa[c]; fs = this.fs[c]; fant = this.faAnt[c];
      if (this.primeiro) { for (k = 0; k < NB; k++) fs[k] = fa[k]; }
      else {
        np = 0;
        for (k = 1; k < NB - 1; k++) if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1]) p[np++] = k;
        if (!np) p[np++] = 1;
        for (j = 0; j < np; j++) {                       // nos picos, a fase segue a frequência de verdade
          k = p[j];
          var w = DOISPI * k / N, d = embrulha(fa[k] - fant[k] - w * ha);
          fs[k] = embrulha(fs[k] + (w + d / ha) * HS);
        }
        for (j = 0; j < np; j++) {                       // em volta de cada pico, as fases andam junto com ele
          k = p[j]; ini = j ? ((p[j - 1] + k) >> 1) + 1 : 0; fim = j < np - 1 ? (k + p[j + 1]) >> 1 : NB - 1;
          for (i = ini; i <= fim; i++) if (i !== k) fs[i] = fs[k] + fa[i] - fa[k];
        }
      }
      fant.set(fa);
    }
    this.primeiro = false;
    var mL = this.mag[0], mR = this.mag[1], sL = this.fs[0], sR = this.fs[1];
    for (k = 0; k < NB; k++) {                          // junta de novo os dois canais numa FFT inversa
      var a = mL[k] * Math.cos(sL[k]), b = mL[k] * Math.sin(sL[k]), cc = mR[k] * Math.cos(sR[k]), dd = mR[k] * Math.sin(sR[k]);
      re[k] = a - dd; im[k] = b + cc;
      if (k > 0 && k < N / 2) { re[N - k] = a + dd; im[N - k] = -b + cc; }
    }
    fft(re, im, true);
    for (i = 0; i < N; i++) {
      cosv = JAN[i] * NORMA / N;
      L[(base + i) & MASK] += re[i] * cosv; R[(base + i) & MASK] += im[i] * cosv;
    }
    this.nq++; this.apos += ha;
  }
  /** Escreve n amostras em L/R a partir de o, com a velocidade e o tom pedidos. */
  gera(L, R, o, n) {
    if (this.direto) { this.preenche(Math.floor(this.lpos), n, L, R, o); this.lpos += n; return; }
    var A = this.ola[0], B = this.ola[1], p = this.p, k, i, t, a0, a1, a2, a3, b0, b1, b2, b3;
    for (k = 0; k < n; k++) {
      while (Math.floor(this.rp) + 3 >= this.nq * HS) this.quadro();
      i = Math.floor(this.rp); t = this.rp - i;
      a0 = A[(i - 1) & MASK]; a1 = A[i & MASK]; a2 = A[(i + 1) & MASK]; a3 = A[(i + 2) & MASK];
      b0 = B[(i - 1) & MASK]; b1 = B[i & MASK]; b2 = B[(i + 1) & MASK]; b3 = B[(i + 2) & MASK];
      L[o + k] = a1 + 0.5 * t * (a2 - a0 + t * (2 * a0 - 5 * a1 + 4 * a2 - a3 + t * (3 * (a1 - a2) + a3 - a0)));
      R[o + k] = b1 + 0.5 * t * (b2 - b0 + t * (2 * b0 - 5 * b1 + 4 * b2 - b3 + t * (3 * (b1 - b2) + b3 - b0)));
      this.rp += p;
    }
    this.lpos += n * this.r;
  }
  process(inputs, outputs) {
    var out = outputs[0], L = out[0], R = out[1] || out[0], n = L.length, k = 0, ate, lim;
    while (k < n) {
      if (this.prox && currentFrame + k >= this.prox.f) { this.comeca(this.prox); this.prox = null; }
      ate = n;
      if (this.prox) { lim = this.prox.f - currentFrame; if (lim > k && lim < ate) ate = lim; }
      if (!this.tocando) { for (var z = k; z < ate; z++) { L[z] = 0; R[z] = 0; } }
      else this.gera(L, R, k, ate - k);
      k = ate;
    }
    return true;
  }
}
registerProcessor('ts-faixa', Faixa);

class Grava extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false; this.tam = 4096; this.e = new Float32Array(this.tam); this.d = new Float32Array(this.tam); this.n = 0; this.f0 = 0; this.pico = 0; this.cont = 0;
    this.port.onmessage = (ev) => {
      var m = ev.data || {};
      if (m.tipo === 'liga') { this.on = true; this.n = 0; }
      else if (m.tipo === 'desliga') { this.envia(); this.on = false; this.port.postMessage({ tipo: 'fim' }); }
    };
  }
  envia() {
    if (!this.n) return;
    this.port.postMessage({ tipo: 'bloco', quadro: this.f0, e: this.e.slice(0, this.n), d: this.d.slice(0, this.n), pico: this.pico });
    this.n = 0;
  }
  process(inputs) {
    var inp = inputs[0], a = inp && inp[0], b = inp && (inp[1] || inp[0]), i, v;
    if (a) {
      for (i = 0; i < a.length; i++) {
        v = Math.abs(a[i]); if (v > this.pico) this.pico = v;
        if (this.on) {
          if (!this.n) this.f0 = currentFrame + i;
          this.e[this.n] = a[i]; this.d[this.n] = b[i]; this.n++;
          if (this.n === this.tam) this.envia();
        }
      }
      this.cont += a.length;
      if (this.cont >= 2048) { this.port.postMessage({ tipo: 'nivel', pico: this.pico }); this.cont = 0; this.pico = 0; }
    }
    return true;
  }
}
registerProcessor('ts-grava', Grava);
