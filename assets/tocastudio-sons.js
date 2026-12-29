/* tocastudio by tocatu.com: sons dos instrumentos. Código próprio da TOCATU. Roda no navegador e no Node (testes).
   Som real (v60): o motor (tocastudio-audio.js) baixa notas gravadas do FluidR3_GM (Frank Wen, licença MIT) e entrega aqui
   com poeReal() e poeGolpe(); daí amostra() e golpe() passam a devolver o som real. Sem internet, ou até baixar, vale a síntese abaixo.
   - Cordas dedilhadas (violão, guitarra, baixo): Karplus-Strong com afinação fina por filtro passa-tudo.
   - Piano: parciais com inarmonia e duas fases de decaimento. Piano elétrico e sinos: FM.
   - Órgão, sintetizador, flauta: ondas periódicas com laço exato. Pad e cordas: osciladores desafinados com laço cruzado.
   - Bateria (acústica, eletrônica) e percussão brasileira: cada peça montada com osciladores, ruído e filtros.
   amostra(inst, midi) devolve { dados: Float32Array, hz, laco: [ini, fim] em segundos ou null }. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TocastudioSons = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TAXA = 44100, PI2 = 2 * Math.PI;
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function aleat(seed) { var s = seed >>> 0 || 1; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- filtros simples (fórmulas do Audio EQ Cookbook) ----------
  function filtra(x, tipo, fc, Q, ganhoDb) {
    var w = PI2 * Math.min(fc, TAXA * 0.45) / TAXA, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * (Q || 0.707)), A = Math.pow(10, (ganhoDb || 0) / 40), b0, b1, b2, a0, a1, a2;
    if (tipo === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
    else if (tipo === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
    else if (tipo === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
    else { b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; }        // 'pk': pico
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0, i, v, y;
    for (i = 0; i < x.length; i++) { v = x[i]; y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
    return x;
  }
  function normaliza(x, alvo) { var m = 0, i; for (i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); if (m > 0) for (i = 0; i < x.length; i++) x[i] *= alvo / m; return x; }
  function ruido(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
  /** Laço sem estalo: o fim do laço é misturado com o trecho antes do começo. */
  function cruza(x, ini, fim, xf) { for (var i = 0; i < xf; i++) { var a = i / xf; x[fim - xf + i] = x[fim - xf + i] * (1 - a) + x[ini - xf + i] * a; } }

  // ---------- cordas dedilhadas (Karplus-Strong) ----------
  function corda(f, seg, o) {
    var n = Math.round(seg * TAXA), y = new Float32Array(n), P = TAXA / f, D = P - 0.5, L = Math.floor(D), d = D - L, r = aleat(Math.round(f * 7) + 3), i;
    if (d < 0.1) { L -= 1; d += 1; }
    var C = (1 - d) / (1 + d), g = Math.pow(10, -3 / (o.decai * f)), ex = ruido(Math.max(L + 2, 64), r), br = o.brilho;
    var lp = 0, pos = Math.max(1, Math.round(L * (o.toque || 0.18)));
    for (i = 0; i < ex.length; i++) { lp += (ex[i] - lp) * (0.15 + 0.85 * br); ex[i] = lp; }
    for (i = ex.length - 1; i >= pos; i--) ex[i] -= ex[i - pos];              // ponto onde a corda é tocada
    var u1 = 0, v1 = 0, S = o.amortece || 0.5;
    for (i = 0; i < n; i++) {
      var a = i - L >= 0 ? y[i - L] : 0, b = i - L - 1 >= 0 ? y[i - L - 1] : 0, u = g * ((1 - S) * a + S * b), v = C * u + u1 - C * v1;
      u1 = u; v1 = v; y[i] = (i < ex.length ? ex[i] : 0) + v;
    }
    var hp = 0, ant = 0;                                                      // tira o nível contínuo
    for (i = 0; i < n; i++) { hp = 0.995 * (hp + y[i] - ant); ant = y[i]; y[i] = hp; }
    if (o.corpo) { var c1 = filtra(Float32Array.from(y), 'bp', o.corpo, 2.5); for (i = 0; i < n; i++) y[i] += 0.35 * c1[i]; }
    return normaliza(y, 0.9);
  }

  // ---------- piano: parciais com inarmonia ----------
  function piano(f, seg) {
    var n = Math.round(seg * TAXA), y = new Float32Array(n), B = 0.00012 * Math.pow(f / 110, 1.2), np = Math.max(3, Math.min(28, Math.floor(16000 / f))), k, i, r = aleat(Math.round(f));
    for (k = 1; k <= np; k++) {
      var fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 18000) break;
      var amp = 1 / Math.pow(k, 1.15) * (k === 1 ? 0.9 : 1) * (1 + 0.3 * Math.sin(k * 1.7)), t1 = 1.2 + 6 * Math.exp(-f / 300), d1 = Math.exp(-(1.5 + k * 0.45 + fk / 2500) / TAXA), d2 = Math.exp(-(0.35 + k * 0.08 + fk / 9000) / (TAXA * Math.max(0.6, t1 / 3)));
      for (var s = 0; s < 2; s++) {                                            // duas cordas levemente desafinadas
        var w = PI2 * fk * (s ? 1.0007 : 0.9995) / TAXA, cw = Math.cos(w), sw = Math.sin(w), c = 1, sn = 0, e1 = amp * 0.6, e2 = amp * 0.4, ph = r() * PI2, cp = Math.cos(ph), sp = Math.sin(ph);
        c = cp; sn = sp;
        for (i = 0; i < n; i++) { var nc = c * cw - sn * sw; sn = c * sw + sn * cw; c = nc; y[i] += sn * (e1 + e2) * 0.5; e1 *= d1; e2 *= d2; }
      }
    }
    var mart = filtra(ruido(Math.round(0.012 * TAXA), r), 'bp', Math.min(5000, f * 6), 0.8);   // batida do martelo
    for (i = 0; i < mart.length; i++) y[i] += mart[i] * 0.08 * (1 - i / mart.length);
    for (i = 0; i < 80; i++) y[i] *= i / 80;
    return normaliza(y, 0.85);
  }
  // ---------- FM: piano elétrico e sinos ----------
  function fm(f, seg, razao, indice, decai, brilhoDecai, tine) {
    var n = Math.round(seg * TAXA), y = new Float32Array(n), i, t, I;
    for (i = 0; i < n; i++) {
      t = i / TAXA; I = indice * Math.exp(-t * brilhoDecai) + indice * 0.12;
      y[i] = Math.sin(PI2 * f * t + I * Math.sin(PI2 * f * razao * t)) * Math.exp(-t * decai) * Math.min(1, i / 60);
      if (tine) y[i] += tine * Math.sin(PI2 * f * 14 * t) * Math.exp(-t * 60);
    }
    return normaliza(y, 0.85);
  }
  // ---------- ondas periódicas (laço exato: o período vira um número inteiro de amostras) ----------
  function periodica(fAlvo, harm, seg, ataque) {
    var per = Math.max(8, Math.round(TAXA / fAlvo)), f = TAXA / per, n = Math.round(seg * TAXA), ciclo = new Float32Array(per), y = new Float32Array(n), i, k;
    for (k = 0; k < harm.length; k++) if (harm[k] && f * harm[k][0] < 19000) for (i = 0; i < per; i++) ciclo[i] += harm[k][1] * Math.sin(PI2 * harm[k][0] * i / per + (harm[k][2] || 0));
    normaliza(ciclo, 0.8);
    var at = Math.max(1, Math.round(ataque * TAXA));
    for (i = 0; i < n; i++) y[i] = ciclo[i % per] * Math.min(1, i / at);
    var ini = Math.ceil((at + TAXA * 0.05) / per) * per, voltas = Math.max(1, Math.floor((n - ini - per) / per));
    return { dados: y, hz: f, laco: [ini / TAXA, (ini + voltas * per) / TAXA] };
  }
  function serra(f, corte, res) {                                             // dente de serra com filtro já aplicado nas harmônicas
    var h = [], k;
    for (k = 1; k * f < 18000 && k < 120; k++) { var x = k * f / corte, filtro = 1 / Math.sqrt(1 + Math.pow(x, 4)) * (1 + res * Math.exp(-Math.pow((x - 1) * 3, 2))); h.push([k, filtro / k, k % 2 ? 0 : Math.PI]); }
    return h;
  }
  function desafinados(f, seg, vozes, corte, ataque, seed) {                  // pad e cordas: várias serras desafinadas
    var n = Math.round(seg * TAXA), y = new Float32Array(n), r = aleat(seed), v, i, k;
    for (v = 0; v < vozes; v++) {
      var fv = f * Math.pow(2, ((v - (vozes - 1) / 2) * 9) / 1200), np = Math.min(40, Math.floor(16000 / fv));
      for (k = 1; k <= np; k++) {
        var amp = (1 / k) / Math.sqrt(1 + Math.pow(k * fv / corte, 4)), w = PI2 * k * fv / TAXA, ph = r() * PI2;
        if (amp < 0.002) break;
        var cw = Math.cos(w), sw = Math.sin(w), c = Math.cos(ph), sn = Math.sin(ph), nc;
        for (i = 0; i < n; i++) { y[i] += amp * sn; nc = c * cw - sn * sw; sn = c * sw + sn * cw; c = nc; }
      }
    }
    var at = Math.round(ataque * TAXA);
    for (i = 0; i < Math.min(n, at); i++) y[i] *= i / at;
    normaliza(y, 0.75);
    var ini = Math.round(Math.max(at + 0.2 * TAXA, 1.2 * TAXA)), fim = n - Math.round(0.05 * TAXA), xf = Math.round(0.35 * TAXA);
    cruza(y, ini, fim, xf);
    return { dados: y, hz: f, laco: [ini / TAXA, fim / TAXA] };
  }

  // ---------- instrumentos ----------
  // passo: de quantos em quantos semitons existe uma amostra (as notas do meio usam a vizinha, com outra velocidade)
  var INST = {
    piano: { nome: 'Piano', icone: 'piano', faixa: [21, 108], passo: 3, ataque: 0.002, rel: 0.3, gm: 0 },
    epiano: { nome: 'Piano elétrico', icone: 'piano', faixa: [28, 103], passo: 4, ataque: 0.002, rel: 0.25, gm: 4 },
    orgao: { nome: 'Órgão', icone: 'teclado', faixa: [36, 96], passo: 4, ataque: 0.005, rel: 0.06, gm: 16, sustenta: true },
    sanfona: { nome: 'Sanfona', icone: 'teclado', faixa: [41, 93], passo: 4, ataque: 0.03, rel: 0.08, gm: 21, sustenta: true, vib: 0.002 },
    violao: { nome: 'Violão', icone: 'violao', faixa: [40, 88], passo: 3, ataque: 0.001, rel: 0.12, gm: 24 },
    guitarra: { nome: 'Guitarra', icone: 'guitarra', faixa: [40, 88], passo: 3, ataque: 0.001, rel: 0.1, gm: 27 },
    drive: { nome: 'Guitarra com drive', icone: 'guitarra', faixa: [40, 88], passo: 3, ataque: 0.001, rel: 0.1, gm: 29, fx: { drive: 0.75, eq: [2, 1, -2] } },
    baixo: { nome: 'Baixo', icone: 'baixo', faixa: [23, 60], passo: 3, ataque: 0.002, rel: 0.08, gm: 33 },
    baixosynth: { nome: 'Baixo sintetizado', icone: 'baixo', faixa: [24, 60], passo: 4, ataque: 0.004, rel: 0.06, gm: 38, sustenta: true },
    synth: { nome: 'Sintetizador', icone: 'synth', faixa: [36, 96], passo: 4, ataque: 0.008, rel: 0.12, gm: 81, sustenta: true, vib: 0.004 },
    pad: { nome: 'Pad', icone: 'pad', faixa: [36, 88], passo: 5, ataque: 0.45, rel: 1.1, gm: 89, sustenta: true },
    cordas: { nome: 'Cordas', icone: 'cordas', faixa: [36, 96], passo: 5, ataque: 0.22, rel: 0.5, gm: 48, sustenta: true, vib: 0.003 },
    flauta: { nome: 'Flauta', icone: 'flauta', faixa: [55, 98], passo: 4, ataque: 0.05, rel: 0.12, gm: 73, sustenta: true, vib: 0.004 },
    sinos: { nome: 'Sinos', icone: 'sinos', faixa: [48, 108], passo: 4, ataque: 0.001, rel: 0.4, gm: 14 }
  };
  function gera(id, m) {
    var f = hz(m), r;
    switch (id) {
      case 'piano': return { dados: piano(f, m < 48 ? 5 : m < 72 ? 4 : 2.6), hz: f, laco: null };
      case 'epiano': return { dados: fm(f, m < 60 ? 3.5 : 2.5, 1, 1.8, 1.1 + m / 90, 3.5, 0.18), hz: f, laco: null };
      case 'sinos': return { dados: fm(f, 3, 3.5, 2.2, 1.2, 2.2, 0), hz: f, laco: null };
      case 'violao': return { dados: corda(f, m < 52 ? 4 : 3, { decai: 2.6, brilho: 0.42, toque: 0.2, corpo: 105 }), hz: f, laco: null };
      case 'guitarra': case 'drive': return { dados: corda(f, 4, { decai: 3.8, brilho: 0.68, toque: 0.12, amortece: 0.48 }), hz: f, laco: null };
      case 'baixo': return { dados: corda(f, 3.2, { decai: 2.4, brilho: 0.22, toque: 0.25, amortece: 0.5 }), hz: f, laco: null };
      case 'orgao': r = periodica(f, [[0.5, 0.35], [1, 1], [1.5, 0.55], [2, 0.7], [3, 0.4], [4, 0.45], [6, 0.18], [8, 0.2]], 1.4, 0.004); return r;
      case 'sanfona': r = periodica(f, [[1, 1], [2, 0.75, 0.5], [3, 0.6], [4, 0.45, 1.1], [5, 0.38], [6, 0.25], [7, 0.2], [8, 0.12]], 1.4, 0.03); return r;
      case 'synth': return periodica(f, serra(f, Math.min(4200, f * 7), 0.6), 1.4, 0.008);
      case 'baixosynth': return periodica(f, serra(f, Math.max(300, f * 5), 0.8), 1.4, 0.004);
      case 'flauta': {
        r = periodica(f, [[1, 1], [2, 0.18], [3, 0.08], [4, 0.025]], 1.4, 0.05);
        var ar = filtra(ruido(Math.round(0.12 * TAXA), aleat(m)), 'bp', f * 2, 1.2);
        for (var i = 0; i < ar.length; i++) r.dados[i] += ar[i] * 0.25 * (1 - i / ar.length);
        return r;
      }
      case 'pad': return desafinados(f, 4, 3, Math.min(2500, f * 6), 0.05, m * 13);
      case 'cordas': return desafinados(f, 4, 4, Math.min(3200, f * 8), 0.03, m * 17);
    }
    return null;
  }
  /** A amostra mais próxima da nota pedida (com cache). */
  var guardadas = {}, reais = {};
  function raizDe(I, m) { var lo = I.faixa[0]; return Math.max(lo, Math.min(I.faixa[1], lo + Math.round((m - lo) / I.passo) * I.passo)); }
  function amostra(id, m) {
    var I = INST[id]; if (!I) return null;
    var k = id + ':' + raizDe(I, m);
    return reais[k] || guardadas[k] || (guardadas[k] = gera(id, raizDe(I, m)));
  }
  /** Som real de uma nota (raiz da grade do instrumento): { dados, hz, laco }. */
  function poeReal(id, raiz, a) { if (INST[id] && a && a.dados) { a.real = true; reais[id + ':' + raiz] = a; } }

  // ---------- bateria e percussão ----------
  // Peças: K bumbo, S caixa, X aro, P palmas, H chimbal fechado, O chimbal aberto, C prato de ataque, R prato de condução,
  // T1/T2/T3 tons, B cowbell/agogô, Z ganzá, U surdo, N pandeiro, M tamborim, V triângulo, W zabumba, A agogô agudo
  var GM = { K: 36, X: 37, S: 38, P: 39, T3: 41, H: 42, T2: 45, O: 46, T1: 48, C: 49, R: 51, N: 54, B: 56, A: 67, Z: 70, M: 76, V: 81, U: 35, W: 64 };
  var NOMES_PECAS = { K: 'Bumbo', S: 'Caixa', X: 'Aro', P: 'Palmas', H: 'Chimbal', O: 'Chimbal aberto', C: 'Prato', R: 'Condução', T1: 'Tom agudo', T2: 'Tom médio', T3: 'Surdo de chão', B: 'Agogô', Z: 'Ganzá', U: 'Surdo', N: 'Pandeiro', M: 'Tamborim', V: 'Triângulo', W: 'Zabumba', A: 'Agogô agudo' };
  function env(n, at, dec) { var e = new Float32Array(n), a = Math.max(1, Math.round(at * TAXA)); for (var i = 0; i < n; i++) e[i] = (i < a ? i / a : 1) * Math.exp(-(i / TAXA) * dec); return e; }
  function mistura(n, partes) { var y = new Float32Array(n); partes.forEach(function (p) { for (var i = 0; i < n && i < p[0].length; i++) y[i] += p[0][i] * p[1]; }); return y; }
  function vezes(a, b) { for (var i = 0; i < a.length; i++) a[i] *= b[i]; return a; }
  function tom(n, f0, f1, queda, dec, r) {                                    // tambor afinado: seno com a afinação caindo
    var y = new Float32Array(n), ph = 0;
    for (var i = 0; i < n; i++) { var t = i / TAXA, f = f1 + (f0 - f1) * Math.exp(-t * queda); ph += PI2 * f / TAXA; y[i] = Math.sin(ph) * Math.exp(-t * dec); }
    return y;
  }
  function metal(n, fs, r) {                                                  // vários quadrados desafinados (pratos, chimbal)
    var y = new Float32Array(n), ph = fs.map(function () { return r(); });
    for (var i = 0; i < n; i++) { var s = 0; for (var k = 0; k < fs.length; k++) { ph[k] += fs[k] / TAXA; s += (ph[k] % 1) < 0.5 ? 1 : -1; } y[i] = s / fs.length; }
    return y;
  }
  function sino(n, f, razoes, decs) { var y = new Float32Array(n); for (var k = 0; k < razoes.length; k++) for (var i = 0; i < n; i++) y[i] += Math.sin(PI2 * f * razoes[k] * i / TAXA) * Math.exp(-(i / TAXA) * decs[k]) / (k + 1); return y; }
  var CHIMBAL = [205.3, 304.4, 369.6, 522.7, 540, 800].map(function (x) { return x * 1.8; });
  function peca(kit, p) {
    var r = aleat(p.charCodeAt(0) * 31 + (p.charCodeAt(1) || 0) + kit.length * 7), n, y, i, el = kit === 'eletronica';
    switch (p) {
      case 'K':
        n = Math.round((el ? 0.9 : 0.5) * TAXA);
        y = el ? tom(n, 150, 46, 18, 3.2, r) : tom(n, 120, 52, 32, 7, r);
        var cl = filtra(ruido(Math.round(0.01 * TAXA), r), 'bp', el ? 1800 : 3200, 1); for (i = 0; i < cl.length; i++) y[i] += cl[i] * (el ? 0.25 : 0.45) * (1 - i / cl.length);
        for (i = 0; i < n; i++) y[i] = Math.tanh(y[i] * (el ? 1.6 : 1.25));
        return normaliza(y, 0.95);
      case 'S':
        n = Math.round(0.35 * TAXA);
        var corpo = mistura(n, [[tom(n, el ? 220 : 200, el ? 180 : 175, 40, el ? 22 : 18, r), 0.6], [tom(n, 340, 320, 30, 26, r), 0.3]]);
        var esteira = vezes(filtra(ruido(n, r), 'bp', el ? 4200 : 3400, 0.7), env(n, 0.001, el ? 22 : 15));
        var chiado = vezes(filtra(ruido(n, r), 'hp', 7000), env(n, 0.001, 11));
        return normaliza(mistura(n, [[corpo, 0.55], [esteira, 1], [chiado, 0.35]]), 0.9);
      case 'X':
        n = Math.round(0.08 * TAXA);
        return normaliza(mistura(n, [[vezes(filtra(ruido(n, r), 'bp', 2100, 3), env(n, 0.0005, 110)), 1], [tom(n, 1750, 1650, 50, 90, r), 0.5]]), 0.8);
      case 'P':
        n = Math.round(0.4 * TAXA); y = filtra(ruido(n, r), 'bp', 1250, 1.1);
        var e = new Float32Array(n); for (i = 0; i < n; i++) { var t = i / TAXA; e[i] = t < 0.03 ? Math.exp(-((t % 0.01) * 230)) : 0.8 * Math.exp(-(t - 0.03) * 16); }
        return normaliza(vezes(y, e), 0.85);
      case 'H': case 'O':
        n = Math.round((p === 'H' ? 0.12 : 0.7) * TAXA);
        y = mistura(n, [[metal(n, CHIMBAL, r), 0.7], [ruido(n, r), 0.35]]); filtra(y, 'bp', 10000, 0.9); filtra(y, 'hp', 7000);
        return normaliza(vezes(y, env(n, 0.0005, p === 'H' ? 55 : 5.5)), 0.6);
      case 'C': case 'R':
        n = Math.round((p === 'C' ? 2 : 1.5) * TAXA);
        y = mistura(n, [[metal(n, CHIMBAL.map(function (x, k) { return x * (p === 'C' ? 1.17 : 0.83) + k * 37; }), r), p === 'C' ? 0.5 : 0.35], [ruido(n, r), p === 'C' ? 0.6 : 0.25]]);
        filtra(y, 'hp', p === 'C' ? 4500 : 5500); vezes(y, env(n, 0.001, p === 'C' ? 2.4 : 3.2));
        if (p === 'R') { var bel = sino(n, 2950, [1, 1.47, 2.09], [9, 12, 15]); for (i = 0; i < n; i++) y[i] += bel[i] * 0.25; }
        return normaliza(y, 0.55);
      case 'T1': case 'T2': case 'T3':
        var ft = { T1: 210, T2: 150, T3: 100 }[p] * (el ? 0.9 : 1); n = Math.round(0.7 * TAXA);
        y = tom(n, ft * 1.6, ft, 25, el ? 5 : 7, r); var pele = vezes(filtra(ruido(n, r), 'lp', 1500), env(n, 0.001, 40));
        return normaliza(mistura(n, [[y, 1], [pele, 0.25]]), 0.9);
      case 'B':
        n = Math.round(0.45 * TAXA);
        if (kit === 'percussao') return normaliza(sino(n, 820, [1, 2.76, 5.4], [7, 12, 20]), 0.6);
        y = mistura(n, [[metal(n, [562, 845], r), 1]]); filtra(y, 'bp', 2600, 1.2);
        return normaliza(vezes(y, env(n, 0.0005, 11)), 0.55);
      case 'A': n = Math.round(0.4 * TAXA); return normaliza(sino(n, 1100, [1, 2.76, 5.4], [8, 14, 22]), 0.55);
      case 'Z':
        n = Math.round(0.16 * TAXA); y = filtra(ruido(n, r), 'hp', 5500);
        return normaliza(vezes(y, env(n, 0.012, 32)), 0.45);
      case 'U':
        n = Math.round(1.4 * TAXA); y = tom(n, 75, 56, 10, 3.2, r);
        var bat = vezes(filtra(ruido(Math.round(0.03 * TAXA), r), 'lp', 900), env(Math.round(0.03 * TAXA), 0.0005, 80));
        for (i = 0; i < bat.length; i++) y[i] += bat[i] * 0.4;
        return normaliza(y, 0.95);
      case 'N':
        n = Math.round(0.3 * TAXA);
        var pl = vezes(mistura(n, [[sino(n, 5600, [1, 1.31, 1.65, 1.98], [16, 18, 20, 24]), 0.6], [filtra(ruido(n, r), 'hp', 7500), 0.7]]), env(n, 0.002, 14));
        return normaliza(mistura(n, [[pl, 1], [tom(n, 230, 200, 30, 30, r), 0.25]]), 0.6);
      case 'M':
        n = Math.round(0.18 * TAXA);
        return normaliza(mistura(n, [[tom(n, 700, 640, 40, 34, r), 0.8], [vezes(filtra(ruido(n, r), 'bp', 3200, 1.5), env(n, 0.0005, 90)), 0.6]]), 0.7);
      case 'V': n = Math.round(1.2 * TAXA); return normaliza(sino(n, 3350, [1, 2.71, 4.8, 6.3], [3.5, 4, 5, 7]), 0.4);
      case 'W':
        n = Math.round(0.8 * TAXA); y = tom(n, 90, 66, 18, 6, r);
        var ba = vezes(filtra(ruido(n, r), 'bp', 3800, 1.2), env(n, 0.0005, 55)); for (i = 0; i < n; i++) y[i] = Math.tanh(1.4 * y[i]) + 0.5 * ba[i];
        return normaliza(y, 0.95);
    }
    return null;
  }
  var KITS = {
    acustica: { nome: 'Bateria acústica', pecas: ['K', 'S', 'X', 'H', 'O', 'C', 'R', 'T1', 'T2', 'T3'] },
    eletronica: { nome: 'Bateria eletrônica', pecas: ['K', 'S', 'P', 'H', 'O', 'C', 'T1', 'T2', 'B'] },
    percussao: { nome: 'Percussão brasileira', pecas: ['U', 'W', 'S', 'N', 'M', 'Z', 'A', 'B', 'V', 'X'] }
  };
  var TROCA = { P: 'S', X: 'S', R: 'H', B: 'X', A: 'B', Z: 'H', U: 'K', W: 'K', N: 'H', M: 'X', V: 'O', C: 'O', T1: 'S', T2: 'S', T3: 'K', O: 'H' };
  var batidas = {};
  /** Som de uma peça no kit; se o kit não tem a peça, usa a mais parecida. */
  function golpe(kit, p) {
    var k = KITS[kit] ? kit : 'acustica', q = p, voltas = 0;
    while (KITS[k].pecas.indexOf(q) < 0 && TROCA[q] && voltas++ < 4) q = TROCA[q];
    var ch = k + ':' + q;
    return reais['kit:' + ch] || batidas[ch] || (batidas[ch] = peca(k, q));
  }
  /** Som real de uma peça do kit (Float32Array). */
  function poeGolpe(kit, p, dados) { if (KITS[kit] && dados) { dados.real = true; reais['kit:' + kit + ':' + p] = dados; } }
  function temReal(chave) { return !!reais[chave]; }
  /** Clique do metrônomo: forte no primeiro tempo. */
  function clique(forte) {
    var n = Math.round(0.05 * TAXA), y = new Float32Array(n), f = forte ? 1760 : 1320;
    for (var i = 0; i < n; i++) y[i] = Math.sin(PI2 * f * i / TAXA) * Math.exp(-i / TAXA * 70) * (forte ? 0.9 : 0.6);
    return y;
  }

  return { TAXA: TAXA, INST: INST, KITS: KITS, GM: GM, NOMES_PECAS: NOMES_PECAS, hz: hz, amostra: amostra, golpe: golpe, poeReal: poeReal, poeGolpe: poeGolpe, temReal: temReal, clique: clique, aleat: aleat, filtra: filtra };
});
