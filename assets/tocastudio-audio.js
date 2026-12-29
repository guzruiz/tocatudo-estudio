/* tocastudio by tocatu.com: motor de áudio no navegador. Código próprio da TOCATU.
   - Cada faixa tem: entrada > graves/médios/agudos > drive > compressor > pan > volume (+ envios para reverb e eco) > master.
   - Faixas de áudio tocam pelo processador ts-faixa (estudio/som.js): velocidade e tom em tempo real.
   - Faixas de instrumento: as notas são agendadas pouco antes de tocar (olhando 0,18 s à frente), com os sons de tocastudio-sons.js.
   - Metrônomo, contagem antes de começar, trecho repetido (A-B), gravação pelo microfone e exportação (render fora do tempo real).
   O projeto usa segundos na linha do tempo; as notas usam tempos (semínimas): segundo = grade + tempo * 60 / bpm. */
(function () {
  'use strict';
  var S = window.TocastudioSons, TAXA = 44100, V = '', ctx = null, carregado = null, M = null, NOS = {}, fontes = [], ultimoO = {};
  var E = { tocando: false, segT: 0, segP: 0, prox: 0, r: 1, tom: 0, laco: { a: 0, b: 0, on: false }, metro: false, contagem: 0, inicioReal: 0 }, PJ = null, AUD = {}, EV = {}, relogio = 0, aoFim = null, aoLaco = null;
  var PECA = {}; Object.keys(S.GM).forEach(function (k) { PECA[S.GM[k]] = k; });

  function contexto() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      try { ctx = new C({ sampleRate: TAXA, latencyHint: 'interactive' }); } catch (e) { ctx = new C(); }
      M = master(ctx, ctx.destination, true);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function carrega(c) { c = c || contexto(); if (c === ctx) return Promise.all([carregado || (carregado = c.audioWorklet.addModule('/assets/estudio/som.js?v=' + V)), espera(PJ, 5000)]); return c.audioWorklet.addModule('/assets/estudio/som.js?v=' + V); }

  // ---------- sons reais: notas gravadas (FluidR3_GM, licença MIT) em /assets/estudio/sons/ ----------
  // Um MP3 por instrumento ou kit, baixado só quando uma faixa usa. Enquanto não chega (ou sem internet), toca a síntese.
  var SONS = '/assets/estudio/sons/', mapa = null, pedidos = {};
  function mapaSons() { return mapa || (mapa = fetch(SONS + 'sons.json?v=' + V).then(function (r) { if (!r.ok) throw new Error('sons ' + r.status); return r.json(); })); }
  /** Corta uma nota do pacote: procura o ataque perto da posição (o decodificador de MP3 pode deslocar um pouco). */
  function corta(x, pos, n, pre, lim, ganho) {
    var a = Math.max(0, pos - 3000), b = Math.min(x.length, pos + n + 3000), pico = 0, i;
    for (i = a; i < b; i++) pico = Math.max(pico, Math.abs(x[i]));
    if (!pico) return null;
    var th = lim * pico / 0.9; for (i = a; i < b && Math.abs(x[i]) < th; i++);
    var ini = Math.max(0, i - pre), y = x.slice(ini, Math.min(x.length, ini + n));
    if (ganho && ganho !== 1) for (i = 0; i < y.length; i++) y[i] *= ganho;
    return y;
  }
  function decodifica(ab) {
    var O = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new O(1, 1, TAXA);
    return new Promise(function (ok, erro) { var p = oc.decodeAudioData(ab, ok, erro); if (p && p.then) p.then(ok, erro); });
  }
  /** chave: 'i:<instrumento>' ou 'k:<kit>'. Resolve sempre (falha = fica a síntese). */
  function baixaSom(chave) {
    if (pedidos[chave]) return pedidos[chave];
    var kit = chave.charAt(0) === 'k', id = chave.slice(2);
    return (pedidos[chave] = mapaSons().then(function (m) {
      var d = kit ? m.kits[id] : m.inst[id]; if (!d) return;
      return fetch(SONS + d.arq + '?v=' + V).then(function (r) { if (!r.ok) throw new Error('sons ' + r.status); return r.arrayBuffer(); }).then(decodifica).then(function (b) {
        var x = b.getChannelData(0), l = kit ? d.pecas : d.notas;
        Object.keys(l).forEach(function (q) {
          var v = l[q], y = corta(x, v[0], v[1], m.pre, m.limiar, d.ganho); if (!y) return;
          if (kit) S.poeGolpe(id, q, y);
          else S.poeReal(id, +q, { dados: y, hz: S.hz(+q), laco: v[2] != null && v[3] < y.length ? [v[2] / TAXA, v[3] / TAXA] : null });
        });
      });
    }).catch(function () {}));
  }
  function chavesSons(pj) {
    var l = [];
    ((pj && pj.faixas) || []).forEach(function (f) { if (f.tipo === 'audio') return; var k = f.papel === 'bateria' ? 'k:' + (f.kit || 'acustica') : 'i:' + (f.inst || 'piano'); if (l.indexOf(k) < 0) l.push(k); });
    return l;
  }
  function sonsDo(pj) { return Promise.all(chavesSons(pj).map(baixaSom)); }
  /** Espera os sons reais do projeto, no máximo ms (depois toca com o que tiver). */
  function espera(pj, ms) { if (!pj) return Promise.resolve(); return Promise.race([sonsDo(pj), new Promise(function (ok) { setTimeout(ok, ms); })]); }

  // ---------- buffers dos sons (os mesmos para tocar e para exportar) ----------
  var bufs = {};
  function buf(chave, dados) {
    if (bufs[chave]) return bufs[chave];
    var b = new AudioBuffer({ length: dados.length, numberOfChannels: 1, sampleRate: TAXA }); b.copyToChannel(dados, 0);
    return (bufs[chave] = b);
  }
  function respostaSala(c) {                       // reverb: ruído estéreo com decaimento (sala média)
    var n = Math.round(2.4 * TAXA), b = c.createBuffer(2, n, TAXA), r = S.aleat(77);
    for (var ch = 0; ch < 2; ch++) { var d = b.getChannelData(ch), lp = 0; for (var i = 0; i < n; i++) { lp += ((r() * 2 - 1) - lp) * (0.9 - 0.6 * i / n); d[i] = lp * Math.pow(1 - i / n, 2.2) * (i < 400 ? i / 400 : 1); } }
    return b;
  }
  // curva do teto: igual até 0,7; acima disso encosta devagar em 0,95 (folga para o filtro da sobreamostragem) (a curva cobre de -2 a +2, metade da escala por amostra)
  var TETO = (function () { var n = 4097, c = new Float32Array(n); for (var i = 0; i < n; i++) { var a = (i / (n - 1) * 2 - 1) * 2, m = Math.abs(a); c[i] = (m <= 0.7 ? m : 0.7 + 0.25 * Math.tanh((m - 0.7) / 0.25)) * (a < 0 ? -1 : 1); } return c; })();
  /** Saída geral: soma > cola (masterizar) > ganho > limitador > teto suave > (medidor) > destino. Reverb e eco são barramentos de envio. */
  function master(c, destino, medir) {
    var m = { entrada: c.createGain(), cola: c.createDynamicsCompressor(), ganho: c.createGain(), limite: c.createDynamicsCompressor(), rev: c.createGain(), dly: c.createGain(), clique: c.createGain() };
    m.limite.threshold.value = -1.5; m.limite.ratio.value = 20; m.limite.knee.value = 0; m.limite.attack.value = 0.003; m.limite.release.value = 0.12;
    m.cola.threshold.value = 0; m.cola.ratio.value = 1;
    m.teto = c.createWaveShaper(); m.teto.curve = TETO; m.teto.oversample = '4x';        // teto suave: picos que passam do limitador não estouram
    var meio = c.createGain(); meio.gain.value = 0.5;                                     // a curva cobre de -2 a +2: entra pela metade e sai na escala certa
    m.entrada.connect(m.cola); m.cola.connect(m.ganho); m.ganho.connect(m.limite); m.limite.connect(meio); meio.connect(m.teto);
    if (medir) { m.medidor = c.createAnalyser(); m.medidor.fftSize = 2048; m.medidor.smoothingTimeConstant = 0.6; m.teto.connect(m.medidor); m.medidor.connect(destino); } else m.teto.connect(destino);
    var conv = c.createConvolver(); conv.buffer = respostaSala(c); m.rev.connect(conv); conv.connect(m.entrada); m.rev.gain.value = 0.9;
    m.eco = c.createDelay(2); m.eco.delayTime.value = 0.375; var fb = c.createGain(), lp = c.createBiquadFilter(); fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 3200;
    m.dly.connect(m.eco); m.eco.connect(lp); lp.connect(fb); fb.connect(m.eco); lp.connect(m.entrada);
    m.clique.connect(destino); m.clique.gain.value = 0.7;
    return m;
  }
  function masteriza(m, ligado) {
    m.cola.threshold.value = ligado ? -20 : 0; m.cola.ratio.value = ligado ? 2.5 : 1; m.cola.attack.value = 0.02; m.cola.release.value = 0.25; m.cola.knee.value = 8;
    m.ganho.gain.value = ligado ? 1.6 : 0.85;
  }
  function curva(q) { var n = 2048, c = new Float32Array(n), k = 1 + q * 40; for (var i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; }
  /** Corrente de uma faixa. f.fx: {eq: [g, m, a] em dB, drive 0-1, comp bool, rev 0-1, eco 0-1}. */
  function corrente(c, m, f) {
    var n = { entrada: c.createGain(), g: c.createBiquadFilter(), md: c.createBiquadFilter(), a: c.createBiquadFilter(), drive: c.createWaveShaper(), comp: c.createDynamicsCompressor(), pan: c.createStereoPanner(), vol: c.createGain(), rev: c.createGain(), dly: c.createGain() };
    n.g.type = 'lowshelf'; n.g.frequency.value = 120; n.md.type = 'peaking'; n.md.frequency.value = 1000; n.md.Q.value = 0.9; n.a.type = 'highshelf'; n.a.frequency.value = 6500;
    n.drive.oversample = '2x';
    n.entrada.connect(n.g); n.g.connect(n.md); n.md.connect(n.a); n.a.connect(n.drive); n.drive.connect(n.comp); n.comp.connect(n.pan); n.pan.connect(n.vol);
    n.vol.connect(m.entrada); n.vol.connect(n.rev); n.vol.connect(n.dly); n.rev.connect(m.rev); n.dly.connect(m.dly);
    if (c === ctx) { n.medidor = c.createAnalyser(); n.medidor.fftSize = 512; n.vol.connect(n.medidor); }
    ajusta(n, f, false);
    return n;
  }
  function ajusta(n, f, algumSolo) {
    var fx = f.fx || {}, eq = fx.eq || [0, 0, 0], t = n.vol.context.currentTime;
    n.g.gain.value = eq[0]; n.md.gain.value = eq[1]; n.a.gain.value = eq[2];
    var q = fx.drive || 0; if ((n.q || 0) !== q) { n.drive.curve = q > 0 ? curva(q) : null; n.q = q; }
    n.comp.threshold.value = fx.comp ? -22 : 0; n.comp.ratio.value = fx.comp ? 4 : 1; n.comp.attack.value = 0.006; n.comp.release.value = 0.15;
    n.pan.pan.value = Math.max(-1, Math.min(1, f.pan || 0));
    var v = f.mudo || (algumSolo && !f.solo) ? 0 : (f.vol == null ? 0.8 : f.vol) * (q > 0 ? 0.55 : 1);
    n.vol.gain.setTargetAtTime(v, t, 0.015);
    n.rev.gain.value = fx.rev || 0; n.dly.gain.value = fx.eco || 0;
  }

  // ---------- notas ----------
  function nota(c, dest, inst, m, quando, dur, v, lista) {
    var a = S.amostra(inst, m), I = S.INST[inst]; if (!a || !I) return;
    var b = buf(inst + ':' + a.hz.toFixed(3) + (a.real ? ':r' : ''), a.dados), s = c.createBufferSource(), g = c.createGain(), at = I.ataque || 0.003, rel = I.rel || 0.1, pico = 0.75 * Math.pow(v, 1.4);
    s.buffer = b; s.playbackRate.value = S.hz(m) / a.hz;
    if (a.laco) { s.loop = true; s.loopStart = a.laco[0]; s.loopEnd = a.laco[1]; }
    var fim = quando + Math.max(dur, at + 0.02);
    g.gain.setValueAtTime(0, quando); g.gain.linearRampToValueAtTime(pico, quando + at); g.gain.setValueAtTime(pico, fim); g.gain.setTargetAtTime(0, fim, rel / 3);
    if (I.vib && dur > 0.35) { var o = c.createOscillator(), og = c.createGain(); o.frequency.value = 5.3; og.gain.value = s.playbackRate.value * I.vib; o.connect(og); og.connect(s.playbackRate); o.start(quando + 0.3); o.stop(fim + rel * 2); }
    s.connect(g); g.connect(dest); s.start(quando); s.stop(fim + rel * 2.5 + 0.05);
    if (lista) lista.push({ s: s, g: g, t: quando, fim: fim + rel * 2.5 });
  }
  function golpe(c, dest, kit, gm, quando, v, lista, fid) {
    var p = PECA[gm] || 'S', dados = S.golpe(kit, p); if (!dados) return;
    var s = c.createBufferSource(), g = c.createGain(); s.buffer = buf('kit:' + kit + ':' + p + (dados.real ? ':r' : ''), dados); g.gain.value = 0.9 * Math.pow(v, 1.3);
    if (p === 'H' && ultimoO[fid] && ultimoO[fid].t < quando) { try { ultimoO[fid].g.gain.setTargetAtTime(0, quando, 0.012); } catch (e) {} }
    s.connect(g); g.connect(dest); s.start(quando);
    var item = { s: s, g: g, t: quando, fim: quando + dados.length / TAXA };
    if (p === 'O') ultimoO[fid] = item;
    if (lista) lista.push(item);
  }
  function clique(c, dest, forte, quando, lista) {
    var s = c.createBufferSource(); s.buffer = buf('clique:' + forte, S.clique(forte)); s.connect(dest); s.start(quando);
    if (lista) lista.push({ s: s, g: null, t: quando, fim: quando + 0.06 });
  }

  // ---------- projeto ----------
  function spb() { return 60 / (PJ.bpm || 100); }
  function seg(pj, tempo) { return (pj.grade || 0) + tempo * 60 / (pj.bpm || 100); }
  /** Fim do projeto em segundos (o maior fim de clipe). */
  function fim(pj) {
    var f = 0;
    (pj.faixas || []).forEach(function (x) { (x.clipes || []).forEach(function (c) { f = Math.max(f, x.tipo === 'audio' ? c.ini + c.dur : seg(pj, c.ini + c.dur)); }); });
    return f;
  }
  function eventos(pj, f) {                        // notas da faixa em segundos, em ordem
    var l = [];
    (f.clipes || []).forEach(function (c) { var de = c.de || 0; (c.notas || []).forEach(function (n) { if (n.t >= de && n.t < de + c.dur) l.push({ s: seg(pj, c.ini + n.t - de), d: Math.min(n.d, de + c.dur - n.t) * 60 / pj.bpm, n: n.n, v: n.v }); }); });
    return l.sort(function (a, b) { return a.s - b.s; });
  }
  function clipesAudio(f) {
    return (f.clipes || []).filter(function (c) { return AUD[c.audio]; }).map(function (c) { var a = AUD[c.audio]; return { e: a.e, d: a.d, ini: c.ini, de: c.de || 0, dur: c.dur, ganho: c.ganho == null ? 1 : c.ganho, fi: c.fi || 0, fo: c.fo || 0 }; });
  }
  function algumSolo(pj) { return (pj.faixas || []).some(function (f) { return f.solo; }); }
  /** Monta ou atualiza os nós de cada faixa. Chamar sempre que o projeto mudar. */
  function atualiza(pj, aud) {
    PJ = pj; AUD = aud || AUD; contexto(); sonsDo(pj);
    var vivos = {}, solo = algumSolo(pj);
    pj.faixas.forEach(function (f) {
      vivos[f.id] = 1;
      var n = NOS[f.id];
      if (!n) { n = NOS[f.id] = corrente(ctx, M, f); n.tipo = f.tipo; }
      ajusta(n, f, solo);
      if (f.tipo === 'audio') {
        var assin = JSON.stringify((f.clipes || []).map(function (c) { return [c.audio, c.ini, c.de, c.dur, c.ganho, c.fi, c.fo, !!AUD[c.audio]]; }));
        if (!n.fonte) { n.fonte = new AudioWorkletNode(ctx, 'ts-faixa', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] }); n.fonte.connect(n.entrada); }
        if (n.assin !== assin) { n.assin = assin; n.fonte.port.postMessage({ tipo: 'clipes', clipes: clipesAudio(f) }); if (E.tocando) recomeca(); }
      } else EV[f.id] = eventos(pj, f);
    });
    Object.keys(NOS).forEach(function (id) { if (!vivos[id]) { try { NOS[id].vol.disconnect(); if (NOS[id].fonte) NOS[id].fonte.disconnect(); } catch (e) {} delete NOS[id]; delete EV[id]; } });
    masteriza(M, !!pj.masterizar);
    M.entrada.gain.value = pj.volume == null ? 1 : pj.volume;
  }

  // ---------- tocar ----------
  function posicao() {
    if (!E.tocando || !ctx) return E.segP;
    var t = ctx.currentTime;
    if (t < E.segT) return E.segP;                 // ainda na contagem
    return E.segP + (t - E.segT) * E.r;
  }
  /** Tom de uma faixa de áudio: o tom escolhido menos o tom em que ela foi gravada (tomBase). */
  function tomDa(pj, f) { return Math.max(-12, Math.min(12, E.tom - ((f && f.tomBase) || 0))); }
  function faixaDe(id) { if (PJ) for (var i = 0; i < PJ.faixas.length; i++) if (PJ.faixas[i].id === id) return PJ.faixas[i]; return null; }
  function mandaFontes(quando, pos) {
    Object.keys(NOS).forEach(function (id) { var n = NOS[id]; if (n.fonte) n.fonte.port.postMessage({ tipo: 'toca', quando: quando, pos: pos, vel: E.r, tom: tomDa(PJ, faixaDe(id)) }); });
  }
  function paraTudo() {
    var t = ctx ? ctx.currentTime : 0;
    Object.keys(NOS).forEach(function (id) { if (NOS[id].fonte) NOS[id].fonte.port.postMessage({ tipo: 'para' }); });
    fontes.forEach(function (x) {
      try { if (x.t > t + 0.005) x.s.stop(0); else { if (x.g) { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, 0.015); } x.s.stop(t + 0.08); } } catch (e) {}
    });
    fontes = []; ultimoO = {};
  }
  function janela(pA, pB, t0) {                    // agenda o que cai entre as posições pA e pB do projeto
    var tom = E.tom, solo = algumSolo(PJ);
    PJ.faixas.forEach(function (f) {
      if (f.tipo === 'audio' || f.mudo || (solo && !f.solo)) return;
      var ev = EV[f.id] || [], n = NOS[f.id], lo = 0, hi = ev.length;
      while (lo < hi) { var md = (lo + hi) >> 1; if (ev[md].s < pA) lo = md + 1; else hi = md; }
      for (var i = lo; i < ev.length && ev[i].s < pB; i++) {
        var e = ev[i], q = t0 + (e.s - pA) / E.r;
        if (f.papel === 'bateria') golpe(ctx, n.entrada, f.kit || 'acustica', e.n, q, e.v, fontes, f.id);
        else nota(ctx, n.entrada, f.inst || 'piano', e.n + tom, q, e.d / E.r, e.v, fontes);
      }
    });
    if (E.metro) {
      var b = spb(), g = PJ.grade || 0, k = Math.ceil((pA - g) / b - 1e-9);
      for (; g + k * b < pB; k++) if (k >= 0) clique(ctx, M.clique, k % (PJ.compasso || 4) === 0, t0 + (g + k * b - pA) / E.r, fontes);
    }
  }
  function agenda() {
    if (!E.tocando) return;
    var agora = ctx.currentTime, ate = agora + 0.18, voltas = 0;
    while (E.prox < ate && voltas++ < 8) {
      var fimSeg = E.laco.on && E.laco.b > E.laco.a + 0.2 ? E.segT + (E.laco.b - E.segP) / E.r : Infinity, tB = Math.min(ate, fimSeg), ini = Math.max(E.prox, E.segT);
      if (tB > ini) janela(E.segP + (ini - E.segT) * E.r, E.segP + (tB - E.segT) * E.r, ini);
      E.prox = tB;
      if (tB >= fimSeg - 1e-6) { E.segT = fimSeg; E.segP = E.laco.a; if (aoLaco) { var nv = aoLaco(E.r); if (nv) E.r = Math.max(0.5, Math.min(1.5, nv)); } mandaFontes(fimSeg, E.laco.a); }
      else break;
    }
    fontes = fontes.filter(function (x) { return x.fim > agora - 0.2; });
    if (!E.laco.on && posicao() > fim(PJ) + 0.3) { var cb = aoFim; para(); E.segP = 0; if (cb) cb(); }
  }
  /** Começa a tocar de pos (segundos). contagem: compassos de clique antes de começar. */
  function toca(pos, contagem) {
    if (!PJ) return;
    contexto(); paraTudo();
    if (E.laco.on && (pos < E.laco.a || pos >= E.laco.b)) pos = E.laco.a;
    var antes = (contagem || 0) * (PJ.compasso || 4) * spb() / E.r, t0 = ctx.currentTime + 0.08;
    for (var k = 0; k < (contagem || 0) * (PJ.compasso || 4); k++) clique(ctx, M.clique, k % (PJ.compasso || 4) === 0, t0 + k * spb() / E.r, fontes);
    E.tocando = true; E.segT = t0 + antes; E.segP = Math.max(0, pos); E.prox = E.segT;
    mandaFontes(E.segT, E.segP);
    clearInterval(relogio); relogio = setInterval(agenda, 25); agenda();
    return E.segT;
  }
  function para() { if (!E.tocando) return; var p = posicao(); E.tocando = false; clearInterval(relogio); paraTudo(); E.segP = p; }
  function recomeca() { if (E.tocando) { var p = posicao(); toca(p, 0); } }
  /** vel: 0.5 a 1.5; tom: -6 a +6 semitons; laco: {a, b, on}; metro: bool; contagem: compassos. */
  function define(o) {
    var mudou = false;
    if (o.vel != null && o.vel !== E.r) { E.r = Math.max(0.5, Math.min(1.5, o.vel)); mudou = true; }
    if (o.tom != null && o.tom !== E.tom) { E.tom = Math.max(-12, Math.min(12, Math.round(o.tom))); mudou = true; }
    if (o.laco) { var a = o.laco; if (a.a !== E.laco.a || a.b !== E.laco.b || !!a.on !== E.laco.on) { E.laco = { a: +a.a || 0, b: +a.b || 0, on: !!a.on }; if (E.tocando) { var p = posicao(); if (E.laco.on && (p < E.laco.a || p >= E.laco.b)) { toca(E.laco.a, 0); return; } mudou = true; } } }
    if (o.metro != null) E.metro = !!o.metro;
    if (mudou && E.tocando) recomeca();
  }
  function vai(pos) { if (E.tocando) toca(pos, 0); else E.segP = Math.max(0, pos); }

  // ---------- prévia de uma nota (editor) ----------
  function previa(f, m, v) {
    if (!PJ) return; contexto(); var n = NOS[f.id]; if (!n) return;
    if (f.papel === 'bateria') golpe(ctx, n.entrada, f.kit || 'acustica', m, ctx.currentTime + 0.01, v || 0.8, null, 'previa');
    else nota(ctx, n.entrada, f.inst || 'piano', m + E.tom, ctx.currentTime + 0.01, 0.45, v || 0.8, null);
  }

  // ---------- medidores ----------
  var dadosF = null;
  /** 5 faixas de frequência (0 a 1) para as barras da marca, e o pico geral. */
  function barras() {
    if (!M || !M.medidor) return [0, 0, 0, 0, 0];
    var a = M.medidor, n = a.frequencyBinCount; if (!dadosF || dadosF.length !== n) dadosF = new Uint8Array(n);
    a.getByteFrequencyData(dadosF);
    var cortes = [60, 250, 800, 2500, 7000, 16000], out = [], hzBin = TAXA / 2 / n;
    for (var b = 0; b < 5; b++) { var i0 = Math.floor(cortes[b] / hzBin), i1 = Math.max(i0 + 1, Math.floor(cortes[b + 1] / hzBin)), s = 0; for (var i = i0; i < i1; i++) s += dadosF[i]; out.push(Math.min(1, s / (i1 - i0) / 200)); }
    return out;
  }
  var dadosT = null;
  function nivel(id) {
    var n = NOS[id]; if (!n || !n.medidor) return 0;
    if (!dadosT) dadosT = new Float32Array(512);
    n.medidor.getFloatTimeDomainData(dadosT); var p = 0; for (var i = 0; i < dadosT.length; i++) p = Math.max(p, Math.abs(dadosT[i]));
    return Math.min(1, p);
  }

  // ---------- gravação ----------
  var G = { stream: null, no: null, fonte: null, blocos: [], ligado: false, T0: 0, lat: 0, aoNivel: null, fimP: null, nivel: 0 };
  /** Abre o microfone (pede permissão). Depois disso dá para ver o nível e gravar. */
  function microfone(aoNivel) {
    contexto(); G.aoNivel = aoNivel;
    if (G.stream) return Promise.resolve(true);
    return carrega().then(function () {
      return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    }).then(function (st) {
      G.stream = st; G.fonte = ctx.createMediaStreamSource(st);
      G.no = new AudioWorkletNode(ctx, 'ts-grava', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      var mudo = ctx.createGain(); mudo.gain.value = 0; G.fonte.connect(G.no); G.no.connect(mudo); mudo.connect(ctx.destination);
      var tr = st.getAudioTracks()[0], cfg = tr && tr.getSettings ? tr.getSettings() : {};
      G.latEntrada = typeof cfg.latency === 'number' ? cfg.latency : 0.01;
      G.no.port.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.tipo === 'nivel') { G.nivel = m.pico; if (G.aoNivel) G.aoNivel(m.pico); }
        else if (m.tipo === 'bloco' && G.ligado) G.blocos.push(m);
        else if (m.tipo === 'fim' && G.fimP) { var f = G.fimP; G.fimP = null; f(); }
      };
      return true;
    });
  }
  function fechaMicrofone() { if (G.stream) G.stream.getTracks().forEach(function (t) { t.stop(); }); G.stream = null; if (G.no) { try { G.no.disconnect(); } catch (e) {} } G.no = null; G.fonte = null; }
  /** Grava tocando o projeto a partir de pos, a 100% e no tom escolhido. ajusteMs: atraso extra do aparelho. */
  function grava(pos, contagem, ajusteMs) {
    if (!G.no) return false;
    define({ vel: 1 });
    G.blocos = []; G.ligado = true; G.pos = pos;
    G.no.port.postMessage({ tipo: 'liga' });
    G.T0 = toca(pos, contagem);
    G.lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + (G.latEntrada || 0) + (ajusteMs || 0) / 1000;
    return true;
  }
  /** Para a gravação. Devolve {e, d, ini (segundos no projeto)} em Float32Array. */
  function paraGravacao() {
    if (!G.ligado) return Promise.resolve(null);
    return new Promise(function (ok) {
      G.fimP = function () {
        G.ligado = false; para();
        var desde = Math.round((G.T0 + G.lat) * ctx.sampleRate), total = 0;
        G.blocos.forEach(function (b) { total += b.e.length; });
        var e = new Float32Array(total), d = new Float32Array(total), n = 0;
        G.blocos.forEach(function (b) { for (var i = 0; i < b.e.length; i++) { if (b.quadro + i < desde) continue; e[n] = b.e[i]; d[n] = b.d[i]; n++; } });
        G.blocos = [];
        ok(n > ctx.sampleRate * 0.2 ? { e: e.subarray(0, n), d: d.subarray(0, n), ini: G.pos } : null);
      };
      G.no.port.postMessage({ tipo: 'desliga' });
    });
  }

  // ---------- exportar (render fora do tempo real) ----------
  /** op: {faixas: [ids] ou null (todas que soam), vel, tom}. Devolve Promise<{e, d}> Float32Array a 44,1 kHz. */
  function exporta(pj, aud, op) {
    op = op || {};
    var r = op.vel || 1, tom = op.tom || 0, dur = fim(pj) / r + 2.5, oc = new OfflineAudioContext(2, Math.ceil(dur * TAXA), TAXA), m = master(oc, oc.destination, false);
    masteriza(m, !!pj.masterizar); m.entrada.gain.value = pj.volume == null ? 1 : pj.volume;
    var lista = op.faixas, solo = algumSolo(pj);
    return Promise.all([carrega(oc), sonsDo(pj)]).then(function () {
      pj.faixas.forEach(function (f) {
        if (lista ? lista.indexOf(f.id) < 0 : (f.mudo || (solo && !f.solo))) return;
        var g = Object.assign({}, f, { mudo: false, solo: false }), n = corrente(oc, m, g);
        if (f.tipo === 'audio') {
          var antes = AUD; AUD = aud || AUD;
          var no = new AudioWorkletNode(oc, 'ts-faixa', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { clipes: clipesAudio(f), toca: { quando: 0, pos: 0, vel: r, tom: Math.max(-12, Math.min(12, tom - (f.tomBase || 0))) } } });
          AUD = antes; no.connect(n.entrada);
        } else eventos(pj, f).forEach(function (e) {
          if (f.papel === 'bateria') golpe(oc, n.entrada, f.kit || 'acustica', e.n, e.s / r, e.v, null, f.id + 'x');
          else nota(oc, n.entrada, f.inst || 'piano', e.n + tom, e.s / r, e.d / r, e.v, null);
        });
      });
      return oc.startRendering();
    }).then(function (b) {
      var e = b.getChannelData(0), d = b.getChannelData(1), n = e.length;
      while (n > TAXA && Math.abs(e[n - 1]) < 1e-4 && Math.abs(d[n - 1]) < 1e-4) n--;          // tira o silêncio do fim
      return { e: e.subarray(0, Math.min(e.length, n + Math.round(TAXA * 0.3))), d: d.subarray(0, Math.min(d.length, n + Math.round(TAXA * 0.3))) };
    });
  }

  window.TocastudioAudio = {
    TAXA: TAXA,
    versao: function (v) { V = v || ''; },
    contexto: contexto, carrega: carrega, atualiza: atualiza, toca: toca, para: para, vai: vai, define: define, posicao: posicao,
    tocando: function () { return E.tocando; }, contando: function () { return E.tocando && ctx && ctx.currentTime < E.segT; },
    estado: function () { return { vel: E.r, tom: E.tom, laco: E.laco, metro: E.metro }; },
    fim: fim, seg: seg, previa: previa, barras: barras, nivel: nivel, aoFim: function (f) { aoFim = f; }, aoLaco: function (f) { aoLaco = f; },      // aoLaco: a cada volta do trecho; pode devolver outra velocidade
    microfone: microfone, fechaMicrofone: fechaMicrofone, grava: grava, paraGravacao: paraGravacao, gravando: function () { return G.ligado; }, nivelMic: function () { return G.nivel; },
    exporta: exporta, sons: function (pj) { return sonsDo(pj || PJ); }, temSomReal: S.temReal, solta: function () { para(); Object.keys(NOS).forEach(function (id) { try { NOS[id].vol.disconnect(); if (NOS[id].fonte) NOS[id].fonte.disconnect(); } catch (e) {} }); NOS = {}; EV = {}; PJ = null; }
  };
})();
