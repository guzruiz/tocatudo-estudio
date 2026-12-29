/* tocastudio by tocatu.com: estúdio de música no navegador. Código próprio da TOCATU.
   - Separar: a música escolhida é separada no próprio aparelho (assets/estudio/motor.js). Nada é enviado para servidor.
   - Criar: o compositor (tocastudio-compositor.js) faz bateria, baixo, harmonia, pad e melodia; com conta, a IA escreve letra e harmonia.
   - Gravar e editar: faixas de áudio e de notas numa linha do tempo, com mixer, efeitos, desfazer e exportação.
   - Mudar com IA (v86): a Sofia mexe no projeto por texto; dá para estender, refazer uma parte e trocar o estilo.
   - Tocar junto: velocidade e tom em tempo real, metrônomo, contagem, trecho repetido, palco com acordes e letra.
     Durante a música, um toque no palco pausa; outro toque continua. O pedal e a barra de espaço fazem o mesmo.
   Projetos e áudio ficam no aparelho (IndexedDB "tocastudio": "projetos" e "audio").
   Textos sempre com t('...') (traduções em t9/tr_js.py). Carregado só na página /ferramentas/estudio. */
(function () {
  'use strict';
  var A = window.TocastudioAudio, S = window.TocastudioSons, C = window.TocastudioCompositor, N = window.TocastudioNucleo, AC = window.TocatudoAcordes, P = window.TocastudioPartes;
  var raiz = null, CFG = {}, PJ = null, AUD = {}, W = null, ocupado = null, quadroId = 0;
  var UI = { vista: 'faixas', pps: 40, sel: null, seguir: true, ima: true, contagem: 1, ajusteMs: 0 }, HIST = { antes: [], depois: [] };
  function t(s) { return window.T ? window.T(s) : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s) { return raiz.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(raiz.querySelectorAll(s)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function lim(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function tempo(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function aviso(m) { var a = document.getElementById('tt-aviso'); if (!a) return; a.textContent = m; a.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.hidden = true; }, 4200); }
  function guardaPref(k, v) { try { localStorage.setItem('tocastudio:' + k, JSON.stringify(v)); } catch (e) {} }
  function lePref(k, pad) { try { var v = localStorage.getItem('tocastudio:' + k); return v == null ? pad : JSON.parse(v); } catch (e) { return pad; } }

  // ---------- ícones (desenhos próprios, traço de 2 px) ----------
  var IC = {
    toca: 'M8 5.5v13l10.5-6.5z', pausa: 'M8.5 5v14M15.5 5v14', inicio: 'M6 5v14M18 6l-8.5 6 8.5 6z', gravar: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z', parar: 'M7 7h10v10H7z',
    laco: 'M17 3l3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4', metro: 'M9.5 3.5h5l3.5 17h-12zM12 16.5l5-9M8 13.5h8',
    contagem: 'M12 7.5v4.5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', vel: 'M4 17a8 8 0 1 1 16 0M12 17l4.5-5.5M8 17h.01', tom: 'M8 3.5v9a4 4 0 0 0 8 0v-9M12 16.5V21',
    mixer: 'M6 4v16M12 4v16M18 4v16M4 15h4M10 8h4M16 13h4', faixas: 'M3 6.5h11M3 12h18M3 17.5h8', palco: 'M4 5h16v14H4zM8 10h8M8 14h5', mais: 'M5 12h.01M12 12h.01M19 12h.01',
    desfaz: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H12', refaz: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H12', baixar: 'M12 4v11M7 10l5 5 5-5M5 20h14', subir: 'M12 20V9M7 14l5-5 5 5M5 4h14',
    voltar: 'M15 5l-7 7 7 7', seta: 'M5 12h14M13 6l6 6-6 6', mais1: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7',
    tesoura: 'M9 6.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 17.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM8.3 8.2L20 18M8.3 15.8L20 6', duplica: 'M8.5 8.5h11v11h-11zM5 15.5V5h10.5', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    ima: 'M6 4v8a6 6 0 0 0 12 0V4M6 8.5h4M14 8.5h4', zoommais: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8M10.5 7.5v6M7.5 10.5h6', zoommenos: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8M7.5 10.5h6',
    seguir: 'M12 3v18M6.5 8.5L3 12l3.5 3.5M17.5 8.5L21 12l-3.5 3.5', botao: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
    ia: 'M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9zM18.5 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z', dado: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
    notas: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
    onda: 'M3 12h2M7 8v8M11 4v16M15 9v6M19 11v2', separar: 'M3 7h5l2-3 2.5 6 2-3H21M3 17h5l2 2.5 2.5-5 2 2.5H21', criar: 'M5 19L15.5 8.5M14.5 3.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7zM19 9l.5 1.4 1.4.5-1.4.5L19 13l-.5-1.4-1.4-.5 1.4-.5z',
    bateria: 'M4 9.5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 9.5v5.5c0 1.7 3.6 3 8 3s8-1.3 8-3V9.5M7.5 3.5l3.5 5M16.5 3.5l-3.5 5',
    violao: 'M14.5 9.5L20 4M18.5 2.5l3 3M10 9a5 5 0 1 0 5 5 3 3 0 0 1-2-2 3 3 0 0 1-3-3zM8.5 15.5h.01', guitarra: 'M13.5 10.5L20 4M18.5 2.5l3 3M7 9.5l3 1 3.5 3.5-.5 3-4 3-4.5-4.5 3-4zM8.5 15.5h.01',
    baixo: 'M12.5 11.5L21 3M19.5 1.5l3 3M9 10a5 5 0 1 0 5 5 3 3 0 0 1-2-2 3 3 0 0 1-3-3zM7.5 16.5h.01', piano: 'M3 5h18v14H3zM7.5 5v8h2V5M14.5 5v8h2V5M12 13v6M8.5 13v6M15.5 13v6', teclado: 'M3 7h18v10H3zM6 10.5h.01M9 10.5h.01M12 10.5h.01M15 10.5h.01M18 10.5h.01M7 14h10',
    synth: 'M3 6h18v12H3zM6 15l4-6v6l4-6v6l4-6', pad: 'M4 10l8-5 8 5-8 5zM4 14.5l8 5 8-5', cordas: 'M8 21l2-6M16 21l-2-6M7 3h10l-1 12H8zM10 7h4', flauta: 'M3 17.5L17 3.5l3.5 3.5-14 14zM8.5 12.5l1 1M11.5 9.5l1 1M14.5 6.5l1 1', sinos: 'M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l2 2h-15zM10 21h4',
    cifra: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h4', letra: 'M4 6h16M4 12h16M4 18h10', acordes: 'M5 4h14v16H5zM5 9h14M9.5 4v16M14.5 4v16', fone: 'M4 15.5V12a8 8 0 0 1 16 0v3.5M4 15h3.5v5H4zM16.5 15H20v5h-3.5z',
    mudo: 'M4 9h4l5-4v14l-5-4H4zM16 9.5l5 5M21 9.5l-5 5', som: 'M4 9h4l5-4v14l-5-4H4zM16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10', engr: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
    fade: 'M3 19L11 5h10', editar: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', pasta: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'
  };
  IC.repete = IC.laco; IC.troca = 'M4 8h13l-3-3M20 16H7l3 3'; IC.alvo = 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'; IC.envia = 'M4 12l16-8-5 16-3.5-6.5z'; IC.treino = 'M4 18l5-5 3 3 8-9M15 7h5v5'; IC.esticar = 'M4 6v12M20 6v12M7 12h10M14 9l3 3-3 3'; IC.grade = 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z';
  var CHEIO = { toca: 1, gravar: 1 };
  function ic(n, cl) { return '<svg class="ic' + (CHEIO[n] ? ' ic-cheio' : '') + (cl ? ' ' + cl : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + (IC[n] || IC.notas) + '"/></svg>'; }
  var CORES = { bateria: '#FF5A5F', baixo: '#4DA3FF', acordes: '#FF9F1C', pad: '#9B8CFF', melodia: '#00C2A8', voz: '#FFD23F', resto: '#FF9F1C', mix: '#8A93B8', gravacao: '#FF7AC6', audio: '#7FD4FF' };
  var NOMES_PAPEL = { bateria: 'Bateria', baixo: 'Baixo', acordes: 'Acordes', pad: 'Pad', melodia: 'Melodia', voz: 'Voz', resto: 'Outros instrumentos', mix: 'Música inteira', gravacao: 'Gravação', audio: 'Áudio' };
  function icone(f) {
    if (f.papel === 'bateria') return 'bateria';
    if (f.papel === 'voz' || f.papel === 'gravacao') return 'mic';
    if (f.papel === 'mix') return 'onda';
    if (f.papel === 'resto') return 'notas';
    if (f.papel === 'baixo' && f.tipo === 'audio') return 'baixo';
    if (f.tipo === 'audio') return 'onda';
    return (S.INST[f.inst] && S.INST[f.inst].icone) || 'notas';
  }

  // =====================================================================
  // o que fica guardado no aparelho
  // =====================================================================
  var banco = null;
  function bd() {
    return banco || (banco = new Promise(function (ok, erro) {
      var r = indexedDB.open('tocastudio', 2);
      r.onupgradeneeded = function () { var db = r.result; ['musicas', 'audio', 'projetos'].forEach(function (n) { if (!db.objectStoreNames.contains(n)) { if (n === 'audio') db.createObjectStore(n); else db.createObjectStore(n, { keyPath: 'id' }); } }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { erro(r.error); };
    }));
  }
  function loja(nome, modo, fn) {
    return bd().then(function (db) { return new Promise(function (ok, erro) { var tx = db.transaction(nome, modo), res = fn(tx.objectStore(nome)); tx.oncomplete = function () { ok(res && res.result !== undefined ? res.result : undefined); }; tx.onerror = tx.onabort = function () { erro(tx.error); }; }); });
  }
  function projetos() { return loja('projetos', 'readonly', function (s) { return s.getAll(); }).then(function (l) { return (l || []).sort(function (a, b) { return (b.mod || b.criado) - (a.mod || a.criado); }); }); }
  function guardaProj(p) { var c = JSON.parse(JSON.stringify(p)); return loja('projetos', 'readwrite', function (s) { s.put(c); }); }
  function guardaAudio(k, e, d) { return loja('audio', 'readwrite', function (s) { s.put({ e: e, d: d }, k); }); }
  function leAudioBD(k) { return loja('audio', 'readonly', function (s) { return s.get(k); }); }
  function apagaAudio(k, prefixo) { return loja('audio', 'readwrite', function (s) { s.delete(prefixo ? IDBKeyRange.bound(k + ':', k + ':￿') : k); }); }
  function apagaProj(id) { return apagaAudio(id, true).then(function () { return loja('projetos', 'readwrite', function (s) { s.delete(id); }); }); }
  /** Músicas da versão anterior (só separação) viram projetos. */
  function migra() {
    return loja('musicas', 'readonly', function (s) { return s.getAll(); }).then(function (l) {
      return Promise.all((l || []).map(function (m) {
        var p = novoProj({ id: m.id, nome: m.nome, origem: 'separada', criado: m.criado, bpm: m.bpm || 100, tom: m.tom || '', dur: m.dur });
        p.analise = m.acordes ? { acordes: m.acordes, tom: m.tom, bpm: m.bpm } : null; p.cifra = m.cifra || ''; p.ini = m.ini; p.fim = m.fim; p.nivel = m.nivel || 'facil';
        p.separacao = { pronto: !!m.pronto, pedido: m.pedido || ['voz', 'bateria', 'baixo'], levou: m.levou || 0 };
        var lista = m.faixas.indexOf('resto') >= 0 ? m.faixas.filter(function (f) { return f !== 'mix'; }) : ['mix'];
        p.faixas = lista.map(function (f) { return faixaAudio(f, m.id + ':' + f, m.dur, f === 'resto' && m.faixas.indexOf('baixo') < 0 ? t('Instrumentos') : null); });
        return guardaProj(p).then(function () { return loja('musicas', 'readwrite', function (s) { s.delete(m.id); }); });
      }));
    }).catch(function () {});
  }

  // ---------- áudio na memória: Int16 compartilhado com o processador de som (sem cópia) ----------
  function compartilha(x) {
    if (!window.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined' || x.buffer instanceof SharedArrayBuffer) return x;
    var y = new Int16Array(new SharedArrayBuffer(x.length * 2)); y.set(x); return y;
  }
  function poeAudio(k, e, d) { AUD[k] = { e: compartilha(e), d: compartilha(d || e) }; return AUD[k]; }
  function carregaAudio(k) { if (AUD[k]) return Promise.resolve(AUD[k]); return leAudioBD(k).then(function (a) { return a ? poeAudio(k, a.e, a.d) : null; }); }
  function paraInt16(x) { var o = new Int16Array(x.length); for (var i = 0; i < x.length; i++) { var v = x[i] * 32767; o[i] = v > 32767 ? 32767 : v < -32768 ? -32768 : Math.round(v); } return o; }
  /** Picos para desenhar a onda (máximo de cada bloco de 256 amostras). */
  function picos(k) {
    var a = AUD[k]; if (!a) return null;
    if (a.picos) return a.picos;
    var n = Math.ceil(a.e.length / 256), p = new Float32Array(n), i, j, m, v;
    for (i = 0; i < n; i++) { m = 0; for (j = i * 256; j < Math.min(a.e.length, i * 256 + 256); j += 2) { v = Math.abs(a.e[j]) + Math.abs(a.d[j]); if (v > m) m = v; } p[i] = m / 65536; }
    return (a.picos = p);
  }

  // =====================================================================
  // projeto
  // =====================================================================
  function novoProj(o) {
    return Object.assign({ id: uid(), nome: t('Projeto'), origem: 'vazia', criado: Date.now(), mod: Date.now(), bpm: 100, compasso: 4, tom: '', grade: 0, faixas: [], volume: 1, masterizar: false, ver: { acordes: true, letra: false }, nivel: 'facil', laco: { a: 0, b: 0, on: false } }, o || {});
  }
  function faixaAudio(papel, chave, dur, nome) {
    return { id: 'f' + uid(), tipo: 'audio', papel: papel, nome: nome || t(NOMES_PAPEL[papel] || 'Áudio'), cor: CORES[papel] || CORES.audio, vol: papel === 'mix' ? 0.9 : 0.85, pan: 0, mudo: false, solo: false, fx: {}, clipes: [{ id: 'c' + uid(), audio: chave, ini: 0, de: 0, dur: dur, ganho: 1, fi: 0, fo: 0 }] };
  }
  var VOL = { bateria: 0.8, baixo: 0.8, acordes: 0.8, pad: 0.45, melodia: 0.56 }, FX = { bateria: { rev: 0.06 }, baixo: {}, acordes: { rev: 0.16 }, pad: { rev: 0.32 }, melodia: { rev: 0.22, eco: 0.08 } };
  function faixaInst(f) {
    var I = S.INST[f.inst], fx = JSON.parse(JSON.stringify(FX[f.papel] || {}));
    if (I && I.fx) Object.keys(I.fx).forEach(function (k) { fx[k] = I.fx[k]; });
    return { id: 'f' + uid(), tipo: 'inst', papel: f.papel, inst: f.inst, kit: f.kit, semente: f.semente, nome: f.papel === 'bateria' ? t(S.KITS[f.kit].nome) : t(I ? I.nome : 'Instrumento'), cor: CORES[f.papel] || CORES.melodia, vol: VOL[f.papel] || 0.7, pan: f.papel === 'acordes' ? -0.15 : f.papel === 'melodia' ? 0.12 : 0, mudo: false, solo: false, fx: fx,
      clipes: f.clipes.map(function (c) { return { id: 'c' + uid(), ini: c.ini, dur: c.dur, secao: c.secao, notas: c.notas }; }) };
  }
  function spb() { return 60 / (PJ.bpm || 100); }
  function durProj() { return Math.max(A.fim(PJ), PJ.dur || 0, 8); }
  function compS() { return (PJ.compasso || 4) * spb(); }
  /** Acordes no tempo: [{t, f, a}] em segundos (da análise do áudio ou das seções criadas). */
  function acordesLista() {
    if (PJ.secoes && PJ.secoes.length) {
      var l = [], b = spb(), g = PJ.grade || 0;
      PJ.secoes.forEach(function (s) { s.acordes.forEach(function (bar, i) { bar.forEach(function (a, j) { var t0 = g + ((s.ini + i) * 4 + j * 4 / bar.length) * b, t1 = t0 + 4 / bar.length * b; if (l.length && l[l.length - 1].a === a && Math.abs(l[l.length - 1].f - t0) < 1e-6) l[l.length - 1].f = t1; else l.push({ t: t0, f: t1, a: a }); }); }); });
      return l;
    }
    return PJ.analise && PJ.analise.acordes ? PJ.analise.acordes[PJ.nivel === 'medio' ? 'medio' : 'facil'] : null;
  }
  function transpoe(a, tr, bemol) {                 // acorde movido tr semitons, escrito com bemol ou sustenido
    var m = /^([A-G][#b]?)(.*)$/.exec(a); if (!m || !AC) return a;
    var baixo = /\/([A-G][#b]?)$/.exec(m[2]), suf = baixo ? m[2].slice(0, -baixo[0].length) : m[2];
    return AC.nome(AC.pc(m[1]) + tr, bemol) + suf + (baixo ? '/' + AC.nome(AC.pc(baixo[1]) + tr, bemol) : '');
  }
  function bemolDe(tr) { var k = PJ && PJ.tom && AC ? AC.tom(PJ.tom) : null; return k ? AC.tomBemol(k.pc + tr, k.menor) : null; }
  function nomeAcT(a, tr) { var b = bemolDe(tr); return transpoe(a, tr, b == null ? /^[A-G]b/.test(a) : b); }
  function nomeAc(a) { return nomeAcT(a, A.estado().tom); }   // no tom escolhido, com bemol ou sustenido conforme o tom
  /** Nome do tom movido tr semitons (Am +3 = Cm), sem depender do projeto aberto. */
  function tomNome(tom, tr) {
    var k = tom && AC ? AC.tom(tom) : null; if (!k) return tom || '';
    return AC.nome(k.pc + tr, AC.tomBemol(k.pc + tr, k.menor)) + (k.menor ? 'm' : '');
  }
  function tomAtual() { if (!PJ.tom) return ''; var tr = A.estado().tom; return tr ? tomNome(PJ.tom, tr) : PJ.tom; }
  function sinal(n) { return n > 0 ? '+' + n : n < 0 ? '−' + (-n) : '0'; }

  // ---------- desfazer, guardar e avisar o motor ----------
  function marca() { HIST.antes.push(JSON.stringify(PJ)); if (HIST.antes.length > 60) HIST.antes.shift(); HIST.depois = []; pintaDesfaz(); }
  function desfaz(volta) {
    var de = volta ? HIST.depois : HIST.antes, para = volta ? HIST.antes : HIST.depois; if (!de.length) return;
    para.push(JSON.stringify(PJ)); var id = PJ.id, tr = PJ.transp, vl = PJ.vel; PJ = JSON.parse(de.pop()); PJ.id = id; PJ.transp = tr; PJ.vel = vl;
    UI.sel = null; muda(); pintaTudo();
  }
  var salvaT = 0;
  function muda(semMotor) {                         // depois de qualquer mudança no projeto
    PJ.mod = Date.now();
    clearTimeout(salvaT); salvaT = setTimeout(function () { if (PJ) guardaProj(PJ).catch(function () { aviso(t('Faltou espaço no aparelho para guardar o projeto.')); }); }, 300);
    if (!semMotor) A.carrega().then(function () { if (PJ) A.atualiza(PJ, AUD); });
    pintaDesfaz();
  }
  function pintaDesfaz() { var a = raiz && raiz.querySelector('[data-e="desfaz"]'), b = raiz && raiz.querySelector('[data-e="refaz"]'); if (a) a.disabled = !HIST.antes.length; if (b) b.disabled = !HIST.depois.length; }

  // =====================================================================
  // motor de separação (Worker)
  // =====================================================================
  function motor() {
    if (W) return W;
    W = new Worker('/assets/estudio/motor.js?v=' + encodeURIComponent(CFG.v || ''));
    W.onmessage = function (ev) { var m = ev.data || {}; if (recebe[m.tipo]) recebe[m.tipo](m); };
    W.onerror = function () { erroMotor(t('O motor de separação não abriu neste navegador.')); };
    return W;
  }
  function erroMotor(msg) { var o = ocupado; ocupado = null; if (PJ && o && o.id === PJ.id) { PJ.separacao = PJ.separacao || {}; PJ.separacao.erro = msg; pintaProg(); pintaChips(); } }
  var chegando = {};
  var recebe = {
    modelo: function () { if (ocupado) { ocupado.fase = 'modelo'; pintaProg(); } },
    baixando: function (m) { if (ocupado) { ocupado.fase = 'baixando'; ocupado.p = m.p; pintaProg(); } },
    progresso: function (m) { if (ocupado) { ocupado.fase = 'separando'; ocupado.geral = m.p; ocupado.s = m.s; pintaProg(); } },
    faixa: function (m) {
      if (!ocupado) return;
      var id = ocupado.id, k = id + ':' + m.q;
      chegando[m.q] = { k: k, e: m.esq, d: m.dir };
      guardaAudio(k, m.esq, m.dir).catch(function () { aviso(t('Faltou espaço no aparelho para guardar as faixas. Elas ficam só até fechar a página.')); });
      if (!m.ultima || !PJ || PJ.id !== id) return;
      var era = A.tocando(), pos = A.posicao(); if (era) A.para();
      var dur = PJ.dur, ordem = ['voz', 'bateria', 'baixo', 'resto'], so2 = !chegando.bateria && !chegando.baixo;
      var novas = [];
      PJ.faixas = PJ.faixas.filter(function (f) { return !(f.tipo === 'audio' && (f.papel === 'mix' || ordem.indexOf(f.papel) >= 0)); });
      ordem.forEach(function (q) { var c = chegando[q]; if (!c) return; poeAudio(c.k, c.e, c.d); novas.push(faixaAudio(q, c.k, dur, q === 'resto' && so2 ? t('Instrumentos') : null)); });
      PJ.faixas = novas.concat(PJ.faixas);
      if (chegando.resto) harmonia = [chegando.resto.e, chegando.resto.d];
      chegando = {}; HIST.antes = []; HIST.depois = []; delete AUD[PJ.id + ':mix'];
      muda(); pintaTudo();
      if (era) A.carrega().then(function () { A.toca(pos, 0); pinta(); });
    },
    fim: function (m) {
      var o = ocupado; ocupado = null;
      if (!PJ || !o || o.id !== PJ.id) { if (o) projetos().then(function () {}); return; }
      PJ.separacao = { pronto: true, pedido: o.pedido, levou: Math.round(m.s) }; muda(true); pintaProg(); pintaChips();
      aviso(t('Faixas prontas. Use M para calar e S para ouvir só uma.'));
      if (harmonia) { var b = acha('baixo'); analisa(somaMono(harmonia, b && b.clipes[0] && AUD[b.clipes[0].audio]), 'faixas'); }
    },
    parou: function () { ocupado = null; pintaProg(); },
    erro: function (m) { if (m.onde === 'analise') filaAnalise.shift(); if (m.onde === 'separa') erroMotor(t('Não consegui separar esta música neste aparelho. Tente no computador, com o Chrome ou o Edge.')); },
    analise: function (m) {
      var de = filaAnalise.shift();
      if (!PJ || de !== PJ.id) return;
      if (PJ.analise && PJ.analise.de === 'faixas' && m.de !== 'faixas') return;
      PJ.analise = { acordes: m.acordes, tom: m.tom, bpm: m.bpm, de: m.de };
      if (!PJ.secoes) { PJ.tom = m.tom; if (m.de !== 'faixas' || !PJ.gradeOk) { if (m.grade) { PJ.bpm = m.grade.bpm; PJ.grade = m.grade.inicio; } else PJ.bpm = m.bpm || PJ.bpm; PJ.gradeOk = m.de !== 'faixas'; } }
      achaPartes(); muda(); pintaChips(); pintaTL(); idxAc = -1; if (UI.vista === 'palco') pintaPalco();
    }
  };
  var harmonia = null;
  function acha(papel) { return PJ && PJ.faixas.filter(function (f) { return f.papel === papel; })[0]; }
  function somaMono(par, extra) {
    var n = par[0].length, o = new Float32Array(n), i;
    for (i = 0; i < n; i++) o[i] = (par[0][i] + par[1][i]) / 65536 + (extra && i < extra.e.length ? (extra.e[i] + extra.d[i]) / 65536 : 0);
    return o;
  }
  var filaAnalise = [];
  function analisa(mono, de) { filaAnalise.push(PJ.id); motor().postMessage({ tipo: 'analisa', mono: mono, de: de }, [mono.buffer]); }
  // ---------- TOCATU Mais (v84): a conta grátis separa algumas músicas por mês e exporta em MP3; o servidor diz se o limite vale ----------
  function mais() { return CFG.mais || {}; }
  function botaoMais() { return mais().link ? '<p><a class="btn go" href="' + esc(mais().link) + '">' + ic('mais1') + '<span>' + esc(t('Conhecer o TOCATU Mais')) + '</span></a></p>' : ''; }
  /** Conta esta música no mês. Devolve Promise<{ok, restam}>. A mesma música nunca conta duas vezes; se a rede falhar, deixa separar. */
  function contaMusica(id) {
    if (!mais().limita) return Promise.resolve({ ok: true });
    if (CFG.logado) return fetch(mais().url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'csrf=' + encodeURIComponent(CFG.csrf || '') + '&musica=' + encodeURIComponent(id) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: true }; });
    var mes = new Date().toISOString().slice(0, 7), g = lePref('separadas', null);
    if (!g || g.mes !== mes) g = { mes: mes, ids: [] };
    if (g.ids.indexOf(id) < 0) { if (g.ids.length >= mais().separa) return Promise.resolve({ ok: false, restam: 0 }); g.ids.push(id); guardaPref('separadas', g); }
    return Promise.resolve({ ok: true, restam: mais().separa - g.ids.length });
  }
  function folhaLimite() {
    folha(ic('separar') + esc(t('Separar as faixas')), '<p>' + esc(t('Você já separou as {n} músicas grátis deste mês. Esta ficou guardada aqui: dá para tocar, mudar a velocidade e o tom. No dia 1 você pode separar de novo.').replace('{n}', mais().separa)) + '</p>' + botaoMais());
  }
  function separa(quais) {
    if (!PJ || ocupado) return;
    if (!mais().limita || PJ.ia) { separaJa(quais); return; }
    var id = PJ.id;
    contaMusica(id).then(function (r) {
      if (!PJ || PJ.id !== id || ocupado) return;
      if (r.ok === false) { pintaChips(); folhaLimite(); return; }
      if (r.restam != null) aviso(t('Músicas grátis para separar neste mês:') + ' ' + r.restam);
      separaJa(quais);
    });
  }
  function separaJa(quais) {
    if (!PJ || ocupado) return;
    var mix = PJ.id + ':mix';
    carregaAudio(mix).then(function (a) {
      if (!a) { aviso(t('Não achei o áudio desta música no aparelho. Escolha o arquivo de novo.')); return; }
      var n = a.e.length, e = new Float32Array(n), d = new Float32Array(n), i;
      for (i = 0; i < n; i++) { e[i] = a.e[i] / 32768; d[i] = a.d[i] / 32768; }
      PJ.separacao = { pronto: false, pedido: quais }; chegando = {}; harmonia = null;
      ocupado = { id: PJ.id, fase: 'modelo', geral: 0, s: 0, pedido: quais };
      muda(true); pintaProg(); pintaChips();
      motor().postMessage({ tipo: 'separa', esq: e, dir: d, quais: quais }, [e.buffer, d.buffer]);
    });
  }

  // =====================================================================
  // início: separar, criar, gravar e os projetos guardados
  // =====================================================================
  function sai() {                                  // fecha o projeto aberto (para o som e libera a memória)
    if (A.gravando()) A.paraGravacao();
    A.fechaMicrofone(); A.solta(); telaLigada(false);
    if (PJ) {
      var usados = {}; PJ.faixas.forEach(function (f) { (f.clipes || []).forEach(function (c) { if (c.audio) usados[c.audio] = 1; }); });
      var id = PJ.id; guardaProj(PJ).catch(function () {});
      loja('audio', 'readonly', function (st) { return st.getAllKeys(IDBKeyRange.bound(id + ':', id + ':￿')); }).then(function (ks) { (ks || []).forEach(function (k) { if (!usados[k] && !/:(mix|voz|bateria|baixo|resto)$/.test(k)) apagaAudio(k); }); }).catch(function () {});
    }
    PJ = null; AUD = {}; UI.sel = null; HIST.antes = []; HIST.depois = []; cancelAnimationFrame(quadroId); document.documentElement.classList.remove('ts-aberto');
  }
  function inicio() {
    if (ocupado && W) { W.terminate(); W = null; ocupado = null; filaAnalise = []; }
    sai();
    var idM = (lePref('criar', {}) || {}).pedido || '';
    raiz.innerHTML = '<div class="st st-casa"><header class="st-cab"><p class="tt-marca"><span class="tt-logo ts-logo" translate="no">tocastudio</span><span class="tt-by" translate="no">by tocatu.com</span></p></header>'
      + '<form class="st-heroi" id="st-heroi"><h2>' + esc(t('Que música você quer fazer?')) + '</h2>'
      + '<div class="st-pedido"><textarea id="in-ia" rows="2" maxlength="500" aria-label="' + esc(t('Descreva a música')) + '" placeholder="' + esc(t('Ex.: um samba alegre sobre domingo na praia, com voz feminina')) + '">' + esc(idM) + '</textarea>'
      + '<button type="submit" class="btn go">' + ic('ia') + '<span>' + esc(t('Criar')) + '</span></button></div>'
      + '<div class="st-ideias">' + IDEIAS.map(function (x, i) { return '<button type="button" class="st-chip" data-e="ideia" data-i="' + i + '">' + esc(t(x[0])) + '</button>'; }).join('') + '<a class="st-chip" href="#criar">' + ic('botao') + esc(t('Letra, estilo e voz')) + '</a></div></form>'
      + '<div class="st-portas st-portas2">'
      + '<button type="button" class="st-porta" data-e="ir-separar" style="--cor:#4DA3FF">' + ic('separar') + '<b>' + esc(t('Separar uma música')) + '</b><small>' + esc(t('Tire a voz, isole o baixo, veja os acordes e toque junto.')) + '</small></button>'
      + '<button type="button" class="st-porta" data-e="ir-gravar" style="--cor:#FF5A5F">' + ic('mic') + '<b>' + esc(t('Gravar')) + '</b><small>' + esc(t('Voz ou instrumento, por cima de uma base ou do zero.')) + '</small></button></div>'
      + '<div class="st-cartao st-separar" id="st-separar" hidden><p class="st-passos">' + esc(t('Escolha uma música do seu aparelho. Ela é separada aqui mesmo: o áudio não sai do seu aparelho.')) + '</p>'
      + '<fieldset class="ts-oque"><legend>' + esc(t('O que separar')) + '</legend>'
      + '<label class="tt-check"><input type="radio" name="ts-oque" value="voz,bateria,baixo" checked> <span><b>' + esc(t('Banda inteira')) + '</b> ' + esc(t('voz, bateria, baixo e outros instrumentos')) + '</span></label>'
      + '<label class="tt-check"><input type="radio" name="ts-oque" value="voz"> <span><b>' + esc(t('Só a voz')) + '</b> ' + esc(t('voz de um lado, instrumentos do outro. Ocupa menos espaço.')) + '</span></label>'
      + '<label class="tt-check"><input type="radio" name="ts-oque" value=""> <span><b>' + esc(t('Não separar')) + '</b> ' + esc(t('só para praticar com velocidade, tom, acordes e trecho repetido')) + '</span></label></fieldset>'
      + '<label class="btn go tt-grande ts-escolhe">' + ic('subir') + '<span>' + esc(t('Escolher música')) + '</span><input type="file" id="ts-arq" accept="audio/*,video/mp4,.mp3,.wav,.m4a,.flac,.ogg,.aac" hidden></label>'
      + '<p class="muted">' + esc(t('MP3, WAV, M4A, FLAC ou OGG, com até 12 minutos.')) + '</p>'
      + '<p class="muted ts-aviso-ap">' + esc(t('A separação é feita pelo seu aparelho. No computador leva um ou dois minutos; no celular demora mais e pede boa memória.')) + '</p>'
      + '<p class="tt-erro" id="ts-erro" role="alert" hidden></p></div>'
      + '<div class="st-bib-cab"><h3 class="st-h3">' + esc(t('Sua biblioteca')) + '</h3><div class="st-chips-g" id="st-filtro" role="radiogroup" aria-label="' + esc(t('Filtrar projetos')) + '" hidden></div></div><ul class="st-lista st-bib" id="ts-lista"><li class="tt-vazio">' + esc(t('Carregando...')) + '</li></ul>'
      + '<p class="muted ts-direitos">' + esc(t('Use músicas suas ou que você tem o direito de usar. As faixas separadas são para o seu estudo: não publique nem venda faixas de músicas que não são suas.')) + ' <a href="/assets/estudio/LICENCAS.txt" target="_blank" rel="noopener">' + esc(t('Créditos e licenças')) + '</a></p></div>';
    $('#ts-arq').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; if (f) importa(f); });
    $('#st-heroi').addEventListener('submit', function (ev) {
      ev.preventDefault(); var x = $('#in-ia').value.trim(); if (!x) { $('#in-ia').focus(); return; }
      guardaPref('criar', Object.assign(lePref('criar', {}) || {}, { modo: 'simples', pedido: x, instrumental: /instrumental|sem voz|without vocals|sin voz/i.test(x) })); autoCria = true; location.hash = 'criar';
    });
    $('#in-ia').addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); $('#st-heroi').requestSubmit(); } });
    raiz.querySelector('.st-casa').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-e]'), a = b && b.getAttribute('data-e');
      if (a === 'ideia') { $('#in-ia').value = t(IDEIAS[+b.getAttribute('data-i')][1]); $('#in-ia').focus(); }
      else if (a === 'ir-separar') { var s = $('#st-separar'); s.hidden = !s.hidden; if (!s.hidden) s.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      else if (a === 'ir-gravar') { var p = novoProj({ nome: t('Gravação'), origem: 'gravada', bpm: 90, metro: true }); guardaProj(p).then(function () { location.hash = 'p/' + p.id; }); }
    });
    migra().then(projetos).then(function (l) {
      var ul = $('#ts-lista'); if (!ul) return;
      var ICO = { separada: 'separar', criada: 'criar', gravada: 'mic', vazia: 'pasta' }, NOME_O = { separada: 'Separadas', criada: 'Criadas', gravada: 'Gravações' };
      var grupo = function (p) { return p.ia ? 'criada' : p.origem; }, tipos = Object.keys(NOME_O).filter(function (k) { return l.some(function (p) { return grupo(p) === k; }); });
      ul.innerHTML = l.map(function (p) {
        var n = p.faixas.length, d = p.dur || 0;
        p.faixas.forEach(function (f) { (f.clipes || []).forEach(function (c) { d = Math.max(d, f.tipo === 'audio' ? c.ini + c.dur : (p.grade || 0) + (c.ini + c.dur) * 60 / p.bpm); }); });
        return '<li data-g="' + esc(grupo(p)) + '"><a class="st-item" href="#p/' + esc(p.id) + '"><span class="st-item-capa">' + P.capa(p.id, p.estilo || p.origem) + '<span class="st-item-ic">' + ic(p.ia ? 'ia' : ICO[p.origem] || 'pasta') + '</span><span class="st-item-d">' + esc(tempo(d)) + '</span></span><span class="st-item-t">' + esc(p.nome) + '</span><span class="st-item-a">'
          + (p.estilo && C.ESTILOS[p.estilo] ? esc(t(C.ESTILOS[p.estilo].nome)) + ' · ' : '') + (p.tom ? esc(tomNome(p.tom, p.transp || 0)) + (p.transp ? ' (' + sinal(p.transp) + ')' : '') + ' · ' : '') + (p.bpm && p.origem !== 'gravada' ? Math.round(p.bpm * (p.vel || 1)) + ' BPM' + (p.vel && p.vel !== 1 ? ' (' + Math.round(p.vel * 100) + '%)' : '') + ' · ' : '') + esc(n === 1 ? t('1 faixa') : n + ' ' + t('faixas')) + '</span></a></li>';
      }).join('') || '<li class="tt-vazio">' + esc(t('Nenhum projeto ainda. Comece por uma das opções acima.')) + '</li>';
      var fl = $('#st-filtro'); if (fl && tipos.length > 1 && l.length > 3) {
        fl.hidden = false; fl.innerHTML = [['', 'Tudo']].concat(tipos.map(function (k) { return [k, NOME_O[k]]; })).map(function (x, i) { return '<button type="button" class="st-chip" role="radio" data-g="' + x[0] + '" aria-checked="' + !i + '">' + esc(t(x[1])) + '</button>'; }).join('');
        fl.addEventListener('click', function (ev) { var b = ev.target.closest('[data-g]'); if (!b) return; var g = b.getAttribute('data-g'); Array.prototype.forEach.call(fl.children, function (x) { x.setAttribute('aria-checked', String(x === b)); }); $$('#ts-lista>li').forEach(function (li) { li.hidden = !!g && li.getAttribute('data-g') !== g; }); });
      }
    }).catch(function () { var ul = $('#ts-lista'); if (ul) ul.innerHTML = '<li class="tt-vazio">' + esc(t('Este navegador não deixa guardar as músicas no aparelho. Elas ficam só até fechar a página.')) + '</li>'; });
  }
  function erroInicio(msg) { var e = $('#ts-erro'); if (e) { e.textContent = msg; e.hidden = false; } var b = $('.ts-escolhe span'); if (b) b.textContent = t('Escolher música'); }
  /** Lê um arquivo de áudio: 44,1 kHz estéreo em Int16. */
  function leArquivo(arq) {
    A.contexto();
    return arq.arrayBuffer().then(function (ab) { return new Promise(function (ok, erro) { A.contexto().decodeAudioData(ab, ok, erro); }); }).then(function (b) {
      if (b.duration > 12 * 60 + 5) throw new Error('longa');
      if (b.duration < 1) throw new Error('curta');
      var n = Math.round(b.duration * A.TAXA), off = new OfflineAudioContext(2, n, A.TAXA), s = off.createBufferSource();
      s.buffer = b; s.connect(off.destination); s.start();
      return off.startRendering();
    }).then(function (b) { return { e: paraInt16(b.getChannelData(0)), d: paraInt16(b.numberOfChannels > 1 ? b.getChannelData(1) : b.getChannelData(0)), dur: b.length / A.TAXA }; });
  }
  function erroArquivo(er) { return er && er.message === 'longa' ? t('Esta música passa de 12 minutos. Escolha uma mais curta.') : er && er.message === 'curta' ? t('Este áudio é curto demais.') : t('Não consegui ler este arquivo. Tente em MP3, WAV ou M4A.'); }
  function importa(arq) {
    var r = raiz.querySelector('input[name="ts-oque"]:checked'), quais = r && r.value ? r.value.split(',') : [];
    $('#ts-erro').hidden = true; $('.ts-escolhe span').textContent = t('Lendo a música...');
    leArquivo(arq).then(function (a) {
      var p = novoProj({ nome: arq.name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').slice(0, 120) || t('Música'), origem: 'separada', dur: a.dur });
      p.faixas = [faixaAudio('mix', p.id + ':mix', a.dur)];
      p.separacao = quais.length ? { pronto: false, pedido: quais } : null;
      return guardaAudio(p.id + ':mix', a.e, a.d).catch(function () {}).then(function () { return guardaProj(p); }).then(function () {
        pendente = { id: p.id, e: a.e, d: a.d, quais: quais };
        location.hash = 'p/' + p.id;
      });
    }).catch(function (er) { erroInicio(erroArquivo(er)); });
  }
  var pendente = null;

  // ---------- criar (no jeito do Suno: descreva e pronto; ou letra, estilo e voz do seu jeito) ----------
  var IDEIAS = [['Samba de domingo', 'Um samba alegre sobre domingo na praia com os amigos, com refrão fácil de cantar'], ['Rock de estrada', 'Um rock animado sobre pegar a estrada de noite, com guitarra forte'], ['Bossa na chuva', 'Uma bossa nova calma sobre a chuva em Lisboa, com violão e voz suave'], ['Lo-fi para estudar', 'Um lo-fi calmo e instrumental para estudar'], ['Balada de saudade', 'Uma balada triste de piano sobre saudade de casa']];
  var ETIQUETAS = ['violão', 'piano', 'guitarra com drive', 'sanfona', 'percussão', 'coro no refrão', 'acústico', 'anos 80', 'dançante', 'intimista'];
  var CR = null, autoCria = false;
  function telaCriar() {
    sai(); document.documentElement.classList.add('ts-aberto');
    CR = Object.assign({ modo: 'simples', pedido: '', letra: '', estilos: '', voz: '', instrumental: false, seg: 0, estilo: 'pop', clima: 'alegre', tom: '', bpm: 0, tamanho: 'media', partes: { bateria: true, baixo: true, acordes: true, pad: true, melodia: true } }, lePref('criar', {}));
    var IA = CFG.logado && CFG.iaLigada && CFG.est, VOZ = IA && CFG.musicaLigada, sons = VOZ ? ['voz', 'inst', 'local'] : IA ? ['inst', 'local'] : ['local'];
    if (sons.indexOf(CR.som) < 0) CR.som = sons[0];
    var est = Object.keys(C.ESTILOS), CORES_E = ['#4DA3FF', '#FF5A5F', '#FF9F1C', '#00C2A8', '#FFD23F', '#9B8CFF', '#FF7AC6'], tons = ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Dm', 'Bm', 'Gm', 'Cm', 'F#m'];
    function chips(nome, lista, atual) { return '<div class="st-chips-g" role="radiogroup">' + lista.map(function (x) { return '<button type="button" class="st-chip" role="radio" data-c="' + nome + '" data-v="' + esc(x[0]) + '" aria-checked="' + (String(atual) === String(x[0])) + '"' + (x[2] ? ' style="--cor:' + x[2] + '"' : '') + '>' + (x[2] ? '<i></i>' : '') + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
    var inst = function (papel, lista) { return '<select data-inst="' + papel + '" aria-label="' + esc(t('Instrumento')) + '"><option value="">' + esc(t('Do estilo')) + '</option>' + lista.map(function (i) { return '<option value="' + i + '"' + (CR.partes[papel] === i ? ' selected' : '') + '>' + esc(t(S.INST[i].nome)) + '</option>'; }).join('') + '</select>'; };
    var som = function (v, nome, sub, extra) { return '<label class="tt-check"><input type="radio" name="cr-som" value="' + v + '"' + (CR.som === v ? ' checked' : '') + '> <span><b>' + esc(t(nome)) + '</b> ' + sub + (extra || '') + '</span></label>'; };
    var teto = CFG.musicaSeg || 60;
    raiz.innerHTML = '<div class="st st-criar" data-modo="' + esc(CR.modo) + '"><p class="st-volta"><a href="#">' + ic('voltar') + '<span>' + esc(t('Estúdio')) + '</span></a></p>'
      + '<h2 class="st-titulo">' + ic('criar') + esc(t('Criar uma música')) + '</h2>'
      + '<div class="st-vistas st-modos" role="tablist"><button type="button" role="tab" data-modo="simples" aria-selected="' + (CR.modo !== 'completo') + '"><span>' + esc(t('Simples')) + '</span></button><button type="button" role="tab" data-modo="completo" aria-selected="' + (CR.modo === 'completo') + '"><span>' + esc(t('Completo')) + '</span></button></div>'
      + '<section class="st-cartao"><h3><label for="cr-ia">' + esc(t('Descreva a música')) + '</label></h3><textarea id="cr-ia" rows="3" maxlength="500" placeholder="' + esc(t('Ex.: uma bossa nova calma sobre a chuva em Lisboa, com refrão fácil de cantar')) + '">' + esc(CR.pedido) + '</textarea>'
      + '<label class="tt-check"><input type="checkbox" id="cr-instr"' + (CR.instrumental ? ' checked' : '') + '> <span><b>' + esc(t('Instrumental')) + '</b> ' + esc(t('sem voz e sem letra')) + '</span></label></section>'
      + '<section class="st-cartao st-so-comp" id="cr-letra-c"><h3><label for="cr-letra">' + esc(t('Letra')) + '</label></h3><textarea id="cr-letra" rows="8" maxlength="3000" placeholder="' + esc(t('[Verso]\nEscreva a sua letra aqui\n\n[Refrão]\nou deixe em branco para a IA escrever')) + '">' + esc(CR.letra) + '</textarea>'
      + '<div class="st-chips-g">' + ['Verso', 'Refrão', 'Ponte'].map(function (x) { return '<button type="button" class="st-chip" data-e="tag" data-v="' + esc(t(x)) + '">[' + esc(t(x)) + ']</button>'; }).join('') + (IA ? '<button type="button" class="st-chip st-chip-ia" data-e="ia-letra">' + ic('ia') + '<span>' + esc(t('Escrever com IA')) + '</span></button>' : '') + '</div></section>'
      + '<section class="st-cartao"><h3>' + esc(t('Estilo')) + '</h3>' + chips('estilo', est.map(function (k, i) { return [k, t(C.ESTILOS[k].nome), CORES_E[i % CORES_E.length]]; }), CR.estilo)
      + '<div class="st-so-comp st-etq"><input type="text" id="cr-estilos" maxlength="200" value="' + esc(CR.estilos) + '" aria-label="' + esc(t('Detalhes do som')) + '" placeholder="' + esc(t('Detalhes do som: instrumentos, época, jeito de cantar')) + '"><div class="st-chips-g">' + ETIQUETAS.map(function (x) { return '<button type="button" class="st-chip st-chip-p" data-e="etq" data-v="' + esc(t(x)) + '">+ ' + esc(t(x)) + '</button>'; }).join('') + '</div></div></section>'
      + '<section class="st-cartao"><h3>' + esc(t('Clima')) + '</h3>' + chips('clima', [['alegre', t('Alegre')], ['animado', t('Animado')], ['calmo', t('Calmo')], ['triste', t('Triste')]], CR.clima) + '</section>'
      + (VOZ ? '<section class="st-cartao st-so-comp" id="cr-voz-c"><h3>' + esc(t('Voz')) + '</h3>' + chips('voz', [['', t('A IA escolhe')], ['feminina', t('Feminina')], ['masculina', t('Masculina')], ['dueto', t('Dueto')]], CR.voz)
        + '<label class="st-sl2"><span>' + esc(t('Duração')) + '</span><input type="range" id="cr-seg" min="20" max="' + teto + '" step="5" value="' + (CR.seg || teto) + '"><output>' + (CR.seg || teto) + ' s</output></label></section>' : '')
      + '<section class="st-cartao"><fieldset class="st-ia-som"><legend>' + esc(t('Como a música vai soar')) + '</legend>'
      + (VOZ ? som('voz', 'Com voz cantada e som de estúdio', esc(t('Banda e voz de verdade, com até {s} segundos. Depois o estúdio separa as faixas para você editar.').replace('{s}', teto)), ' <em class="st-ia-dia">' + esc(mais().musicaMes ? t('{n} por mês').replace('{n}', mais().musicaMes) : t('{n} por dia').replace('{n}', CFG.musicaDia || 2)) + '</em>') : '')
      + (IA ? som('inst', 'IA com os instrumentos do estúdio', esc(t('A IA escreve letra e harmonia. Dá para mudar cada nota.'))) : '')
      + som('local', 'Na hora, sem IA', esc(t('O estúdio compõe no seu aparelho, em um segundo. Não gasta pergunta.'))) + '</fieldset>'
      + (IA ? '<p class="muted st-ia-nota">' + esc(VOZ ? t('Cada música criada com IA conta como uma pergunta da Sofia no seu limite do dia. Com voz, a música é gravada pelo ElevenLabs e também conta nas músicas com voz do dia. A letra é original, feita para você.') : t('Cada música criada com IA conta como uma pergunta da Sofia no seu limite do dia. A letra é original, feita para você.')) + '</p>'
        : !CFG.logado && CFG.iaLigada ? '<p class="muted st-ia-nota">' + esc(t('Com a conta grátis, a IA também escreve a letra e a harmonia para você.')) + ' <a href="' + esc(CFG.entrar || '/') + '">' + esc(t('Entrar')) + '</a></p>' : '') + '</section>'
      + '<details class="st-cartao st-mais-op"' + (CR.modo === 'completo' ? '' : '') + '><summary>' + ic('botao') + '<span>' + esc(t('Tom, andamento e instrumentos')) + '</span></summary><div class="st-3"><label><span>' + esc(t('Tom')) + '</span><select id="cr-tom"><option value="">' + esc(t('Automático')) + '</option>' + tons.map(function (x) { return '<option' + (CR.tom === x ? ' selected' : '') + ' translate="no">' + x + '</option>'; }).join('') + '</select></label>'
      + '<label><span>' + esc(t('Andamento (BPM)')) + '</span><input type="number" id="cr-bpm" min="40" max="220" placeholder="' + esc(t('Automático')) + '" value="' + (CR.bpm || '') + '"></label>'
      + '<label><span>' + esc(t('Tamanho')) + '</span><select id="cr-tam"><option value="curta"' + (CR.tamanho === 'curta' ? ' selected' : '') + '>' + esc(t('Curta (1 min)')) + '</option><option value="media"' + (CR.tamanho === 'media' ? ' selected' : '') + '>' + esc(t('Média (2 min)')) + '</option><option value="longa"' + (CR.tamanho === 'longa' ? ' selected' : '') + '>' + esc(t('Completa (3 min)')) + '</option></select></label></div>'
      + '<div class="st-partes">'
      + ['bateria', 'baixo', 'acordes', 'pad', 'melodia'].map(function (p) {
        var lista = { acordes: ['piano', 'epiano', 'violao', 'guitarra', 'drive', 'orgao', 'sanfona'], melodia: ['synth', 'flauta', 'piano', 'epiano', 'guitarra', 'sanfona', 'sinos', 'cordas'], pad: ['pad', 'cordas', 'orgao'], baixo: ['baixo', 'baixosynth'] }[p];
        return '<div class="st-parte" style="--cor:' + CORES[p] + '"><label class="tt-check"><input type="checkbox" data-parte="' + p + '"' + (CR.partes[p] !== false ? ' checked' : '') + '> ' + ic(p === 'bateria' ? 'bateria' : p === 'baixo' ? 'baixo' : p === 'acordes' ? 'piano' : p === 'pad' ? 'pad' : 'synth') + '<span>' + esc(t(NOMES_PAPEL[p])) + '</span></label>' + (lista ? inst(p, lista) : '') + '</div>';
      }).join('') + '</div></details>'
      + '<div class="st-gerar-c"><p class="tt-erro" id="cr-erro" role="alert" hidden></p><button type="button" class="btn go tt-grande st-gerar" data-e="gerar">' + ic('ia') + '<span>' + esc(t('Criar música')) + '</span></button></div></div>';
    var cx = raiz.querySelector('.st-criar');
    cx.addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-c]'), md = ev.target.closest('.st-modos [data-modo]');
      if (md) { CR.modo = md.getAttribute('data-modo'); cx.setAttribute('data-modo', CR.modo); $$('.st-modos button').forEach(function (b) { b.setAttribute('aria-selected', String(b === md)); }); guardaPref('criar', CR); return; }
      if (c) { CR[c.getAttribute('data-c')] = c.getAttribute('data-v'); if (c.getAttribute('data-c') === 'estilo') CR.tocou = 1; $$('[data-c="' + c.getAttribute('data-c') + '"]').forEach(function (b) { b.setAttribute('aria-checked', String(b === c)); }); guardaPref('criar', CR); return; }
      var b = ev.target.closest('[data-e]'), a = b && b.getAttribute('data-e'), v = b && b.getAttribute('data-v'), e;
      if (a === 'gerar') criaTudo(b);
      else if (a === 'tag') { e = $('#cr-letra'); e.value = e.value.replace(/\s+$/, '') + (e.value.trim() ? '\n\n' : '') + '[' + v + ']\n'; e.focus(); leCriar(); }
      else if (a === 'etq') { e = $('#cr-estilos'); if (e.value.toLowerCase().indexOf(v.toLowerCase()) < 0) e.value = (e.value.trim() ? e.value.trim().replace(/,$/, '') + ', ' : '') + v; leCriar(); }
      else if (a === 'ia-letra') escreveLetra(b);
    });
    cx.addEventListener('input', function (ev) { if (ev.target.id === 'cr-seg') ev.target.parentNode.querySelector('output').textContent = ev.target.value + ' s'; });
    cx.addEventListener('change', function (ev) { leCriar(); if (ev.target.matches('[data-inst]') && ev.target.value) { var p = ev.target.getAttribute('data-inst'), ch = raiz.querySelector('[data-parte="' + p + '"]'); if (ch) ch.checked = true; leCriar(); } });
    if (autoCria) { autoCria = false; criaTudo($('.st-gerar')); }
  }
  function leCriar() {
    CR.tom = $('#cr-tom').value; CR.bpm = Math.round(+$('#cr-bpm').value) || 0; CR.tamanho = $('#cr-tam').value; CR.pedido = $('#cr-ia').value.trim(); CR.letra = $('#cr-letra').value; CR.estilos = $('#cr-estilos').value.trim(); CR.instrumental = $('#cr-instr').checked;
    var sg = $('#cr-seg'), sm = raiz.querySelector('input[name="cr-som"]:checked'); if (sg) CR.seg = +sg.value; if (sm) CR.som = sm.value;
    $$('[data-parte]').forEach(function (x) { var p = x.getAttribute('data-parte'), s = raiz.querySelector('[data-inst="' + p + '"]'); CR.partes[p] = x.checked ? (s && s.value ? s.value : true) : false; });
    guardaPref('criar', CR);
  }
  function erroCriar(m) { var er = $('#cr-erro'); if (!er) { aviso(m); return; } er.textContent = m; er.hidden = !m; if (m) er.scrollIntoView({ block: 'nearest' }); }
  function rotGerar(b, txt, trava) { if (!b || !b.isConnected) return; b.disabled = !!trava; b.classList.toggle('st-espera', !!trava); b.querySelector('span').textContent = txt; }
  function criaTudo(b) {
    leCriar(); erroCriar('');
    var comp = CR.modo === 'completo', letra = comp && !CR.instrumental ? CR.letra.trim() : '';
    if (CR.som !== 'local') { criaIA(b, letra); return; }
    rotGerar(b, t('Criando...'), true);
    setTimeout(function () {
      var o = P.entende(CR.pedido + ' ' + (comp ? CR.estilos : '')), secoes = letra ? secoesDaLetra(letra) : null;      // o que estiver escrito na descrição vale mais do que os botões
      geraProjeto({ estilo: o.estilo || CR.estilo, clima: o.clima || CR.clima, tom: CR.tom || null, bpm: CR.bpm || o.bpm || null, tamanho: CR.pedido && o.tamanho !== 'media' ? o.tamanho : CR.tamanho, partes: CR.partes, secoes: secoes }, letra ? letra.replace(/\[[^\]]*\]/g, '').trim().split('\n')[0].slice(0, 60) : null).catch(function () { rotGerar(b, t('Criar música'), false); });
    }, 30);
  }
  /** Letra escrita pela pessoa vira partes: cada estrofe é um verso ou refrão de 8 compassos; estrofe repetida ou marcada é refrão. */
  function secoesDaLetra(txt) {
    var out = [{ tipo: 'i', compassos: 4 }], rot = '', at = [], conta = {}, nv = 0;
    txt.split(/\n\s*\n/).forEach(function (e) { var k = e.replace(/\[[^\]]*\]/g, '').trim().toLowerCase(); conta[k] = (conta[k] || 0) + 1; });
    function fecha() {
      if (!at.length) return;
      var k = at.join('\n').toLowerCase(), r = limpa(rot), tipo = /refr|coro|chorus|estrib/.test(r) || conta[k] > 1 ? 'r' : /ponte|bridge|puente/.test(r) ? 'p' : 'v';
      for (var i = 0; i < at.length; i += 8) { var ls = at.slice(i, i + 8); out.push({ tipo: tipo, nome: C.NOME_SECAO[tipo] + (tipo === 'v' && ++nv > 1 ? ' ' + nv : ''), compassos: ls.length <= 2 ? 4 : 8, letra: ls }); }
      at = [];
    }
    function limpa(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    txt.split('\n').forEach(function (l) { l = l.trim(); var m = /^[\[(]([^\])]{1,30})[\])]$/.exec(l); if (m) { fecha(); rot = m[1]; } else if (!l) { fecha(); rot = ''; } else at.push(l.replace(/[\[\]{}]/g, '').slice(0, 90)); });
    fecha(); out = out.slice(0, 13); out.push({ tipo: 'f', compassos: 4 });
    return out;
  }
  function geraProjeto(op, titulo) {
    var g = C.gera(op), nome = titulo || (t(C.ESTILOS[g.estilo].nome) + ' ' + t('em') + ' ' + g.tom);
    var p = novoProj({ nome: nome, origem: 'criada', bpm: g.bpm, tom: g.tom, estilo: g.estilo, modo: g.modo, semente: g.semente, secoes: g.secoes, swing8: g.swing8, swing16: g.swing16 });
    p.faixas = g.faixas.map(faixaInst);
    p.ver = { acordes: true, letra: g.secoes.some(function (s) { return s.letra && s.letra.length; }) };
    return guardaProj(p).then(function () { location.hash = 'p/' + p.id; });
  }
  function manda(url, o) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'csrf=' + encodeURIComponent(CFG.csrf || '') + Object.keys(o).map(function (k) { return '&' + k + '=' + encodeURIComponent(o[k] == null ? '' : o[k]); }).join('') });
  }
  function mandaJson(url, o, erro) {
    return manda(url, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status !== 200 || j.erro) throw new Error(j.erro || t(erro)); return j; }); }, function () { throw new Error(t('Sem internet agora. Tente de novo daqui a pouco.')); });
  }
  function escreveLetra(b) {
    leCriar();
    if ((CR.pedido + CR.estilos).length < 8) { erroCriar(t('Descreva a música com um pouco mais de detalhe.')); $('#cr-ia').focus(); return; }
    erroCriar(''); rotGerar(b, t('Escrevendo...'), true);
    mandaJson(CFG.est.compor, { modo: 'letra', pedido: CR.pedido, estilos: CR.estilos, estilo: CR.estilo, clima: CR.clima }, 'Não consegui criar agora. Tente de novo daqui a pouco.')
      .then(function (j) { var e = $('#cr-letra'); if (!e) return; e.value = j.letra; leCriar(); aviso(t('Letra pronta. Mude o que quiser. Restam hoje:') + ' ' + j.restam); })
      .catch(function (e) { erroCriar(e.message); }).then(function () { rotGerar(b, t('Escrever com IA'), false); });
  }
  function criaIA(b, letra) {
    var comp = CR.modo === 'completo';
    if ((CR.pedido + letra + (comp ? CR.estilos : '')).length < 8) { erroCriar(t('Descreva a música com um pouco mais de detalhe.')); $('#cr-ia').focus(); return; }
    rotGerar(b, t(letra ? 'Criando a harmonia... (até 30 segundos)' : 'Escrevendo a letra e a harmonia... (até 30 segundos)'), true);
    mandaJson(CFG.est.compor, { pedido: CR.pedido, letra: letra, estilos: comp ? CR.estilos : '', voz: comp ? CR.voz : '', instrumental: CR.instrumental ? 1 : '', estilo: CR.estilo, clima: CR.clima, seg: comp ? CR.seg : 0 }, 'Não consegui criar agora. Tente de novo daqui a pouco.').then(function (j) {
      var spec = j.musica ? C.deIA(j.musica) : null; if (!spec) throw new Error(t('Não consegui criar agora. Tente de novo daqui a pouco.'));
      var instrumentos = function (msg) { if (msg) aviso(msg); else if (typeof j.restam === 'number') aviso(t('Criada com IA. Restam hoje:') + ' ' + j.restam); return geraProjeto({ estilo: spec.estilo, tom: CR.tom || spec.tom, bpm: CR.bpm || spec.bpm, secoes: spec.secoes, titulo: spec.titulo, clima: CR.clima, partes: CR.partes }, spec.titulo || null); };
      if (CR.som !== 'voz' || !j.pacote) return instrumentos();
      if (j.musicaRestam === 0) return instrumentos(mais().musicaMes ? t('As músicas com voz deste mês já foram. Criei com os instrumentos do estúdio.') : t('Hoje já foram as músicas com voz. Criei com os instrumentos do estúdio.'));
      return comVoz(CFG.musica, { pacote: j.pacote, assina: j.assina }, { titulo: spec.titulo, estilo: spec.estilo, tom: spec.tom, bpm: spec.bpm, pacote: j.pacote, assina: j.assina }, function (x) { rotGerar(b, x, true); })
        .catch(function (e) { return instrumentos((e.message || t('Não consegui criar a música com voz agora.')) + ' ' + t('Criei com os instrumentos do estúdio.')); });
    }).catch(function (e) { erroCriar(e.message || t('Não consegui criar agora. Tente de novo daqui a pouco.')); rotGerar(b, t('Criar música'), false); });
  }

  /** Pede ao servidor a música cantada (ElevenLabs), cria um projeto de áudio com letra e partes no tempo e já separa as faixas.
      rec: {titulo, estilo, tom, bpm, pacote, assina}, a "receita" que fica no projeto para pedir outra versão, estender ou refazer uma parte. */
  function comVoz(url, corpo, rec, conta) {
    conta(t('Gravando a música com voz... (até 2 minutos)'));
    var partes = [], restam = null, titulo = rec.titulo || t('Música com IA');
    rec = JSON.parse(JSON.stringify(rec));
    return manda(url, corpo).then(function (r) {
      if (r.status === 200 && /audio/.test(r.headers.get('Content-Type') || '')) {
        try { partes = JSON.parse(decodeURIComponent(escape(atob(r.headers.get('X-Tocastudio-Partes') || '')))) || []; } catch (e) { partes = []; }
        restam = r.headers.get('X-Tocastudio-Restam'); rec.recibo = r.headers.get('X-Tocastudio-Recibo') || ''; rec.partes = partes;
        if (r.headers.get('X-Tocastudio-Pacote')) { rec.pacote = r.headers.get('X-Tocastudio-Pacote'); rec.assina = r.headers.get('X-Tocastudio-Assina'); }
        return r.blob();
      }
      return r.json().catch(function () { return {}; }).then(function (x) { throw new Error(x.erro || t('Não consegui criar a música com voz agora.')); });
    }).then(function (blob) {
      conta(t('Lendo a música...'));
      return leArquivo(new File([blob], 'musica.mp3', { type: 'audio/mpeg' }));
    }).then(function (a) {
      var quais = ['voz', 'bateria', 'baixo'], p = novoProj({ nome: titulo.slice(0, 120), origem: 'separada', ia: true, dur: a.dur, estilo: rec.estilo, receita: rec });
      p.faixas = [faixaAudio('mix', p.id + ':mix', a.dur)];
      p.separacao = { pronto: false, pedido: quais };
      var TIPO = { Intro: 'i', Verse: 'v', Chorus: 'r', Bridge: 'p', Outro: 'f' }, tot = partes.reduce(function (s, x) { return s + (x.ms || 0); }, 0), k = tot ? a.dur / tot : 0, pos = 0, n = {}, soma = {};
      partes.forEach(function (x) { soma[x.nome] = (soma[x.nome] || 0) + 1; });
      p.partes = []; p.letraT = [];
      partes.forEach(function (x) {                    // partes e letra já nascem no tempo (a letra é aproximada; "Tirar a letra com IA" acerta palavra por palavra)
        var fim = pos + x.ms * k, tp = TIPO[x.nome] || 'v'; n[x.nome] = (n[x.nome] || 0) + 1;
        p.partes.push({ tipo: tp, nome: P.NOMES[tp], num: soma[x.nome] > 1 && tp !== 'r' ? n[x.nome] : undefined, a: pos, b: fim });
        if (x.voz && x.letra && x.letra.length) p.letraT = p.letraT.concat(P.reparte(x.letra, pos + 0.4, fim));
        pos = fim;
      });
      if (!p.partes.length) delete p.partes; else p.partesFixas = true;
      if (p.letraT.length) { p.letraFonte = 'plano'; p.ver = { acordes: true, letra: true }; } else delete p.letraT;
      return guardaAudio(p.id + ':mix', a.e, a.d).catch(function () {}).then(function () { return guardaProj(p); }).then(function () {
        if (restam !== null) aviso(t(mais().musicaMes ? 'Música com voz pronta. Restam neste mês:' : 'Música com voz pronta. Restam hoje:') + ' ' + restam);
        pendente = { id: p.id, e: a.e, d: a.d, quais: quais };
        location.hash = 'p/' + p.id;
      });
    });
  }
  // =====================================================================
  // projeto aberto
  // =====================================================================
  function abre(id) {
    var novo = pendente && pendente.id === id ? pendente : null; pendente = null;
    if (novo && ocupado && W) { W.terminate(); W = null; ocupado = null; filaAnalise = []; }      // música nova passa na frente; a outra separa quando a pessoa pedir
    sai();
    loja('projetos', 'readonly', function (s) { return s.get(id); }).then(function (p) {
      if (!p) { location.hash = ''; return; }
      PJ = p; PJ.laco = PJ.laco || { a: 0, b: 0, on: false }; PJ.ver = PJ.ver || { acordes: true, letra: false };
      if (PJ.transp == null) PJ.transp = PJ.pratica && PJ.pratica.tom ? Math.max(-6, Math.min(6, Math.round(PJ.pratica.tom))) : 0;   // projetos da v20
      if (PJ.vel == null) PJ.vel = PJ.pratica && PJ.pratica.vel ? Math.max(0.5, Math.min(1.5, PJ.pratica.vel)) : 1;               // projetos da v20 e v21
      A.define({ vel: PJ.vel, tom: PJ.transp });     // já pinta a tela no tom e na velocidade guardados
      UI.sel = null; UI.conversa = []; UI.sinc = null; UI.treino = null; UI.vista = PJ.vista || (PJ.origem === 'separada' ? 'palco' : 'faixas'); UI.pps = PJ.pps || 0;
      tela();
      var chaves = []; PJ.faixas.forEach(function (f) { (f.clipes || []).forEach(function (c) { if (c.audio && chaves.indexOf(c.audio) < 0) chaves.push(c.audio); }); });
      if (novo) poeAudio(id + ':mix', novo.e, novo.d);
      return Promise.all(chaves.map(carregaAudio)).then(function () { return A.carrega(); }).then(function () {
        if (!PJ || PJ.id !== id) return;
        A.define({ vel: PJ.vel, tom: PJ.transp, laco: PJ.laco, metro: !!PJ.metro });
        A.atualiza(PJ, AUD); if (!PJ.partes && PJ.analise) achaPartes(); pintaTudo();
        if (novo) { analisa(somaMono([novo.e, novo.d]), 'mix'); if (novo.quais.length) separa(novo.quais); }
        else if (PJ.origem === 'separada' && !PJ.analise) carregaAudio(id + ':mix').then(function (a) { if (a && PJ && PJ.id === id) analisa(somaMono([a.e, a.d]), 'mix'); });
        anima();
      });
    }).catch(function (e) { if (window.console) console.error('tocastudio:', e); location.hash = ''; });
  }
  function tela() {
    document.documentElement.classList.add('ts-aberto');
    if (!UI.pps) UI.pps = lim(Math.max((raiz.clientWidth || 360) * 2.2 / durProj(), 72 / compS()), 6, 80);
    raiz.innerHTML = '<div class="st st-proj" id="st-proj">'
      + '<header class="st-topo"><a class="st-bt" href="#" aria-label="' + esc(t('Voltar aos projetos')) + '">' + ic('voltar') + '</a>'
      + '<input class="st-nome" id="st-nome" maxlength="80" value="' + esc(PJ.nome) + '" aria-label="' + esc(t('Nome do projeto')) + '">'
      + '<div class="st-topo-d"><button type="button" class="st-bt st-bt-sofia" data-e="sofia" aria-label="' + esc(t('Pedir para a Sofia')) + '">' + ic('ia') + '<span>Sofia</span></button><button type="button" class="st-bt" data-e="desfaz" aria-label="' + esc(t('Desfazer')) + '">' + ic('desfaz') + '</button><button type="button" class="st-bt" data-e="refaz" aria-label="' + esc(t('Refazer')) + '">' + ic('refaz') + '</button>'
      + '<button type="button" class="st-bt" data-e="exportar" aria-label="' + esc(t('Exportar')) + '">' + ic('baixar') + '</button><button type="button" class="st-bt" data-e="mais" aria-label="' + esc(t('Mais opções')) + '">' + ic('mais') + '</button></div></header>'
      + '<div class="st-chips" id="st-chips"></div><div class="st-prog" id="st-prog" hidden></div>'
      + '<nav class="st-vistas" role="tablist">' + [['palco', 'Tocar'], ['faixas', 'Faixas'], ['mixer', 'Mixer']].map(function (v) { return '<button type="button" role="tab" data-vista="' + v[0] + '" aria-selected="' + (UI.vista === v[0]) + '">' + ic(v[0]) + '<span>' + esc(t(v[1])) + '</span></button>'; }).join('') + '</nav>'
      + '<section class="st-v" id="st-v-faixas"' + (UI.vista === 'faixas' ? '' : ' hidden') + '><div class="st-tl-ferr"><button type="button" class="st-bt" data-e="zoom-" aria-label="' + esc(t('Afastar')) + '">' + ic('zoommenos') + '</button><button type="button" class="st-bt" data-e="zoom+" aria-label="' + esc(t('Aproximar')) + '">' + ic('zoommais') + '</button>'
      + '<button type="button" class="st-bt" data-e="ima" aria-pressed="' + UI.ima + '" aria-label="' + esc(t('Encaixar no tempo')) + '" title="' + esc(t('Encaixar no tempo')) + '">' + ic('ima') + '</button><button type="button" class="st-bt" data-e="seguir" aria-pressed="' + UI.seguir + '" aria-label="' + esc(t('Seguir a música')) + '" title="' + esc(t('Seguir a música')) + '">' + ic('seguir') + '</button>'
      + '<button type="button" class="st-bt st-bt-txt" data-e="add">' + ic('mais1') + '<span>' + esc(t('Faixa')) + '</span></button></div>'
      + '<div class="st-tlw"><div class="st-heads" id="st-heads"></div><div class="st-tl" id="st-tl"><div class="st-tl-in" id="st-tl-in"><div class="st-regua" id="st-regua"></div><div class="st-seclane" id="st-seclane"></div><div class="st-aclane" id="st-aclane"></div><div class="st-lanes" id="st-lanes"></div><div class="st-laco-reg" id="st-laco-reg" hidden></div><div class="st-cabeca" id="st-cabeca"></div></div></div></div>'
      + '<div class="st-clip-ferr" id="st-clip-ferr" hidden></div></section>'
      + '<section class="st-v" id="st-v-palco"' + (UI.vista === 'palco' ? '' : ' hidden') + '></section>'
      + '<section class="st-v" id="st-v-mixer"' + (UI.vista === 'mixer' ? '' : ' hidden') + '></section>'
      + '<footer class="st-transp" id="st-transp"><div class="st-tempo"><b id="st-t">0:00</b><small id="st-bb">1.1</small></div>'
      + '<div class="st-botoes"><button type="button" class="st-bt" data-e="inicio" aria-label="' + esc(t('Voltar ao começo')) + '">' + ic('inicio') + '</button>'
      + '<button type="button" class="st-play" data-e="toca" aria-label="' + esc(t('Tocar')) + '">' + ic('toca') + '</button>'
      + '<button type="button" class="st-bt st-rec" data-e="gravar" aria-label="' + esc(t('Gravar')) + '">' + ic('gravar') + '</button>'
      + '<button type="button" class="st-bt" data-e="laco" aria-pressed="' + !!PJ.laco.on + '" aria-label="' + esc(t('Repetir o trecho')) + '">' + ic('laco') + '</button>'
      + '<button type="button" class="st-bt" data-e="metro" aria-pressed="' + !!PJ.metro + '" aria-label="' + esc(t('Metrônomo')) + '">' + ic('metro') + '</button></div>'
      + '<div class="st-med" id="st-med" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'
      + '<button type="button" class="st-pr-bt" data-e="pratica" id="st-pr-bt">' + ic('vel') + '<span id="st-pr-txt">100%</span></button></footer>'
      + '<div class="st-folha-fundo" id="st-fundo" hidden></div><div class="st-folha" id="st-folha" role="dialog" aria-modal="true" hidden></div></div>';
    var P = $('#st-proj');
    P.addEventListener('click', clique);
    P.addEventListener('input', entrada);
    P.addEventListener('change', troca);
    $('#st-nome').addEventListener('change', function () { var v = this.value.trim(); if (v && v !== PJ.nome) { marca(); PJ.nome = v; muda(true); } });
    $('#st-nome').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') this.blur(); });
    ligaTL();
  }
  function pintaTudo() { if (!PJ || !$('#st-proj')) return; pintaChips(); pintaProg(); pintaTL(); if (UI.vista === 'palco') pintaPalco(); if (UI.vista === 'mixer') pintaMixer(); pinta(); pintaDesfaz(); }
  function pintaChips() {
    var e = $('#st-chips'); if (!e || !PJ) return;
    var est = A.estado(), l = [];
    if (PJ.tom || est.tom) l.push('<button type="button" class="st-chip-i' + (est.tom ? ' ativo' : '') + '" data-e="tom-folha" aria-label="' + esc(t('Tom da música')) + '">' + ic('tom') + '<span translate="no">' + esc(PJ.tom ? tomAtual() : t('Tom')) + '</span>' + (est.tom ? '<small translate="no">' + sinal(est.tom) + '</small>' : '') + '</button>');
    if (PJ.bpm && (PJ.origem !== 'separada' || PJ.analise)) l.push('<button type="button" class="st-chip-i' + (est.vel !== 1 ? ' ativo' : '') + '" data-e="bpm">' + ic('metro') + '<span>' + Math.round(PJ.bpm * est.vel) + ' BPM</span>' + (est.vel !== 1 ? '<small>' + Math.round(est.vel * 100) + '%</small>' : '') + '</button>');
    if (PJ.estilo && C.ESTILOS[PJ.estilo]) l.push('<span class="st-chip-i">' + ic('criar') + '<span>' + esc(t(C.ESTILOS[PJ.estilo].nome)) + '</span></span>');
    if (PJ.secoes || PJ.receita) l.push('<button type="button" class="st-chip-i st-chip-ia" data-e="mudar">' + ic('ia') + '<span>' + esc(t('Mudar a música')) + '</span></button>');
    if (PJ.ia) l.push('<span class="st-chip-i">' + ic('mic') + '<span>' + esc(t('Criada com IA, com voz')) + '</span></span>');
    if (PJ.origem === 'separada' && PJ.separacao && PJ.separacao.pronto) l.push('<span class="st-chip-i">' + ic('separar') + '<span>' + esc(t('Separada no aparelho')) + '</span></span>');
    if (PJ.origem === 'separada' && (!PJ.separacao || (!PJ.separacao.pronto && !(ocupado && ocupado.id === PJ.id)))) l.push('<button type="button" class="st-chip-i st-chip-acao" data-e="separa" data-q="voz,bateria,baixo">' + ic('separar') + '<span>' + esc(t('Separar as faixas')) + '</span></button>');
    e.innerHTML = l.join('');
  }
  function pintaProg() {
    var e = $('#st-prog'); if (!e || !PJ) return;
    var aqui = ocupado && ocupado.id === PJ.id, er = PJ.separacao && PJ.separacao.erro;
    if (er && !aqui) { e.hidden = false; e.innerHTML = '<p class="tt-erro">' + esc(er) + '</p>'; return; }
    if (!aqui) { e.hidden = true; e.innerHTML = ''; return; }
    var o = ocupado, txt, falta = o.geral > 0.02 ? o.s / o.geral - o.s : 0, barra = o.fase === 'baixando' ? o.p : o.fase === 'separando' ? o.geral : 0;
    if (o.fase === 'baixando') txt = t('Baixando o separador') + ': ' + Math.round(o.p * 100) + '%. ' + t('Só na primeira vez.');
    else if (o.fase === 'modelo') txt = t('Preparando o separador...');
    else txt = t('Separando as faixas.') + ' ' + (falta > 50 ? t('Faltam uns') + ' ' + Math.ceil(falta / 60) + ' min.' : falta > 0 ? t('Falta menos de 1 minuto.') : '') + ' ' + t('Pode ouvir a música enquanto isso. Deixe esta tela aberta.');
    e.hidden = false;
    e.innerHTML = '<div class="ts-barra"><i style="width:' + Math.round((barra || 0) * 100) + '%"></i></div><p><span id="ts-prog-t">' + esc(txt) + '</span> <button type="button" class="tt-link" data-e="parar">' + esc(t('Parar')) + '</button></p>';
  }

  // ---------- linha do tempo ----------
  function iniS(f, c) { return f.tipo === 'audio' ? c.ini : A.seg(PJ, c.ini); }
  function durS(f, c) { return f.tipo === 'audio' ? c.dur : c.dur * spb(); }
  function fx(s) { return s * UI.pps; }
  function pintaTL() {
    var tl = $('#st-tl-in'); if (!tl || !PJ) return;
    var dur = durProj() + 6, b = compS(), g = PJ.grade || 0, h = '', k, cada = 1;
    tl.style.width = Math.ceil(fx(dur)) + 'px';
    while (fx(b * cada) < 46) cada *= 2;
    for (k = 0; g + k * b < dur; k++) { var x = fx(g + k * b); h += '<i class="st-rg-t' + (k % cada ? ' fino' : '') + '" style="left:' + x.toFixed(1) + 'px"></i>' + (k % cada ? '' : '<span class="st-rg-n" style="left:' + x.toFixed(1) + 'px">' + (k + 1) + '</span>'); }
    $('#st-regua').innerHTML = h;
    var sl = $('#st-seclane'); sl.hidden = !partesLista().length;
    sl.innerHTML = partesLista().map(function (s, i) { return '<button type="button" class="st-sec st-sec-' + s.tipo + '" data-e="secao" data-i="' + i + '" style="left:' + fx(s.a).toFixed(1) + 'px;width:' + fx(s.b - s.a).toFixed(1) + 'px">' + esc(nomeParte(s)) + '</button>'; }).join('');
    var ac = acordesLista() || [];
    $('#st-aclane').innerHTML = ac.map(function (x, i) { return '<button type="button" class="st-ac" data-e="acorde" data-i="' + i + '" style="left:' + fx(x.t).toFixed(1) + 'px;width:' + Math.max(8, fx(x.f - x.t) - 2).toFixed(1) + 'px" translate="no">' + esc(nomeAc(x.a)) + '</button>'; }).join('');
    pintaFaixas(); pintaLaco(); cabeca(true);
  }
  function pintaFaixas() {
    var hd = $('#st-heads'), ln = $('#st-lanes'); if (!hd) return;
    var semSec = !partesLista().length;
    hd.innerHTML = '<div class="st-head-topo' + (semSec ? ' curto' : '') + '"><span>' + esc(t('Compasso')) + '</span>' + (semSec ? '' : '<span>' + esc(t('Partes')) + '</span>') + '<span>' + esc(t('Acordes')) + '</span></div>'
      + PJ.faixas.map(function (f) {
        return '<div class="st-head" data-f="' + f.id + '" style="--cor:' + esc(f.cor) + '"><button type="button" class="st-head-n" data-e="faixa" data-f="' + f.id + '">' + ic(icone(f)) + '<span>' + esc(f.nome) + '</span></button>'
          + '<span class="st-head-b"><button type="button" class="st-ms" data-e="mudo" data-f="' + f.id + '" aria-pressed="' + !!f.mudo + '" aria-label="' + esc(t('Calar') + ' ' + f.nome) + '">M</button><button type="button" class="st-ms" data-e="solo" data-f="' + f.id + '" aria-pressed="' + !!f.solo + '" aria-label="' + esc(t('Ouvir só') + ' ' + f.nome) + '">S</button></span></div>';
      }).join('')
      + '<button type="button" class="st-add" data-e="add">' + ic('mais1') + '<span>' + esc(t('Adicionar faixa')) + '</span></button>';
    raiz.querySelector('.st-tlw').classList.toggle('sem-secoes', semSec);
    ln.innerHTML = PJ.faixas.map(function (f) {
      return '<div class="st-lane" data-f="' + f.id + '" style="--cor:' + esc(f.cor) + '">' + (f.clipes || []).map(function (c) {
        var on = UI.sel && UI.sel.c === c.id, nome = f.tipo === 'audio' ? '' : c.secao != null && PJ.secoes && PJ.secoes[c.secao] ? t(PJ.secoes[c.secao].nome) : '';
        return '<div class="st-clip' + (on ? ' on' : '') + (f.tipo === 'audio' ? ' audio' : '') + '" data-f="' + f.id + '" data-c="' + c.id + '" style="left:' + fx(iniS(f, c)).toFixed(1) + 'px;width:' + Math.max(6, fx(durS(f, c))).toFixed(1) + 'px"><canvas></canvas>' + (nome ? '<span class="st-clip-n">' + esc(nome) + '</span>' : '') + (on ? '<i class="st-borda e" data-borda="e"></i><i class="st-borda d" data-borda="d"></i>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('') + (PJ.faixas.length ? '<div class="st-lane-add"></div>' : '<div class="st-vazio">' + ic('mic') + '<p><b>' + esc(t('Projeto vazio.')) + '</b> ' + esc(t('Toque no botão vermelho para gravar, com contagem e metrônomo, ou em Adicionar faixa para cantarolar, importar áudio ou gerar instrumentos.')) + '</p></div>');
    $$('.st-clip').forEach(function (el) { var f = faixa(el.getAttribute('data-f')), c = clipe(f, el.getAttribute('data-c')); if (f && c) desenhaClipe(el, f, c); });
    var vz = ln.querySelector('.st-vazio'), tl = $('#st-tl'); if (vz && tl && tl.clientWidth) { vz.style.maxWidth = Math.min(520, tl.clientWidth - 8) + 'px'; vz.classList.toggle('col', tl.clientWidth < 360); }
    pintaFerr();
  }
  function faixa(id) { for (var i = 0; i < PJ.faixas.length; i++) if (PJ.faixas[i].id === id) return PJ.faixas[i]; return null; }
  function clipe(f, id) { if (!f) return null; for (var i = 0; i < f.clipes.length; i++) if (f.clipes[i].id === id) return f.clipes[i]; return null; }
  function desenhaClipe(el, f, c) {
    var cv = el.querySelector('canvas'), w = Math.max(6, Math.min(2400, el.clientWidth || fx(durS(f, c)))), h = el.clientHeight || 52, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = f.cor;
    if (f.tipo === 'audio') {
      var p = picos(c.audio); if (!p) return;
      var de = (c.de || 0) * A.TAXA / 256, por = c.dur * A.TAXA / 256 / w, meio = h / 2, ganho = c.ganho == null ? 1 : c.ganho;
      g.globalAlpha = 0.9;
      for (var x = 0; x < w; x++) { var i0 = Math.floor(de + x * por), i1 = Math.max(i0 + 1, Math.floor(de + (x + 1) * por)), m = 0; for (var i = i0; i < i1 && i < p.length; i++) if (p[i] > m) m = p[i]; var a = Math.min(meio - 2, m * ganho * meio * 1.6); if (a > 0.3) g.fillRect(x, meio - a, 1, a * 2); }
    } else {
      var ns = c.notas || [], de2 = c.de || 0, lo = 127, hi = 0;
      ns.forEach(function (n) { if (n.t >= de2 && n.t < de2 + c.dur) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } });
      if (hi < lo) return;
      var faixaN = Math.max(12, hi - lo + 1), alt = Math.max(2, (h - 16) / faixaN), pxT = w / c.dur;
      ns.forEach(function (n) { if (n.t < de2 || n.t >= de2 + c.dur) return; var y = 12 + (hi - n.n) * (h - 16) / faixaN; g.globalAlpha = 0.45 + n.v * 0.55; g.fillRect((n.t - de2) * pxT, y, Math.max(2, Math.min(n.d, de2 + c.dur - n.t) * pxT - 1), Math.max(2, alt - 0.5)); });
    }
  }
  function pintaLaco() { var r = $('#st-laco-reg'); if (!r) return; var l = PJ.laco; r.hidden = !(l.b > l.a + 0.2); r.classList.toggle('on', !!l.on); r.style.left = fx(l.a) + 'px'; r.style.width = Math.max(2, fx(l.b - l.a)) + 'px'; }
  var ultimoScroll = 0;
  function cabeca(forca) {
    var c = $('#st-cabeca'), tl = $('#st-tl'); if (!c || !tl) return;
    var p = A.posicao(), x = fx(p);
    c.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    if (UI.seguir && A.tocando() && !arrasto && Date.now() - ultimoScroll > 600) { var v = tl.scrollLeft, w = tl.clientWidth; if (x > v + w * 0.8 || x < v) tl.scrollLeft = Math.max(0, x - w * 0.3); }
    else if (forca && (x < tl.scrollLeft || x > tl.scrollLeft + tl.clientWidth)) tl.scrollLeft = Math.max(0, x - tl.clientWidth * 0.3);
  }
  function encaixa(f, v, emTempos) {                // posição no tempo (segundos ou tempos)
    if (!UI.ima) return v;
    if (emTempos) { var q = fx(spb()) > 70 ? 0.25 : fx(spb()) > 30 ? 1 : 4; return Math.round(v / q) * q; }
    if (!PJ.bpm) return v; var b = spb(), g = PJ.grade || 0; return g + Math.round((v - g) / b) * b;
  }
  function posDeX(clientX) { var tl = $('#st-tl'), r = tl.getBoundingClientRect(); return Math.max(0, (clientX - r.left + tl.scrollLeft) / UI.pps); }
  var arrasto = null;
  function ligaTL() {
    var tl = $('#st-tl'), dentro = $('#st-tl-in');
    tl.addEventListener('scroll', function () { ultimoScroll = Date.now(); }, { passive: true });
    dentro.addEventListener('pointerdown', function (ev) {
      if (ev.button > 0) return;
      var el = ev.target.closest('.st-clip'), borda = ev.target.getAttribute && ev.target.getAttribute('data-borda');
      if (el) {
        var f = faixa(el.getAttribute('data-f')), c = clipe(f, el.getAttribute('data-c'));
        arrasto = { tipo: borda ? 'apara-' + borda : 'move', f: f, c: c, el: el, x0: ev.clientX, o: { ini: c.ini, dur: c.dur, de: c.de || 0 }, mov: false, sel: UI.sel && UI.sel.c === c.id };
      } else if (ev.target.closest('#st-regua')) arrasto = { tipo: 'regua', x0: ev.clientX, p0: posDeX(ev.clientX), mov: false };
      else if (ev.target.closest('.st-ac, .st-sec')) return;
      else arrasto = { tipo: 'vazio', x0: ev.clientX, y0: ev.clientY, mov: false };
      try { dentro.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    dentro.addEventListener('pointermove', function (ev) {
      var a = arrasto; if (!a) return;
      var dx = ev.clientX - a.x0;
      if (!a.mov) { if (Math.abs(dx) < 7) return; if (a.tipo === 'vazio') { arrasto = null; return; } if ((a.tipo === 'move' || a.tipo.indexOf('apara') === 0) && !a.sel && ev.pointerType !== 'mouse') { arrasto = null; return; } a.mov = true; if (a.f) marca(); }
      ev.preventDefault();
      if (a.tipo === 'regua') { var p = posDeX(ev.clientX), x0 = Math.min(a.p0, p), x1 = Math.max(a.p0, p); PJ.laco = { a: encaixa(null, x0), b: encaixa(null, x1), on: true }; pintaLaco(); return; }
      var f = a.f, c = a.c, au = f.tipo === 'audio', d = au ? dx / UI.pps : dx / UI.pps / spb(), min = au ? 0.1 : 0.25, fonte = au && AUD[c.audio] ? AUD[c.audio].e.length / A.TAXA : 1e9;
      if (a.tipo === 'move') c.ini = Math.max(au ? 0 : -(PJ.grade || 0) / spb(), encaixa(f, a.o.ini + d, !au));
      else if (a.tipo === 'apara-e') { var ni = encaixa(f, a.o.ini + d, !au), dd = ni - a.o.ini; dd = Math.max(-a.o.de, Math.min(a.o.dur - min, dd)); c.ini = a.o.ini + dd; c.de = a.o.de + dd; c.dur = a.o.dur - dd; }
      else if (a.tipo === 'apara-d') { var nf = encaixa(f, a.o.ini + a.o.dur + d, !au); c.dur = Math.max(min, Math.min(au ? fonte - (c.de || 0) : 1e6, nf - a.o.ini)); }
      a.el.style.left = fx(iniS(f, c)) + 'px'; a.el.style.width = Math.max(6, fx(durS(f, c))) + 'px';
    });
    function solta(ev) {
      var a = arrasto; arrasto = null; if (!a) return;
      if (a.mov) { if (a.f) { muda(); pintaFaixas(); } else { muda(true); A.define({ laco: PJ.laco }); pinta(); } return; }
      if (ev.type === 'pointercancel') return;
      if (a.tipo === 'move' || a.tipo.indexOf('apara') === 0) { UI.sel = a.sel ? null : { f: a.f.id, c: a.c.id }; pintaFaixas(); }
      else if (a.tipo === 'regua' || a.tipo === 'vazio') { if (UI.sel) { UI.sel = null; pintaFaixas(); } vaiPara(posDeX(ev.clientX)); }
    }
    dentro.addEventListener('pointerup', solta); dentro.addEventListener('pointercancel', solta);
  }
  function vaiPara(p) { A.vai(Math.max(0, p)); cabeca(); quadroPalco(); pintaTempo(); }
  function pintaFerr() {
    var e = $('#st-clip-ferr'); if (!e) return;
    var f = UI.sel && faixa(UI.sel.f), c = f && clipe(f, UI.sel.c);
    if (!c) { e.hidden = true; e.innerHTML = ''; return; }
    var b = function (a, i, txt) { return '<button type="button" class="st-fbt" data-e="' + a + '">' + ic(i) + '<span>' + esc(t(txt)) + '</span></button>'; };
    e.hidden = false;
    e.innerHTML = '<span class="st-ferr-n" style="--cor:' + esc(f.cor) + '">' + ic(icone(f)) + '<span>' + esc(f.nome) + '</span></span>' + b('dividir', 'tesoura', 'Dividir') + b('duplicar', 'duplica', 'Duplicar') + b('apagar-clipe', 'lixo', 'Apagar')
      + (f.tipo === 'audio' ? b('ganho', 'som', 'Volume e fade') + (f.papel !== 'bateria' ? b('vira-notas', 'notas', 'Virar notas') : '') : b('notas', 'editar', 'Editar notas') + b('regera', 'dado', 'Outra versão'))
      + '<button type="button" class="st-bt" data-e="desseleciona" aria-label="' + esc(t('Fechar')) + '">' + ic('x') + '</button>';
  }

  // ---------- cliques, controles deslizantes e listas ----------
  function clique(ev) {
    var foco = document.activeElement;
    if (ev.detail && foco && foco.blur && /^(BUTTON|A)$/.test(foco.tagName) && raiz.contains(foco)) foco.blur();
    if (ev.target.id === 'st-fundo') { fechaFolha(); return; }
    if (ev.target.closest('#ts-palco')) { if (UI.sinc) marcaLinha(); else alterna(); return; }
    var vt = ev.target.closest('[data-vista]'); if (vt) { mostraVista(vt.getAttribute('data-vista')); return; }
    var b = ev.target.closest('[data-e]'), a = b && b.getAttribute('data-e'), f = b && b.getAttribute('data-f') ? faixa(b.getAttribute('data-f')) : null, sf = UI.sel && faixa(UI.sel.f), sc = sf && clipe(sf, UI.sel.c), v, x;
    if (!a) return;
    switch (a) {
      case 'desfaz': desfaz(false); break;
      case 'refaz': desfaz(true); break;
      case 'exportar': folhaExportar(); break;
      case 'mais': folhaMais(); break;
      case 'fecha-folha': fechaFolha(); break;
      case 'zoom-': case 'zoom+': zoom(a === 'zoom+' ? 1.5 : 1 / 1.5); break;
      case 'ima': UI.ima = !UI.ima; b.setAttribute('aria-pressed', String(UI.ima)); break;
      case 'seguir': UI.seguir = !UI.seguir; b.setAttribute('aria-pressed', String(UI.seguir)); break;
      case 'add': folhaAdd(); break;
      case 'inicio': vaiPara(PJ.laco.on ? PJ.laco.a : 0); break;
      case 'toca': alterna(); break;
      case 'gravar': gravar('audio'); break;
      case 'laco': alternaLaco(); break;
      case 'metro': PJ.metro = !PJ.metro; A.define({ metro: PJ.metro }); muda(true); pinta(); break;
      case 'pratica': case 'bpm': folhaPratica(); break;
      case 'separa': separa(b.getAttribute('data-q').split(',')); fechaFolha(); break;
      case 'parar': if (W) W.postMessage({ tipo: 'parar' }); break;
      case 'secao': x = partesLista()[+b.getAttribute('data-i')]; if (x) vaiPara(x.a); break;
      case 'acorde': x = (acordesLista() || [])[+b.getAttribute('data-i')]; if (!x) break; if (PJ.secoes) folhaAcorde(x); else vaiPara(x.t); break;
      case 'faixa': folhaFaixa(f); break;
      case 'mudo': case 'solo': f[a] = !f[a]; muda(); pintaFaixas(); if (UI.vista === 'mixer') pintaMixer(); pintaCanais(); break;
      case 'desseleciona': UI.sel = null; pintaFaixas(); break;
      case 'dividir': divide(sf, sc); break;
      case 'duplicar': if (sc) { marca(); var cp = JSON.parse(JSON.stringify(sc)); cp.id = 'c' + uid(); cp.ini = sc.ini + sc.dur; sf.clipes.push(cp); UI.sel = { f: sf.id, c: cp.id }; muda(); pintaTL(); } break;
      case 'apagar-clipe': if (sc) { marca(); sf.clipes = sf.clipes.filter(function (c) { return c !== sc; }); UI.sel = null; muda(); pintaTL(); } break;
      case 'ganho': folhaGanho(sf, sc); break;
      case 'notas': editor(sf, sc); break;
      case 'regera': regeraFaixa(sf); break;
      case 'vira-notas': viraNotas(sf, sc); break;
      case 'fx': folhaFx(f); break;
      case 'ver-acordes': case 'ver-letra': case 'ver-grade': x = a.slice(4); if (x === 'letra' && !temLetra()) { folhaLetra(); break; } PJ.ver[x] = x === 'grade' ? PJ.ver.grade === false : !PJ.ver[x]; if (!PJ.ver.acordes && !PJ.ver.letra) PJ.ver[x === 'letra' ? 'acordes' : 'letra'] = true; muda(true); pintaLetra(); break;
      case 'marca-ini': PJ.ini = A.posicao(); muda(true); aviso(t('Marcado: a letra começa em') + ' ' + tempo(PJ.ini)); break;
      case 'marca-fim': PJ.fim = A.posicao(); muda(true); aviso(t('Marcado: a letra acaba em') + ' ' + tempo(PJ.fim)); break;
      default: if (acoesFolha[a]) acoesFolha[a](b, f);
    }
  }
  function entrada(ev) {
    var el = ev.target, v = +el.value, id = el.getAttribute('data-f'), f = id ? faixa(id) : null, p;
    if ((p = el.getAttribute('data-vol')) != null) { f = faixa(p); if (!f) return; if (!entrada.marcou) { marca(); entrada.marcou = 1; } f.vol = v / 100; muda(); return; }
    if ((p = el.getAttribute('data-pan')) != null) { f = faixa(p); if (!f) return; if (!entrada.marcou) { marca(); entrada.marcou = 1; } f.pan = v / 100; muda(); return; }
    if ((p = el.getAttribute('data-fx')) && f) { if (!entrada.marcou) { marca(); entrada.marcou = 1; } f.fx = f.fx || {}; if (/^eq/.test(p)) { f.fx.eq = f.fx.eq || [0, 0, 0]; f.fx.eq[+p.slice(2)] = v; } else f.fx[p] = v / 100; mostraValor(el); muda(); return; }
    p = el.getAttribute('data-p');
    if (p === 'vel') { A.define({ vel: v / 100 }); guardaPratica(); mostraValor(el); pintaChips(); pintaTempo(); }
    else if (p === 'mvol') { PJ.volume = v / 100; muda(); }
    else if (p === 'ajuste') { UI.ajusteMs = v; guardaPref('ajuste', v); mostraValor(el); }
    else if ((p === 'ganho' || p === 'fi' || p === 'fo') && UI.sel) { var sf = faixa(UI.sel.f), sc = clipe(sf, UI.sel.c); if (!sc) return; if (!entrada.marcou) { marca(); entrada.marcou = 1; } sc[p] = p === 'ganho' ? v / 100 : v / 1000; mostraValor(el); muda(); var ce = raiz.querySelector('.st-clip[data-c="' + sc.id + '"]'); if (ce) desenhaClipe(ce, sf, sc); }
  }
  function troca(ev) {
    var el = ev.target, p = el.getAttribute('data-p'), v = el.value;
    entrada.marcou = 0;
    if (el.id === 'ts-nivel') { PJ.nivel = v; muda(true); idxAc = -1; pintaTL(); quadroPalco(); el.blur(); }
    else if (el.id === 'ts-cifra') { PJ.cifra = v; PJ.letraT = null; PJ.ver.letra = !!v; fechaFolha(); if (!v) { delete PJ.ini; delete PJ.fim; } muda(true); pintaLetra(); el.blur(); }
    else if (p === 'nome-faixa') { var f = faixa(el.getAttribute('data-f')); if (f && v.trim()) { marca(); f.nome = v.trim().slice(0, 40); muda(true); pintaFaixas(); } }
    else if (p === 'bpm-proj') { var n = Math.round(+v); if (n >= 40 && n <= 220 && n !== PJ.bpm) { marca(); PJ.bpm = n; muda(); pintaTL(); pintaChips(); } }
    else if (p === 'comp') { var g = faixa(el.getAttribute('data-f')); if (g) { marca(); g.fx = g.fx || {}; g.fx.comp = el.checked; muda(); } }
    else if (p === 'masterizar') { marca(); PJ.masterizar = el.checked; muda(); }
    else if (el.id === 'st-imp' && el.files && el.files[0]) importaFaixa(el.files[0]);
    else if (el.id === 'st-est-acomp') { PJ.estiloAcomp = v; muda(true); }
  }
  function mostraValor(el) { var o = el.parentNode.querySelector('output'); if (!o) return; var p = el.getAttribute('data-fx') || el.getAttribute('data-p'), v = +el.value; o.textContent = /^eq/.test(p || '') ? (v > 0 ? '+' : '') + v + ' dB' : p === 'fi' || p === 'fo' || p === 'ajuste' ? v + ' ms' : v + '%'; }
  function zoom(k) {
    var tl = $('#st-tl'), meio = (tl.scrollLeft + tl.clientWidth / 2) / UI.pps;
    UI.pps = lim(UI.pps * k, 3, 400); PJ.pps = UI.pps; pintaTL(); tl.scrollLeft = Math.max(0, meio * UI.pps - tl.clientWidth / 2);
  }
  function mostraVista(v) {
    UI.vista = v; PJ.vista = v; muda(true);
    UI.sinc = null; ['faixas', 'palco', 'mixer'].forEach(function (x) { $('#st-v-' + x).hidden = x !== v; });
    $$('[data-vista]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-vista') === v)); });
    if (v === 'palco') pintaPalco(); else if (v === 'mixer') pintaMixer(); else pintaTL();
  }
  function divide(f, c) {
    if (!c) return;
    var p = A.posicao(), s0 = iniS(f, c), s1 = s0 + durS(f, c);
    if (p <= s0 + 0.05 || p >= s1 - 0.05) { aviso(t('Leve o cursor para dentro do clipe e toque em Dividir.')); return; }
    marca();
    var n = JSON.parse(JSON.stringify(c)); n.id = 'c' + uid();
    if (f.tipo === 'audio') { c.dur = p - c.ini; c.fo = 0; n.ini = p; n.de = (c.de || 0) + c.dur; n.dur = s1 - p; n.fi = 0; }
    else { var pb = (p - (PJ.grade || 0)) / spb() - c.ini; pb = UI.ima ? Math.round(pb * 4) / 4 : pb; n.ini = c.ini + pb; n.de = (c.de || 0) + pb; n.dur = c.dur - pb; c.dur = pb; }
    f.clipes.push(n); UI.sel = { f: f.id, c: n.id }; muda(); pintaTL();
  }

  // ---------- tocar, pausar, gravar ----------
  function alterna() {
    if (!PJ) return;
    if (A.gravando()) { paraGravar(); return; }
    if (A.tocando()) A.para();
    else { A.carrega().then(function () { A.atualiza(PJ, AUD); A.toca(A.posicao(), UI.contagem); pinta(); }); }
    pinta(); pisca();
  }
  function alternaLaco() {
    var l = PJ.laco;
    if (!(l.b > l.a + 0.2)) {                        // sem trecho marcado: usa a parte da música onde está o cursor (ou 4 compassos)
      var p = A.posicao(), sec = parteEm(p);
      if (sec) { l.a = sec.a; l.b = sec.b; }
      else { var g = PJ.grade || 0, c = compS(), k = Math.max(0, Math.floor((p - g) / c)); l.a = g + k * c; l.b = l.a + 4 * c; }
      l.on = true;
    } else l.on = !l.on;
    if (!l.on && UI.treino) paraTreino();
    A.define({ laco: l }); muda(true); pintaLaco(); pinta(); pintaMapa();
  }
  function gravar(modo) {
    if (A.gravando()) { paraGravar(); return; }
    var est = A.estado();
    if (est.vel !== 1) aviso(t('Para gravar, a velocidade volta para 100%.'));
    if (A.tocando()) A.para();
    aviso(t('Abrindo o microfone...'));
    A.microfone().then(function () {
      UI.gravando = { modo: modo, pos: A.posicao(), tom: A.estado().tom };
      A.atualiza(PJ, AUD);
      A.grava(UI.gravando.pos, Math.max(1, UI.contagem), UI.ajusteMs);
      aviso(modo === 'canto' ? t('Cante ou cantarole depois da contagem. Toque de novo para parar.') : t('Gravando depois da contagem. Toque de novo para parar.'));
      pinta(); pintaChips(); guardaPratica();
    }).catch(function () { UI.gravando = null; aviso(t('Não consegui abrir o microfone. Veja se o navegador tem permissão.')); pinta(); });
  }
  function paraGravar() {
    var g = UI.gravando;
    A.paraGravacao().then(function (r) {
      UI.gravando = null; pinta();
      if (!r) { aviso(t('A gravação ficou curta demais.')); return; }
      if (g && g.modo === 'canto') {
        var mono = new Float32Array(r.e.length); for (var i = 0; i < mono.length; i++) mono[i] = (r.e[i] + r.d[i]) / 2;
        var trG = g.tom || 0, ns = C.notasDoCanto(mono, A.TAXA, window.TocatuNucleo.Detector, { bpm: PJ.bpm, grade: 0.25, tom: PJ.tom ? tomNome(PJ.tom, trG) : null });
        if (!ns.length) { aviso(t('Não ouvi notas claras. Cante mais perto do microfone, uma nota de cada vez.')); return; }
        ns.forEach(function (n) { n.n -= trG; });          // as notas ficam no tom original; o estúdio toca no tom escolhido
        var ini = Math.max(0, Math.floor(((r.ini - (PJ.grade || 0)) / spb()) * 4) / 4), fim = 0;
        ns.forEach(function (n) { fim = Math.max(fim, n.t + n.d); });
        marca();
        var fx = faixaInst({ papel: 'melodia', inst: lePref('instCanto', 'synth'), clipes: [{ ini: ini, dur: Math.ceil(fim), notas: ns }] });
        fx.nome = t('Melodia cantada'); PJ.faixas.push(fx); muda(); pintaTL();
        aviso(t('Pronto: a melodia virou notas. Troque o instrumento tocando no nome da faixa.'));
        return;
      }
      var k = PJ.id + ':g' + uid(), e = paraInt16(r.e), d = paraInt16(r.d);
      poeAudio(k, e, d);
      guardaAudio(k, e, d).catch(function () { aviso(t('Faltou espaço no aparelho para guardar a gravação.')); });
      marca();
      var alvo = UI.sel && faixa(UI.sel.f), n = PJ.faixas.filter(function (f) { return f.papel === 'gravacao'; }).length, trR = g ? g.tom || 0 : 0;
      if (!alvo || alvo.papel !== 'gravacao' || (alvo.tomBase || 0) !== trR) { alvo = faixaAudio('gravacao', k, 1, t('Gravação') + ' ' + (n + 1)); alvo.clipes = []; if (trR) alvo.tomBase = trR; PJ.faixas.push(alvo); }   // tomBase: tom em que foi gravada
      var c = { id: 'c' + uid(), audio: k, ini: r.ini, de: 0, dur: e.length / A.TAXA, ganho: 1, fi: 0.005, fo: 0.01 };
      alvo.clipes.push(c); UI.sel = { f: alvo.id, c: c.id };
      muda(); pintaTL(); aviso(t('Gravação guardada. Toque no clipe para mover, cortar ou mudar o volume.'));
    });
  }
  function importaFaixa(arq) {
    fechaFolha(); aviso(t('Lendo a música...'));
    leArquivo(arq).then(function (a) {
      var k = PJ.id + ':i' + uid(); poeAudio(k, a.e, a.d); guardaAudio(k, a.e, a.d).catch(function () {});
      marca();
      var f = faixaAudio('audio', k, a.dur, arq.name.replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 40)); f.clipes[0].ini = encaixa(f, A.posicao());
      PJ.faixas.push(f); if (!PJ.dur || PJ.dur < a.dur) PJ.dur = Math.max(PJ.dur || 0, f.clipes[0].ini + a.dur);
      muda(); pintaTL(); aviso(t('Áudio adicionado como uma faixa nova.'));
    }).catch(function (er) { aviso(erroArquivo(er)); });
  }
  /** Um clipe de áudio (voz, por exemplo) vira uma faixa de notas. */
  function viraNotas(f, c) {
    if (!c) return;
    var a = AUD[c.audio]; if (!a) return;
    aviso(t('Lendo as notas... (alguns segundos)'));
    setTimeout(function () {
      var i0 = Math.round((c.de || 0) * A.TAXA), n = Math.min(a.e.length - i0, Math.round(c.dur * A.TAXA)), mono = new Float32Array(Math.max(0, n));
      for (var i = 0; i < n; i++) mono[i] = (a.e[i0 + i] + a.d[i0 + i]) / 65536;
      var base = f.tomBase || 0, ns = C.notasDoCanto(mono, A.TAXA, window.TocatuNucleo.Detector, { bpm: PJ.bpm, grade: 0.25, tom: PJ.tom ? tomNome(PJ.tom, base) : null });
      if (!ns.length) { aviso(t('Não achei uma melodia clara neste clipe. Funciona melhor com voz ou um instrumento sozinho.')); return; }
      ns.forEach(function (x) { x.n -= base; });
      var ini = (c.ini - (PJ.grade || 0)) / spb(), fim = 0; ns.forEach(function (x) { fim = Math.max(fim, x.t + x.d); });
      marca();
      var g = faixaInst({ papel: 'melodia', inst: 'synth', clipes: [{ ini: ini, dur: Math.max(1, Math.ceil(fim)), notas: ns }] });
      g.nome = f.nome + ' (' + t('notas') + ')'; PJ.faixas.push(g); muda(); pintaTL();
      aviso(t('Pronto: as notas estão numa faixa nova. Dá para exportar em MIDI.'));
    }, 30);
  }
  function regeraFaixa(f) {
    if (!f || f.tipo !== 'inst') return;
    var base = baseComp(); if (!base) return;
    marca();
    var g = C.faixa(base, f.papel, { kit: f.kit, inst: f.inst }, (Math.random() * 4294967295) >>> 0);
    f.semente = g.semente; f.clipes = g.clipes.map(function (c) { return { id: 'c' + uid(), ini: c.ini, dur: c.dur, secao: c.secao, notas: c.notas }; });
    UI.sel = null; muda(); pintaTL(); if (UI.ed) pintaEditor();
    aviso(t('Nova versão de') + ' ' + f.nome.toLowerCase() + '. ' + t('Não gostou? Toque em desfazer.'));
  }
  /** Projeto no formato que o compositor entende (com seções); para músicas separadas, as seções saem dos acordes lidos. */
  function baseComp(estilo) {
    if (PJ.secoes && PJ.secoes.length) return PJ;
    var ac = acordesLista();
    if (!ac || !ac.length || !PJ.bpm) { aviso(t('Ainda não tenho os acordes desta música. Espere a leitura terminar.')); return null; }
    return { estilo: estilo || PJ.estiloAcomp || 'pop', tom: PJ.tom || 'C', bpm: PJ.bpm, swing8: 0, swing16: 0, secoes: C.secoesDoAudio(ac, PJ.bpm, PJ.grade || 0, durProj()) };
  }

  // ---------- palco: acorde da vez, próximos acordes e letra (um toque pausa) ----------
  function temLetra() { return !!(PJ.letraT && PJ.letraT.length) || !!(PJ.secoes && PJ.secoes.some(function (s) { return s.letra && s.letra.length; })) || !!(PJ.cifra && window.Tocatudo && window.Tocatudo.folha && window.Tocatudo.folha(PJ.cifra)); }
  function pintaPalco() {
    var v = $('#st-v-palco'); if (!v) return;
    v.innerHTML = '<div class="tk-mapa-c"><div class="tk-mapa-t"><button type="button" class="st-bt" data-e="parte-ant" aria-label="' + esc(t('Parte anterior')) + '">' + ic('voltar') + '</button><button type="button" class="tk-parte" data-e="parte-folha" id="tk-parte"></button><button type="button" class="st-bt st-vira" data-e="parte-prox" aria-label="' + esc(t('Próxima parte')) + '">' + ic('voltar') + '</button>'
      + '<button type="button" class="st-chip st-chip-p tk-rep" data-e="parte-repete" aria-pressed="false">' + ic('laco') + '<span>' + esc(t('Repetir esta parte')) + '</span></button></div>'
      + '<div class="tk-mapa" id="tk-mapa" role="slider" tabindex="0" aria-label="' + esc(t('Posição na música')) + '" aria-valuemin="0"><canvas id="tk-onda"></canvas><div class="tk-segs" id="tk-segs"></div><i class="tk-laco" id="tk-laco" hidden></i><i class="tk-cur" id="tk-cur"></i></div></div>'
      + '<div class="tk-corpo"><div class="tk-esq"><div class="ts-palco" id="ts-palco" tabindex="0" role="button" aria-label="' + esc(t('Tocar ou pausar a música')) + '"><div class="ts-acordes" id="ts-acordes"></div><div class="tk-grade" id="tk-grade" hidden></div><div class="ts-letra tt-folha" id="ts-letra" hidden></div><div class="ts-toque" id="ts-toque" aria-hidden="true">' + ic('toca') + '</div></div>'
      + '<div class="ts-vistas"><button type="button" class="tt-chip" data-e="ver-acordes" aria-pressed="' + !!PJ.ver.acordes + '">' + ic('acordes') + esc(t('Acordes')) + '</button><button type="button" class="tt-chip" data-e="ver-grade" aria-pressed="' + (PJ.ver.grade !== false) + '">' + ic('grade') + esc(t('Compassos')) + '</button><button type="button" class="tt-chip" data-e="ver-letra" aria-pressed="' + !!PJ.ver.letra + '">' + ic('letra') + esc(t('Letra')) + '</button>'
      + '<button type="button" class="tt-chip" data-e="letra-folha" id="tk-letra-bt">' + ic('editar') + esc(t('Letra no tempo')) + '</button>'
      + (PJ.analise && !PJ.secoes ? '<label class="tt-g tt-sel"><span class="sr">' + esc(t('Nível dos acordes')) + '</span><select id="ts-nivel"><option value="facil"' + (PJ.nivel !== 'medio' ? ' selected' : '') + '>' + esc(t('Acordes fáceis')) + '</option><option value="medio"' + (PJ.nivel === 'medio' ? ' selected' : '') + '>' + esc(t('Com sétimas')) + '</option></select></label>' : '') + '</div>'
      + '<div class="ts-marcas" id="ts-marcas" hidden><button type="button" class="tt-link" data-e="marca-ini">' + esc(t('A letra começa aqui')) + '</button><button type="button" class="tt-link" data-e="marca-fim">' + esc(t('A letra acaba aqui')) + '</button></div>'
      + '<p class="muted ts-dica">' + esc(t('Toque na área dos acordes ou da letra para pausar e continuar. O pedal e a barra de espaço fazem o mesmo.')) + '</p></div>'
      + '<div class="tk-dir" id="tk-canais"></div></div>';
    $('#ts-palco').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); if (UI.sinc) marcaLinha(); else alterna(); } });
    ligaMapa(); pintaMapa(); pintaCanais(); pintaLetra();
  }
  /** Letra feita pela IA: cada linha com os acordes por cima, e o tempo de cada linha (para acender a linha da vez). */
  var linhasIA = [];
  function folhaIA() {
    linhasIA = []; var h = '', b = spb(), g = PJ.grade || 0;
    PJ.secoes.forEach(function (s) {
      h += '<p class="ts-sec-n">' + esc(t(s.nome)) + '</p>';
      var ls = (s.letra || []).filter(Boolean), por = ls.length ? s.compassos / ls.length : 4, i, n = ls.length || Math.ceil(s.compassos / 4);
      for (i = 0; i < n; i++) {
        var b0 = Math.floor(i * por), b1 = ls.length ? Math.max(b0 + 1, Math.floor((i + 1) * por)) : Math.min(s.compassos, b0 + 4), pal = ls.length ? String(ls[i]).split(/\s+/) : [], marcas = {}, ant = null, bb;
        if (!ls.length) { b0 = i * 4; b1 = Math.min(s.compassos, b0 + 4); }
        for (bb = b0; bb < b1 && bb < s.acordes.length; bb++) s.acordes[bb].forEach(function (a, j) {
          if (a === ant) return; ant = a;
          var pos = pal.length ? Math.min(pal.length - 1, Math.floor(((bb - b0) + j / s.acordes[bb].length) / (b1 - b0) * pal.length)) : bb - b0;
          while (marcas[pos] && pos < Math.max(pal.length, 8) - 1) pos++;
          marcas[pos] = (marcas[pos] ? marcas[pos] + ' ' : '') + a;
        });
        var t0 = g + (s.ini + b0) * 4 * b, t1 = g + (s.ini + b1) * 4 * b, k = linhasIA.length;
        linhasIA.push({ t0: t0, t1: t1 });
        var corpo = pal.length ? pal.map(function (w, x) { return '<span class="ts-w">' + (marcas[x] ? '<b class="ts-c" translate="no">' + esc(marcas[x].split(' ').map(nomeAc).join(' ')) + '</b>' : '') + esc(w) + '</span>'; }).join(' ')
          : Object.keys(marcas).map(function (x) { return '<span class="ts-w"><b class="ts-c" translate="no">' + esc(marcas[x].split(' ').map(nomeAc).join(' ')) + '</b>&nbsp;</span>'; }).join(' ');
        h += '<p class="ts-ln notr" data-l="' + k + '">' + corpo + '</p>';
      }
    });
    return h;
  }
  function pintaLetra() {
    var l = $('#ts-letra'), a = $('#ts-acordes'), T = window.Tocatudo; if (!l || !PJ) return;
    linhasIA = [];
    var ia = PJ.secoes && PJ.secoes.some(function (s) { return s.letra && s.letra.length; }), noT = PJ.letraT && PJ.letraT.length, html = noT ? folhaTempo() : ia ? folhaIA() : PJ.cifra && T && T.folha ? T.folha(PJ.cifra, A.estado().tom) : '';
    if (UI.sinc) html = folhaSinc();
    else { if (!html) PJ.ver.letra = false; if (!PJ.ver.letra) PJ.ver.acordes = true; }
    var verL = UI.sinc || PJ.ver.letra, verA = !UI.sinc && PJ.ver.acordes;
    l.innerHTML = html; l.hidden = !verL; a.hidden = !verA;
    $('#ts-palco').classList.toggle('duas', !!(verL && verA)); $('#ts-palco').classList.toggle('sinc', !!UI.sinc);
    var mk = $('#ts-marcas'); if (mk) mk.hidden = !PJ.ver.letra || noT || ia || !!UI.sinc;
    $$('[data-e="ver-acordes"]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!PJ.ver.acordes)); });
    $$('[data-e="ver-letra"]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!PJ.ver.letra)); });
    $$('[data-e="ver-grade"]').forEach(function (b) { b.setAttribute('aria-pressed', String(PJ.ver.grade !== false)); });
    var lb = $('#tk-letra-bt'); if (lb) lb.hidden = !!ia;
    idxAc = -1; linhaAtual = -1; paginaG = ''; palavraAtual = null; quadroPalco();
  }
  var idxAc = -1, linhaAtual = -1;
  function quadroPalco() {
    var cx = raiz && raiz.querySelector('#ts-acordes'); if (!cx || !PJ) return;
    var pos = A.posicao(), lista = acordesLista(), i, T = window.Tocatudo;
    quadroMapa(pos); quadroGrade(pos);
    if (PJ.ver.acordes) {
      if (!lista) { if (idxAc !== -2) { idxAc = -2; cx.innerHTML = '<p class="muted ts-sem">' + esc(PJ.origem === 'separada' ? t('Lendo os acordes da música...') : t('Este projeto ainda não tem acordes. Crie uma música ou separe uma para ver os acordes aqui.')) + '</p>'; } }
      else {
        for (i = 0; i < lista.length && lista[i].f <= pos; i++);
        if (i >= lista.length) i = lista.length - 1;
        if (i !== idxAc) {
          idxAc = i;
          var agora = lista[i] || { a: '' }, nm = agora.a ? nomeAc(agora.a) : '', des = nm && T && T.desenho ? T.desenho(nm) : '', prox = lista.slice(i + 1).filter(function (x) { return x.a; }).slice(0, 3);
          cx.innerHTML = '<div class="ts-agora">' + (des ? '<div class="ts-des">' + des + '</div>' : '') + '<p class="ts-ac" translate="no">' + esc(nm || '·') + '</p><div class="ts-barra"><i id="ts-acp"></i></div></div>'
            + '<div class="ts-prox">' + prox.map(function (x) { return '<span translate="no">' + esc(nomeAc(x.a)) + '<small>' + esc(tempo(x.t / A.estado().vel)) + '</small></span>'; }).join('') + '</div>';
        }
        var ag = lista[idxAc], bar = document.getElementById('ts-acp');
        if (ag && bar) bar.style.width = lim((pos - ag.t) / Math.max(0.2, ag.f - ag.t) * 100, 0, 100).toFixed(1) + '%';
      }
    }
    var l = $('#ts-letra'); if (!l || l.hidden) return;
    if (UI.sinc) return;
    if (linhasIA.length) {
      var k = -1; for (i = 0; i < linhasIA.length; i++) if (pos >= linhasIA[i].t0 - 0.15) k = i;
      if (k !== linhaAtual) { linhaAtual = k; $$('.ts-ln.agora').forEach(function (e) { e.classList.remove('agora'); }); var el = l.querySelector('[data-l="' + k + '"]'); if (el) { el.classList.add('agora'); l.scrollTop = Math.max(0, el.offsetTop - l.clientHeight * 0.3); } }
      acendePalavras(pos);
    } else if (A.tocando()) {
      var ini = PJ.ini || 0, fim = PJ.fim && PJ.fim > ini + 5 ? PJ.fim : durProj(), fr = lim((pos - ini) / Math.max(1, fim - ini), 0, 1);
      l.scrollTop = fr * Math.max(0, l.scrollHeight - l.clientHeight * 0.55) - l.clientHeight * 0.2;
    }
  }
  function pisca() { var o = raiz && raiz.querySelector('#ts-toque'); if (!o) return; o.innerHTML = ic(A.tocando() ? 'toca' : 'pausa'); o.classList.remove('on'); void o.offsetWidth; o.classList.add('on'); }

  // ---------- partes da música: das seções criadas, da IA ou achadas no aparelho ----------
  function partesLista() {
    if (!PJ) return [];
    if (PJ.secoes && PJ.secoes.length) return PJ.secoes.map(function (s) { return { tipo: s.tipo, nome: s.nome, a: A.seg(PJ, s.ini * 4), b: A.seg(PJ, (s.ini + s.compassos) * 4) }; });
    return PJ.partes || [];
  }
  function nomeParte(p) { return t(p.nome) + (p.num ? ' ' + p.num : ''); }
  function indiceParte(pos) { var l = partesLista(), k = -1; for (var i = 0; i < l.length; i++) if (pos >= l[i].a - 0.05) k = i; return k; }
  function parteEm(pos) { return partesLista()[indiceParte(pos)] || null; }
  function achaPartes() {
    if (!PJ || PJ.secoes || PJ.partesFixas || !PJ.analise || !PJ.bpm) return;
    var voz = null, todos = [], dur = PJ.dur || durProj();
    PJ.faixas.forEach(function (f) { if (f.tipo !== 'audio' || ['mix', 'voz', 'bateria', 'baixo', 'resto'].indexOf(f.papel) < 0) return; var a = f.clipes[0] && AUD[f.clipes[0].audio]; if (!a) return; todos.push(a); if (f.papel === 'voz') voz = a; });
    if (!todos.length) return;
    PJ.partes = P.partes({ acordes: PJ.analise.acordes.facil, bpm: PJ.bpm, grade: PJ.grade || 0, dur: dur, forca: P.forcaPorCompasso(todos, A.TAXA, PJ.bpm, PJ.grade || 0, dur), voz: voz ? P.forcaPorCompasso([voz], A.TAXA, PJ.bpm, PJ.grade || 0, dur) : null });
  }
  function repeteParte(s, fica) { PJ.laco = { a: s.a, b: s.b, on: true }; A.define({ laco: PJ.laco }); muda(true); pintaLaco(); pinta(); pintaMapa(); if (!fica) vaiPara(s.a); }
  function folhaParte() {
    var l = partesLista(), i = indiceParte(A.posicao()), s = l[i]; if (!s) { aviso(t('Ainda não achei as partes desta música. Espere a leitura terminar.')); return; }
    folha(ic('grade') + esc(nomeParte(s)) + ' · ' + tempo(s.a) + '-' + tempo(s.b),
      '<div class="st-ops">' + botao('parte-repete', 'laco', 'Repetir esta parte', 'Toca em volta até você desligar.') + (PJ.secoes || (PJ.receita && PJ.receita.recibo) ? botao('refaz-ir', 'dado', 'Refazer esta parte', 'O resto da música continua igual.', ' data-i="' + i + '"') : '') + '</div>'
      + (PJ.secoes ? '' : '<p class="st-pr-r">' + esc(t('Esta parte é')) + '</p><div class="st-chips-g">' + ['i', 'v', 'r', 'p', 's', 'f'].map(function (k) { return '<button type="button" class="st-chip" data-e="parte-tipo" data-v="' + k + '" aria-checked="' + (s.tipo === k) + '">' + esc(t(P.NOMES[k])) + '</button>'; }).join('') + '</div>'
        + '<div class="st-ops">' + botao('parte-corta', 'tesoura', 'Cortar a parte aqui', 'No ponto em que a música está agora.') + (i > 0 ? botao('parte-junta', 'esticar', 'Juntar com a anterior', '') : '') + (PJ.partesFixas && !PJ.receita ? botao('parte-refaz', 'desfaz', 'Achar as partes de novo', '') : '') + '</div>'
        + '<p class="muted">' + esc(t('O estúdio acha as partes pelos acordes, pela força do som e pela voz. Se errar, corrija aqui.')) + '</p>'));
  }
  function editaParte(oq, v) {
    var l = PJ.partes, i = indiceParte(A.posicao()), s = l && l[i], p; if (!s) return; marca(); l = PJ.partes; s = l[i];
    if (oq === 'tipo') { s.tipo = v; s.nome = P.NOMES[v]; }
    else if (oq === 'junta' && i > 0) { l[i - 1].b = s.b; l.splice(i, 1); }
    else if (oq === 'corta') { p = encaixa(null, A.posicao()); if (p < s.a + 1 || p > s.b - 1) { aviso(t('Leve a música para o meio da parte e toque em Cortar.')); return; } l.splice(i + 1, 0, { tipo: s.tipo, nome: s.nome, a: p, b: s.b }); s.b = p; }
    var tot = {}, c = {}; l.forEach(function (x) { tot[x.tipo] = (tot[x.tipo] || 0) + 1; }); l.forEach(function (x) { c[x.tipo] = (c[x.tipo] || 0) + 1; if (tot[x.tipo] > 1 && x.tipo !== 'r') x.num = c[x.tipo]; else delete x.num; });
    PJ.partesFixas = true; muda(true); pintaMapa(); if (UI.vista === 'faixas') pintaTL(); folhaParte();
  }

  // ---------- mapa da música: onda, partes coloridas e cursor ----------
  function pintaMapa() {
    var m = $('#tk-mapa'); if (!m || !PJ) return;
    var dur = durProj(), l = partesLista(), la = $('#tk-laco');
    m.setAttribute('aria-valuemax', Math.round(dur));
    $('#tk-segs').innerHTML = l.map(function (s) { return '<span class="st-sec-' + s.tipo + '" style="left:' + (s.a / dur * 100).toFixed(2) + '%;width:' + (Math.max(0, Math.min(dur, s.b) - s.a) / dur * 100).toFixed(2) + '%"><b>' + esc(nomeParte(s)) + '</b></span>'; }).join('');
    la.hidden = !PJ.laco.on; la.style.left = (PJ.laco.a / dur * 100) + '%'; la.style.width = Math.max(0, (Math.min(dur, PJ.laco.b) - PJ.laco.a) / dur * 100) + '%';
    var cv = $('#tk-onda'), w = Math.max(100, m.clientWidth), h = cv.clientHeight || 44, dpr = Math.min(2, window.devicePixelRatio || 1), g = cv.getContext('2d'), x, i, o = new Float32Array(w), mx = 0;
    cv.width = w * dpr; cv.height = h * dpr; g.scale(dpr, dpr); g.fillStyle = '#8C93C4';
    PJ.faixas.forEach(function (f) {
      if (f.mudo) return;
      f.clipes.forEach(function (c) {
        var a = iniS(f, c), d = durS(f, c), x0 = Math.floor(a / dur * w), x1 = Math.min(w, Math.ceil((a + d) / dur * w));
        if (f.tipo === 'audio') { var p = picos(c.audio); if (!p) return; for (x = Math.max(0, x0); x < x1; x++) { var s0 = Math.floor(((x / w * dur) - a + (c.de || 0)) * A.TAXA / 256), s1 = Math.floor((((x + 1) / w * dur) - a + (c.de || 0)) * A.TAXA / 256), pk = 0; for (i = Math.max(0, s0); i < s1 && i < p.length; i += 2) if (p[i] > pk) pk = p[i]; o[x] += pk * f.vol; } }
        else c.notas.forEach(function (n) { var s = a + (n.t - (c.de || 0)) * spb(); for (x = Math.max(0, Math.floor(s / dur * w)); x <= Math.min(w - 1, Math.floor((s + n.d * spb()) / dur * w)); x++) o[x] += n.v * 0.05 * f.vol; });
      });
    });
    for (x = 0; x < w; x++) mx = Math.max(mx, o[x]);
    if (mx > 0) for (x = 0; x < w; x += 3) { var v = Math.max(o[x], o[x + 1] || 0, o[x + 2] || 0) / mx, a2 = Math.max(1, v * (h - 4)); g.fillRect(x, (h - a2) / 2, 2, a2); }
    parteAtual = -2; quadroMapa(A.posicao());
  }
  var parteAtual = -2, paginaG = '', palavraAtual = null;
  function quadroMapa(pos) {
    var c = $('#tk-cur'), m = $('#tk-mapa'); if (!c || !m) return;
    c.style.transform = 'translateX(' + (lim(pos / durProj(), 0, 1) * m.clientWidth).toFixed(1) + 'px)';
    var i = indiceParte(pos), l = partesLista(); if (i === parteAtual) return; parteAtual = i;
    m.setAttribute('aria-valuenow', Math.round(pos));
    var s = l[i], b = $('#tk-parte'); b.innerHTML = s ? '<i class="st-sec-' + s.tipo + '"></i><b>' + esc(nomeParte(s)) + '</b><small>' + (i + 1) + ' ' + esc(t('de')) + ' ' + l.length + '</small>' : '<b>' + esc(l.length ? t('Começo') : PJ.origem === 'separada' && !PJ.analise ? t('Procurando as partes...') : t('Música inteira')) + '</b>';
    Array.prototype.forEach.call($('#tk-segs').children, function (x, k) { x.classList.toggle('on', k === i); });
    var r = raiz.querySelector('.tk-rep'); if (r) r.setAttribute('aria-pressed', String(!!(PJ.laco.on && s && Math.abs(PJ.laco.a - s.a) < 0.05)));
  }
  function ligaMapa() {
    var m = $('#tk-mapa'), ativo = false;
    function ir(ev) { var r = m.getBoundingClientRect(); vaiPara(lim((ev.clientX - r.left) / r.width, 0, 1) * durProj()); }
    m.addEventListener('pointerdown', function (ev) {
      if (ev.button > 0) return; ativo = true; try { m.setPointerCapture(ev.pointerId); } catch (e) {}
      var r = m.getBoundingClientRect(), p = (ev.clientX - r.left) / r.width * durProj(), s = parteEm(p);
      if (s && ev.clientY - r.top < 26) { vaiPara(s.a); ativo = false; } else ir(ev);            // na faixa colorida, vai ao começo da parte; na onda, ao ponto tocado
    });
    m.addEventListener('pointermove', function (ev) { if (ativo) ir(ev); });
    ['pointerup', 'pointercancel'].forEach(function (n) { m.addEventListener(n, function () { ativo = false; }); });
    m.addEventListener('keydown', function (ev) { var d = { ArrowRight: 5, ArrowLeft: -5 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); vaiPara(A.posicao() + d); } });
  }

  // ---------- compassos: 8 por vez, com o acorde de cada um e o tempo que está tocando ----------
  function quadroGrade(pos) {
    var g = $('#tk-grade'); if (!g) return;
    var l = acordesLista(), ver = PJ.ver.grade !== false && l && l.length && PJ.bpm && !UI.sinc && !(PJ.ver.letra && !PJ.ver.acordes); g.hidden = !ver; if (!ver) { paginaG = ''; return; }
    var b = spb(), gr = PJ.grade || 0, cp = PJ.compasso || 4, tempoN = Math.floor((pos - gr) / b + 1e-3), bar = Math.max(0, Math.floor(tempoN / cp)), n = PJ.ver.letra ? 4 : 8, pag = Math.floor(bar / n) * n, ch = pag + ':' + n + ':' + A.estado().tom + ':' + PJ.nivel;
    if (ch !== paginaG) {
      paginaG = ch; var h = '', j = 0, ant = null;
      for (var k = pag; k < pag + n; k++) {
        var cel = '';
        for (var q = 0; q < cp; q++) { var tt = gr + (k * cp + q + 0.35) * b; while (j < l.length && l[j].f <= tt) j++; var a = l[j] && l[j].t <= tt ? l[j].a : ''; if (a && (q === 0 || a !== ant)) cel += '<b translate="no" style="grid-column:' + (q + 1) + '">' + esc(nomeAc(a)) + '</b>'; ant = a; }
        h += '<div class="tk-comp" data-k="' + k + '"><small>' + (k + 1) + '</small><span>' + cel + '</span><i></i></div>';
      }
      g.innerHTML = h; quadroGrade.t = -1;
    }
    if (tempoN !== quadroGrade.t) { quadroGrade.t = tempoN; Array.prototype.forEach.call(g.children, function (c) { var on = +c.getAttribute('data-k') === bar && tempoN >= 0; c.classList.toggle('on', on); c.lastChild.style.width = on ? ((tempoN % cp) + 1) / cp * 100 + '%' : '0'; }); }
  }

  // ---------- volumes das faixas na mesma tela, com misturas prontas ----------
  var MESCLAS = [['tudo', 'Tudo'], ['-voz', 'Karaokê'], ['voz', 'Só a voz'], ['-bateria', 'Sem bateria'], ['-baixo', 'Sem baixo'], ['-acordes', 'Sem harmonia'], ['-resto', 'Sem instrumentos']];
  function mesclaAtual() {
    var mudas = PJ.faixas.filter(function (f) { return f.mudo; }), solo = PJ.faixas.filter(function (f) { return f.solo; });
    if (!mudas.length && !solo.length) return 'tudo'; if (solo.length === 1 && !mudas.length) return solo[0].papel; if (mudas.length === 1 && !solo.length) return '-' + mudas[0].papel; return '';
  }
  function mescla(v) {
    marca(); PJ.faixas.forEach(function (f) { f.solo = v !== 'tudo' && v.charAt(0) !== '-' && f.papel === v; f.mudo = v.charAt(0) === '-' && f.papel === v.slice(1); });
    muda(); pintaCanais(); if (UI.vista === 'mixer') pintaMixer(); if (UI.vista === 'faixas') pintaFaixas(); pintaMapa();
  }
  function pintaCanais() {
    var v = $('#tk-canais'); if (!v || !PJ) return;
    var tem = function (p) { return PJ.faixas.some(function (f) { return f.papel === p; }); }, at = mesclaAtual(), ms = MESCLAS.filter(function (m) { return m[0] === 'tudo' || tem(m[0].replace('-', '')); }), falta = PJ.origem === 'separada' && tem('mix') && !(ocupado && ocupado.id === PJ.id);
    v.innerHTML = (PJ.faixas.length > 1 ? '<div class="st-chips-g tk-mesclas">' + ms.map(function (m) { return '<button type="button" class="st-chip st-chip-p" data-e="mescla" data-v="' + m[0] + '" aria-checked="' + (at === m[0]) + '">' + esc(t(m[1])) + '</button>'; }).join('') + '</div>' : '')
      + PJ.faixas.map(function (f) {
        return '<div class="tk-canal' + (f.mudo ? ' mudo' : '') + '" style="--cor:' + esc(f.cor) + '"><button type="button" class="tk-canal-n" data-e="faixa" data-f="' + f.id + '">' + ic(icone(f)) + '<span>' + esc(f.nome) + '</span></button>'
          + '<label class="tk-vol"><span class="sr">' + esc(t('Volume') + ' ' + f.nome) + '</span><input type="range" min="0" max="125" value="' + Math.round((f.vol == null ? 0.8 : f.vol) * 100) + '" data-vol="' + f.id + '"><i class="st-canal-med" data-med="' + f.id + '"><b></b></i></label>'
          + '<button type="button" class="st-ms" data-e="mudo" data-f="' + f.id + '" aria-pressed="' + !!f.mudo + '" aria-label="' + esc(t('Calar') + ' ' + f.nome) + '">M</button><button type="button" class="st-ms" data-e="solo" data-f="' + f.id + '" aria-pressed="' + !!f.solo + '" aria-label="' + esc(t('Ouvir só') + ' ' + f.nome) + '">S</button></div>';
      }).join('') + (falta ? botao('separa', 'separar', 'Separar as faixas', 'Voz, bateria, baixo e outros.', ' data-q="voz,bateria,baixo"') : '') + '<button type="button" class="st-add" data-e="add">' + ic('mais1') + '<span>' + esc(t('Adicionar faixa')) + '</span></button>';
  }

  // ---------- letra no tempo (karaokê) ----------
  function folhaTempo() {
    var h = '', ac = (acordesLista() || []).filter(function (x) { return x.a; }), ls = PJ.letraT, pt = partesLista(), ult = -1;
    ls.forEach(function (l, k) {
      var prox = ls[k + 1] ? ls[k + 1].t : l.f + 4, marcas = {}, ip = -1; linhasIA.push({ t0: l.t, t1: prox });
      ac.forEach(function (c) { if (c.t < l.t - 0.4 || c.t >= Math.min(prox - 0.4, l.f + 2)) return; var m = 0; l.w.forEach(function (w, i) { if (w.t <= c.t + 0.15) m = i; }); marcas[m] = (marcas[m] ? marcas[m] + ' ' : '') + c.a; });
      pt.forEach(function (p, i) { if (p.a <= l.t + 0.6) ip = i; }); if (ip >= 0 && ip !== ult) { ult = ip; h += '<p class="ts-sec-n">' + esc(nomeParte(pt[ip])) + '</p>'; }
      h += '<p class="ts-ln notr" data-l="' + k + '">' + l.w.map(function (w, i) { return '<span class="ts-w" data-w="' + i + '">' + (marcas[i] ? '<b class="ts-c" translate="no">' + esc(marcas[i].split(' ').map(nomeAc).join(' ')) + '</b>' : '') + esc(w.x) + '</span>'; }).join(' ') + '</p>';
    });
    return h;
  }
  function acendePalavras(pos) {
    var ls = PJ.letraT, l = ls && ls[linhaAtual], k = -1, i; if (!l) return;
    for (i = 0; i < l.w.length; i++) if (pos >= l.w[i].t - 0.08) k = i;
    var ch = linhaAtual + ':' + k; if (ch === palavraAtual) return; palavraAtual = ch;
    var el = $('#ts-letra').querySelector('[data-l="' + linhaAtual + '"]'); if (el) Array.prototype.forEach.call(el.querySelectorAll('.ts-w'), function (w, x) { w.classList.toggle('foi', x <= k); });
  }
  function folhaLetra() {
    var T = window.Tocatudo, cifras = T && T.cifras ? T.cifras() : [], voz = acha('voz'), dá = CFG.est && CFG.est.ouvir, no = PJ.letraT && PJ.letraT.length, txt = no ? PJ.letraT.map(function (l) { return l.x; }).join('\n') : PJ.cifra && T && T.texto ? P.linhasDeTexto(T.texto(PJ.cifra)).join('\n') : '', h = '';
    if (dá) h += '<div class="st-pr"><span class="st-pr-r">' + ic('ia') + esc(t('Tirar a letra com IA')) + '</span>'
      + (!CFG.logado ? '<p class="muted">' + esc(t('A IA ouve a voz separada e escreve a letra, palavra por palavra, no tempo certo.')) + ' <a href="' + esc(CFG.entrar || '/') + '">' + esc(t('Entre na sua conta para usar.')) + '</a></p>'
        : !voz ? '<p class="muted">' + esc(t('Primeiro separe a voz desta música.')) + '</p>'
          : '<label class="tt-check"><input type="checkbox" id="lt-ok"> <span>' + esc(t('Aceito enviar só a faixa da voz desta música ao ElevenLabs para escrever a letra. A TOCATU não guarda o áudio.')) + '</span></label><button type="button" class="btn go" data-e="letra-ia">' + ic('ia') + '<span>' + esc(t('Tirar a letra')) + '</span></button><p class="muted">' + esc(t('Até {n} por dia. Use com músicas suas ou para o seu estudo.').replace('{n}', CFG.est.letraDia)) + '</p>') + '</div>';
    h += '<div class="st-pr"><label class="st-sl2" for="lt-txt"><span>' + esc(t(no ? 'Corrigir a letra (uma linha por frase)' : 'Colar ou escrever a letra')) + '</span></label><textarea id="lt-txt" rows="7" maxlength="6000" placeholder="' + esc(t('Uma linha por frase, sem acordes.')) + '">' + esc(txt) + '</textarea><div class="st-seg">'
      + (no ? '<button type="button" data-e="letra-corrige">' + esc(t('Guardar o texto')) + '</button>' : '') + '<button type="button" data-e="letra-sinc" class="st-seg-go">' + esc(t('Marcar o tempo tocando')) + '</button>' + (no ? '' : '<button type="button" data-e="letra-usa">' + esc(t('Repartir pela música')) + '</button>') + '</div><p class="muted">' + esc(t('Marcar o tempo: a música toca e você toca na tela no começo de cada frase.')) + '</p></div>';
    if (no) h += '<div class="st-pr"><span class="st-pr-r">' + esc(t('A letra está adiantada ou atrasada?')) + '</span><div class="st-seg"><button type="button" data-e="letra-anda" data-v="-0.2">' + esc(t('Antes')) + '</button><button type="button" data-e="letra-anda" data-v="0.2">' + esc(t('Depois')) + '</button></div></div>' + botao('letra-apaga', 'lixo', 'Tirar a letra deste projeto', '');
    else h += '<div class="st-pr"><label class="st-sl2"><span>' + esc(t('Ou usar uma das minhas cifras')) + '</span><select id="ts-cifra"><option value="">' + esc(t('Escolher a letra nas minhas cifras')) + '</option>' + cifras.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === PJ.cifra ? ' selected' : '') + '>' + esc(c.t + (c.a ? ' · ' + c.a : '')) + '</option>'; }).join('') + '</select></label></div>';
    folha(ic('letra') + esc(t('Letra no tempo')), h, 'st-folha-letra');
  }
  function poeLetra(l, fonte) { marca(); PJ.letraT = l; PJ.letraFonte = fonte; PJ.ver.letra = true; muda(true); fechaFolha(); if (UI.vista !== 'palco') mostraVista('palco'); else pintaLetra(); }
  function linhasDoCampo() { return P.linhasDeTexto($('#lt-txt').value); }
  function usaTexto() {
    var ls = linhasDoCampo(); if (!ls.length) { aviso(t('Escreva a letra primeiro.')); return; }
    var pt = partesLista().filter(function (p) { return 'vrp'.indexOf(p.tipo) >= 0; }), a = pt.length ? pt[0].a : 0, b = pt.length ? pt[pt.length - 1].b : durProj();
    poeLetra(P.reparte(ls, a, b), 'texto'); aviso(t('Letra repartida pela música. Para acertar o tempo, use Marcar o tempo tocando.'));
  }
  function corrigeLetra() {
    var ls = linhasDoCampo(), v = PJ.letraT; if (!ls.length) return;
    if (ls.length === v.length) poeLetra(v.map(function (l, i) { if (l.x === ls[i]) return l; return P.noTempo(ls[i], l.t, l.f); }), PJ.letraFonte);
    else { poeLetra(P.reparte(ls, v[0].t, v[v.length - 1].f), 'texto'); aviso(t('O número de linhas mudou: reparti a letra de novo pela música.')); }
  }
  function andaLetra(d) { PJ.letraT.forEach(function (l) { l.t = Math.max(0, l.t + d); l.f = Math.max(0.1, l.f + d); l.w.forEach(function (w) { w.t = Math.max(0, w.t + d); w.f = Math.max(0.1, w.f + d); }); }); muda(true); if (UI.vista === 'palco') pintaLetra(); aviso(d < 0 ? t('Letra 0,2 s mais cedo.') : t('Letra 0,2 s mais tarde.')); }
  function comecaSinc() {
    var ls = linhasDoCampo(); if (!ls.length) { aviso(t('Escreva a letra primeiro.')); return; }
    fechaFolha(); if (UI.vista !== 'palco') mostraVista('palco'); UI.sinc = { ls: ls, t: [] };
    if (PJ.laco.on) alternaLaco(); if (A.tocando()) A.para(); vaiPara(0); pintaLetra();
    A.carrega().then(function () { A.atualiza(PJ, AUD); A.toca(0, 0); pinta(); });
    $('#ts-palco').scrollIntoView({ block: 'center' });
  }
  function folhaSinc() { var s = UI.sinc, k = s.t.length; return '<p class="tk-sinc-t">' + esc(t('Toque aqui quando começar:')) + ' ' + (k + 1) + ' / ' + s.ls.length + '</p><p class="ts-ln agora">' + esc(s.ls[k]) + '</p>' + s.ls.slice(k + 1, k + 4).map(function (x) { return '<p class="ts-ln">' + esc(x) + '</p>'; }).join(''); }
  function marcaLinha() {
    var s = UI.sinc; if (!A.tocando()) { alterna(); return; }
    s.t.push(Math.max(0, A.posicao() - 0.12)); pisca();
    if (s.t.length < s.ls.length) { $('#ts-letra').innerHTML = folhaSinc(); return; }
    UI.sinc = null; var dur = durProj();
    poeLetra(s.ls.map(function (x, i) { var prox = i + 1 < s.t.length ? s.t[i + 1] : Math.min(dur, s.t[i] + 5); return P.noTempo(x, s.t[i], Math.max(s.t[i] + 0.3, Math.min(prox - 0.05, s.t[i] + 1.2 + x.length * 0.16))); }), 'toque');
    aviso(t('Pronto: a letra acompanha a música.'));
  }
  function mp3Mono(a, de, dur) {
    return leMp3().then(function (L) {
      var i0 = Math.round(de * A.TAXA), n = Math.min(a.e.length - i0, Math.round(dur * A.TAXA)), m = new Int16Array(n), i;
      for (i = 0; i < n; i++) m[i] = (a.e[i0 + i] + a.d[i0 + i]) >> 1;
      var cod = new L.Mp3Encoder(1, A.TAXA, 64), partes = [], p = 0;
      return new Promise(function (ok, mal) { (function q() { try { if (p >= n) { var f = cod.flush(); if (f.length) partes.push(f); ok(new Blob(partes, { type: 'audio/mpeg' })); return; } var b = cod.encodeBuffer(m.subarray(p, p + 69120)); if (b.length) partes.push(b); p += 69120; setTimeout(q, 0); } catch (e) { mal(e); } })(); });
    });
  }
  function tiraLetra(b) {
    if (!$('#lt-ok').checked) { aviso(t('Marque a caixa para aceitar o envio da voz.')); return; }
    var f = acha('voz'), c = f && f.clipes[0], a = c && AUD[c.audio], id = PJ.id; if (!a) return;
    rotGerar(b, t('Preparando a voz...'), true);
    mp3Mono(a, c.de || 0, c.dur).then(function (mp3) {
      rotGerar(b, t('Ouvindo a letra... (até 1 minuto)'), true);
      var fd = new FormData(); fd.append('csrf', CFG.csrf || ''); fd.append('aceito', '1'); fd.append('seg', Math.ceil(c.dur)); fd.append('voz', mp3, 'voz.mp3');
      return fetch(CFG.est.ouvir, { method: 'POST', credentials: 'same-origin', body: fd });
    }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (j) {
      if (!j.palavras) throw new Error(j.erro || t('Não consegui tirar a letra agora. Tente de novo daqui a pouco.'));
      if (!PJ || PJ.id !== id) return;
      var d = c.ini, ls = P.linhas(j.palavras.map(function (w) { return { x: w.x, t: w.t + d, f: w.f + d }; }));
      if (!ls.length) throw new Error(t('Não ouvi letra nesta música.'));
      poeLetra(ls, 'ia'); aviso(t('Letra pronta. Se alguma palavra saiu errada, toque em Letra no tempo e corrija.'));
    }).catch(function (e) { aviso(e.message); rotGerar(b, t('Tirar a letra'), false); });
  }

  // ---------- treino de velocidade: o trecho repete e acelera a cada volta ----------
  function htmlTreino() {
    var tr = UI.treino, op = function (id, l, at) { return '<select id="' + id + '" aria-label="' + esc(t({ 'tr-de': 'Começar em', 'tr-ate': 'Chegar a', 'tr-passo': 'Subir por volta' }[id])) + '">' + l.map(function (x) { return '<option value="' + x + '"' + (x === at ? ' selected' : '') + '>' + (id === 'tr-passo' ? '+' : '') + x + '%</option>'; }).join('') + '</select>'; };
    return '<div class="st-pr"><span class="st-pr-r">' + ic('treino') + esc(t('Treino: acelera a cada volta')) + '</span><div class="st-treino"><label>' + esc(t('De')) + op('tr-de', [50, 60, 70, 80, 90], tr ? tr.de : 70) + '</label><label>' + esc(t('até')) + op('tr-ate', [80, 90, 100, 110, 120], tr ? tr.ate : 100) + '</label><label>' + esc(t('por volta')) + op('tr-passo', [2, 5, 10], tr ? tr.passo : 5) + '</label></div>'
      + '<div class="st-seg"><button type="button" data-e="treino-liga" class="st-seg-go">' + esc(t(tr ? 'Recomeçar o treino' : 'Começar o treino')) + '</button>' + (tr ? '<button type="button" data-e="treino-para">' + esc(t('Parar o treino')) + '</button>' : '') + '</div><p class="muted">' + esc(t('Usa o trecho marcado ou a parte em que a música está.')) + '</p></div>';
  }
  function ligaTreino(de, ate, passo) {
    if (ate <= de) { aviso(t('A velocidade final precisa ser maior que a do começo.')); return; }
    UI.treino = { de: de, ate: ate, passo: passo || 5, volta: 1 }; PJ.laco.on = !!(PJ.laco.b > PJ.laco.a + 0.2); if (!PJ.laco.on) alternaLaco();
    A.define({ vel: de / 100, laco: PJ.laco }); guardaPratica(); fechaFolha();
    if (A.tocando()) A.para(); vaiPara(PJ.laco.a); A.carrega().then(function () { A.atualiza(PJ, AUD); A.toca(PJ.laco.a, 1); pinta(); pintaChips(); pintaMapa(); });
    aviso(t('Treino ligado:') + ' ' + de + '% → ' + ate + '%');
  }
  function paraTreino() { UI.treino = null; }
  function voltaDoTreino(v) {
    var tr = UI.treino; if (!tr || !PJ) return 0;
    var n = P.proxVel(v, tr); tr.volta++; if (n === v) return 0;
    setTimeout(function () { if (!PJ) return; guardaPratica(); pintaChips(); aviso(Math.round(n * 100) >= tr.ate ? t('Chegou à velocidade final:') + ' ' + tr.ate + '%' : t('Volta') + ' ' + tr.volta + ': ' + Math.round(n * 100) + '%'); }, 60);
    return n;
  }

  // ---------- mudar a música: outra versão, estender, refazer uma parte e trocar o estilo ----------
  function folhaMudar() {
    var voz = !PJ.secoes, rec = PJ.receita && PJ.receita.recibo, nota = ' ' + (mais().musicaMes ? t('{n} por mês').replace('{n}', mais().musicaMes) : t('{n} por dia').replace('{n}', CFG.musicaDia || 2));
    folha(ic('ia') + esc(t('Mudar a música')), '<div class="st-ops">' + botao('mudar-versao', 'dado', 'Outra versão', voz ? 'A mesma letra, cantada e tocada de outro jeito.' : 'Os mesmos acordes, tocados de outro jeito.') + botao('mudar-estilo', 'troca', 'Trocar o estilo', 'De samba para rock, por exemplo, com a mesma letra.')
      + (!voz || rec ? botao('mudar-estende', 'esticar', 'Estender', 'Mais um refrão antes do final.') + botao('mudar-refaz', 'tesoura', 'Refazer uma parte', 'Só ela muda; o resto fica igual.') : '') + '</div>'
      + '<p class="muted">' + esc(voz ? t('Cada mudança grava uma música nova, com voz, e a original continua guardada. Conta nas músicas com voz:') + nota + '.' : t('Feito na hora, no seu aparelho. Não gostou? Toque em desfazer.')) + '</p>');
  }
  function folhaEstilos() { folha(ic('troca') + esc(t('Trocar o estilo')), '<div class="st-chips-g">' + Object.keys(C.ESTILOS).map(function (k) { return '<button type="button" class="st-chip" data-e="estilo-ir" data-v="' + k + '" aria-checked="' + (PJ.estilo === k) + '">' + esc(t(C.ESTILOS[k].nome)) + '</button>'; }).join('') + '</div><p class="muted" id="rc-st"></p>'); }
  function folhaRefaz(op) {
    var l = partesLista(), i = UI.escolhe, est = op === 'estende', p = PJ.receita && PJ.receita.partes || [], nova = est || i != null;
    folha(ic(est ? 'esticar' : 'tesoura') + esc(t(est ? 'Estender' : 'Refazer uma parte')), (est ? '<p class="muted">' + esc(t('A música ganha mais uma parte antes do final.')) + '</p>' : '<div class="st-chips-g">' + l.map(function (s, k) { return '<button type="button" class="st-chip" data-e="refaz-ir" data-i="' + k + '" aria-checked="' + (k === i) + '">' + esc(nomeParte(s)) + '</button>'; }).join('') + '</div>')
      + (nova && !PJ.secoes ? '<label class="st-sl2"><span>' + esc(t('Letra desta parte (opcional)')) + '</span></label><textarea id="rf-letra" rows="4" maxlength="800" placeholder="' + esc(t(est ? 'Em branco: repete o refrão.' : 'Em branco: canta a mesma letra.')) + '">' + esc(!est && p[i] && p[i].letra ? p[i].letra.join('\n') : '') + '</textarea><button type="button" class="btn go" data-e="recria-ir" data-v="' + op + '">' + ic('ia') + '<span>' + esc(t('Gravar de novo')) + '</span></button>' : ''));
    UI.escolhe = i;
  }
  function recria(op, o, b) {
    if (!CFG.est || !PJ.receita) return;
    var r = PJ.receita, el = b && b.querySelector('b,span') || $('#rc-st'), ant = el ? el.textContent : ''; if (b) b.disabled = true;
    var corpo = { op: op, pacote: r.pacote, assina: r.assina, recibo: r.recibo || '', partes: JSON.stringify((r.partes || []).map(function (x) { return { letra: x.letra || [] }; })), parte: o.parte || 0, letra: o.letra || '', estilo: o.estilo || '', bpm: o.estilo ? Math.round((C.ESTILOS[o.estilo].bpm[0] + C.ESTILOS[o.estilo].bpm[1]) / 2) : '' };
    var nome = PJ.nome.replace(/ \([^()]*\)$/, '') + ' (' + t({ versao: 'outra versão', estilo: o.estilo ? C.ESTILOS[o.estilo].nome : '', refaz: 'parte nova', estende: 'estendida' }[op]) + ')', nr = Object.assign({}, r, { titulo: nome }); if (o.estilo) nr.estilo = o.estilo;
    comVoz(CFG.est.recria, corpo, nr, function (x) { if (el && el.isConnected) el.textContent = x; }).catch(function (e) { aviso(e.message); if (el && el.isConnected) el.textContent = ant; if (b) b.disabled = false; });
  }
  function trocaEstilo(k) {
    if (!PJ.secoes) { recria('estilo', { estilo: k }, null); $$('[data-e="estilo-ir"]').forEach(function (x) { x.disabled = true; }); return; }
    marca();
    var audio = PJ.faixas.filter(function (f) { return f.tipo === 'audio'; }), tem = {}; PJ.faixas.forEach(function (f) { if (f.tipo === 'inst') tem[f.papel] = 1; });
    var g = C.gera({ estilo: k, tom: PJ.tom, bpm: audio.length ? PJ.bpm : null, secoes: JSON.parse(JSON.stringify(PJ.secoes)), partes: { bateria: !!tem.bateria, baixo: !!tem.baixo, acordes: !!tem.acordes, pad: !!tem.pad || !tem.melodia, melodia: !!tem.melodia } });
    PJ.estilo = k; PJ.bpm = g.bpm; PJ.semente = g.semente; PJ.swing8 = g.swing8; PJ.swing16 = g.swing16; PJ.faixas = g.faixas.map(faixaInst).concat(audio); PJ.laco = { a: 0, b: 0, on: false }; A.define({ laco: PJ.laco });
    depoisDeMudar(t('Estilo novo:') + ' ' + t(C.ESTILOS[k].nome) + '. ' + t('Não gostou? Toque em desfazer.'));
  }
  function depoisDeMudar(msg) { UI.sel = null; UI.pps = PJ.pps || UI.pps; muda(); fechaFolha(); pintaTudo(); if (msg) aviso(msg); }
  function novaVersao() {
    marca(); PJ.faixas.forEach(function (f) { if (f.tipo !== 'inst') return; var g = C.faixa(PJ, f.papel, { kit: f.kit, inst: f.inst }, (Math.random() * 4294967295) >>> 0); f.semente = g.semente; f.clipes = g.clipes.map(function (c) { return { id: 'c' + uid(), ini: c.ini, dur: c.dur, secao: c.secao, notas: c.notas }; }); });
    depoisDeMudar(t('Outra versão pronta.') + ' ' + t('Não gostou? Toque em desfazer.'));
  }
  function refazParte(i) {
    var s = PJ.secoes[i]; if (!s) return; marca();
    PJ.faixas.forEach(function (f) {
      if (f.tipo !== 'inst') return; var g = C.faixa(PJ, f.papel, { kit: f.kit, inst: f.inst }, (Math.random() * 4294967295) >>> 0), n = g.clipes.filter(function (c) { return c.secao === i; })[0];
      f.clipes.forEach(function (c) { if (c.secao === i && n) c.notas = JSON.parse(JSON.stringify(n.notas)); });
    });
    depoisDeMudar(t('Parte refeita:') + ' ' + nomeParte(partesLista()[i]) + '. ' + t('Não gostou? Toque em desfazer.'));
  }
  /** Mais uma volta do refrão (ou da última parte cantada) antes do final; o que vem depois anda para a frente. */
  function estende() {
    var ss = PJ.secoes, k = -1; if (!ss || !ss.length) return false;
    ss.forEach(function (s, i) { if (s.tipo === 'r') k = i; }); if (k < 0) ss.forEach(function (s, i) { if (s.tipo !== 'f' && s.tipo !== 'i') k = i; }); if (k < 0) k = 0;
    if (ss.reduce(function (n, s) { return n + s.compassos; }, 0) > 200) { aviso(t('Esta música já está no tamanho máximo.')); return false; }
    marca();
    var em = ss[ss.length - 1].tipo === 'f' ? ss.length - 1 : ss.length, onde = em < ss.length ? ss[em].ini : ss[em - 1].ini + ss[em - 1].compassos, s = JSON.parse(JSON.stringify(ss[k])), d = s.compassos * 4, ini0 = ss[k].ini * 4, corte = onde * 4;
    PJ.faixas.forEach(function (f) {
      if (f.tipo !== 'inst') { f.clipes.forEach(function (c) { if (c.ini >= A.seg(PJ, corte) - 0.05) c.ini += d * spb(); }); return; }
      var novos = f.clipes.filter(function (c) { return c.secao === k && c.ini >= ini0 - 0.01 && c.ini < ini0 + d; }).map(function (c) { var n = JSON.parse(JSON.stringify(c)); n.id = 'c' + uid(); n.ini = corte + (c.ini - ini0); n.secao = em; return n; });
      f.clipes.forEach(function (c) { if (c.ini >= corte - 0.01) c.ini += d; if (c.secao >= em) c.secao++; }); f.clipes = f.clipes.concat(novos);
    });
    s.ini = onde; ss.splice(em, 0, s); for (var i = em + 1; i < ss.length; i++) ss[i].ini += s.compassos;
    depoisDeMudar(t('Mais uma parte:') + ' ' + t(s.nome) + ' (' + tempo(d * spb()) + ').'); return true;
  }

  // ---------- Sofia: pedidos por texto viram mudanças no projeto ----------
  var SUG = ['Tira a voz', 'Deixa mais animada', 'Repete o refrão', 'Mais devagar', 'Como treino o solo?', 'Melhora a mistura'], SUG_C = ['Deixa mais animada', 'Troca para bossa nova', 'Põe uma sanfona', 'Estende a música', 'Melhora a mistura', 'Repete o refrão'];
  function folhaSofia(foco) {
    var c = UI.conversa = UI.conversa || [], sug = PJ.secoes ? SUG_C : SUG.filter(function (x) { return x !== 'Tira a voz' || acha('voz'); });
    folha(ic('ia') + 'Sofia', '<div class="so-log" id="so-log" aria-live="polite">' + (c.length ? c.map(function (m) { return '<div class="so-m ' + m.de + '"><p>' + esc(m.x) + '</p>' + (m.fez && m.fez.length ? '<ul>' + m.fez.map(function (f) { return '<li>' + ic('check') + esc(f) + '</li>'; }).join('') + '</ul>' : '') + '</div>'; }).join('') : '<div class="so-m ela"><p>' + esc(t('Oi! Diga o que você quer mudar nesta música e eu mexo no estúdio para você. Dá para desfazer sempre.')) + '</p></div>') + (UI.pensa ? '<div class="so-m ela so-pensa"><p><i></i><i></i><i></i></p></div>' : '') + '</div>'
      + '<div class="st-chips-g so-sug">' + sug.map(function (x) { return '<button type="button" class="st-chip st-chip-p" data-e="sofia-sug" data-v="' + esc(t(x)) + '"' + (UI.pensa ? ' disabled' : '') + '>' + esc(t(x)) + '</button>'; }).join('') + '</div>'
      + '<div class="so-entra"><input type="text" id="so-txt" maxlength="400" aria-label="' + esc(t('Peça uma mudança')) + '" placeholder="' + esc(t('Ex.: abaixa a bateria no geral e deixa a voz com eco')) + '"><button type="button" class="st-play so-envia" data-e="sofia-manda" aria-label="' + esc(t('Enviar')) + '"' + (UI.pensa ? ' disabled' : '') + '>' + ic('envia') + '</button></div>'
      + '<p class="muted so-nota">' + esc(CFG.logado ? t('Pedidos simples são feitos na hora. Os outros usam IA e contam como uma pergunta do dia. A IA pode errar.') : t('Pedidos simples são feitos na hora. Para conversar com a IA, entre na sua conta.')) + (CFG.logado ? '' : ' <a href="' + esc(CFG.entrar || '/') + '">' + esc(t('Entrar')) + '</a>') + '</p>', 'st-folha-sofia');
    var lg = $('#so-log'), i = $('#so-txt'); lg.scrollTop = lg.scrollHeight; i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); pedeSofia(this.value); } });
    if (foco && !matchMedia('(pointer: coarse)').matches) i.focus({ preventScroll: true });
  }
  function ctxSofia() {
    var e = A.estado();
    return { papeis: PJ.faixas.map(function (f) { return f.papel; }), tom: e.tom, vel: e.vel, partes: partesLista().map(function (p) { return p.tipo; }), faixas: PJ.faixas, estilos: PJ.secoes || PJ.receita ? Object.keys(C.ESTILOS) : [], insts: PAPEIS_INST, presets: Object.keys(PRESETS) };
  }
  function pedeSofia(txt) {
    txt = String(txt || '').trim(); if (!txt || UI.pensa || !PJ) return;
    var id = PJ.id, x = ctxSofia(), direto = P.comando(txt, x);
    UI.conversa.push({ de: 'eu', x: txt });
    if (direto) { var fez = executa(P.acoes(direto, x)); UI.conversa.push({ de: 'ela', x: fez.length ? t('Feito!') : t('Isso já está assim.'), fez: fez }); folhaSofia(true); return; }
    if (!CFG.logado || !CFG.est || !CFG.iaLigada) { UI.conversa.push({ de: 'ela', x: CFG.iaLigada ? t('Para esse pedido eu preciso da IA. Entre na sua conta grátis e peça de novo. Sem conta eu faço pedidos simples, como "tira a voz" ou "mais devagar".') : t('Esse pedido eu ainda não sei fazer. Tente algo simples, como "tira a voz" ou "mais devagar".') }); folhaSofia(true); return; }
    UI.pensa = true; folhaSofia();
    var ac = acordesLista() || [], estado = { nome: PJ.nome, criada: !!PJ.secoes, comVoz: !!PJ.receita, estilo: PJ.estilo || '', tomOriginal: PJ.tom || '', tomSemitons: x.tom, bpm: Math.round(PJ.bpm), velocidade: Math.round(x.vel * 100), masterizar: !!PJ.masterizar, faixas: PJ.faixas.slice(0, 16).map(function (f) { return { id: f.id, papel: f.papel, tipo: f.tipo, nome: f.nome, som: f.kit || f.inst || '', volume: Math.round(f.vol * 100), mudo: !!f.mudo, solo: !!f.solo }; }), partes: x.partes.join(''), acordes: ac.slice(0, 16).map(function (a) { return a.a; }).join(' '), sons: PAPEIS_INST, presets: x.presets, estilos: PJ.secoes ? x.estilos : [], antes: UI.conversa.slice(-5, -1).map(function (m) { return (m.de === 'eu' ? 'pessoa: ' : 'Sofia: ') + m.x; }) };
    mandaJson(CFG.est.sofia, { pedido: txt, estado: JSON.stringify(estado) }, 'Não consegui responder agora. Tente de novo daqui a pouco.').then(function (j) {
      if (!PJ || PJ.id !== id) return; UI.conversa.push({ de: 'ela', x: j.resposta, fez: executa(P.acoes(j.acoes, ctxSofia())) });
    }).catch(function (e) { UI.conversa.push({ de: 'ela', x: e.message }); }).then(function () { UI.pensa = false; var f = $('#st-folha-corpo') || $('#so-log'); if (PJ && PJ.id === id && f) folhaSofia(true); });
  }
  /** Faz as ações já conferidas e diz o que mudou. Tudo entra num só desfazer. */
  function executa(l) {
    var fez = [], marcou = false, motor = false, mk = function () { if (!marcou) { marca(); marcou = true; } motor = true; }, nesima = function (o) { return partesLista().filter(function (p) { return p.tipo === o.parte; })[(o.n || 1) - 1] || partesLista().filter(function (p) { return p.tipo === o.parte; })[0]; };
    l.forEach(function (o) {
      var f = o.faixa ? faixa(o.faixa) : null, p, v; if (o.faixa && !f) return;
      switch (o.faz) {
        case 'volume': v = lim(o.mais != null ? f.vol + o.mais / 100 : o.valor / 100, 0, 1.25); if (Math.abs(v - f.vol) < 0.005) break; mk(); f.vol = v; fez.push(f.nome + ': ' + t('volume') + ' ' + Math.round(v * 100) + '%'); break;
        case 'pan': mk(); f.pan = o.valor / 100; fez.push(f.nome + ': ' + (o.valor === 0 ? t('no centro') : (o.valor < 0 ? t('à esquerda') : t('à direita')) + ' ' + Math.abs(o.valor) + '%')); break;
        case 'mudo': if (!!f.mudo === o.sim) break; mk(); f.mudo = o.sim; fez.push(f.nome + ': ' + (o.sim ? t('calada') : t('de volta'))); break;
        case 'solo': if (!!f.solo === o.sim) break; mk(); f.solo = o.sim; fez.push(o.sim ? t('Tocando só') + ' ' + f.nome : f.nome + ': ' + t('solo desligado')); break;
        case 'tudo': mk(); PJ.faixas.forEach(function (x) { x.mudo = x.solo = false; }); fez.push(t('Todas as faixas soando')); break;
        case 'tom': if (o.valor === A.estado().tom) break; mudaTom(o.valor); fez.push(t('Tom') + ': ' + (PJ.tom ? tomAtual() + ' (' + sinal(o.valor) + ')' : sinal(o.valor))); break;
        case 'velocidade': if (Math.round(A.estado().vel * 100) === o.valor) break; A.define({ vel: o.valor / 100 }); guardaPratica(); pintaChips(); fez.push(t('Velocidade') + ': ' + o.valor + '%'); break;
        case 'laco': if (o.sim === false) { if (PJ.laco.on) { alternaLaco(); fez.push(t('Repetição desligada')); } break; } p = nesima(o); if (p) { repeteParte(p); fez.push(t('Repetindo') + ': ' + nomeParte(p)); } break;
        case 'ir': p = nesima(o); if (p) { vaiPara(p.a); fez.push(t('Indo para') + ': ' + nomeParte(p)); } break;
        case 'metronomo': if (!!PJ.metro === o.sim) break; PJ.metro = o.sim; A.define({ metro: o.sim }); muda(true); pinta(); fez.push(t('Metrônomo') + ': ' + (o.sim ? t('ligado') : t('desligado'))); break;
        case 'masterizar': mk(); PJ.masterizar = o.sim; fez.push(t('Masterizar') + ': ' + (o.sim ? t('ligado') : t('desligado'))); break;
        case 'efeito': mk(); f.fx = JSON.parse(JSON.stringify(PRESETS[o.valor])); fez.push(f.nome + ': ' + t('efeito') + ' ' + t({ limpo: 'Limpo', voz: 'Voz', violao: 'Violão', baixo: 'Baixo', bateria: 'Bateria', guitarra: 'Guitarra com drive' }[o.valor])); break;
        case 'som': mk(); if (f.papel === 'bateria') { f.kit = o.valor; f.nome = t(S.KITS[o.valor].nome); } else { f.inst = o.valor; f.nome = t(S.INST[o.valor].nome); } fez.push(t('Som novo') + ': ' + f.nome); break;
        case 'refazer': mk(); v = baseComp(); if (v) { p = C.faixa(v, f.papel, { kit: f.kit, inst: f.inst }, (Math.random() * 4294967295) >>> 0); f.semente = p.semente; f.clipes = p.clipes.map(function (c) { return { id: 'c' + uid(), ini: c.ini, dur: c.dur, secao: c.secao, notas: c.notas }; }); fez.push(t('Outra versão') + ': ' + f.nome); } break;
        case 'adicionar': v = baseComp(PJ.estiloAcomp); if (!v) break; p = C.faixa(v, o.papel, o.papel === 'bateria' ? { kit: o.valor } : { inst: o.valor }, (Math.random() * 4294967295) >>> 0); if (!p.clipes.length) break; mk(); p = faixaInst(p); PJ.faixas.push(p); fez.push(t('Faixa nova:') + ' ' + p.nome); break;
        case 'estilo': if (PJ.secoes && o.valor !== PJ.estilo) { trocaEstilo(o.valor); marcou = true; fez.push(t('Estilo novo:') + ' ' + t(C.ESTILOS[o.valor].nome)); } break;
        case 'estender': if (PJ.secoes && estende()) { marcou = true; fez.push(t('Música estendida')); } break;
        case 'treino': ligaTreino(o.de, o.ate, 5); fez.push(t('Treino ligado:') + ' ' + o.de + '% → ' + o.ate + '%'); break;
      }
    });
    if (motor) { muda(); pintaTudo(); }
    return fez;
  }

  // ---------- mixer ----------
  function pintaMixer() {
    var v = $('#st-v-mixer'); if (!v) return;
    v.innerHTML = '<div class="st-mix">' + PJ.faixas.map(function (f) {
      return '<div class="st-canal" style="--cor:' + esc(f.cor) + '"><div class="st-canal-c"><span class="st-canal-n">' + ic(icone(f)) + '<span>' + esc(f.nome) + '</span></span>'
        + '<button type="button" class="st-ms" data-e="mudo" data-f="' + f.id + '" aria-pressed="' + !!f.mudo + '" aria-label="' + esc(t('Calar') + ' ' + f.nome) + '">M</button><button type="button" class="st-ms" data-e="solo" data-f="' + f.id + '" aria-pressed="' + !!f.solo + '" aria-label="' + esc(t('Ouvir só') + ' ' + f.nome) + '">S</button>'
        + '<button type="button" class="st-bt" data-e="fx" data-f="' + f.id + '" aria-label="' + esc(t('Efeitos de') + ' ' + f.nome) + '">' + ic('botao') + '</button></div>'
        + '<label class="st-sl">' + ic('som') + '<span class="sr">' + esc(t('Volume')) + '</span><input type="range" min="0" max="125" value="' + Math.round((f.vol == null ? 0.8 : f.vol) * 100) + '" data-vol="' + f.id + '"></label>'
        + '<label class="st-sl st-sl-pan"><b>E</b><span class="sr">' + esc(t('Esquerda e direita')) + '</span><input type="range" min="-100" max="100" value="' + Math.round((f.pan || 0) * 100) + '" data-pan="' + f.id + '"><b>D</b></label>'
        + '<i class="st-canal-med" data-med="' + f.id + '"><b></b></i></div>';
    }).join('')
      + '<div class="st-canal st-master"><div class="st-canal-c"><span class="st-canal-n">' + ic('mixer') + '<span>' + esc(t('Saída')) + '</span></span></div><label class="st-sl">' + ic('som') + '<span class="sr">' + esc(t('Volume geral')) + '</span><input type="range" min="0" max="150" value="' + Math.round((PJ.volume == null ? 1 : PJ.volume) * 100) + '" data-p="mvol"></label>'
      + '<label class="tt-check"><input type="checkbox" data-p="masterizar"' + (PJ.masterizar ? ' checked' : '') + '> <span><b>' + esc(t('Masterizar')) + '</b> ' + esc(t('som mais forte e equilibrado no fim')) + '</span></label></div></div>';
  }
  function medidoresMixer() { $$('[data-med]').forEach(function (m) { var b = m.firstChild; if (b) b.style.transform = 'scaleX(' + A.nivel(m.getAttribute('data-med')).toFixed(3) + ')'; }); }

  // ---------- folhas (painéis que sobem de baixo) ----------
  function folha(titulo, html, cls) {
    var f = $('#st-folha'), fu = $('#st-fundo'); if (!f) return;
    var nova = f.hidden || f.className !== 'st-folha' + (cls ? ' ' + cls : '');   // folha que abre agora (e não a mesma redesenhada)
    f.className = 'st-folha' + (cls ? ' ' + cls : '');
    f.innerHTML = '<div class="st-folha-cab"><h3>' + titulo + '</h3><button type="button" class="st-bt" data-e="fecha-folha" aria-label="' + esc(t('Fechar')) + '">' + ic('x') + '</button></div><div class="st-folha-corpo">' + html + '</div>';
    f.hidden = false; fu.hidden = false; entrada.marcou = 0;
    var b = f.querySelector('.st-folha-corpo [aria-checked="true"], .st-folha-corpo button:not([disabled]), .st-folha-corpo input, .st-folha-corpo select'); if (nova) f.scrollTop = 0;
    if (b && !matchMedia('(pointer: coarse)').matches) b.focus({ preventScroll: true });   // teclado: o foco entra na folha sem rolar
  }
  function fechaFolha() { var f = $('#st-folha'); if (!f) return; UI.escolhe = null; f.hidden = true; $('#st-fundo').hidden = true; UI.ed = null; entrada.marcou = 0; }
  function botao(a, i, txt, sub, extra) { return '<button type="button" class="st-op" data-e="' + a + '"' + (extra || '') + '>' + ic(i) + '<span><b>' + esc(t(txt)) + '</b>' + (sub ? '<small>' + esc(t(sub)) + '</small>' : '') + '</span></button>'; }
  function slider(rot, attr, min, max, val, saida) { return '<label class="st-sl2"><span>' + esc(t(rot)) + '</span><input type="range" min="' + min + '" max="' + max + '" value="' + val + '" ' + attr + '><output>' + saida + '</output></label>'; }
  function guardaPratica() { var e = A.estado(); PJ.vel = Math.round(e.vel * 100) / 100; muda(true); pinta(); }   // velocidade guardada no projeto
  // ---------- tom da música: fica guardado no projeto (PJ.transp) e o tom original nunca se perde ----------
  function mudaTom(n, avisa) {
    n = Math.max(-6, Math.min(6, Math.round(+n) || 0));
    var antes = A.estado().tom;
    A.define({ tom: n }); PJ.transp = n; muda(true);
    pintaChips(); pintaTL(); idxAc = -1; if (UI.vista === 'palco') pintaLetra(); pinta();
    var fo = $('#st-folha'); if (fo && !fo.hidden) { if ($('#st-folha-tom')) folhaTom(); else if ($('#st-tom-v')) folhaPratica(); }
    if (avisa && n !== antes) aviso(n ? t('Tom mudado. Fica guardado neste projeto.') : t('De volta ao tom original.'));
  }
  function folhaTom() {
    var tr = A.estado().tom, k = PJ.tom && AC ? AC.tom(PJ.tom) : null, h = '';
    h += '<p class="muted" id="st-folha-tom">' + esc(t('Escolha o tom e o estúdio muda a música e os acordes na hora, mesmo tocando.')) + '</p>';
    h += '<div class="st-tom-cab">' + (k ? '<div><small>' + esc(t('Original')) + '</small><b translate="no">' + esc(PJ.tom) + '</b></div>' + ic('seta') : '')
      + '<div class="agora"><small>' + esc(t('Agora')) + '</small><b translate="no">' + esc(k ? tomNome(PJ.tom, tr) : sinal(tr)) + '</b><span>' + (tr ? esc(sinal(tr) + ' ' + t(Math.abs(tr) === 1 ? 'semitom' : 'semitons')) : esc(t('tom original'))) + '</span></div></div>';
    if (k) {
      h += '<div class="st-tom-leg"><span>' + esc(t('Mais grave')) + '</span><span>' + esc(t('Mais agudo')) + '</span></div><div class="st-tom-grade" role="radiogroup" aria-label="' + esc(t('Tom da música')) + '">';
      for (var d = -6; d <= 5; d++) h += '<button type="button" class="st-tom-k' + (d ? '' : ' orig') + '" role="radio" aria-checked="' + (d === tr || (d === -6 && tr === 6)) + '" data-e="tom-ir" data-v="' + d + '"><b translate="no">' + esc(tomNome(PJ.tom, d)) + '</b><small>' + (d ? sinal(d) : esc(t('original'))) + '</small></button>';
      h += '</div>';
    }
    h += '<div class="st-pr"><span class="st-pr-r">' + esc(t('Meio tom')) + '</span><div class="st-tom"><button type="button" class="st-bt" data-e="tom-" aria-label="' + esc(t('Meio tom abaixo')) + '"' + (tr <= -6 ? ' disabled' : '') + '>−</button><output>' + sinal(tr) + '</output><button type="button" class="st-bt" data-e="tom+" aria-label="' + esc(t('Meio tom acima')) + '"' + (tr >= 6 ? ' disabled' : '') + '>+</button></div></div>';
    h += botao('tom-orig', 'desfaz', 'Voltar ao tom original', 'O áudio e os acordes voltam a ser como eram.', tr ? '' : ' disabled');
    h += '<p class="muted">' + esc(t('O tom escolhido fica guardado neste projeto: a música abre sempre nele. Gravar, exportar e levar a cifra para o tocatudo também usam o tom novo. No áudio, mudanças pequenas soam mais naturais.')) + '</p>';
    folha(ic('tom') + esc(t('Tom da música')), h, 'st-folha-tom');
  }
  function folhaPratica() {
    var e = A.estado(), c = UI.contagem, l = PJ.laco;
    folha(ic('vel') + esc(t('Praticar')),
      '<div class="st-pr">' + slider('Velocidade', 'data-p="vel" step="5"', 50, 150, Math.round(e.vel * 100), Math.round(e.vel * 100) + '%') + '<div class="st-seg">' + [75, 90, 100].map(function (x) { return '<button type="button" data-e="vel" data-v="' + x + '" aria-pressed="' + (Math.round(e.vel * 100) === x) + '">' + x + '%</button>'; }).join('') + '</div>'
      + (e.vel !== 1 ? '<p class="muted">' + esc(t('Fica guardado neste projeto. 100% volta à velocidade original.')) + '</p>' : '') + '</div>'
      + '<div class="st-pr"><span class="st-pr-r">' + esc(t('Tom')) + '</span><div class="st-tom"><button type="button" class="st-bt" data-e="tom-" aria-label="' + esc(t('Meio tom abaixo')) + '"' + (e.tom <= -6 ? ' disabled' : '') + '>−</button><output id="st-tom-v">' + sinal(e.tom) + (PJ.tom ? ' · <span translate="no">' + esc(tomAtual()) + '</span>' : '') + '</output><button type="button" class="st-bt" data-e="tom+" aria-label="' + esc(t('Meio tom acima')) + '"' + (e.tom >= 6 ? ' disabled' : '') + '>+</button></div>'
      + '<div class="st-seg">' + (PJ.tom ? '<button type="button" data-e="tom-folha">' + esc(t('Escolher o tom')) + '</button>' : '') + (e.tom ? '<button type="button" data-e="tom-orig">' + esc(t('Tom original')) + (PJ.tom ? ' · <span translate="no">' + esc(PJ.tom) + '</span>' : '') + '</button>' : '') + '</div>'
      + (e.tom ? '<p class="muted">' + esc(t('Fica guardado neste projeto.')) + '</p>' : '') + '</div>'
      + '<div class="st-pr"><span class="st-pr-r">' + esc(t('Contagem antes de tocar')) + '</span><div class="st-seg">' + [[0, 'Nenhuma'], [1, '1 compasso'], [2, '2 compassos']].map(function (x) { return '<button type="button" data-e="cont" data-v="' + x[0] + '" aria-pressed="' + (c === x[0]) + '">' + esc(t(x[1])) + '</button>'; }).join('') + '</div></div>'
      + '<div class="st-pr"><span class="st-pr-r">' + esc(t('Trecho para repetir')) + '</span><div class="st-seg"><button type="button" data-e="marcaA">' + esc(t('Começa aqui')) + '</button><button type="button" data-e="marcaB">' + esc(t('Acaba aqui')) + '</button><button type="button" data-e="laco-limpa">' + esc(t('Limpar')) + '</button></div>'
      + (l.b > l.a + 0.2 ? '<p class="muted">' + esc(t('Trecho:')) + ' ' + tempo(l.a) + ' – ' + tempo(l.b) + (l.on ? ' · ' + esc(t('repetindo')) : '') + '</p>' : '<p class="muted">' + esc(t('Ou arraste na régua dos compassos, em Faixas.')) + '</p>')
      + (partesLista().length ? '<div class="st-chips-g">' + partesLista().map(function (s, i) { return '<button type="button" class="st-chip" data-e="laco-sec" data-i="' + i + '">' + esc(nomeParte(s)) + '</button>'; }).join('') + '</div>' : '') + '</div>'
      + htmlTreino()
      + (PJ.origem === 'separada' && PJ.analise ? '<div class="st-pr"><span class="st-pr-r">' + esc(t('Grade do metrônomo')) + '</span><div class="st-seg"><button type="button" data-e="grade" data-v="-0.03">' + esc(t('Antes')) + '</button><button type="button" data-e="grade" data-v="0.03">' + esc(t('Depois')) + '</button><button type="button" data-e="bpmfino" data-v="-0.1">− BPM</button><button type="button" data-e="bpmfino" data-v="0.1">+ BPM</button></div><p class="muted">' + esc(t('Se o clique não bate com a música, ajuste aqui com o metrônomo ligado.')) + ' ' + PJ.bpm.toFixed(2) + ' BPM</p></div>'
        : '<div class="st-pr"><label class="st-sl2"><span>' + esc(t('Andamento do projeto (BPM)')) + '</span><input type="number" min="40" max="220" value="' + Math.round(PJ.bpm) + '" data-p="bpm-proj"></label></div>'));
  }
  function folhaExportar() {
    var temInst = PJ.faixas.some(function (f) { return f.tipo === 'inst'; }), temAc = !!(acordesLista() || []).length, e = A.estado();
    folha(ic('baixar') + esc(t('Exportar')),
      botao('ex-mp3', 'onda', 'Música inteira (MP3)', 'Arquivo leve, bom para mandar por mensagem e ouvir no celular.')
      + (mais().limita ? '' : botao('ex-wav', 'onda', 'Música inteira (WAV)', e.vel !== 1 || e.tom ? 'Com o mixer e os efeitos, na velocidade e no tom de agora.' : 'Com o volume, o pan e os efeitos do mixer.')
      + botao('ex-faixas', 'faixas', 'Cada faixa em um arquivo (WAV)', 'Para abrir em outro programa de áudio.'))
      + (temInst ? botao('ex-midi', 'notas', 'Notas (MIDI)', 'Bateria, baixo, acordes e melodia para editar em outro programa.') : '')
      + (temAc ? botao('ex-cifra', 'cifra', 'Cifra no tocatudo', 'Acordes' + (PJ.secoes && PJ.secoes.some(function (s) { return s.letra; }) ? ' e letra' : '') + ' para tocar com rolagem e pedal.') : '')
      + '<p class="muted">' + esc(t('Os arquivos são feitos aqui no aparelho.')) + ' ' + esc(t(mais().limita ? 'Em WAV e com cada faixa separada, só no TOCATU Mais.' : 'WAV tem a melhor qualidade; MP3 ocupa menos espaço.')) + '</p>' + (mais().limita ? botaoMais() : ''));
  }
  function folhaMais() {
    var sep = PJ.origem === 'separada' && PJ.separacao && PJ.separacao.pronto && (PJ.separacao.pedido || []).length < 3;
    folha(ic('mais') + esc(t('Projeto')),
      botao('renomear', 'editar', 'Renomear') + botao('duplicar-proj', 'duplica', 'Fazer uma cópia do projeto')
      + (sep ? botao('separa', 'separar', 'Separar a banda inteira', 'Voz, bateria, baixo e outros.', ' data-q="voz,bateria,baixo"') : '')
      + '<div class="st-pr">' + slider('Atraso da gravação', 'data-p="ajuste" step="5"', -50, 250, UI.ajusteMs, UI.ajusteMs + ' ms') + '<p class="muted">' + esc(t('Se o que você grava fica atrasado em relação à base, aumente este valor.')) + '</p></div>'
      + botao('apagar-proj', 'lixo', 'Apagar projeto', 'Apaga o projeto e o áudio dele deste aparelho.'));
  }
  var PAPEIS_INST = { bateria: Object.keys(S.KITS), baixo: ['baixo', 'baixosynth'], acordes: ['piano', 'epiano', 'violao', 'guitarra', 'drive', 'orgao', 'sanfona', 'cordas'], pad: ['pad', 'cordas', 'orgao'], melodia: ['synth', 'flauta', 'piano', 'epiano', 'guitarra', 'sanfona', 'sinos', 'cordas'] };
  function folhaAdd() {
    var ok = !!((PJ.secoes && PJ.secoes.length) || ((acordesLista() || []).length && PJ.bpm));
    folha(ic('mais1') + esc(t('Adicionar faixa')),
      '<div class="st-ops">' + botao('add-gravar', 'mic', 'Gravar voz ou instrumento', 'Com contagem e metrônomo. Use fones.')
      + botao('add-canto', 'notas', 'Cantarolar uma melodia', 'O que você cantar vira notas de um instrumento.')
      + '<label class="st-op">' + ic('subir') + '<span><b>' + esc(t('Importar áudio')) + '</b><small>' + esc(t('MP3, WAV ou M4A como uma faixa nova.')) + '</small></span><input type="file" id="st-imp" accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg" hidden></label>'
      + ['bateria', 'baixo', 'acordes', 'pad', 'melodia'].map(function (p) { return botao('add-papel', p === 'acordes' ? 'piano' : p === 'melodia' ? 'synth' : p, NOMES_PAPEL[p], ok ? 'Gerada para acompanhar esta música.' : 'Precisa dos acordes: separe a música ou crie uma.', ' data-papel="' + p + '"' + (ok ? '' : ' disabled')); }).join('') + '</div>');
  }
  function folhaPapel(papel) {
    var l = PAPEIS_INST[papel], est = !PJ.secoes ? '<label class="st-sl2"><span>' + esc(t('Estilo do acompanhamento')) + '</span><select id="st-est-acomp">' + Object.keys(C.ESTILOS).map(function (k) { return '<option value="' + k + '"' + ((PJ.estiloAcomp || 'pop') === k ? ' selected' : '') + '>' + esc(t(C.ESTILOS[k].nome)) + '</option>'; }).join('') + '</select></label>' : '';
    folha(ic(papel === 'bateria' ? 'bateria' : papel === 'baixo' ? 'baixo' : 'notas') + esc(t(NOMES_PAPEL[papel])), est + '<div class="st-ops">' + l.map(function (i) {
      var nome = papel === 'bateria' ? S.KITS[i].nome : S.INST[i].nome;
      return botao('add-inst', papel === 'bateria' ? 'bateria' : S.INST[i].icone, nome, '', ' data-papel="' + papel + '" data-v="' + i + '"');
    }).join('') + '</div>');
  }
  function folhaFaixa(f) {
    if (!f) return;
    var l = f.tipo === 'inst' ? PAPEIS_INST[f.papel] || [] : [];
    folha(ic(icone(f)) + esc(f.nome),
      '<label class="st-sl2"><span>' + esc(t('Nome')) + '</span><input type="text" maxlength="40" value="' + esc(f.nome) + '" data-p="nome-faixa" data-f="' + f.id + '"></label>'
      + (l.length ? '<p class="st-pr-r">' + esc(t(f.papel === 'bateria' ? 'Bateria' : 'Instrumento')) + '</p><div class="st-chips-g">' + l.map(function (i) { var at = f.papel === 'bateria' ? f.kit === i : f.inst === i; return '<button type="button" class="st-chip" data-e="troca-inst" data-f="' + f.id + '" data-v="' + i + '" aria-checked="' + at + '">' + esc(t(f.papel === 'bateria' ? S.KITS[i].nome : S.INST[i].nome)) + '</button>'; }).join('') + '</div>' : '')
      + '<div class="st-ops">' + (f.tipo === 'inst' ? botao('regera-f', 'dado', 'Outra versão', 'O estúdio toca esta parte de outro jeito.', ' data-f="' + f.id + '"') : '')
      + botao('fx', 'botao', 'Efeitos', 'Graves, médios, agudos, drive, compressor, reverb e eco.', ' data-f="' + f.id + '"')
      + (f.papel === 'gravacao' ? botao('grava-aqui', 'mic', 'Gravar nesta faixa', '', ' data-f="' + f.id + '"') : '')
      + botao('apagar-faixa', 'lixo', 'Apagar faixa', '', ' data-f="' + f.id + '"') + '</div>');
  }
  var PRESETS = { limpo: {}, voz: { eq: [-2, 2, 3], comp: true, rev: 0.22, eco: 0.06 }, violao: { eq: [-1, 1, 2], comp: true, rev: 0.18 }, baixo: { eq: [3, 0, -2], comp: true }, bateria: { eq: [2, -1, 2], comp: true, rev: 0.08 }, guitarra: { eq: [1, 2, -1], drive: 0.7, rev: 0.12 } };
  function folhaFx(f) {
    if (!f) return; var x = f.fx || {}, eq = x.eq || [0, 0, 0];
    folha(ic('botao') + esc(t('Efeitos')) + ': ' + esc(f.nome),
      '<div class="st-chips-g">' + Object.keys(PRESETS).map(function (k) { return '<button type="button" class="st-chip" data-e="preset" data-f="' + f.id + '" data-v="' + k + '">' + esc(t({ limpo: 'Limpo', voz: 'Voz', violao: 'Violão', baixo: 'Baixo', bateria: 'Bateria', guitarra: 'Guitarra com drive' }[k])) + '</button>'; }).join('') + '</div>'
      + slider('Graves', 'data-fx="eq0" data-f="' + f.id + '"', -12, 12, eq[0], (eq[0] > 0 ? '+' : '') + eq[0] + ' dB') + slider('Médios', 'data-fx="eq1" data-f="' + f.id + '"', -12, 12, eq[1], (eq[1] > 0 ? '+' : '') + eq[1] + ' dB') + slider('Agudos', 'data-fx="eq2" data-f="' + f.id + '"', -12, 12, eq[2], (eq[2] > 0 ? '+' : '') + eq[2] + ' dB')
      + slider('Drive (distorção)', 'data-fx="drive" data-f="' + f.id + '"', 0, 100, Math.round((x.drive || 0) * 100), Math.round((x.drive || 0) * 100) + '%')
      + slider('Reverb', 'data-fx="rev" data-f="' + f.id + '"', 0, 100, Math.round((x.rev || 0) * 100), Math.round((x.rev || 0) * 100) + '%') + slider('Eco', 'data-fx="eco" data-f="' + f.id + '"', 0, 100, Math.round((x.eco || 0) * 100), Math.round((x.eco || 0) * 100) + '%')
      + '<label class="tt-check"><input type="checkbox" data-p="comp" data-f="' + f.id + '"' + (x.comp ? ' checked' : '') + '> <span><b>' + esc(t('Compressor')) + '</b> ' + esc(t('deixa o volume mais constante')) + '</span></label>');
  }
  function folhaGanho(f, c) {
    if (!c) return;
    folha(ic('som') + esc(t('Volume e fade')), slider('Volume do clipe', 'data-p="ganho"', 0, 200, Math.round((c.ganho == null ? 1 : c.ganho) * 100), Math.round((c.ganho == null ? 1 : c.ganho) * 100) + '%')
      + slider('Entrada suave (fade in)', 'data-p="fi" step="10"', 0, 4000, Math.round((c.fi || 0) * 1000), Math.round((c.fi || 0) * 1000) + ' ms') + slider('Saída suave (fade out)', 'data-p="fo" step="10"', 0, 4000, Math.round((c.fo || 0) * 1000), Math.round((c.fo || 0) * 1000) + ' ms'));
  }
  function folhaAcorde(x) {
    var b = Math.floor(((x.t - (PJ.grade || 0)) / spb() + 0.01) / 4), sec = null, s, bar;
    for (var i = 0; i < PJ.secoes.length; i++) { s = PJ.secoes[i]; if (b >= s.ini && b < s.ini + s.compassos) { sec = i; bar = b - s.ini; break; } }
    if (sec == null) return;
    var k = C.tomInfo(PJ.tom || 'C'), sug = (k.modo === 'menor' ? ['i', 'iv', 'v', 'VI', 'III', 'VII', 'V7', 'ii7b5', 'i7', 'iv7'] : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'V7', 'ii7', 'Imaj7', 'IVmaj7', 'vi7', 'bVII']).map(function (g) { return C.grau(g, k.pc, k.modo, k.bemol); });
    UI.acordeEd = { sec: sec, bar: bar, de: x.a };
    folha(ic('acordes') + esc(t('Trocar acorde')) + ' · ' + esc(t(PJ.secoes[sec].nome)) + ' ' + (bar + 1),
      '<p class="muted">' + esc(t('O baixo, os acordes e o pad acompanham a troca. A melodia continua igual (dá para gerar outra).')) + '</p><div class="st-chips-g">' + sug.map(function (a) { return '<button type="button" class="st-chip st-chip-ac" data-e="troca-acorde" data-v="' + esc(a) + '" aria-checked="' + (a === x.a) + '" translate="no">' + esc(nomeAc(a)) + '</button>'; }).join('') + '</div>'
      + '<label class="st-sl2"><span>' + esc(t('Outro acorde')) + '</span><input type="text" id="st-ac-livre" maxlength="12" placeholder="Ex.: F#m7" translate="no"></label><button type="button" class="btn go" data-e="troca-acorde-livre">' + ic('check') + '<span>' + esc(t('Usar este acorde')) + '</span></button>');
  }
  function trocaAcorde(nome) {
    var e = UI.acordeEd; if (!e || !AC.notas(nome)) { aviso(t('Não reconheci este acorde.')); return; }
    marca();
    var s = PJ.secoes[e.sec], barra = s.acordes[e.bar], j = barra.indexOf(e.de);
    if (j >= 0) barra[j] = nome; else s.acordes[e.bar] = [nome];
    PJ.faixas.forEach(function (f) {
      if (f.tipo !== 'inst' || ['baixo', 'acordes', 'pad'].indexOf(f.papel) < 0 || f.semente == null) return;
      var g = C.faixa(PJ, f.papel, { inst: f.inst }, f.semente);
      f.clipes.forEach(function (c) { if (c.secao !== e.sec) return; var nc = g.clipes.filter(function (x) { return x.secao === e.sec; })[0]; if (nc) c.notas = nc.notas; });
    });
    fechaFolha(); muda(); pintaTL(); if (UI.vista === 'palco') pintaLetra();
  }
  function confirma(b, txt, fn) {
    if (b.getAttribute('data-certo')) { fn(); return; }
    b.setAttribute('data-certo', '1'); var sp = b.querySelector('b') || b.querySelector('span'), ant = sp.textContent; sp.textContent = t(txt);
    setTimeout(function () { if (b.isConnected) { b.removeAttribute('data-certo'); sp.textContent = ant; } }, 4000);
  }
  var acoesFolha = {
    vel: function (b) { A.define({ vel: +b.getAttribute('data-v') / 100 }); guardaPratica(); pintaChips(); folhaPratica(); },
    'tom-': function () { mudaTom(A.estado().tom - 1); },
    'tom+': function () { mudaTom(A.estado().tom + 1); },
    'tom-ir': function (b) { mudaTom(+b.getAttribute('data-v'), true); },
    'tom-orig': function () { mudaTom(0, true); },
    'tom-folha': function () { folhaTom(); },
    cont: function (b) { UI.contagem = +b.getAttribute('data-v'); guardaPref('contagem', UI.contagem); folhaPratica(); },
    marcaA: function () { var p = encaixa(null, A.posicao()); PJ.laco.a = p; if (!(PJ.laco.b > p + 0.2)) PJ.laco.b = p + 4 * compS(); PJ.laco.on = true; A.define({ laco: PJ.laco }); muda(true); pintaLaco(); pinta(); folhaPratica(); },
    marcaB: function () { var p = encaixa(null, A.posicao()); if (p <= PJ.laco.a + 0.2) { aviso(t('O fim do trecho precisa vir depois do começo.')); return; } PJ.laco.b = p; PJ.laco.on = true; A.define({ laco: PJ.laco }); muda(true); pintaLaco(); pinta(); folhaPratica(); },
    'laco-limpa': function () { PJ.laco = { a: 0, b: 0, on: false }; paraTreino(); A.define({ laco: PJ.laco }); muda(true); pintaLaco(); pinta(); pintaMapa(); folhaPratica(); },
    'laco-sec': function (b) { var s = partesLista()[+b.getAttribute('data-i')]; if (!s) return; repeteParte(s); folhaPratica(); },
    sofia: function () { folhaSofia(); }, 'sofia-manda': function () { pedeSofia($('#so-txt').value); }, 'sofia-sug': function (b) { pedeSofia(b.getAttribute('data-v')); },
    mudar: function () { folhaMudar(); }, 'mudar-estilo': function () { folhaEstilos(); }, 'estilo-ir': function (b) { trocaEstilo(b.getAttribute('data-v')); },
    'mudar-estende': function () { if (PJ.secoes) { estende(); fechaFolha(); } else folhaRefaz('estende'); }, 'mudar-refaz': function () { folhaRefaz('refaz'); }, 'refaz-ir': function (b) { if (PJ.secoes) { refazParte(+b.getAttribute('data-i')); fechaFolha(); } else { UI.escolhe = +b.getAttribute('data-i'); folhaRefaz('refaz'); } },
    'recria-ir': function (b) { var op = b.getAttribute('data-v'), e = $('#rf-letra'); recria(op, { parte: UI.escolhe || 0, letra: e ? e.value.trim() : '' }, b); }, 'mudar-versao': function (b) { if (PJ.secoes) { novaVersao(); fechaFolha(); } else recria('versao', {}, b); },
    'parte-ant': function () { var l = partesLista(), i = indiceParte(A.posicao()); if (l.length) vaiPara(l[Math.max(0, A.posicao() - (l[i] || l[0]).a > 2 ? i : i - 1)].a); }, 'parte-prox': function () { var l = partesLista(), i = indiceParte(A.posicao()); if (l[i + 1]) vaiPara(l[i + 1].a); },
    'parte-repete': function () { var s = parteEm(A.posicao()), l = PJ.laco; if (!s) { alternaLaco(); return; } if (l.on && Math.abs(l.a - s.a) < 0.05 && Math.abs(l.b - s.b) < 0.05) { alternaLaco(); return; } repeteParte(s, true); },
    'parte-folha': function () { folhaParte(); }, 'parte-tipo': function (b) { editaParte('tipo', b.getAttribute('data-v')); }, 'parte-corta': function () { editaParte('corta'); }, 'parte-junta': function () { editaParte('junta'); }, 'parte-refaz': function () { marca(); PJ.partesFixas = false; PJ.partes = null; achaPartes(); muda(true); pintaMapa(); pintaTL(); folhaParte(); },
    mescla: function (b) { mescla(b.getAttribute('data-v')); },
    'treino-liga': function () { ligaTreino(+$('#tr-de').value, +$('#tr-ate').value, +$('#tr-passo').value); }, 'treino-para': function () { paraTreino(); folhaPratica(); },
    'letra-folha': function () { folhaLetra(); }, 'letra-ia': function (b) { tiraLetra(b); }, 'letra-usa': function () { usaTexto(); }, 'letra-sinc': function () { comecaSinc(); }, 'letra-apaga': function (b) { confirma(b, 'Apagar de vez?', function () { marca(); PJ.letraT = null; PJ.ver.letra = false; muda(true); fechaFolha(); pintaLetra(); }); }, 'letra-corrige': function () { corrigeLetra(); }, 'letra-anda': function (b) { andaLetra(+b.getAttribute('data-v')); },
    grade: function (b) { PJ.grade = Math.max(0, (PJ.grade || 0) + +b.getAttribute('data-v')); muda(); pintaTL(); folhaPratica(); },
    bpmfino: function (b) { PJ.bpm = Math.round((PJ.bpm + +b.getAttribute('data-v')) * 100) / 100; muda(); pintaTL(); pintaChips(); folhaPratica(); },
    'ex-mp3': function () { exporta('mp3'); }, 'ex-wav': function () { exporta('wav'); }, 'ex-faixas': function () { exporta('faixas'); }, 'ex-midi': function () { exporta('midi'); }, 'ex-cifra': function () { exporta('cifra'); },
    renomear: function () { fechaFolha(); var n = $('#st-nome'); n.focus(); n.select(); },
    'duplicar-proj': function () { fechaFolha(); duplica(); },
    'apagar-proj': function (b) { confirma(b, 'Apagar de vez?', function () { var id = PJ.id; if (ocupado && W) { W.terminate(); W = null; ocupado = null; } fechaFolha(); PJ = null; A.solta(); apagaProj(id).then(function () { aviso(t('Projeto apagado do aparelho.')); location.hash = ''; }); }); },
    'add-gravar': function () { fechaFolha(); UI.sel = null; gravar('audio'); },
    'add-canto': function () { fechaFolha(); gravar('canto'); },
    'add-papel': function (b) { folhaPapel(b.getAttribute('data-papel')); },
    'add-inst': function (b) { adicionaFaixa(b.getAttribute('data-papel'), b.getAttribute('data-v')); },
    'troca-inst': function (b, f) {
      if (!f) return; var v = b.getAttribute('data-v'), ant = f.papel === 'bateria' ? S.KITS[f.kit].nome : (S.INST[f.inst] || {}).nome, padrao = f.nome === t(ant);
      marca(); if (f.papel === 'bateria') f.kit = v; else { f.inst = v; var I = S.INST[v]; f.fx = f.fx || {}; f.fx.drive = I && I.fx ? I.fx.drive : 0; if (I && I.fx && I.fx.eq) f.fx.eq = I.fx.eq.slice(); }
      if (padrao) f.nome = t(f.papel === 'bateria' ? S.KITS[v].nome : S.INST[v].nome);
      if (f.papel === 'melodia') guardaPref('instCanto', v);
      muda(); pintaFaixas(); folhaFaixa(f); A.previa(f, f.papel === 'bateria' ? 38 : 64, 0.8);
    },
    'regera-f': function (b, f) { fechaFolha(); regeraFaixa(f); },
    'grava-aqui': function (b, f) { if (!f) return; fechaFolha(); UI.sel = { f: f.id, c: f.clipes[0] ? f.clipes[0].id : '' }; gravar('audio'); },
    'apagar-faixa': function (b, f) { confirma(b, 'Apagar de vez?', function () { marca(); PJ.faixas = PJ.faixas.filter(function (x) { return x !== f; }); UI.sel = null; fechaFolha(); muda(); pintaTL(); if (UI.vista === 'mixer') pintaMixer(); }); },
    preset: function (b, f) { marca(); f.fx = JSON.parse(JSON.stringify(PRESETS[b.getAttribute('data-v')] || {})); muda(); folhaFx(f); },
    'troca-acorde': function (b) { trocaAcorde(b.getAttribute('data-v')); },
    'troca-acorde-livre': function () { var v = ($('#st-ac-livre').value || '').trim(), tr = A.estado().tom, b = bemolDe(0); trocaAcorde(tr && AC.notas(v) ? transpoe(v, -tr, b == null ? /^[A-G]b/.test(v) : b) : v); },
    'ed-cel': function (b) { celula(+b.getAttribute('data-r'), +b.getAttribute('data-k')); },
    'ed-ant': function () { UI.ed.bar--; pintaEditor(); }, 'ed-prox': function () { UI.ed.bar++; pintaEditor(); },
    'ed-len': function (b) { UI.ed.len = +b.getAttribute('data-v'); pintaEditor(); }
  };
  function adicionaFaixa(papel, v) {
    var base = baseComp(PJ.estiloAcomp); if (!base) return;
    var g = C.faixa(base, papel, papel === 'bateria' ? { kit: v } : { inst: v }, (Math.random() * 4294967295) >>> 0);
    if (!g.clipes.length) { aviso(t('Este estilo não tem esta parte nesta música. Tente outro estilo.')); return; }
    marca(); var f = faixaInst(g); PJ.faixas.push(f); fechaFolha(); muda(); pintaTL();
    aviso(t('Faixa nova:') + ' ' + f.nome + '. ' + t('Toque no nome da faixa para trocar o som ou gerar outra versão.'));
  }
  function duplica() {
    var novo = JSON.parse(JSON.stringify(PJ)), id = uid(), mapa = {};
    novo.id = id; novo.nome = PJ.nome + ' (' + t('cópia') + ')'; novo.criado = novo.mod = Date.now();
    novo.faixas.forEach(function (f) { f.clipes.forEach(function (c) { if (c.audio) c.audio = mapa[c.audio] || (mapa[c.audio] = id + ':' + c.audio.split(':').slice(1).join(':')); }); });
    if (PJ.origem === 'separada') mapa[PJ.id + ':mix'] = id + ':mix';
    aviso(t('Fazendo a cópia...'));
    Promise.all(Object.keys(mapa).map(function (k) { return leAudioBD(k).then(function (a) { return a ? guardaAudio(mapa[k], a.e, a.d) : null; }); })).then(function () { return guardaProj(novo); }).then(function () { aviso(t('Cópia criada.')); location.hash = 'p/' + id; }).catch(function () { aviso(t('Faltou espaço no aparelho para guardar o projeto.')); });
  }
  function baixa(blob, nome) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome.replace(/[\\/:*?"<>|]+/g, ' ').trim();
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 15000);
  }
  /** Codificador de MP3 (lamejs, LGPL): só é baixado quando alguém pede um MP3. */
  function leMp3() {
    return leMp3.p = leMp3.p || new Promise(function (ok, mal) {
      var s = document.createElement('script'); s.src = '/assets/mp3.js?v=' + encodeURIComponent(CFG.v || ''); s.onload = function () { ok(window.lamejs); };
      s.onerror = function () { leMp3.p = null; s.remove(); mal(new Error('mp3')); }; document.head.appendChild(s);
    });
  }
  /** Dois canais Float32Array em MP3 de 192 kbps. Trabalha aos poucos, para a página não travar. */
  function emMp3(e, d) {
    return leMp3().then(function (L) {
      var cod = new L.Mp3Encoder(2, A.TAXA, 192), passo = 1152 * 60, i = 0, partes = [];
      return new Promise(function (ok, mal) {
        (function mais1() {
          try {
            if (i >= e.length) { var fim = cod.flush(); if (fim.length) partes.push(fim); ok(new Blob(partes, { type: 'audio/mpeg' })); return; }
            var b = cod.encodeBuffer(N.paraInt16(e.subarray(i, i + passo)), N.paraInt16(d.subarray(i, i + passo))); if (b.length) partes.push(b);
            i += passo; setTimeout(mais1, 0);
          } catch (x) { mal(x); }
        })();
      });
    });
  }
  function exporta(tipo) {
    if (mais().limita && (tipo === 'wav' || tipo === 'faixas')) { folhaExportar(); return; }
    var e = A.estado(), nome = PJ.nome || 'tocastudio';
    if (tipo === 'midi') {
      var fs = PJ.faixas.filter(function (f) { return f.tipo === 'inst'; }).map(function (f) {
        return { nome: f.nome, papel: f.papel, inst: f.inst, clipes: f.clipes.map(function (c) { var de = c.de || 0; return { ini: c.ini + (PJ.grade || 0) / spb(), notas: c.notas.filter(function (n) { return n.t >= de && n.t < de + c.dur; }).map(function (n) { return { t: n.t - de, d: Math.min(n.d, de + c.dur - n.t), n: n.n + (f.papel === 'bateria' ? 0 : e.tom), v: n.v }; }) }; }) };
      });
      baixa(new Blob([C.midi(PJ.bpm * e.vel, fs, nome)], { type: 'audio/midi' }), nome + '.mid'); fechaFolha(); aviso(t('Arquivo MIDI pronto.')); return;
    }
    if (tipo === 'cifra') {
      var T = window.Tocatudo, secs = PJ.secoes ? PJ.secoes : C.secoesDoAudio(acordesLista(), PJ.bpm, PJ.grade || 0, durProj());
      if (!T || !T.novaCifra) return;
      var txt = C.cifra(secs.map(function (s) { return { nome: t(s.nome), compassos: s.compassos, letra: s.letra, acordes: s.acordes.map(function (b) { return b.map(function (a) { return nomeAcT(a, 0); }); }) }; }));
      var id = T.novaCifra({ t: nome, a: '', tom: PJ.tom || '', bpm: Math.round(PJ.bpm * e.vel), txt: txt, tr: e.tom });
      fechaFolha(); aviso(t('Cifra criada no tocatudo. Abra a aba Cifras para tocar com rolagem e pedal.')); return id;
    }
    fechaFolha(); aviso(t('Preparando o arquivo... (pode levar alguns segundos)'));
    var lista = tipo === 'faixas' ? PJ.faixas.slice() : [null], k = 0;
    (function prox() {
      if (k >= lista.length) { aviso(t('Pronto. Veja a pasta de downloads.')); return; }
      var f = lista[k++];
      A.exporta(PJ, AUD, { faixas: f ? [f.id] : null, vel: e.vel, tom: e.tom }).then(function (r) {
        return (tipo === 'mp3' ? emMp3(r.e, r.d) : Promise.resolve(new Blob([N.wav(r.e, r.d)], { type: 'audio/wav' }))).then(function (arq) {
          baixa(arq, nome + (f ? ' - ' + f.nome : '') + (tipo === 'mp3' ? '.mp3' : '.wav')); setTimeout(prox, 600);
        });
      }).catch(function () { aviso(t('Não consegui preparar o arquivo neste navegador.')); });
    })();
  }

  // ---------- editor de notas (bateria em grade; demais instrumentos em rolo de piano) ----------
  function editor(f, c) { if (!c) return; UI.ed = { f: f.id, c: c.id, bar: 0, len: f.papel === 'bateria' ? 1 : 2 }; pintaEditor(); }
  function estadoCel(c, n, tk, bat) {
    var r = '';
    c.notas.forEach(function (x) { if (x.n !== n) return; if (Math.abs(x.t - tk) < 0.07) r = bat && x.v >= 0.95 ? 'on forte' : 'on'; else if (!bat && !r && x.t < tk - 0.07 && x.t + x.d > tk + 0.02) r = 'cont'; });
    return r;
  }
  function pintaEditor() {
    var e = UI.ed; if (!e) return;
    var f = faixa(e.f), c = clipe(f, e.c); if (!c) { fechaFolha(); return; }
    var bars = Math.max(1, Math.ceil(c.dur / 4)); e.bar = lim(e.bar, 0, bars - 1);
    var b0 = (c.de || 0) + e.bar * 4, bat = f.papel === 'bateria', linhas = [], m, cel = '';
    if (bat) linhas = S.KITS[f.kit || 'acustica'].pecas.map(function (p) { return { n: S.GM[p], nome: t(S.NOMES_PECAS[p]) }; });
    else {
      var lo = 127, hi = 0; c.notas.forEach(function (n) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); });
      if (hi < lo) { var reg = C.REGISTRO[f.inst] || [60, 84]; lo = reg[0]; hi = reg[1]; }
      lo = Math.max(21, lo - 2); hi = Math.min(108, Math.max(hi + 2, lo + 23));
      var trE = A.estado().tom;                         // o nome é o da nota que soa no tom escolhido
      for (m = hi; m >= lo; m--) linhas.push({ n: m, nome: AC.nome(m + trE, false) + (Math.floor((m + trE) / 12) - 1), preta: [1, 3, 6, 8, 10].indexOf(((m + trE) % 12 + 12) % 12) >= 0 });
    }
    e.linhas = linhas;
    linhas.forEach(function (L, r) {
      cel += '<div class="st-ed-l' + (L.preta ? ' preta' : '') + '"><span translate="no">' + esc(L.nome) + '</span>';
      for (var k = 0; k < 16; k++) { var st = estadoCel(c, L.n, b0 + k / 4, bat); cel += '<button type="button" class="st-ed-c' + (k % 4 === 0 ? ' tempo' : '') + (st ? ' ' + st : '') + '" data-e="ed-cel" data-r="' + r + '" data-k="' + k + '" aria-label="' + esc(L.nome + ', ' + (k + 1)) + '" aria-pressed="' + !!st + '"></button>'; }
      cel += '</div>';
    });
    var corpo = $('#st-folha') && !$('#st-folha').hidden ? raiz.querySelector('.st-ed') : null, sy = corpo ? corpo.scrollTop : null;
    folha(ic('editar') + esc(t('Notas')) + ': ' + esc(f.nome),
      '<div class="st-ed-cab"><button type="button" class="st-bt" data-e="ed-ant" aria-label="' + esc(t('Compasso anterior')) + '"' + (e.bar ? '' : ' disabled') + '>' + ic('voltar') + '</button><span>' + esc(t('Compasso')) + ' ' + (e.bar + 1) + ' ' + esc(t('de')) + ' ' + bars + '</span><button type="button" class="st-bt st-vira" data-e="ed-prox" aria-label="' + esc(t('Próximo compasso')) + '"' + (e.bar < bars - 1 ? '' : ' disabled') + '>' + ic('voltar') + '</button>'
      + (bat ? '' : '<div class="st-seg">' + [[1, '1/16'], [2, '1/8'], [4, '1/4'], [8, '1/2'], [16, '1']].map(function (x) { return '<button type="button" data-e="ed-len" data-v="' + x[0] + '" aria-pressed="' + (e.len === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>')
      + '<button type="button" class="st-bt st-bt-txt" data-e="regera-f" data-f="' + f.id + '">' + ic('dado') + '<span>' + esc(t('Outra versão')) + '</span></button></div>'
      + '<div class="st-ed' + (bat ? ' bat' : '') + '" style="--cor:' + esc(f.cor) + '">' + cel + '</div>'
      + '<p class="muted">' + esc(bat ? t('Toque para pôr uma batida. Toque de novo para deixar forte, e mais uma vez para tirar.') : t('Toque numa casa vazia para pôr uma nota do tamanho escolhido; toque na nota para tirar.')) + '</p>', 'st-folha-ed');
    var novo = raiz.querySelector('.st-ed');
    if (novo) { if (sy != null) novo.scrollTop = sy; else if (!bat) { var on = novo.querySelector('.on'); if (on) novo.scrollTop = Math.max(0, on.parentNode.offsetTop - novo.clientHeight / 2); else novo.scrollTop = novo.scrollHeight / 2 - novo.clientHeight / 2; } }
  }
  function celula(r, k) {
    var e = UI.ed, f = faixa(e.f), c = clipe(f, e.c), L = e.linhas[r]; if (!c || !L) return;
    var tk = (c.de || 0) + e.bar * 4 + k / 4, bat = f.papel === 'bateria', achou = -1;
    marca();
    c.notas.forEach(function (x, i) { if (x.n !== L.n) return; if (Math.abs(x.t - tk) < 0.07 || (!bat && x.t < tk && x.t + x.d > tk + 0.02)) achou = i; });
    if (achou >= 0) { var x = c.notas[achou]; if (bat && x.v < 0.95) x.v = 1; else c.notas.splice(achou, 1); }
    else { c.notas.push({ t: tk, d: bat ? 0.25 : e.len / 4, n: L.n, v: 0.8 }); A.previa(f, L.n, 0.8); }
    c.notas.sort(function (a, b) { return a.t - b.t; });
    muda(); var el = raiz.querySelector('.st-clip[data-c="' + c.id + '"]'); if (el) desenhaClipe(el, f, c);
    pintaEditor();
  }

  // ---------- transporte, medidor e o quadro de cada instante ----------
  function pinta() {
    if (!PJ || !$('#st-transp')) return;
    var b = $('.st-play'), toc = A.tocando(), gr = A.gravando(), e = A.estado();
    b.innerHTML = ic(toc && !gr ? 'pausa' : 'toca'); b.setAttribute('aria-label', toc ? t('Pausar') : t('Tocar')); b.classList.toggle('on', toc);
    var r = $('.st-rec'); r.classList.toggle('on', gr); r.setAttribute('aria-label', gr ? t('Parar a gravação') : t('Gravar')); r.innerHTML = ic(gr ? 'parar' : 'gravar');
    $$('[data-e="laco"]').forEach(function (x) { x.setAttribute('aria-pressed', String(!!PJ.laco.on)); });
    $$('[data-e="metro"]').forEach(function (x) { x.setAttribute('aria-pressed', String(!!PJ.metro)); });
    $('#st-pr-txt').textContent = Math.round(e.vel * 100) + '%' + (e.tom ? ' · ' + (e.tom > 0 ? '+' : '') + e.tom : '');
    $('#st-pr-bt').classList.toggle('ativo', e.vel !== 1 || e.tom !== 0);
    $('#st-proj').classList.toggle('gravando', gr);
    var palco = raiz.querySelector('#ts-palco'); if (palco) palco.classList.toggle('tocando', toc);
    telaLigada(toc || gr); pintaTempo();
  }
  function pintaTempo() {
    var tt = raiz && raiz.querySelector('#st-t'); if (!tt || !PJ) return;
    var p = A.posicao(), g = PJ.grade || 0, cp = PJ.compasso || 4, k = Math.floor((p - g) / spb() + 1e-6);
    tt.textContent = tempo(p);
    $('#st-bb').textContent = A.contando() ? t('contando') : p < g - 0.01 ? '0' : (Math.floor(k / cp) + 1) + '.' + ((k % cp) + 1);
  }
  var FORMA = [0.55, 0.85, 1, 0.7, 0.45];
  function medidor() {
    var m = raiz && raiz.querySelector('#st-med'); if (!m) return;
    var gr = A.gravando(), b = gr ? null : A.barras(), mic = gr ? A.nivelMic() : 0, is = m.children, ativo = A.tocando() || gr;
    for (var i = 0; i < 5; i++) { var v = !ativo ? FORMA[i] * 0.6 : gr ? Math.min(1, mic * 1.6) * FORMA[i] : b[i]; is[i].style.transform = 'scaleY(' + (0.12 + 0.88 * v).toFixed(3) + ')'; }
  }
  function anima() {
    cancelAnimationFrame(quadroId);
    var lento = 0;
    (function q() {
      if (!PJ || !raiz.querySelector('#st-proj')) return;
      var ativo = A.tocando() || A.gravando();
      if (ativo || ++lento % 15 === 0) {
        pintaTempo(); cabeca(); medidor();
        if (UI.vista === 'palco') quadroPalco();
        if (UI.vista !== 'faixas') medidoresMixer();
        if (!ativo && raiz.querySelector('.st-play.on')) pinta();
      }
      quadroId = requestAnimationFrame(q);
    })();
  }
  var trava = null;
  function telaLigada(sim) {
    if (sim) { if (!trava && navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { trava = l; l.addEventListener('release', function () { trava = null; }); }).catch(function () {}); }
    else if (trava) { try { trava.release(); } catch (e) {} trava = null; }
  }

  // =====================================================================
  // entrada: chamado pelo tocatudo.js quando a aba Estúdio abre
  // =====================================================================
  function rota() {
    if (!raiz || raiz.hidden) return;
    var h = location.hash.replace(/^#\/?/, '').split('/');
    if ((h[0] === 'p' || h[0] === 'm') && h[1]) { if (!PJ || PJ.id !== h[1] || !raiz.querySelector('#st-proj')) abre(h[1]); else document.documentElement.classList.add('ts-aberto'); }
    else if (h[0] === 'criar') telaCriar();
    else inicio();
  }
  window.addEventListener('hashchange', rota);
  window.addEventListener('pagehide', function () { if (PJ) guardaProj(PJ).catch(function () {}); if (A.tocando()) A.para(); });
  window.Tocastudio = {
    inicia: function (el, cfg) {
      raiz = el; CFG = cfg || {}; A.versao(CFG.v);
      if (!N || !A || !window.indexedDB || !window.Worker || !window.AudioWorkletNode || !window.OfflineAudioContext) { raiz.innerHTML = '<p class="tt-erro">' + esc(t('Este navegador não tem o que o tocastudio precisa. Abra no Chrome, no Edge ou no Safari atualizados.')) + '</p>'; return; }
      UI.contagem = lePref('contagem', 0); UI.ajusteMs = lePref('ajuste', 0);
      A.aoFim(function () { pinta(); vaiPara(0); });
      A.aoLaco(voltaDoTreino);
      rota();
    },
    mostra: function () { rota(); },
    esconde: function () { if (A.tocando()) A.para(); if (A.gravando()) paraGravar(); pinta(); document.documentElement.classList.remove('ts-aberto'); },
    pedal: function (lado) { if (!PJ) return; if (lado === 'frente') alterna(); else vaiPara(A.posicao() - 5); },
    ler: function () {
      var l = PJ ? acordesLista() : null;
      return { projeto: PJ ? PJ.id : null, tela: PJ ? 'projeto' : raiz && raiz.querySelector('.st-criar') ? 'criar' : 'inicio', vista: UI.vista, tocando: A.tocando(), gravando: A.gravando(), pos: A.posicao(), dur: PJ ? durProj() : 0,
        faixas: PJ ? PJ.faixas.map(function (f) { return f.papel; }) : [], nomes: PJ ? PJ.faixas.map(function (f) { return f.nome; }) : [], clipes: PJ ? PJ.faixas.reduce(function (a, f) { return a + f.clipes.length; }, 0) : 0,
        notas: PJ ? PJ.faixas.reduce(function (a, f) { return a + f.clipes.reduce(function (b, c) { return b + (c.notas ? c.notas.length : 0); }, 0); }, 0) : 0,
        pronto: !!(PJ && PJ.separacao && PJ.separacao.pronto), separando: ocupado ? { fase: ocupado.fase, geral: ocupado.geral } : null, tom: PJ && PJ.tom, transp: PJ ? PJ.transp || 0 : 0, velGuardada: PJ ? PJ.vel || 1 : 1, tomAgora: PJ && PJ.tom ? tomAtual() : '', tomBase: PJ ? PJ.faixas.map(function (f) { return f.tomBase || 0; }) : [], bpm: PJ && PJ.bpm, grade: PJ && PJ.grade, acordes: l ? l.length : 0,
        levou: PJ && PJ.separacao ? PJ.separacao.levou : 0, isolado: !!window.crossOriginIsolated, estado: A.estado(), laco: PJ ? PJ.laco : null, metro: !!(PJ && PJ.metro), sel: UI.sel, desfazer: HIST.antes.length, refazer: HIST.depois.length, estilo: PJ && PJ.estilo, letra: !!(PJ && PJ.secoes && PJ.secoes.some(function (s) { return s.letra; })), ia: !!(PJ && PJ.ia), cifra: PJ ? PJ.cifra || null : null, letraIni: PJ ? PJ.ini || 0 : 0, letraFim: PJ ? PJ.fim || 0 : 0,
        partes: PJ ? partesLista().map(function (p) { return p.tipo; }) : [], letraT: PJ && PJ.letraT ? PJ.letraT.length : 0, treino: UI.treino, conversa: (UI.conversa || []).length, receita: !!(PJ && PJ.receita), recibo: !!(PJ && PJ.receita && PJ.receita.recibo) };
    }
  };
})();
