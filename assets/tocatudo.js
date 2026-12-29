/* tocatudo by tocatu.com: cifras, repertórios, metrônomo e afinador.
   Tudo roda no aparelho. As cifras ficam em localStorage ("tocatudo:v1") e, com a conta aberta, uma cópia vai para a conta.
   Endereços: /ferramentas (cifras), /ferramentas/metronomo, /ferramentas/afinador. Dentro das cifras a tela muda pelo "#":
   #c/ID (ler), #c/ID/r/REP (ler dentro de um repertório), #e/ID e #e/novo (editar), #r (repertórios), #r/ID (um repertório).
   Textos sempre com t('...'): as traduções ficam em t9/tr_js.py. O que a pessoa escreve nunca passa pela tradução. */
(function () {
  'use strict';
  function inicia() {
    var raiz = document.getElementById('tocatudo'), A = window.TocatudoAcordes;
    if (!raiz || !A) return;
    var CFG = {}; try { CFG = JSON.parse(raiz.getAttribute('data-cfg') || '{}'); } catch (e) {}
    var EX = window.TOCATUDO_EX || [], doc = document.documentElement;
    var ESTILOS = window.TOCATUDO_ESTILOS || [];      // destaques por estilo (nome, descrição e cor vêm da página, já no idioma dela)
    function estilo(k) { for (var i = 0; i < ESTILOS.length; i++) if (ESTILOS[i].k === k) return ESTILOS[i]; return null; }
    function t(s) { return window.T ? window.T(s) : s; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function $(s, el) { return (el || raiz).querySelector(s); }
    function $$(s, el) { return Array.prototype.slice.call((el || raiz).querySelectorAll(s)); }
    var IC = { marca: 'M3 20h7M14.5 4.5l5 5L10 19H5v-5zM12 7l5 5', check: 'M5 12.5l4.5 4.5L19 7', estrela: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', orig: 'M4 12a8 8 0 1 0 2.4-5.7L4 8.5M4 4v4.5h4.5', mais: 'M12 5v14M5 12h14', menos: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', lapis: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
      busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', volta: 'M19 12H5M11 6l-6 6 6 6', vai: 'M5 12h14M13 6l6 6-6 6', pausa: 'M8 5v14M16 5v14', toca: 'M7 4l13 8-13 8z', som: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
      palco: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', sobe: 'M12 19V5M6 11l6-6 6 6', desce: 'M12 5v14M6 13l6 6 6-6', copia: 'M9 9h11v11H9zM5 15H4V4h11v1', lista: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', nuvem: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z', pedal: 'M5 17h14l-2.5-8h-9zM9.5 9V6h5v3M4 20h16', pasta: 'M3 6h6l2 3h10v10H3z',
      i_violao: 'M4 16a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M10.4 12a3.2 3.2 0 0 1 4.6 2.6M13 11L19.5 4.5M18 3l3 3M8.5 16h.01', i_baixo: 'M7.5 10.5a1.3 1.3 0 1 0 .01 0M6.2 10.3C6 7 8 5 11 5c3 0 5 2 5 5 0 4.5-4 8-9.5 10M19.5 7.5h.01M19.5 12h.01', i_teclado: 'M3 6h18v12H3zM7.5 6v12M12 6v12M16.5 6v12M9.75 6v6.5M14.25 6v6.5',
      i_ukulele: 'M5 15.5a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M12.7 12.3L17.5 7.5M16 5l3 3-1.5 1.5-3-3zM9.5 15.5h.01', i_cavaquinho: 'M7 16a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 11V3.5M9.5 3.5h5M9.5 6h5M12 16h.01' };
    function ic(n) { return IC[n] ? '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + IC[n] + '"/></svg>' : '<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
    var avisoT = 0;
    function aviso(msg, desfaz) {      // v63: com desfaz, o aviso ganha o botão "Desfazer" e fica 7 s
      var a = $('#tt-aviso'); a.textContent = msg;
      if (desfaz) { var b = document.createElement('button'); b.type = 'button'; b.className = 'tt-desfaz'; b.textContent = t('Desfazer'); b.addEventListener('click', function () { a.hidden = true; clearTimeout(avisoT); desfaz(); }); a.appendChild(document.createTextNode(' ')); a.appendChild(b); }
      a.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(function () { a.hidden = true; }, desfaz ? 7000 : 3800);
    }

    // =====================================================================
    // dados no aparelho
    // =====================================================================
    var CHAVE = 'tocatudo:v1', D = carrega();
    function carrega() {
      var d = {}; try { d = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) {}
      d.c = d.c || {}; d.r = d.r || {}; d.p = d.p || {}; d.p.exv = d.p.exv || {};
      d.p.met = d.p.met || { bpm: 90, comp: '4/4', sub: 1, acento: true };
      return d;
    }
    function salva(mudou) {
      try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { aviso(t('Não consegui guardar neste aparelho. Veja se há espaço livre.')); }
      if (LIB()) LIB().reps(D.r);
      if (mudou !== false) agendaSync();
    }
    function novoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
    function ordena(l) { return l.sort(function (a, b) { return String(a.t || a.n).localeCompare(String(b.t || b.n), undefined, { sensitivity: 'base' }); }); }
    function minhas() { return ordena(Object.keys(D.c).map(function (k) { return D.c[k]; }).filter(function (c) { return !c.x; })); }
    function exemplos() { var l = EX.filter(function (e) { return e.lang === CFG.lang || !e.lang; }); return l.concat(EX.filter(function (e) { return l.indexOf(e) < 0; })); }
    function LIB() { return window.TocatuLib || null; }
    function ehBib(id) { return /^L\d+$/.test(String(id)); }
    function bibLista() { return LIB() ? LIB().lista() : []; }
    function cifra(id) {
      if (ehBib(id) && LIB()) return LIB().get(id);
      if (D.c[id] && !D.c[id].x) return D.c[id];
      for (var i = 0; i < EX.length; i++) if (EX[i].id === id) { var c = JSON.parse(JSON.stringify(EX[i])); c.ex = true; return c; }
      return null;
    }
    function reps() { return ordena(Object.keys(D.r).map(function (k) { return D.r[k]; }).filter(function (r) { return !r.x; })); }
    // ---------- tablatura por instrumento ----------
    // Cifra do violão, ukulele, cavaquinho e teclado já vem da letra com acordes. Baixo precisa de tablatura própria.
    // Cifras suas guardam a tablatura dentro da cifra; exemplos e cifras da biblioteca guardam só neste aparelho (D.p.tabs).
    var GRP = { violao: 'violao', baixo: 'baixo', baixo4: 'baixo', baixo5: 'baixo', teclado: 'teclado', ukulele: 'ukulele', cavaquinho: 'cavaquinho' };
    function tabDe(c, g) { var o = (c.ex || c.srv) ? ((D.p.tabs || {})[c.id] || {}) : (c.tabs || {}); return o[g] || ''; }
    function poeTab(c, g, txt) {
      txt = String(txt || '').replace(/\r/g, '').slice(0, 8000);
      if (c.ex || c.srv) { D.p.tabs = D.p.tabs || {}; var o = D.p.tabs[c.id] = D.p.tabs[c.id] || {}; if (txt.trim()) o[g] = txt; else delete o[g]; salva(false); }
      else { var d = D.c[c.id]; d.tabs = d.tabs || {}; if (txt.trim()) d.tabs[g] = txt; else delete d.tabs[g]; d.m = Date.now(); salva(); }
    }
    function vis(c, k) { var o = c.ex ? (D.p.exv[c.id] || {}) : D.c[c.id]; return +(o && o[k]) || 0; }
    function poeVis(c, k, v) {
      if (c.ex) { (D.p.exv[c.id] = D.p.exv[c.id] || {})[k] = v; salva(false); }
      else { D.c[c.id][k] = v; D.c[c.id].m = Date.now(); salva(); }
    }
    function pref(k, padrao) { return D.p[k] == null ? padrao : D.p[k]; }
    function poePref(k, v) { D.p[k] = v; salva(false); }

    // ---------- cópia na conta (só com a conta aberta) ----------
    var syncT = 0, syncEstado = CFG.logado ? 'ok' : 'fora', syncIndo = false, syncDeNovo = false;
    function junta(a, b) {                       // por item, vale o que foi mexido por último
      var o = {}, k;
      for (k in a) o[k] = a[k];
      for (k in b) if (!o[k] || (+b[k].m || 0) > (+o[k].m || 0)) o[k] = b[k];
      for (k in o) if (o[k].x && Date.now() - (+o[k].m || 0) > 7776e6) delete o[k];      // apagados há mais de 90 dias somem de vez
      return o;
    }
    function manda(dados) {
      var fd = new FormData(); fd.append('csrf', CFG.csrf);
      if (dados) fd.append('dados', dados);
      return fetch(CFG.sync, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    }
    function sincroniza() {
      if (!CFG.logado || !CFG.csrf) return;
      if (syncIndo) { syncDeNovo = true; return; }
      syncIndo = true; poeSync('indo');
      manda(null).then(function (j) {
        var s = (j && j.dados) || {}, antes = JSON.stringify({ c: s.c || {}, r: s.r || {}, g: s.g || {} }), era = JSON.stringify({ c: D.c, r: D.r, g: GM() });
        D.c = junta(D.c, s.c || {}); D.r = junta(D.r, s.r || {}); D.g = junta(GM(), s.g || {});      // v62: g = ordem e fixados dos grupos
        var agora = JSON.stringify({ c: D.c, r: D.r, g: D.g });
        if (agora !== era) { salva(false); if (aba === 'cifras' && /^(|r)$/.test(location.hash.replace(/^#\/?/, ''))) rota(); }
        if (agora === antes) return null;
        if (agora.length > CFG.max) { poeSync('cheio'); throw new Error('cheio'); }
        return manda(agora);
      }).then(function () { syncIndo = false; if (syncEstado !== 'cheio') poeSync('ok'); if (syncDeNovo) { syncDeNovo = false; sincroniza(); } })
        .catch(function () { syncIndo = false; if (syncEstado !== 'cheio') poeSync('erro'); });
    }
    function agendaSync() { if (!CFG.logado) return; clearTimeout(syncT); syncT = setTimeout(sincroniza, 2500); }
    function poeSync(e) { syncEstado = e; var el = $('#tt-sync'); if (el) el.innerHTML = textoSync(); }
    function textoSync() {
      if (syncEstado === 'fora') return ic('nuvem') + '<span>' + esc(t('As cifras ficam só neste aparelho.')) + ' <a href="' + esc(CFG.entrar) + '">' + esc(t('Entre na sua conta')) + '</a> ' + esc(t('para ver em outros aparelhos.')) + '</span>';
      return ic('nuvem') + '<span>' + esc(t({ ok: 'Cifras guardadas na sua conta.', indo: 'Guardando na sua conta...', erro: 'Sem conexão com a conta. As mudanças ficam neste aparelho e sobem depois.', cheio: 'A conta chegou ao limite de cifras. As novas ficam só neste aparelho.' }[syncEstado])) + '</span>';
    }
    window.addEventListener('online', function () { if (syncEstado === 'erro') sincroniza(); });

    // =====================================================================
    // som (metrônomo e acordes) e tela ligada
    // =====================================================================
    var actx = null;
    function audio() {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!actx && C) actx = new C();
      if (actx && actx.state === 'suspended') actx.resume();
      return actx;
    }
    function bipe(quando, freq, vol, dur) {
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, quando); g.gain.exponentialRampToValueAtTime(vol, quando + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, quando + dur);
      o.connect(g); g.connect(actx.destination); o.start(quando); o.stop(quando + dur + 0.02);
    }
    function tocaAcorde(tok) {
      var n = A.notas(tok), c = audio(); if (!n || !c) return;
      var base = 48 + n.raiz, ints = n.notas.map(function (x) { return ((x.pc - n.raiz + 12) % 12) + (x.grau === '9' ? 12 : 0); });
      if (n.baixo != null) ints.unshift(((n.baixo - n.raiz + 12) % 12) - 12);
      ints.forEach(function (i, k) {
        var o = c.createOscillator(), g = c.createGain(), q = c.currentTime + 0.03 + k * 0.045;
        o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (base + i - 69) / 12);
        g.gain.setValueAtTime(0.0001, q); g.gain.exponentialRampToValueAtTime(0.16, q + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, q + 1.6);
        o.connect(g); g.connect(c.destination); o.start(q); o.stop(q + 1.7);
      });
    }
    var trava = null;
    function telaLigada(sim) {
      if (sim) { if (!trava && navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { trava = l; l.addEventListener('release', function () { trava = null; }); }).catch(function () {}); }
      else if (trava) { try { trava.release(); } catch (e) {} trava = null; }
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && (rolando || Met.on || micOn || doc.classList.contains('tt-palco'))) telaLigada(true); });

    // ---------- metrônomo (motor) ----------
    var COMPS = { '2/4': [2, []], '3/4': [3, []], '4/4': [4, []], '5/4': [5, [3]], '6/8': [6, [3]], '7/8': [7, [2, 4]], '12/8': [12, [3, 6, 9]] };
    var Met = { on: false, bpm: 90, comp: '4/4', sub: 1, acento: true, i: 0, prox: 0, tm: 0, ouve: [] };
    function metPasso() {
      var n = COMPS[Met.comp][0], medios = COMPS[Met.comp][1], passo = 60 / Met.bpm / Met.sub;
      while (Met.prox < actx.currentTime + 0.12) {
        var tempo = Math.floor(Met.i / Met.sub) % n, noTempo = Met.i % Met.sub === 0, forte = noTempo && tempo === 0 && Met.acento, medio = noTempo && medios.indexOf(tempo) >= 0;
        bipe(Met.prox, forte ? 1568 : noTempo ? (medio ? 1175 : 988) : 740, forte ? 0.5 : noTempo ? 0.32 : 0.14, noTempo ? 0.05 : 0.03);
        if (noTempo) (function (b, f, q) { setTimeout(function () { if (Met.on) Met.ouve.forEach(function (fn) { fn(b, f); }); }, Math.max(0, (q - actx.currentTime) * 1000)); })(tempo, forte, Met.prox);
        Met.prox += passo; Met.i++;
      }
    }
    function metLiga(sim) {
      if (sim === Met.on) return;
      if (sim) { if (!audio()) { aviso(t('Este navegador não toca o som do metrônomo.')); return; } Met.on = true; Met.i = 0; Met.prox = actx.currentTime + 0.08; metPasso(); Met.tm = setInterval(metPasso, 25); telaLigada(true); }
      else { Met.on = false; clearInterval(Met.tm); Met.ouve.forEach(function (fn) { fn(-1, false); }); if (!rolando && !micOn) telaLigada(false); }
      pintaMet();
    }
    function metAjusta(o) {
      if (o.bpm != null) Met.bpm = Math.max(30, Math.min(260, Math.round(o.bpm) || 90));
      if (o.comp && COMPS[o.comp]) Met.comp = o.comp;
      if (o.sub) Met.sub = o.sub;
      if (o.acento != null) Met.acento = !!o.acento;
      if (Met.on) { Met.i = 0; Met.prox = actx.currentTime + 0.05; }
    }

    // =====================================================================
    // abas
    // =====================================================================
    var ABAS = ['cifras', 'metronomo', 'afinador', 'estudio'], aba = raiz.getAttribute('data-aba') || 'cifras', seg = location.pathname.replace(/\/+$/, '').split('/').pop();
    if (ABAS.indexOf(seg) >= 0) aba = seg;      // sem internet a casca guardada é sempre a das cifras: vale o endereço
    var feito = {};
    function mostraAba(qual, semHistoria) {
      if (qual === 'estudio' && !CFG.estudio) { location.href = CFG.base + '/estudio'; return; }      // o estúdio pede uma página própria (cabeçalhos para usar vários núcleos)
      if (qual !== 'estudio' && aba === 'estudio' && window.Tocastudio) window.Tocastudio.esconde();
      if (qual !== 'afinador') micDesliga();
      if (qual !== 'cifras') { paraRolagem(); palco(false); fechaAcorde(); }
      aba = qual;
      document.documentElement.setAttribute('data-tt-aba', aba);
      ABAS.forEach(function (a) { $('#tt-' + a).hidden = a !== aba; });
      [].forEach.call(document.querySelectorAll('a[data-tt-aba]'), function (a) { if (a.getAttribute('data-tt-aba') === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (aba !== 'cifras') raiz.classList.remove('tt-dentro');
      raiz.classList.toggle('tt-no-estudio', aba === 'estudio');
      $$('.tt-abas a').forEach(function (a) { if (a.getAttribute('data-aba') === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (!semHistoria) { try { history.replaceState(null, '', CFG.base + (aba === 'cifras' ? '' : '/' + aba) + location.search); } catch (e) {} }
      if (aba === 'cifras') rota();
      else if (aba === 'estudio') { if (window.Tocastudio) { if (!feito.estudio) { feito.estudio = 1; window.Tocastudio.inicia($('#tt-estudio'), CFG); } else window.Tocastudio.mostra(); } }
      else if (!feito[aba]) { feito[aba] = 1; (aba === 'metronomo' ? telaMet : telaAfinador)(); }
      if (aba === 'metronomo') pintaMet();
      if (window.TocatuApp && window.TocatuApp.emite) { try { window.TocatuApp.emite('ferramenta', { aba: aba }); } catch (e) {} }
    }
    $$('.tt-abas a').forEach(function (a) { a.addEventListener('click', function (ev) { if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); mostraAba(a.getAttribute('data-aba')); }); });
    // tocatudo.com: os mesmos atalhos no topo do site e a busca do topo ("O que você quer tocar?")
    [].forEach.call(document.querySelectorAll('a[data-tt-aba]'), function (a) { a.addEventListener('click', function (ev) { if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); var q = a.getAttribute('data-tt-aba'); mostraAba(q); if (q === 'cifras' && location.hash) location.hash = ''; window.scrollTo(0, 0); }); });
    function buscaTopo(q) {
      busca = String(q || '').trim(); filtro = 'todas'; filtroInst = '';
      if (aba !== 'cifras') mostraAba('cifras');
      if (location.hash.replace(/^#\/?/, '')) location.hash = ''; else rota();
      var l = $('#tt-lista'); if (l && l.scrollIntoView) setTimeout(function () { l.scrollIntoView({ block: 'start' }); }, 30);
    }
    [].forEach.call(document.querySelectorAll('form[data-tt-busca]'), function (f) { f.addEventListener('submit', function (ev) { ev.preventDefault(); var i = f.querySelector('input'); buscaTopo(i ? i.value : ''); if (i) i.blur(); }); });

    // =====================================================================
    // cifras: lista
    // =====================================================================
    var P = $('#tt-cifras'), filtro = 'todas', busca = '', filtroInst = '';
    function vaiPara(h) { if (location.hash.replace(/^#/, '') === h) rota(); else location.hash = h; }
    function rota() {
      if (aba !== 'cifras') return;
      var p = location.hash.replace(/^#\/?/, '').split('/');
      paraRolagem(); if (!voltaPalco) palco(false); fechaAcorde(); leitorAtual = null; cacheV = null;
      document.documentElement.setAttribute('data-tt-tela', p[0] || 'lista');
      if (p[0] === 'c' && cifra(p[1])) leitor(p[1], p[2] === 'r' && D.r[p[3]] && !D.r[p[3]].x ? p[3] : null);
      else if (p[0] === 'e' && (p[1] === 'novo' || cifra(p[1]))) editor(p[1], p[2]);
      else if (p[0] === 's' && estilo(p[1])) telaEstilo(p[1]);
      else if (p[0] === 't' && p[1] && cifra(p[1])) telaTab(p[1], p[2]);
      else if (p[0] === 'm' && p[1]) telaArtista(decodeURIComponent(p[1]));
      else if (p[0] === 'k' && p[1]) telaCategoria(decodeURIComponent(p[1]));
      else if ((p[0] === 'i' || p[0] === 'g' || p[0] === 'a') && LIB()) LIB().tela(p, P, ctxTela());
      else if (p[0] === 'v' && p[1]) telaPub(p[1]);      // v67: página pública
      else if (p[0] === 'r' && p[1] && D.r[p[1]] && !D.r[p[1]].x) { porAberto = false; telaRep(p[1]); }
      else if (p[0] === 'r') telaReps(p[1] === 'grupos');
      else lista();
      if (p[0] && !doc.classList.contains('tt-palco')) window.scrollTo(0, Math.max(0, raiz.getBoundingClientRect().top + window.pageYOffset - 70));
      if (p[0] !== 'c') { voltaPalco = false; palco(false); }
      raiz.classList.toggle('tt-dentro', !!p[0]);
    }
    window.addEventListener('hashchange', rota);

    function ctxTela() {
      return { ic: ic, estilos: ESTILOS, aviso: aviso, vaiPara: vaiPara, criaRepertorio: function (nome, ids) { var r = { id: novoId(), n: nome, itens: ids.slice(), m: Date.now() }; D.r[r.id] = r; salva(); } };
    }
    function precisaTexto(id, refaz) {      // cifra da biblioteca ainda sem texto neste aparelho: busca no servidor e abre
      var c = cifra(id); if (!c || !c.srv || c.txt) return false;
      P.innerHTML = '<p class="muted">' + esc(t('Abrindo a cifra...')) + '</p>';
      LIB().texto(id).then(function () { if (location.hash.indexOf(id) > 0) refaz(); }, function () {
        P.innerHTML = '<div class="card"><p>' + esc(t('Esta cifra ainda não está guardada neste aparelho e não consegui buscá-la agora. Favorite a música ou ponha em um repertório para abrir sem internet.')) + '</p><p><a class="btn" href="#">' + ic('volta') + '<span>' + esc(t('Cifras')) + '</span></a></p></div>';
      });
      return true;
    }
    function tomTxt(c) { var k = A.tom(c.tom) || A.primeiro(A.ler(c.txt)); return k ? A.nome(k.pc, A.tomBemol(k.pc, k.menor)) + (k.menor ? 'm' : '') : ''; }
    function itemLista(c, extra) {
      var tom = tomTxt(c);
      var es = estilo(c.es), quem = [c.a || '', es ? es.n : ''].filter(Boolean).join(' · ');
      return '<li><a class="tt-item tt-com-capa" href="#c/' + esc(c.id) + (extra || '') + '"' + (es ? ' style="--es:' + esc(es.c) + '"' : '') + '>' + miniatura(c) + '<span class="tt-item-t">' + esc(c.t) + '</span><span class="tt-item-a">' + esc(quem) + '</span>'
        + '<span class="tt-item-m">' + (tom ? '<span class="pill">' + esc(tom) + '</span>' : '') + (c.bpm ? '<span class="pill">' + esc(c.bpm) + ' BPM</span>' : '') + (c.srv && versoesDe(c).length > 1 ? '<span class="pill">' + versoesDe(c).length + ' ' + esc(t('versões')) + '</span>' : '') + (c.srv ? (LIB() && LIB().ehFav(c.id) ? '<span class="pill" aria-label="' + esc(t('Favorita')) + '">★</span>' : '') : c.ex ? '<span class="pill open">' + esc(c.lev ? t('Treino') : t('Exemplo')) + '</span>' : '') + '</span>' + iconesInst(c) + '</a></li>';
    }
    function lista() {
      cacheV = null;
      var mi = minhas(), todosEx = exemplos().map(function (e) { return cifra(e.id); }), ex = todosEx.filter(function (c) { return !c.lev; }), rs = reps(), bibT = bibLista(), bib = principais(bibT), nfav = bibT.filter(function (c) { return LIB().ehFav(c.id); }).length;
      P.innerHTML = '<div class="tt-barra"><label class="tt-busca">' + ic('busca') + '<input type="search" id="tt-q" autocomplete="off" placeholder="' + esc(t('Buscar música ou artista')) + '" aria-label="' + esc(t('Buscar música ou artista')) + '" value="' + esc(busca) + '"></label>'
        + '<a class="btn" href="#e/novo">' + ic('mais') + '<span>' + esc(t('Nova cifra')) + '</span></a>'
        + (LIB() ? '<a class="btn ghost" href="#i">' + ic('nuvem') + '<span>' + esc(t('Subir cifras')) + '</span></a>' : '')
        + (LIB() && LIB().pendentes() ? '<a class="btn ghost" href="#a">' + ic('lapis') + '<span>' + esc(t('Sugestões')) + ' (' + LIB().pendentes() + ')</span></a>' : '') + '</div>'
        + meuEspaco(nfav, rs) + recentes() + artistasPop() + destaques(mi, todosEx) + artistasPorEstilo()      // v50: o "Em alta" virou o ranking da lista lá embaixo
        + '<div class="tt-filtros">' + [['todas', t('Todas'), mi.length + ex.length + bib.length], ['minhas', t('Minhas'), mi.length], ['exemplos', t('Exemplos'), ex.length]].concat(bib.length ? [['bib', t('Biblioteca'), bib.length], ['fav', t('Favoritas'), nfav]] : []).concat([['art', t('Artistas e bandas'), artistas().length]]).map(function (f) {
          return '<button type="button" class="tt-chip" data-f="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + esc(f[1]) + ' <b>' + f[2] + '</b></button>'; }).join('')
        + '<a class="tt-chip" href="#r">' + ic('lista') + esc(t('Repertórios')) + ' <b>' + rs.length + '</b></a></div>'
        + legendaInst(mi.concat(ex).concat(bib)) + '<h2 class="tt-sub tt-lista-t" id="tt-lista-t"></h2><ul class="tt-lista" id="tt-lista" aria-labelledby="tt-lista-t"></ul>'
        + '<div class="tt-pe"><p class="tt-sync" id="tt-sync">' + textoSync() + '</p><p class="tt-copia"><button type="button" class="tt-link" id="tt-exp">' + esc(t('Baixar uma cópia das minhas cifras')) + '</button><label class="tt-link">' + esc(t('Trazer uma cópia')) + '<input type="file" id="tt-imp" accept=".json,application/json" hidden></label></p></div>';
      var mostra = 10, assina = '';      // v50: a lista mostra 10 músicas por vez, em ordem das mais tocadas
      function pinta() {
        var ass = filtro + '|' + busca + '|' + filtroInst; if (ass !== assina) { assina = ass; mostra = 10; }
        var tit = $('#tt-lista-t'), lst = $('#tt-lista'); if (lst) lst.classList.remove('tt-rank');
        if (tit) tit.textContent = filtro === 'art' ? t('Artistas e bandas') : busca.trim() ? t('Resultados') : filtro === 'fav' ? t('Favoritas') : filtro === 'minhas' ? t('Minhas') : filtro === 'exemplos' ? t('Exemplos') : t('Mais tocadas');
        if (filtro === 'art') {
          var qa = normA(busca), la = artistas().filter(function (a) { return !qa || a.k.indexOf(qa) >= 0; }), tota = la.length; if (tota > 300) la = la.slice(0, 300);
          $('#tt-lista').innerHTML = la.map(function (a) { return '<li><a class="tt-item" href="#m/' + encodeURIComponent(a.k) + '"><span class="tt-item-t">' + esc(a.n) + '</span><span class="tt-item-a">' + esc(a.c === 1 ? t('1 cifra') : t('{n} cifras').replace('{n}', a.c)) + '</span></a></li>'; }).join('')
            + (tota > 300 ? '<li class="tt-vazio">' + esc(t('Mostrando {n} de {t}. Busque pelo nome para achar a música.').replace('{n}', 300).replace('{t}', tota)) + '</li>' : '') || '<li class="tt-vazio">' + esc(t('Nada encontrado. Tente outra palavra.')) + '</li>';
          $$('.tt-filtros button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === filtro)); });
          return;
        }
        var q = busca.trim().toLowerCase(), soBib = filtro === 'bib' || filtro === 'fav', l = (filtro === 'exemplos' || soBib ? [] : mi).concat(filtro === 'minhas' || soBib ? [] : (q ? todosEx : ex));
        if (filtro === 'todas' || filtro === 'bib') l = l.concat(bib); else if (filtro === 'fav') l = bibT.filter(function (c) { return LIB().ehFav(c.id); });
        if (q) l = l.filter(function (c) { var es = estilo(c.es); return (c.t + ' ' + (c.a || '') + ' ' + (es ? es.n : '')).toLowerCase().indexOf(q) >= 0; });
        if (filtroInst) l = l.filter(function (c) { return instDe(c)[filtroInst]; });
        $$('.tt-legb', P).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-gi') === filtroInst)); });
        var pos = {}; l.forEach(function (c, i) { pos[c.id] = i; });
        l.sort(function (a, b) { return ((b.n || 0) + 3 * (b.f || 0)) - ((a.n || 0) + 3 * (a.f || 0)) || pos[a.id] - pos[b.id]; });      // ranking: aberturas + 3 x favoritas
        var tot = l.length, cap = Math.min(mostra, tot); l = l.slice(0, cap);
        if (!q && (filtro === 'todas' || filtro === 'bib') && cap) lst.classList.add('tt-rank');
        $('#tt-lista').innerHTML = l.map(function (c) { return itemLista(c); }).join('') + (tot > cap ? '<li class="tt-mais"><button type="button" class="btn ghost" data-mais>' + esc(t('Ver mais 10 músicas')) + '</button><span class="muted">' + esc(t('{n} de {t}').replace('{n}', cap).replace('{t}', tot)) + '</span></li>' : '') || '<li class="tt-vazio">' + esc(q ? t('Nada encontrado. Tente outra palavra.') : filtro === 'fav' && !filtroInst ? t('Você ainda não tem favoritas. Abra uma música da biblioteca e toque em Favoritar.') : filtroInst ? t('Ainda não há cifras para este instrumento nesta lista. Abra uma música e crie a tablatura, ou suba uma versão.') : t('Você ainda não tem cifras. Toque em Nova cifra e cole a primeira.')) + '</li>';
        $$('.tt-filtros button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === filtro)); });
        $$('.tt-meu [data-f]', P).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === filtro)); });
      }
      pinta();
      $('#tt-q').addEventListener('input', function () { busca = this.value; pinta(); clearTimeout(guardaBusca.t); guardaBusca.t = setTimeout(function () { guardaBusca(busca); }, 1500); });      // v65: guarda as buscas para as sugestões
      $('#tt-lista').addEventListener('click', function (ev) { var b = ev.target.closest('[data-mais]'); if (!b) return; var n = mostra; mostra += 10; pinta(); var it = $$('#tt-lista .tt-item')[n]; if (it) it.focus({ preventScroll: true }); });
      $$('.tt-filtros button').forEach(function (b) { b.addEventListener('click', function () { filtro = b.getAttribute('data-f'); pinta(); }); });
      $$('.tt-legb', P).forEach(function (b) { b.addEventListener('click', function () { filtroInst = b.getAttribute('data-gi'); if (filtro === 'art') filtro = 'todas'; pinta(); }); });
      $$('.tt-meu [data-f]', P).forEach(function (b) { b.addEventListener('click', function () { filtro = filtro === 'fav' ? 'todas' : 'fav'; filtroInst = ''; pinta(); var l = $('#tt-lista'); if (filtro === 'fav' && l && l.scrollIntoView) l.scrollIntoView({ block: 'start' }); }); });
      $$('.tt-faixa [data-f]', P).forEach(function (b) { b.addEventListener('click', function () { filtro = b.getAttribute('data-f'); busca = ''; pinta(); var l = $('#tt-lista'); if (l && l.scrollIntoView) l.scrollIntoView({ block: 'start' }); }); });
      $$('.tt-aes [data-f]').forEach(function (b) { b.addEventListener('click', function () { filtro = b.getAttribute('data-f'); pinta(); var l = $('#tt-lista'); if (l && l.scrollIntoView) l.scrollIntoView({ block: 'start' }); }); });
      $('#tt-exp').addEventListener('click', function () {
        var blob = new Blob([JSON.stringify({ tocatudo: 1, c: D.c, r: D.r }, null, 1)], { type: 'application/json' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'tocatudo-cifras.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      });
      $('#tt-imp').addEventListener('change', function () {
        var f = this.files && this.files[0], fr = new FileReader(); if (!f) return;
        fr.onload = function () {
          try { var j = JSON.parse(String(fr.result)); if (!j || typeof j.c !== 'object') throw 0; D.c = junta(D.c, j.c || {}); D.r = junta(D.r, j.r || {}); salva(); aviso(t('Cópia trazida. As cifras já estão na lista.')); lista(); }
          catch (e) { aviso(t('Este arquivo não é uma cópia do tocatudo.')); }
        };
        fr.readAsText(f);
      });
    }

    // =====================================================================
    // destaques por estilo: a pessoa marca o estilo de cada cifra; cada estilo tem um treino da TOCATU
    // =====================================================================
    // ---------- faixas da página inicial (inspiradas na organização dos sites de cifras: recentes, em alta, artistas) ----------
    function iniciais(n) { var p = String(n || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : (p[0] || '').charAt(1) || '')).toUpperCase(); }
    // v51: avatares e capas desenhados pelo site (arte do estilo + cor + iniciais ou nome do disco). Nada de foto de artista nem de capa de disco real.
    var ESK = ['rockbr', 'rockpt', 'rockint', 'popbr', 'poppt', 'popint', 'mpb', 'sertanejo', 'samba', 'forro', 'bossa', 'gospel', 'fado', 'reggae', 'blues', 'folk', 'latina', 'infantil'];
    function hashN(s) { var h = 2166136261; s = String(s || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function arteVars(semente, es) { var h = hashN(semente), e = estilo(es), k = e ? e.k : ESK[h % ESK.length]; return '--art:url(/img/estilos/' + k + '.webp?v=' + (CFG.v || '') + ');--hue:' + ((h >>> 4) % 50 - 25) + 'deg;--ox:' + (h % 100) + '%;--oy:' + ((h >>> 8) % 100) + '%'; }
    function mono(n, cor, cls, es) { return '<span class="tt-mono' + (cls ? ' ' + cls : '') + '" style="--mc:' + esc(cor || '#4DA3FF') + ';' + arteVars(n, es) + '" aria-hidden="true">' + esc(iniciais(n)) + '</span>'; }
    function capa(tit, sub, es, cls) { var e = estilo(es); return '<span class="tt-capa' + (cls ? ' ' + cls : '') + '" style="--mc:' + esc(e ? e.c : '#4DA3FF') + ';' + arteVars(tit + '|' + sub, es) + '" aria-hidden="true"><b>' + esc(tit) + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</span>'; }
    function capaVar(es, semente) { var e = estilo(es), k = e && ESK.indexOf(e.k) >= 0 ? e.k : ESK[hashN(semente) % ESK.length]; return '--capa:url(/img/capas/' + k + '.webp?v=' + (CFG.v || '') + ')'; }      // v52: capa de IA do estilo no topo das páginas de estilo e de artista
    function miniatura(c) { return c.d ? capa(c.d, c.a || '', c.es, 'tt-capa-p') : mono(c.a || c.tb || c.t, corDe(c), '', c.es); }
    function corDe(c) { var e = estilo(c && c.es); return e ? e.c : '#4DA3FF'; }
    function itemMini(c, num) {
      return '<li><a class="tt-mini" href="#c/' + esc(c.id) + '">' + (num ? '<span class="tt-mini-n">' + (num < 10 ? '0' : '') + num + '</span>' : '') + miniatura(c)
        + '<span class="tt-mini-tx"><span class="tt-mini-t">' + esc(c.tb || c.t) + '</span><span class="tt-mini-a">' + esc(c.a || (estilo(c.es) || {}).n || '') + '</span></span>' + (tomTxt(c) ? '<span class="pill">' + esc(tomTxt(c)) + '</span>' : '') + '</a></li>';
    }
    function recentes() {
      var l = (D.p.hist || []).map(function (id) { return cifra(id); }).filter(Boolean).slice(0, 6);
      return l.length ? '<section class="tt-faixa" aria-labelledby="tt-rec-t"><h2 class="tt-sub" id="tt-rec-t">' + esc(t('Tocadas recentemente')) + '</h2><ul class="tt-mini-l">' + l.map(function (c) { return itemMini(c); }).join('') + '</ul></section>' : '';
    }
    function emAlta(bib) {
      if (!bib.length) return '';
      var vistas = bib.filter(function (c) { return (c.n || 0) + (c.f || 0) > 0; }), l, tit;
      if (vistas.length >= 5) { l = vistas.slice().sort(function (a, b) { return ((b.n || 0) + 3 * (b.f || 0)) - ((a.n || 0) + 3 * (a.f || 0)) || (a.tb || a.t).localeCompare(b.tb || b.t); }); tit = t('Em alta no tocatudo'); }
      else { l = bib.slice().sort(function (a, b) { return (b.m || 0) - (a.m || 0); }); tit = t('Novas na biblioteca'); }
      l = l.slice(0, 15);
      return '<section class="tt-faixa" aria-labelledby="tt-alta-t"><div class="tt-faixa-cab"><h2 class="tt-sub" id="tt-alta-t">' + esc(tit) + '</h2><button type="button" class="tt-link" data-f="bib">' + esc(t('Ver todas')) + '</button></div><ol class="tt-mini-l tt-alta">' + l.map(function (c, i) { return itemMini(c, i + 1); }).join('') + '</ol></section>';
    }
    function artistasPop() {
      var cor = {}, esA = {}; todasCifras().forEach(function (c) { var k = normA(c.a); if (k && !cor[k]) { cor[k] = corDe(c); esA[k] = c.es; } });
      var l = artistas().filter(function (a) { return a.c >= 1; }).sort(function (a, b) { return b.c - a.c || a.n.localeCompare(b.n); }).slice(0, 12);
      return l.length >= 3 ? '<section class="tt-faixa" aria-labelledby="tt-art-t"><div class="tt-faixa-cab"><h2 class="tt-sub" id="tt-art-t">' + esc(t('Artistas populares')) + '</h2><button type="button" class="tt-link" data-f="art">' + esc(t('Ver todos')) + '</button></div><ul class="tt-pop">'
        + l.map(function (a) { return '<li><a href="#m/' + encodeURIComponent(a.k) + '">' + mono(a.n, cor[a.k], 'tt-mono-g', esA[a.k]) + '<span class="tt-pop-n">' + esc(a.n) + '</span><span class="tt-pop-c">' + esc(a.c === 1 ? t('1 cifra') : t('{n} cifras').replace('{n}', a.c)) + '</span></a></li>'; }).join('') + '</ul></section>' : '';
    }
    // favoritas, listas (repertórios) e grupos em destaque, e o convite para entrar na conta
    function meuEspaco(nfav, rs) {
      var ng = todasCats().length;
      function cartao(cls, tag, attrs, icone, titulo, sub, n) { return '<' + tag + ' class="tt-meu-c ' + cls + '" ' + attrs + '>' + ic(icone) + '<span><b>' + esc(titulo) + '</b><small>' + esc(sub) + '</small></span><i>' + n + '</i></' + tag + '>'; }
      return '<section class="tt-meu" aria-labelledby="tt-meu-t"><h2 class="tt-sub" id="tt-meu-t">' + esc(t('O seu espaço')) + '</h2><div class="tt-meu-g">'
        + (LIB() ? cartao('fav', 'button', 'type="button" data-f="fav" aria-pressed="' + (filtro === 'fav') + '"', 'estrela', t('Favoritas'), nfav ? (nfav === 1 ? t('1 música guardada') : t('{n} músicas guardadas').replace('{n}', nfav)) : t('Toque na estrela de uma música para guardar'), nfav) : '')
        + cartao('grp', 'a', 'href="#r/grupos"', 'pasta', t('Repertórios'), ng ? t('Ver e criar repertórios') : t('Junte os grupos em repertórios'), ng)      // v75: Repertórios antes de Grupos de músicas
        + cartao('rep', 'a', 'href="#r"', 'lista', t('Grupos de músicas'), rs.length ? t('Ver e criar grupos') : t('Crie o seu primeiro grupo'), rs.length) + '</div>'
        + (CFG.logado ? '<p class="tt-meu-ok">' + ic('check') + '<span>' + esc(t('Conta aberta: favoritas, listas e grupos ficam guardados na sua conta.')) + '</span></p>'
          : '<p class="tt-meu-conta"><span>' + esc(t('Entre na sua conta para guardar favoritas, listas e grupos e abrir em qualquer aparelho.')) + '</span><a class="btn" href="' + esc(CFG.entrar) + '">' + esc(t('Entrar ou criar conta')) + '</a></p>')
        + '</section>';
    }
    function destaques(mi, ex) {
      if (!ESTILOS.length) return '';
      return '<section class="tt-estilos" aria-labelledby="tt-estilos-t"><h2 class="tt-sub" id="tt-estilos-t">' + esc(t('Destaques por estilo')) + '</h2><div class="tt-estilos-rola">'
        + ESTILOS.map(function (e) {
          var n = mi.filter(function (c) { return c.es === e.k; }).length, nb = principais(bibLista()).filter(function (c) { return c.es === e.k; }).length, nx = ex.filter(function (c) { return c.es === e.k; }).length, lev = ex.some(function (c) { return c.es === e.k && c.lev; });
          var sub = n ? (n === 1 ? t('1 cifra sua') : t('{n} cifras suas').replace('{n}', n)) : nb ? (nb === 1 ? t('1 cifra') : t('{n} cifras').replace('{n}', nb)) : lev ? t('Treino da TOCATU') : (nx === 1 ? t('1 exemplo') : t('{n} exemplos').replace('{n}', nx));
          return '<a class="tt-estilo" href="#s/' + esc(e.k) + '" style="--es:' + esc(e.c) + '" data-es="' + esc(e.k) + '"><b>' + esc(e.n) + '</b><small>' + esc(sub) + '</small></a>';
        }).join('') + '</div></section>';
    }
    var cacheV = null;      // música -> versões; refeito a cada tela
    function mapaV() { if (!cacheV) { cacheV = {}; bibLista().forEach(function (x) { var k = normA(x.tb || x.t) + '|' + normA(x.a); (cacheV[k] = cacheV[k] || []).push(x); }); } return cacheV; }
    function versoesDe(c) {      // outras versões desta música na biblioteca (completa, simplificada, baixo...)
      if (!c || !c.srv) return [];
      return (mapaV()[normA(c.tb || c.t) + '|' + normA(c.a)] || []).slice().sort(function (a, b) { return (a.v || 1) - (b.v || 1); });
    }
    function principais(l) {      // na lista cada música aparece uma vez; as outras versões ficam dentro dela
      return l.filter(function (c) { if (!c.srv) return true; var vs = versoesDe(c); return !vs.length || vs[0].id === c.id; });
    }
    var GRUPOS = ['violao', 'baixo', 'teclado', 'ukulele', 'cavaquinho'], NOME_GRUPO = { violao: 'Violão e guitarra', baixo: 'Baixo', teclado: 'Teclado e piano', ukulele: 'Ukulele', cavaquinho: 'Cavaquinho' };
    function instDe(c) {      // para quais instrumentos esta música já tem cifra ou tablatura
      var o = {}, vs = versoesDe(c); if (!vs.length) vs = [c];
      vs.forEach(function (x) { var g = 'violao', k; for (k in ROT_INST) if (ROT_INST[k].indexOf(x.r || '') >= 0) g = k; o[g] = true; GRUPOS.forEach(function (gg) { if (tabDe(x, gg)) o[gg] = true; }); });
      return o;
    }
    function iconesInst(c) {
      var o = instDe(c), tem = GRUPOS.filter(function (g) { return o[g]; }).map(function (g) { return t(NOME_GRUPO[g]); });
      return '<span class="tt-item-i" role="img" aria-label="' + esc(t('Tem cifra para') + ': ' + tem.join(', ')) + '">' + GRUPOS.map(function (g) { return '<span class="tt-ii' + (o[g] ? ' on' : '') + '" title="' + esc(t(NOME_GRUPO[g]) + ': ' + (o[g] ? t('tem cifra') : t('ainda não há'))) + '">' + ic('i_' + g) + '</span>'; }).join('') + '</span>';
    }
    function legendaInst(l) {      // filtro grande por instrumento: toque para ver só as músicas com cifra daquele instrumento
      var n = {}; (l || []).forEach(function (c) { var o = instDe(c); GRUPOS.forEach(function (g) { if (o[g]) n[g] = (n[g] || 0) + 1; }); });
      return '<section class="tt-legi" aria-labelledby="tt-legi-t"><h2 class="tt-sub" id="tt-legi-t">' + esc(t('Cifras por instrumento')) + '</h2><div class="tt-legi-l">'
        + '<button type="button" class="tt-legb" data-gi="" aria-pressed="' + (filtroInst === '') + '"><span>' + esc(t('Todos')) + '</span><b>' + (l || []).length + '</b></button>'
        + GRUPOS.map(function (g) { return '<button type="button" class="tt-legb" data-gi="' + g + '" aria-pressed="' + (filtroInst === g) + '">' + ic('i_' + g) + '<span>' + esc(t(NOME_GRUPO[g])) + '</span><b>' + (n[g] || 0) + '</b></button>'; }).join('')
        + '</div><p class="tt-legi-n">' + esc(t('Toque num instrumento para ver só as músicas que já têm cifra ou tablatura para ele. Em cada música, o ícone aceso mostra o que já existe e o apagado, o que ainda falta.')) + '</p></section>';
    }
    var ROT_NOME = { acustica: 'Acústica', violao: 'Violão', facil: 'Fácil' };
    function rotuloVersao(x) { return x.r ? t(ROT_NOME[x.r] || x.r.charAt(0).toUpperCase() + x.r.slice(1)) : (x.v || 1) === 1 ? t('Principal') : t('Versão') + ' ' + x.v; }
    var ROT_INST = { baixo: ['baixo'], teclado: ['teclado', 'piano'], ukulele: ['ukulele'], cavaquinho: ['cavaquinho'], violao: ['violao', 'violão', 'guitarra'] };
    function artistasDoEstilo(es, max) {      // artistas com cifras neste estilo, os de mais cifras primeiro
      var m = {};
      todasCifras().forEach(function (c) { if (c.es !== es) return; var k = normA(c.a); if (!k) return; var o = m[k] || (m[k] = { k: k, n: c.a, c: 0 }); o.c++; });
      return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.c - a.c || a.n.localeCompare(b.n); }).slice(0, max || 6);
    }
    function chipsArtistas(l) { return l.map(function (a) { return '<a class="tt-chip tt-art" href="#m/' + encodeURIComponent(a.k) + '">' + esc(a.n) + '</a>'; }).join(''); }
    function artistasPorEstilo() {
      var h = ESTILOS.map(function (e) { var l = artistasDoEstilo(e.k, 5); return l.length ? '<div class="tt-ae" style="--es:' + esc(e.c) + '"><a class="tt-ae-n" href="#s/' + esc(e.k) + '">' + esc(e.n) + '</a><div class="tt-ae-l">' + chipsArtistas(l) + '</div></div>' : ''; }).join('');
      return h ? '<section class="tt-aes" aria-labelledby="tt-aes-t"><h2 class="tt-sub" id="tt-aes-t">' + esc(t('Artistas por estilo')) + '</h2>' + h + '<p><button type="button" class="tt-link" data-f="art">' + esc(t('Ver todos os artistas e bandas')) + '</button></p></section>' : '';
    }
    function normA(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
    function todasCifras() { return minhas().concat(exemplos().map(function (e) { return cifra(e.id); }).filter(function (c) { return !c.lev; })).concat(principais(bibLista())); }
    function artistas() {      // [{ k, n, c }] ordenado de A a Z (músicos e bandas juntos)
      var m = {};
      todasCifras().forEach(function (c) { var k = normA(c.a); if (!k) return; var o = m[k] || (m[k] = { k: k, n: {}, c: 0 }); o.c++; o.n[c.a] = (o.n[c.a] || 0) + 1; });
      return Object.keys(m).map(function (k) { var o = m[k], nomes = Object.keys(o.n).sort(function (a, b) { return o.n[b] - o.n[a]; }); return { k: k, n: nomes[0], c: o.c }; }).sort(function (a, b) { return a.n.localeCompare(b.n); });
    }
    function telaArtista(k) {
      var l = todasCifras().filter(function (c) { return normA(c.a) === k; }), nome = l.length ? l[0].a : k;
      l.sort(function (a, b) { return (a.tb || a.t).localeCompare(b.tb || b.t) || (a.v || 1) - (b.v || 1); });
      var ests = {}; l.forEach(function (c) { var e = estilo(c.es); if (e) ests[e.k] = e; });
      P.innerHTML = '<div class="tt-tela-estilo"><p class="tt-volta"><a href="#">' + ic('volta') + '<span>' + esc(t('Cifras')) + '</span></a></p>'
        + '<header class="tt-art-cab tt-hero" style="' + capaVar(l.length ? l[0].es : '', nome) + ';--es:' + esc(l.length ? corDe(l[0]) : '#4DA3FF') + '">' + mono(nome, l.length ? corDe(l[0]) : '', 'tt-mono-xl', l.length ? l[0].es : '') + '<div><h2>' + esc(nome) + '</h2><p class="muted">' + esc(l.length === 1 ? t('1 cifra') : t('{n} cifras').replace('{n}', l.length)) + '</p>'
        + (Object.keys(ests).length ? '<p class="tt-art-es">' + Object.keys(ests).map(function (k) { return '<a class="tt-estilo-pill" style="--es:' + esc(ests[k].c) + '" href="#s/' + esc(k) + '">' + esc(ests[k].n) + '</a>'; }).join(' ') + '</p>' : '') + '</div></header>'
        + (l.length ? discosDe(l, nome) : '<p class="tt-vazio">' + esc(t('Nada encontrado. Tente outra palavra.')) + '</p>') + '</div>';
    }
    function discosDe(l, nome) {      // v51: músicas agrupadas pelo disco; as que ainda não têm disco ficam em "Outras músicas"
      var g = {}, ordem = [];
      l.forEach(function (c) { var d = String(c.d || '').trim(), k = d.toLowerCase(); if (!g[k]) { g[k] = { n: d, l: [] }; ordem.push(k); } g[k].l.push(c); });
      var com = ordem.filter(function (k) { return k; }).sort(function (a, b) { return g[b].l.length - g[a].l.length || g[a].n.localeCompare(g[b].n); });
      var lista = function (x) { return '<ol class="tt-mini-l tt-art-l">' + x.map(function (c, i) { return itemMini(c, i + 1); }).join('') + '</ol>'; };
      if (!com.length) return '<h3 class="tt-sub">' + esc(t('Músicas')) + '</h3>' + lista(l);
      return com.map(function (k) { var d = g[k]; return '<section class="tt-disco"><div class="tt-disco-cab">' + capa(d.n, nome, d.l[0].es, 'tt-capa-g') + '<div><p class="ttw-olho">' + esc(t('Disco')) + '</p><h3>' + esc(d.n) + '</h3><p class="muted">' + esc(d.l.length === 1 ? t('1 cifra') : t('{n} cifras').replace('{n}', d.l.length)) + '</p></div></div>' + lista(d.l) + '</section>'; }).join('')
        + (g[''] ? '<section class="tt-disco"><h3 class="tt-sub">' + esc(t('Outras músicas')) + '</h3>' + lista(g[''].l) + '</section>' : '');
    }
    function telaEstilo(k) {
      var e = estilo(k), mi = minhas().filter(function (c) { return c.es === k; }), ex = exemplos().map(function (x) { return cifra(x.id); }).filter(function (c) { return c.es === k; });
      var lev = ex.filter(function (c) { return c.lev; }), outros = ex.filter(function (c) { return !c.lev; }), nb = principais(bibLista()).filter(function (c) { return c.es === k; });
      P.innerHTML = '<div class="tt-tela-estilo"><p class="tt-volta"><a href="#">' + ic('volta') + '<span>' + esc(t('Cifras')) + '</span></a></p>'
        + '<header class="tt-estilo-cab tt-hero" style="--es:' + esc(e.c) + ';' + capaVar(e.k, e.k) + '"><p class="tt-estilo-sobre">' + esc(t('Estilo')) + '</p><h2>' + esc(e.n) + '</h2><p>' + esc(e.d) + '</p></header>'
        + (artistasDoEstilo(k, 12).length ? '<section><h3 class="tt-sub">' + esc(t('Artistas deste estilo')) + '</h3><div class="tt-ae-l">' + chipsArtistas(artistasDoEstilo(k, 12)) + '</div></section>' : '')
        + (lev.length ? '<section><h3 class="tt-sub">' + esc(t('Para treinar')) + '</h3><p class="muted">' + esc(t('Progressão e batida escritas pela TOCATU. Abra, ligue o metrônomo da música e toque junto. Dá para trocar o tom e ver os acordes no seu instrumento.')) + '</p><ul class="tt-lista">' + lev.map(function (c) { return itemLista(c); }).join('') + '</ul></section>' : '')
        + '<section><h3 class="tt-sub">' + esc(t('As suas cifras')) + '</h3>' + (mi.length ? '<ul class="tt-lista">' + mi.map(function (c) { return itemLista(c); }).join('') + '</ul>'
          : '<p class="tt-vazio">' + esc(t('Ainda não há cifras suas neste estilo. Crie uma ou marque o estilo ao editar uma cifra.')) + '</p>') + '</section>'
        + (nb.length ? '<section><h3 class="tt-sub">' + esc(t('Na biblioteca')) + ' <b>' + nb.length + '</b></h3><ul class="tt-lista">' + nb.slice(0, 120).map(function (c) { return itemLista(c); }).join('') + '</ul>' + (nb.length > 120 ? '<p class="muted">' + esc(t('Mostrando {n} de {t}. Busque pelo nome para achar a música.').replace('{n}', 120).replace('{t}', nb.length)) + '</p>' : '') + '</section>' : '')
        + (outros.length ? '<section><h3 class="tt-sub">' + esc(t('Exemplos')) + '</h3><ul class="tt-lista">' + outros.map(function (c) { return itemLista(c); }).join('') + '</ul></section>' : '')
        + '<p><a class="btn" href="#e/novo/' + esc(k) + '">' + ic('mais') + '<span>' + esc(t('Nova cifra neste estilo')) + '</span></a></p>'
        + '<p class="muted tt-nota">' + esc(t('As cifras da biblioteca foram enviadas pelos usuários. Viu um erro? Abra a música e toque em Sugerir alteração.')) + '</p></div>';
    }

    // =====================================================================
    // cifras: escrever e editar
    // =====================================================================
    // ---------- v53: ajustar acordes no editor (arrastar na linha, apagar um, trocar em toda a cifra) ----------
    function ajustaAcordes(f) {
      var caixa = $('#tt-ved'), lista = $('#tt-ved-l'), desf = $('#tt-ved-desf'), hist = [], arr = null, chw = 0;
      function nucleo(s) { return String(s).replace(/^[(\[|:]+/, '').replace(/[)\]|:,.;]+$/, ''); }
      function linhas() { return f.txt.value.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'); }
      function acLinha(l) {      // linha só de acordes (ou "Intro: C G", "[Refrão] Am F"): peças com a coluna real
        var it = A.linhaAcordes(l), m, pre = 0;
        if (!it && (m = /^(\s*(?:\[[^\]]+\]|[^:\[\]|]{2,26}:)\s*)(\S.*)$/.exec(l)) && !A.acorde(m[1].replace(/[\[\]:\s]/g, ''))) { it = A.linhaAcordes(m[2]); pre = m[1].length; }
        if (!it || !it.some(function (x) { return x.ac; })) return null;
        return { pre: pre, it: it.map(function (x) { return { col: x.col + pre, txt: x.txt, ac: x.ac }; }) };
      }
      function cpLinha(l) {      // "[C]Ciranda, ciran[G7]dinha"
        var re = /\[([^\]]*)\]/g, m, letra = '', ult = 0, mk = [];
        while ((m = re.exec(l))) { if (!A.acorde(m[1].trim())) return null; letra += l.slice(ult, m.index); ult = m.index + m[0].length; mk.push({ pos: letra.length, txt: m[1].trim() }); }
        if (!mk.length) return null;
        return { letra: letra + l.slice(ult), mk: mk };
      }
      function analisa() {
        return linhas().map(function (l) { var a = acLinha(l), c; if (a) return { t: 'ac', l: l, pre: a.pre, it: a.it }; if ((c = cpLinha(l))) return { t: 'cp', l: l, letra: c.letra, mk: c.mk }; return { t: 'tx', l: l }; });
      }
      function monta(r) {
        if (r.t === 'ac') {
          var s = r.l.slice(0, r.pre).replace(/\s+$/, '');
          r.it.forEach(function (x) { var c = Math.max(x.col, s.length ? s.length + 1 : 0); while (s.length < c) s += ' '; s += x.txt; });
          return s.replace(/\s+$/, '');
        }
        if (r.t === 'cp') { var l = r.letra; r.mk.slice().sort(function (a, b) { return b.pos - a.pos; }).forEach(function (x) { l = l.slice(0, x.pos) + '[' + x.txt + ']' + l.slice(x.pos); }); return l; }
        return r.l;
      }
      function grava(rs, foco) {
        hist.push(f.txt.value); if (hist.length > 50) hist.shift();
        var out = []; rs.forEach(function (r) { if (r.t === 'ac' && !r.it.some(function (x) { return x.ac; }) && !r.l.slice(0, r.pre).trim()) return; out.push(monta(r)); });
        f.txt.value = out.join('\n'); desenha(foco);
      }
      function desenha(foco) {
        var rs = analisa(), tem = false, h = '';
        rs.forEach(function (r, i) {
          if (r.t === 'ac') {
            tem = true;
            h += '<div class="tt-ved-r tt-ved-ac" style="min-width:' + (Math.max.apply(null, r.it.map(function (x) { return x.col + x.txt.length; })) + 1) + 'ch">' + (r.pre ? '<span class="tt-ved-pre">' + esc(r.l.slice(0, r.pre)) + '</span>' : '') + r.it.map(function (x, k) {
              return x.ac ? '<b class="tt-ved-t" tabindex="0" role="button" data-i="' + i + '" data-k="' + k + '" style="left:' + x.col + 'ch" aria-label="' + esc(t('Acorde') + ' ' + x.txt) + '">' + esc(x.txt) + '</b>' : '<span class="tt-ved-f" style="left:' + x.col + 'ch">' + esc(x.txt) + '</span>';
            }).join('') + '</div>';
          } else if (r.t === 'cp') {
            tem = true;
            h += '<div class="tt-ved-r tt-ved-ac">' + r.mk.map(function (x, k) { return '<b class="tt-ved-t" tabindex="0" role="button" data-i="' + i + '" data-k="' + k + '" style="left:' + x.pos + 'ch" aria-label="' + esc(t('Acorde') + ' ' + x.txt) + '">' + esc(x.txt) + '</b>'; }).join('') + '</div>'
              + '<div class="tt-ved-r">' + (esc(r.letra) || ' ') + '</div>';
          } else h += '<div class="tt-ved-r' + (r.l.trim() ? '' : ' tt-ved-0') + '">' + (esc(r.l) || ' ') + '</div>';
        });
        lista.innerHTML = tem ? h : '<p class="tt-vazio">' + esc(t('Ainda não há acordes para ajustar. Escreva ou cole a cifra primeiro.')) + '</p>';
        desf.disabled = !hist.length;
        lista._rs = rs;
        if (foco) { var el = lista.querySelector('.tt-ved-t[data-i="' + foco[0] + '"][data-k="' + foco[1] + '"]'); if (el) el.focus({ preventScroll: true }); }
      }
      function limites(r, k) {
        if (r.t === 'cp') return { lo: k ? r.mk[k - 1].pos : 0, hi: k < r.mk.length - 1 ? r.mk[k + 1].pos : r.letra.length };
        var a = r.it[k - 1], b = r.it[k + 1], x = r.it[k];
        return { lo: a ? a.col + a.txt.length + 1 : (r.pre ? r.pre : 0), hi: b ? b.col - x.txt.length - 1 : Math.max(x.col, 160) };
      }
      function move(el, nova) {
        var rs = lista._rs, i = +el.getAttribute('data-i'), k = +el.getAttribute('data-k'), r = rs[i], lm = limites(r, k);
        nova = Math.max(lm.lo, Math.min(lm.hi, nova));
        if (r.t === 'cp') { if (nova === r.mk[k].pos) return; r.mk[k].pos = nova; } else { if (nova === r.it[k].col) return; r.it[k].col = nova; }
        grava(rs, [i, k]);
      }
      function apaga(i, k) { var rs = lista._rs, r = rs[i]; if (r.t === 'cp') r.mk.splice(k, 1); else r.it.splice(k, 1); grava(rs); aviso(t('Acorde apagado.')); }
      function troca(velho, novo) {
        var rs = lista._rs, n = 0;
        rs.forEach(function (r) {
          if (r.t === 'ac') r.it.forEach(function (x) { if (x.ac && nucleo(x.txt) === velho) { x.txt = x.txt.replace(velho, novo); n++; } });
          if (r.t === 'cp') r.mk.forEach(function (x) { if (x.txt === velho) { x.txt = novo; n++; } });
        });
        if (n) { grava(rs); aviso(t('Acorde trocado em toda a cifra ({n}).').replace('{n}', n)); }
      }
      function fechaMenu() { var m = $('#tt-ved-menu'); if (m) m.remove(); }
      function menu(el) {
        fechaMenu();
        var i = +el.getAttribute('data-i'), k = +el.getAttribute('data-k'), r = lista._rs[i], ac = nucleo(r.t === 'cp' ? r.mk[k].txt : r.it[k].txt);
        var m = document.createElement('div'); m.id = 'tt-ved-menu'; m.className = 'tt-ved-menu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', t('Acorde') + ' ' + ac);
        m.innerHTML = '<p class="tt-ved-mt"><b>' + esc(ac) + '</b></p><div class="tt-ved-mb"><button type="button" class="btn small" data-v="alt">' + ic('lapis') + '<span>' + esc(t('Alterar')) + '</span></button>'
          + '<button type="button" class="btn small danger" data-v="apaga">' + ic('lixo') + '<span>' + esc(t('Apagar este acorde')) + '</span></button><button type="button" class="btn small ghost" data-v="x">' + esc(t('Cancelar')) + '</button></div>'
          + '<div class="tt-ved-alt" hidden><label>' + esc(t('Novo acorde')) + '<input maxlength="16" autocapitalize="off" autocomplete="off" spellcheck="false" value="' + esc(ac) + '"></label>'
          + '<button type="button" class="btn small go" data-v="ok">' + ic('check') + '<span>' + esc(t('Trocar em toda a cifra')) + '</span></button><p class="tt-erro" hidden></p></div>';
        caixa.appendChild(m);
        var rb = el.getBoundingClientRect(), cb = caixa.getBoundingClientRect();
        m.style.top = (rb.bottom - cb.top + 6) + 'px'; m.style.left = Math.max(0, Math.min(cb.width - m.offsetWidth, rb.left - cb.left - 8)) + 'px';
        var inp = $('input', m);
        m.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-v]'), v = b && b.getAttribute('data-v'); if (!v) return;
          if (v === 'x') { fechaMenu(); el.focus(); }
          else if (v === 'apaga') { fechaMenu(); apaga(i, k); }
          else if (v === 'alt') { $('.tt-ved-alt', m).hidden = false; $('.tt-ved-mb', m).hidden = true; inp.focus(); inp.select(); }
          else if (v === 'ok') ok();
        });
        inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); ok(); } if (ev.key === 'Escape') { fechaMenu(); el.focus(); } });
        function ok() {
          var novo = inp.value.trim(), er = $('.tt-erro', m);
          if (!A.acorde(novo)) { er.textContent = t('Acorde não reconhecido. Ex.: C, Am, G7, F#m7, D/F#'); er.hidden = false; return; }
          fechaMenu(); if (novo !== ac) troca(ac, novo);
        }
        $('button', m).focus();
      }
      function largura() { var s = document.createElement('span'); s.className = 'tt-ved-r'; s.style.cssText = 'position:absolute;visibility:hidden'; s.textContent = '0123456789'; lista.appendChild(s); var w = s.getBoundingClientRect().width / 10; s.remove(); return w || 9; }
      lista.addEventListener('pointerdown', function (ev) {
        var el = ev.target.closest('.tt-ved-t'); if (!el || ev.button > 0) return;
        fechaMenu(); chw = largura();
        arr = { el: el, x: ev.clientX, c0: parseFloat(el.style.left) || 0, n: null, id: ev.pointerId };
        try { el.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      lista.addEventListener('pointermove', function (ev) {
        if (!arr || ev.pointerId !== arr.id) return;
        var dx = ev.clientX - arr.x; if (arr.n === null && Math.abs(dx) < 5) return;
        var rs = lista._rs, i = +arr.el.getAttribute('data-i'), k = +arr.el.getAttribute('data-k'), lm = limites(rs[i], k);
        arr.n = Math.max(lm.lo, Math.min(lm.hi, Math.round(arr.c0 + dx / chw))); arr.el.style.left = arr.n + 'ch'; arr.el.classList.add('tt-ved-arr');
      });
      function solta(ev) {
        if (!arr || ev.pointerId !== arr.id) return;
        var a = arr; arr = null; a.el.classList.remove('tt-ved-arr');
        if (ev.type === 'pointercancel') { a.el.style.left = a.c0 + 'ch'; return; }
        if (a.n === null) menu(a.el); else move(a.el, a.n);
      }
      lista.addEventListener('pointerup', solta); lista.addEventListener('pointercancel', solta);
      lista.addEventListener('keydown', function (ev) {
        var el = ev.target.closest('.tt-ved-t'); if (!el) return;
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); move(el, (parseFloat(el.style.left) || 0) + (ev.key === 'ArrowRight' ? 1 : -1)); }
        else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); apaga(+el.getAttribute('data-i'), +el.getAttribute('data-k')); }
        else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); menu(el); }
      });
      desf.addEventListener('click', function () { if (!hist.length) return; f.txt.value = hist.pop(); fechaMenu(); desenha(); });
      document.addEventListener('pointerdown', function (ev) { var m = $('#tt-ved-menu'); if (m && !m.contains(ev.target) && !ev.target.closest('.tt-ved-t')) fechaMenu(); });
      $$('.tt-ed-abas [data-ed]', f).forEach(function (b) {
        b.addEventListener('click', function () {
          var ac = b.getAttribute('data-ed') === 'ac';
          $$('.tt-ed-abas [data-ed]', f).forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
          $('#tt-ed-escreve').hidden = ac; caixa.hidden = !ac; fechaMenu();
          if (ac) { hist = []; desenha(); }
        });
      });
    }

    function editor(id, esNovo) {
      if (id !== 'novo' && precisaTexto(id, function () { editor(id, esNovo); })) return;
      var c = id === 'novo' ? { t: '', a: '', tom: '', bpm: '', comp: '4/4', txt: '', es: estilo(esNovo) ? esNovo : '' } : cifra(id), nova = id === 'novo' || c.ex;
      P.innerHTML = '<form class="card tt-editor" id="tt-form" novalidate><p class="tt-volta"><a href="#' + (id === 'novo' ? (c.es ? 's/' + esc(c.es) : '') : 'c/' + esc(id)) + '">' + ic('volta') + esc(t('Voltar')) + '</a></p>'
        + '<h2>' + esc(id === 'novo' ? t('Nova cifra') : c.ex ? t('Fazer a minha versão') : t('Editar cifra')) + '</h2>'
        + '<label>' + esc(t('Música')) + '<input name="t" maxlength="120" required value="' + esc(c.t) + '"></label>'
        + '<label>' + esc(t('Artista')) + '<input name="a" maxlength="120" value="' + esc(c.a || '') + '"></label>'
        + '<div class="tt-linha"><label>' + esc(t('Tom')) + '<input name="tom" maxlength="8" placeholder="' + esc(t('Ex.: G ou Em')) + '" value="' + esc(c.tom || '') + '" autocapitalize="characters"></label>'
        + '<label>BPM<input name="bpm" type="number" inputmode="numeric" min="30" max="260" value="' + esc(c.bpm || '') + '"></label>'
        + '<label>' + esc(t('Compasso')) + '<select name="comp">' + Object.keys(COMPS).map(function (k) { return '<option' + (k === (c.comp || '4/4') ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label></div>'
        + (ESTILOS.length ? '<label>' + esc(t('Estilo')) + '<select name="es"><option value="">' + esc(t('Sem estilo')) + '</option>' + ESTILOS.map(function (e) { return '<option value="' + esc(e.k) + '"' + (e.k === c.es ? ' selected' : '') + '>' + esc(e.n) + '</option>'; }).join('') + '</select></label>' : '')
        + '<div class="tt-ed-abas" role="tablist" aria-label="' + esc(t('Cifra')) + '"><button type="button" role="tab" class="tt-chip" data-ed="txt" aria-selected="true">' + ic('lapis') + '<span>' + esc(t('Escrever')) + '</span></button><button type="button" role="tab" class="tt-chip" data-ed="ac" aria-selected="false">' + ic('i_violao') + '<span>' + esc(t('Ajustar acordes')) + '</span></button></div>'
        + '<div id="tt-ed-escreve"><label>' + esc(t('Cifra')) + '<textarea name="txt" rows="16" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="' + esc(t('Cole ou escreva aqui. Acordes na linha de cima da letra, ou assim: [C]Ciranda, ciran[G7]dinha')) + '">' + esc(c.txt) + '</textarea></label></div>'
        + '<div class="tt-ved" id="tt-ved" hidden><div class="tt-ved-cab"><p class="muted">' + esc(t('Arraste o acorde para os lados. Toque nele para trocar ou apagar.')) + '</p><button type="button" class="btn small ghost" id="tt-ved-desf" disabled>' + ic('orig') + '<span>' + esc(t('Desfazer')) + '</span></button></div><div class="tt-ved-l" id="tt-ved-l"></div></div>'
        + '<p class="tt-erro" id="tt-erro" role="alert" hidden></p>'
        + '<details class="tt-dica"><summary>' + esc(t('Como escrever a cifra')) + '</summary><ul>'
        + '<li>' + esc(t('Acordes na linha de cima da letra, como nos sites de cifras. É só colar.')) + '</li>'
        + '<li>' + esc(t('Ou dentro de colchetes no meio da letra: [C]Ciranda, ciran[G7]dinha.')) + '</li>'
        + '<li>' + esc(t('Para marcar as partes, escreva [Intro], [Refrão] ou [Solo] numa linha.')) + '</li>'
        + '<li>' + esc(t('Tablaturas também funcionam. Elas não mudam quando você troca o tom.')) + '</li>'
        + '<li>' + esc(t('Guarde só cifras que você escreveu ou que pode usar. Elas ficam visíveis só para você.')) + '</li></ul></details>'
        + '<div class="tt-acoes"><button class="btn go" type="submit">' + ic('check') + '<span>' + esc(t('Guardar cifra')) + '</span></button>'
        + (nova ? '' : '<button class="btn danger small" type="button" id="tt-apaga">' + ic('lixo') + '<span>' + esc(t('Apagar cifra')) + '</span></button>') + '</div></form>';
      var f = $('#tt-form');
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var titulo = f.t.value.trim(), txt = f.txt.value.replace(/\s+$/, ''), er = $('#tt-erro');
        if (!titulo || !txt.trim()) { er.textContent = !titulo ? t('Escreva o nome da música.') : t('Cole ou escreva a cifra.'); er.hidden = false; (titulo ? f.txt : f.t).focus(); return; }
        var tom = A.tom(f.tom.value), k = nova ? novoId() : c.id, bpm = Math.round(+f.bpm.value) || 0;
        D.c[k] = { id: k, t: titulo, a: f.a.value.trim(), es: f.es && estilo(f.es.value) ? f.es.value : '', tom: tom ? f.tom.value.trim() : '', bpm: bpm ? Math.max(30, Math.min(260, bpm)) : 0, comp: f.comp.value, txt: txt, tr: nova ? vis(c.ex ? c : { ex: true, id: '' }, 'tr') : (D.c[k].tr || 0), capo: nova ? 0 : (D.c[k].capo || 0), m: Date.now() };
        salva(); vaiPara('c/' + k);
      });
      var ap = $('#tt-apaga');
      if (ap) ap.addEventListener('click', function () {
        if (ap.getAttribute('data-certo')) { var era = D.c[c.id], onde = []; D.c[c.id] = { id: c.id, x: 1, m: Date.now() }; Object.keys(D.r).forEach(function (r) { var R = D.r[r], i = (R.itens || []).indexOf(c.id); if (i >= 0) { onde.push([r, i]); R.itens.splice(i, 1); R.m = Date.now(); } }); salva();
          aviso(t('Cifra apagada.'), function () { era.m = Date.now(); D.c[c.id] = era; onde.forEach(function (o) { var R = D.r[o[0]]; if (R && R.itens.indexOf(c.id) < 0) { R.itens.splice(Math.min(o[1], R.itens.length), 0, c.id); R.m = Date.now(); } }); salva(); vaiPara('c/' + c.id); });      /* v63: dá para desfazer */ vaiPara(''); return; }
        ap.setAttribute('data-certo', '1'); $('span', ap).textContent = t('Apagar de vez?'); setTimeout(function () { if (ap.isConnected) { ap.removeAttribute('data-certo'); $('span', ap).textContent = t('Apagar cifra'); } }, 4000);
      });
      ajustaAcordes(f);
      if (id === 'novo') f.t.focus();
    }

    // =====================================================================
    // cifras: ler e tocar
    // =====================================================================
    var INST = { violao: { n: 'Violão e guitarra', capo: true, cordas: ['E', 'A', 'D', 'G', 'B', 'E'] }, baixo: { n: 'Baixo' },
      teclado: { n: 'Teclado e piano' }, ukulele: { n: 'Ukulele', capo: true, af: [7, 0, 4, 9], cordas: ['G', 'C', 'E', 'A'] }, cavaquinho: { n: 'Cavaquinho', capo: true, af: [2, 7, 11, 2], cordas: ['D', 'G', 'B', 'D'] } };
    var VEL = [7, 11, 16, 22, 29, 37, 47, 59, 74], leitorAtual = null, rolando = false, emPausa = false, rolT = 0, rolResto = 0, rolAnt = 0;
    // v44: baixo é um instrumento só; 4 ou 5 cordas é um detalhe dele (D.p.bc), escolhido no desenho do acorde e na tablatura
    function bc() { return pref('bc', 4) === 5 ? 5 : 4; }
    Object.defineProperty(INST.baixo, 'af', { get: function () { return bc() === 5 ? [11, 4, 9, 2, 7] : [4, 9, 2, 7]; } });
    Object.defineProperty(INST.baixo, 'cordas', { get: function () { return bc() === 5 ? ['B', 'E', 'A', 'D', 'G'] : ['E', 'A', 'D', 'G']; } });
    function inst() {
      var i = pref('inst', 'violao');
      if (i === 'baixo4' || i === 'baixo5') { D.p.bc = i === 'baixo5' ? 5 : 4; D.p.inst = i = 'baixo'; }      // quem tinha escolhido o baixo de 4 ou de 5 cordas antes
      return INST[i] ? i : 'violao';
    }
    function cordasBaixo(attr) {      // 4 cordas | 5 cordas, só quando o instrumento é o baixo
      return inst() !== 'baixo' ? '' : '<div class="tt-bc" role="group" aria-label="' + esc(t('Cordas do baixo')) + '">' + [4, 5].map(function (n) { return '<button type="button" class="tt-chip" ' + attr + '="' + n + '" aria-pressed="' + (bc() === n) + '">' + esc(t(n + ' cordas')) + '</button>'; }).join('') + '</div>';
    }
    function velTxt() { var n = Math.round(VEL[pref('vel', 4) - 1] / VEL[3] * 10) / 10; return n.toLocaleString(CFG.loc || 'pt-BR', { maximumFractionDigits: 1 }) + 'x'; }

    function desenhaFolha(blocos, semis, o) {
      function ac(tok) { var m = A.mostra(tok, semis, o); return '<b class="tt-ac" data-ac="' + esc(m.replace(/^[(\[|:]+/, '').replace(/[\]|:,.;]+$/, '')) + '" tabindex="0" role="button">' + esc(m) + '</b>'; }
      // v64: as linhas de cada trecho (entre linhas em branco e marcas de parte) ficam juntas num bloco .tt-bl,
      // para a rolagem destacar o trecho inteiro. Tablatura fica no seu próprio bloco (.tt-bl-tab), que não é destacado.
      var out = '', bl = '', temTab = false, temLetra = false;
      function fecha() { if (bl) out += '<div class="tt-bl' + (temTab ? ' tt-bl-tab' : '') + '">' + bl + '</div>'; bl = ''; temTab = temLetra = false; }
      blocos.forEach(function (b) {
        if (b.t === 'vazia') { fecha(); out += '<div class="tt-v"></div>'; return; }
        if (b.t === 'secao') { fecha(); out += '<p class="tt-sec">' + esc(b.txt) + '</p>'; return; }
        if (b.t === 'tab') { if (temLetra) fecha(); temTab = true; }
        else if (b.t === 'par' || b.t === 'letra') { if (temTab) fecha(); temLetra = true; }
        bl += linha(b);
      });
      fecha();
      return out;
      function linha(b) {
        if (b.t === 'tab') return '<pre class="tt-tab">' + esc(b.txt) + '</pre>';
        if (b.t === 'letra') return '<p class="tt-l">' + esc(b.txt) + '</p>';
        if (b.t === 'acordes') return '<p class="tt-la">' + b.itens.map(function (x) { return x.ac ? ac(x.txt) : '<span class="tt-en">' + esc(x.txt) + '</span>'; }).join(' ') + '</p>';
        // cada palavra é uma peça: o acorde fica preso à sua sílaba e a linha quebra entre palavras, em qualquer largura de tela
        var pecas = [], h = '', i, g = '';
        A.pedacos(b.ac, b.letra).forEach(function (sg) { (sg.l.match(/\S+\s*|\s+/g) || ['']).forEach(function (w, k) { pecas.push({ a: k ? '' : sg.a, l: w }); }); });
        for (i = 0; i < pecas.length; i++) {
          g += '<span class="tt-sg">' + (pecas[i].a ? ac(pecas[i].a) : '<b class="tt-ac0"></b>') + '<span class="tt-lt">' + (esc(pecas[i].l) || ' ') + '</span></span>';
          if (!(i + 1 < pecas.length && pecas[i].l && !/\s$/.test(pecas[i].l))) { h += '<span class="tt-gp">' + g + '</span>'; g = ''; }
        }
        return '<p class="tt-par">' + h + '</p>';
      }
    }

    function marcaAberta(id) {
      var h = (D.p.hist || []).filter(function (x) { return x !== id; }); h.unshift(id); D.p.hist = h.slice(0, 12); salva(false);
      if (String(id).charAt(0) !== 'L' || !CFG.bib) return;
      try { var vis = JSON.parse(sessionStorage.getItem('tt-vi') || '[]'); if (vis.indexOf(id) >= 0) return; vis.push(id); sessionStorage.setItem('tt-vi', JSON.stringify(vis.slice(-200))); } catch (e) {}
      fetch(CFG.bib + '/vi/' + String(id).slice(1), { credentials: 'same-origin', cache: 'no-store' }).catch(function () {});
    }
    function leitor(id, repId) {
      var cpdf = cifra(id); if (cpdf && cpdf.pdf) { leitorPdf(id, repId); return; }      // v67: PDF abre no leitor de PDF
      if (precisaTexto(id, function () { leitor(id, repId); })) return;
      marcaAberta(id);
      var c = cifra(id), blocos = A.ler(c.txt), base = A.tom(c.tom) || A.primeiro(blocos), rep = repId ? D.r[repId] : null;
      var itens = rep ? itensTocar(rep, id) : [], pos = itens.indexOf(id), suf = rep ? '/r/' + repId : '';      // v73: pula os ocultos
      var L = leitorAtual = { c: c, simples: false, ant: rep && pos > 0 ? 'c/' + itens[pos - 1] + suf : null, prox: rep && pos >= 0 && pos < itens.length - 1 ? 'c/' + itens[pos + 1] + suf : null };
      P.innerHTML = '<article class="tt-leitor"><p class="tt-volta"><a href="#' + (rep ? 'r/' + esc(repId) : '') + '">' + ic('volta') + '<span>' + esc(rep ? rep.n : t('Cifras')) + '</span></a>' + (rep && pos >= 0 ? '<span class="pill">' + esc(t((pos + 1) + ' de ' + itens.length)) + '</span>' : '') + '</p>'
        + '<header class="tt-cab"><h2 class="tt-titulo">' + esc(versoesDe(c).length > 1 ? (c.tb || c.t) : c.t) + '</h2><p class="tt-artista">' + (normA(c.a) ? '<a class="tt-artista-l" href="#m/' + encodeURIComponent(normA(c.a)) + '">' + esc(c.a) + '</a>' : esc(c.a || '')) + (c.d ? '<span class="tt-disco-n"> · ' + esc(c.d) + '</span>' : '') + (c.ex ? ' <span class="pill open">' + esc(c.lev ? t('Treino') : t('Exemplo')) + '</span>' : '') + (estilo(c.es) ? ' <a class="tt-estilo-pill" href="#s/' + esc(c.es) + '" style="--es:' + esc(estilo(c.es).c) + '">' + esc(estilo(c.es).n) + '</a>' : '') + '</p>'
        + (versoesDe(c).length > 1 ? '<label class="tt-vers"><span>' + esc(t('Versão')) + '</span><select id="tt-ver">' + versoesDe(c).map(function (x) { var tm = tomTxt(x); return '<option value="' + esc(x.id) + '"' + (x.id === id ? ' selected' : '') + '>' + esc(rotuloVersao(x) + (tm ? ' · ' + t('Tom') + ' ' + tm : '')) + '</option>'; }).join('') + '</select><small>' + versoesDe(c).length + ' ' + esc(t('versões')) + '</small></label>' : '') + '</header>'
        + '<div class="tt-ferr" role="toolbar" aria-label="' + esc(t('Ajustes da cifra')) + '">'
        + '<div class="tt-g tt-tomg"><button type="button" data-a="tom-" aria-label="' + esc(t('Baixar meio tom')) + '">' + ic('menos') + '</button><output id="tt-tom"></output><button type="button" data-a="tom+" aria-label="' + esc(t('Subir meio tom')) + '">' + ic('mais') + '</button></div>'
        + '<button type="button" class="tt-b" data-a="tom0" id="tt-tom0" hidden>' + ic('orig') + '<span>' + esc(t('Tom original')) + '</span></button>'
        + '<div class="tt-g" id="tt-gcapo"><button type="button" data-a="capo-" aria-label="' + esc(t('Capotraste uma casa abaixo')) + '">' + ic('menos') + '</button><output id="tt-capo"></output><button type="button" data-a="capo+" aria-label="' + esc(t('Capotraste uma casa acima')) + '">' + ic('mais') + '</button></div>'
        + '<label class="tt-g tt-sel">' + ic('guitar') + '<span class="sr">' + esc(t('Instrumento')) + '</span><select id="tt-inst">' + Object.keys(INST).map(function (k) { return '<option value="' + k + '"' + (k === inst() ? ' selected' : '') + '>' + esc(t(INST[k].n)) + '</option>'; }).join('') + '</select></label>'
        + '<button type="button" class="tt-b" data-a="simples" aria-pressed="false">' + esc(t('Acordes fáceis')) + '</button>'
        + '<div class="tt-g"><button type="button" data-a="fonte-" aria-label="' + esc(t('Letra menor')) + '">A−</button><button type="button" data-a="fonte+" aria-label="' + esc(t('Letra maior')) + '">A+</button></div>'
        + '<div class="tt-g"><button type="button" class="tt-rolar" data-a="rolar" aria-pressed="false">' + ic('toca') + '<span>' + esc(t('Rolar')) + '</span></button><button type="button" data-a="vel-" aria-label="' + esc(t('Rolar mais devagar')) + '">' + ic('menos') + '</button><output id="tt-vel"></output><button type="button" data-a="vel+" aria-label="' + esc(t('Rolar mais rápido')) + '">' + ic('mais') + '</button></div>'
        + '<button type="button" class="tt-b tt-karb" data-a="kar" aria-pressed="true" title="' + esc(t('Destacar a linha que está tocando')) + '">' + ic('marca') + '<span>' + esc(t('Destacar linha')) + '</span></button>'
        + (c.bpm ? '<button type="button" class="tt-b tt-metb" data-a="met" aria-pressed="false">' + ic('metronome') + '<span>' + esc(c.bpm) + ' BPM</span><i class="tt-pulso"></i></button>' : '')
        + '<button type="button" class="tt-b tt-palcob" data-a="palco">' + ic('palco') + '<span>' + esc(t('Modo palco')) + '</span></button>'
        + '<button type="button" class="tt-b" data-a="pedal">' + ic('pedal') + '<span>' + esc(t('Pedal')) + '</span></button>'
        + '<a class="tt-b" href="#t/' + esc(id) + '">' + ic('lapis') + '<span>' + esc(t('Tablatura')) + '</span></a>'
        + '<a class="tt-b" href="#e/' + esc(id) + '">' + ic(c.ex ? 'copia' : 'lapis') + '<span>' + esc(c.ex ? t('Fazer a minha versão') : t('Editar')) + '</span></a>'
        + (c.srv && LIB() ? LIB().botoes(c.id, ic) : '')
        + '<label class="tt-g tt-sel">' + ic('lista') + '<span class="sr">' + esc(t('Pôr num grupo')) + '</span><select id="tt-por"><option value="">' + esc(t('Pôr num grupo')) + '</option>' + reps().map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.n) + '</option>'; }).join('') + '<option value="+">' + esc(t('Novo grupo...')) + '</option></select></label>'
        + '</div>'
        + '<p class="tt-pausa" id="tt-pausa" role="status" hidden>' + ic('pausa') + '<span>' + esc(t('Pausado. Toque na música ou pise no pedal para continuar.')) + '</span></p>'
        + '<button type="button" class="tt-fab tt-rolar" data-a="rolar" aria-pressed="false" aria-label="' + esc(t('Rolar')) + '">' + ic('toca') + '<small id="tt-fabv"></small></button>'
        + '<div id="tt-tabbox"></div>'
        + '<div class="tt-corpo"><div class="tt-folha" id="tt-folha"></div><aside class="tt-cx" id="tt-cx" aria-label="' + esc(t('Acordes da música')) + '"></aside></div>'
        + (rep ? '<nav class="tt-seq" aria-label="' + esc(t('Grupo')) + '">' + (pos > 0 ? '<a class="btn ghost" href="#c/' + esc(itens[pos - 1]) + suf + '">' + ic('volta') + '<span>' + esc(cifra(itens[pos - 1]).t) + '</span></a>' : '<span></span>') + (pos >= 0 && pos < itens.length - 1 ? '<a class="btn" href="#c/' + esc(itens[pos + 1]) + suf + '"><span>' + esc(cifra(itens[pos + 1]).t) + '</span>' + ic('vai') + '</a>' : '') + '</nav>' : '')
        + '<button type="button" class="tt-psai" data-a="palco" aria-label="' + esc(t('Sair do modo palco')) + '">' + ic('x') + '<span>' + esc(t('Fechar')) + '</span></button>'
        + '<div class="tt-pbarra" id="tt-pbarra"><button type="button" data-a="palco" aria-label="' + esc(t('Sair do modo palco')) + '">' + ic('x') + '</button>'
        + (rep && pos > 0 ? '<a href="#c/' + esc(itens[pos - 1]) + suf + '" data-palco="1" aria-label="' + esc(t('Música anterior')) + '">' + ic('volta') + '</a>' : '')
        + '<button type="button" class="tt-rolar" data-a="rolar" aria-pressed="false" aria-label="' + esc(t('Rolar')) + '">' + ic('toca') + '</button>'
        + (rep && pos >= 0 && pos < itens.length - 1 ? '<a href="#c/' + esc(itens[pos + 1]) + suf + '" data-palco="1" aria-label="' + esc(t('Próxima música')) + '">' + ic('vai') + '</a>' : '')
        + '<button type="button" data-a="vel-" aria-label="' + esc(t('Rolar mais devagar')) + '">' + ic('menos') + '</button><button type="button" data-a="vel+" aria-label="' + esc(t('Rolar mais rápido')) + '">' + ic('mais') + '</button>'
        + '<button type="button" class="tt-karb" data-a="kar" aria-pressed="true" aria-label="' + esc(t('Destacar a linha que está tocando')) + '">' + ic('marca') + '</button>'
        + '<button type="button" data-a="tom-" aria-label="' + esc(t('Baixar meio tom')) + '">♭</button><output class="tt-tomp" aria-live="polite"></output><button type="button" data-a="tom+" aria-label="' + esc(t('Subir meio tom')) + '">♯</button>'
        + '<button type="button" data-a="fonte-" aria-label="' + esc(t('Letra menor')) + '">A−</button><button type="button" data-a="fonte+" aria-label="' + esc(t('Letra maior')) + '">A+</button>'
        + (c.bpm ? '<button type="button" class="tt-metb" data-a="met" aria-pressed="false" aria-label="' + esc(t('Metrônomo')) + '">' + ic('metronome') + '<i class="tt-pulso"></i></button>' : '') + '</div></article>';

      function pinta() {
        var i = inst(), tr = vis(c, 'tr'), capo = INST[i].capo ? vis(c, 'capo') : 0, semis = tr - capo, k = base ? { pc: base.pc + tr, menor: base.menor } : null, kf = base ? base.pc + semis : 0;
        var bemol = base ? A.tomBemol(kf, base.menor) : false;
        $('#tt-folha').innerHTML = blocos.length ? desenhaFolha(blocos, semis, { bemol: bemol, simples: L.simples }) : '<p class="muted">' + esc(t('Esta cifra está vazia.')) + '</p>';
        $('#tt-folha').style.fontSize = pref('fonte', 20) + 'px';
        var vistos = {}, lista = [];
        $$('#tt-folha .tt-ac', P).forEach(function (b) { var n = b.getAttribute('data-ac'); if (n && !vistos[n]) { vistos[n] = 1; lista.push(n); } });
        var acAZ = pref('acOrd', 'cifra') === 'az';      // v64: padrão = ordem em que aparecem na cifra; A-Z é escolha do músico
        if (acAZ) lista.sort(function (a, b) { return a.charAt(0) < b.charAt(0) ? -1 : a.charAt(0) > b.charAt(0) ? 1 : a.length - b.length || (a < b ? -1 : 1); });
        $('#tt-cx').hidden = !lista.length;
        $('#tt-cx').innerHTML = '<b class="tt-cx-t">' + esc(t('Acordes da música')) + '</b>'
          + '<div class="tt-cx-o" role="group" aria-label="' + esc(t('Ordem dos acordes')) + '"><button type="button" data-a="acord" data-v="cifra" aria-pressed="' + !acAZ + '" title="' + esc(t('Na ordem da cifra')) + '">' + esc(t('Cifra')) + '</button><button type="button" data-a="acord" data-v="az" aria-pressed="' + acAZ + '" title="' + esc(t('Em ordem alfabética')) + '">A-Z</button></div>'
          + '<div class="tt-cx-l">' + lista.map(function (n) { return '<button type="button" class="tt-cx-a" data-ac="' + esc(n) + '" aria-label="' + esc(t('Acorde') + ' ' + n) + '"><span class="tt-cx-n">' + esc(n) + '</span><span class="tt-cx-d">' + miniAc(n) + '</span></button>'; }).join('') + '</div>';
        marcaLinha(true);      // v64: refaz o destaque (trecho e acordes da caixa) depois de redesenhar
        var gI = GRP[i], tb = tabDe(c, gI), caixaT = $('#tt-tabbox'), nomeI = t(INST[i].n);
        var vInst = versoesDe(c).filter(function (x) { return x.id !== id && (ROT_INST[gI] || []).indexOf(x.r) >= 0; })[0];
        var linkV = vInst ? '<a class="btn small" href="#c/' + esc(vInst.id) + '">' + ic('vai') + '<span>' + esc(t('Abrir a versão de')) + ' ' + esc(nomeI.toLowerCase()) + '</span></a>' : '';
        if (tb) caixaT.innerHTML = '<section class="tt-tabs"><h3>' + esc(t('Tablatura')) + ' · ' + esc(nomeI) + ' <a class="tt-link" href="#t/' + esc(id) + '">' + esc(t('Editar')) + '</a></h3><pre class="tt-tab">' + esc(tb) + '</pre></section>';
        else if (gI === 'baixo' && ROT_INST.baixo.indexOf(c.r) < 0) caixaT.innerHTML = '<div class="tt-semtab" role="status"><p><b>' + esc(t('Ainda não há cifra nem tablatura de')) + ' ' + esc(nomeI.toLowerCase()) + ' ' + esc(t('para esta música.')) + '</b> ' + esc(t('Quer carregar ou criar uma?')) + '</p><div class="tt-acoes">' + linkV + '<a class="btn small" href="#t/' + esc(id) + '/c">' + ic('nuvem') + '<span>' + esc(t('Carregar')) + '</span></a><a class="btn small" href="#t/' + esc(id) + '">' + ic('lapis') + '<span>' + esc(t('Criar')) + '</span></a><a class="btn ghost small" href="#t/' + esc(id) + '/ia">' + ic('toca') + '<span>' + esc(t('Criar com IA')) + '</span></a></div></div>';
        else caixaT.innerHTML = linkV && (c.r || '') !== vInst.r && gI !== 'violao' ? '<div class="tt-semtab" role="status"><p>' + esc(t('Esta música tem uma versão própria para')) + ' ' + esc(nomeI.toLowerCase()) + '.</p><div class="tt-acoes">' + linkV + '</div></div>' : '';
        $('#tt-tom').textContent = k ? t('Tom') + ' ' + A.nome(k.pc, A.tomBemol(k.pc, k.menor)) + (k.menor ? 'm' : '') : t('Tom') + (tr ? ' ' + (tr > 0 ? '+' : '') + tr : '');
        $$('.tt-tomp', P).forEach(function (o) { o.textContent = $('#tt-tom').textContent.replace(t('Tom') + ' ', ''); });
        $('#tt-tom0').hidden = !tr;
        $('#tt-tom0').setAttribute('aria-label', t('Voltar ao tom original') + (base ? ' (' + A.nome(base.pc, A.tomBemol(base.pc, base.menor)) + (base.menor ? 'm' : '') + ')' : ''));
        $('#tt-gcapo').hidden = !INST[i].capo;
        $('#tt-capo').textContent = capo ? t('Capo ' + capo) : t('Sem capo');
        $('#tt-vel').textContent = velTxt(); $('#tt-fabv').textContent = velTxt();
        $$('[data-a="simples"]', P).forEach(function (b) { b.setAttribute('aria-pressed', String(L.simples)); });
        L.semis = semis;
      }
      L.pinta = pinta; pinta();
      function medeFerr() { var f = $('.tt-ferr', P); if (!f) return; var tp = parseFloat(getComputedStyle(f).top) || 0; P.querySelector('.tt-leitor').style.setProperty('--ferrh', Math.round(tp + f.offsetHeight + 8) + 'px'); }
      medeFerr(); window.addEventListener('resize', medeFerr); setTimeout(medeFerr, 300);

      P.querySelector('.tt-leitor').addEventListener('click', function (ev) {
        var acd = ev.target.closest('.tt-ac, .tt-cx-a'), b = ev.target.closest('[data-a]'), a = b && b.getAttribute('data-a'), lk = ev.target.closest('a[data-palco]');
        var naFolha = ev.target.closest('.tt-folha'), foco = document.activeElement;
        // depois de um toque, o botão não fica com o foco: assim a tecla do pedal não aperta o botão errado
        if (ev.detail && foco && foco.blur && /^(BUTTON|A|B)$/.test(foco.tagName) && P.contains(foco)) foco.blur();
        if (lk && doc.classList.contains('tt-palco')) { voltaPalco = true; return; }
        if (naFolha && rolando) { rola(false); return; }                    // rolando: qualquer toque na música pausa
        if (acd) { abreAcorde(acd.getAttribute('data-ac')); return; }
        if (!a) { if (naFolha && (emPausa || doc.classList.contains('tt-palco'))) rola(true); return; }      // pausada: outro toque continua
        if (a === 'tom+' || a === 'tom-') poeVis(c, 'tr', ((vis(c, 'tr') + (a === 'tom+' ? 1 : -1) + 18) % 12) - 6);
        else if (a === 'tom0') poeVis(c, 'tr', 0);
        else if (a === 'capo+' || a === 'capo-') poeVis(c, 'capo', Math.max(0, Math.min(11, vis(c, 'capo') + (a === 'capo+' ? 1 : -1))));
        else if (a === 'fonte+' || a === 'fonte-') poePref('fonte', Math.max(12, Math.min(44, pref('fonte', 20) + (a === 'fonte+' ? 2 : -2))));
        else if (a === 'vel+' || a === 'vel-') poePref('vel', Math.max(1, Math.min(9, pref('vel', 4) + (a === 'vel+' ? 1 : -1))));
        else if (a === 'simples') L.simples = !L.simples;
        else if (a === 'acord') poePref('acOrd', b.getAttribute('data-v') === 'az' ? 'az' : 'cifra');
        else if (a === 'rolar') { rola(!rolando); return; }
        else if (a === 'kar') { poePref('kar', karLigado() ? 0 : 1); pintaKar(); aviso(karLigado() ? t('Destaque da linha ligado.') : t('Destaque da linha desligado.')); return; }
        else if (a === 'palco') { palco(!doc.classList.contains('tt-palco')); return; }
        else if (a === 'pedal') { abrePedal(); return; }
        else if (a === 'met') { if (!Met.on) metAjusta({ bpm: c.bpm, comp: c.comp || '4/4', sub: 1 }); metLiga(!Met.on); return; }
        if (!cifra(id)) return;
        if (!c.ex) c = L.c = cifra(id);
        pinta();
      });
      P.querySelector('.tt-folha').addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList.contains('tt-ac')) { ev.preventDefault(); abreAcorde(ev.target.getAttribute('data-ac')); } });
      $('#tt-inst').addEventListener('change', function () { poePref('inst', this.value); pinta(); this.blur(); });
      if ($('#tt-ver')) $('#tt-ver').addEventListener('change', function () { vaiPara('c/' + this.value + suf); });
      $('#tt-por').addEventListener('change', function () {
        var v = this.value, r; this.value = ''; this.blur();
        if (!v) return;
        if (v === '+') { r = { id: novoId(), n: t('Meu grupo'), itens: [], m: Date.now() }; D.r[r.id] = r; } else r = D.r[v];
        if (r.itens.indexOf(id) < 0) { r.itens.push(id); r.m = Date.now(); salva(); aviso(t('Música no grupo.')); } else aviso(t('Esta música já está nesse grupo.'));
        if (v === '+') vaiPara('r/' + r.id);
      });
      pintaMet(); pintaRolar(); pintaKar();
      if (voltaPalco) { voltaPalco = false; palco(true); window.scrollTo(0, 0); }
    }

    // ---------- criador de tablatura ----------
    function telaTab(id, modo) {
      if (precisaTexto(id, function () { telaTab(id, modo); })) return;
      var c = cifra(id), i = inst(), g = GRP[i], cordas = INST[i].cordas ? INST[i].cordas.slice().reverse() : null, COL = 16;
      P.innerHTML = '<article class="tt-tabed"><p class="tt-volta"><a href="#c/' + esc(id) + '">' + ic('volta') + '<span>' + esc(c.t) + '</span></a></p>'
        + '<h2>' + esc(t('Tablatura')) + '</h2><p class="muted">' + esc(c.t) + (c.a ? ' · ' + esc(c.a) : '') + '</p>'
        + '<div class="tt-sheet-i" aria-label="' + esc(t('Instrumento')) + '">' + Object.keys(INST).map(function (k) { return '<button type="button" class="tt-chip" data-k="' + k + '" aria-pressed="' + (k === i) + '">' + esc(t(INST[k].n)) + '</button>'; }).join('') + '</div>' + cordasBaixo('data-bc')
        + '<label class="tt-campo">' + esc(t('Texto da tablatura')) + '<textarea id="tt-tx" rows="12" spellcheck="false" class="tt-tabtx" placeholder="' + esc(t('Cole ou escreva aqui. Uma linha para cada corda.')) + '"></textarea></label>'
        + '<div class="tt-acoes"><button type="button" class="btn" id="tt-tsalva">' + esc(t('Guardar tablatura')) + '</button><button type="button" class="btn ghost small" id="tt-tapaga">' + ic('lixo') + '<span>' + esc(t('Apagar tablatura')) + '</span></button></div>'
        + '<details class="tt-det"' + (modo === 'c' ? ' open' : '') + ' id="tt-dc"><summary>' + esc(t('Carregar de um arquivo de texto')) + '</summary><p><input type="file" id="tt-tarq" accept=".txt,text/plain"></p><p class="muted">' + esc(t('Aceita tablatura em texto (.txt). Confira o resultado antes de guardar.')) + '</p></details>'
        + (cordas ? '<details class="tt-det" id="tt-dg"' + (!modo ? ' open' : '') + '><summary>' + esc(t('Montar na grade')) + '</summary><p class="muted">' + esc(t('Digite o número da casa em cada corda. Cada coluna é um tempo. Depois acrescente ao texto.')) + '</p><div class="tt-grade" style="--col:' + COL + '">'
          + cordas.map(function (n, r) { var h = '<span class="tt-gn">' + esc(n) + '</span>'; for (var k = 0; k < COL; k++) h += '<input inputmode="numeric" maxlength="2" data-r="' + r + '" data-k="' + k + '" aria-label="' + esc(n + ' ' + (k + 1)) + '">'; return h; }).join('')
          + '</div><div class="tt-acoes"><button type="button" class="btn small" id="tt-gadd">' + esc(t('Acrescentar ao texto')) + '</button><button type="button" class="btn ghost small" id="tt-glimpa">' + esc(t('Limpar grade')) + '</button></div></details>' : '')
        + '<details class="tt-det tt-ia" id="tt-di"' + (modo === 'ia' ? ' open' : '') + '><summary>' + esc(t('Criar com IA')) + '</summary><p class="muted">' + esc(t('A IA monta uma proposta com base nos acordes da música. É um ponto de partida: toque e corrija antes de guardar.')) + '</p>'
        + '<label class="tt-campo">' + esc(t('Pedido (opcional)')) + '<input id="tt-ianota" maxlength="200" placeholder="' + esc(t('Ex.: só a linha de baixo do refrão, bem simples')) + '"></label>'
        + '<p><button type="button" class="btn" id="tt-iago">' + ic('toca') + '<span>' + esc(t('Criar com IA')) + '</span></button></p><p class="muted" id="tt-iams" role="status"></p></details></article>';
      var tx = $('#tt-tx'); tx.value = tabDe(c, g);
      P.querySelector('.tt-sheet-i').addEventListener('click', function (ev) { var b = ev.target.closest('[data-k]'); if (!b) return; poePref('inst', b.getAttribute('data-k')); telaTab(id, modo); });
      if ($('.tt-bc', P)) $('.tt-bc', P).addEventListener('click', function (ev) { var b = ev.target.closest('[data-bc]'); if (!b) return; var guarda = tx.value; poePref('bc', +b.getAttribute('data-bc')); telaTab(id, modo); var nt = $('#tt-tx'); if (nt) nt.value = guarda; });
      $('#tt-tsalva').addEventListener('click', function () { poeTab(c, g, tx.value); aviso(t('Tablatura guardada.')); vaiPara('c/' + id); });
      $('#tt-tapaga').addEventListener('click', function () { if (!this.getAttribute('data-certo')) { this.setAttribute('data-certo', '1'); this.querySelector('span').textContent = t('Apagar de vez?'); return; } poeTab(c, g, ''); tx.value = ''; this.removeAttribute('data-certo'); this.querySelector('span').textContent = t('Apagar tablatura'); aviso(t('Tablatura apagada.')); });
      $('#tt-tarq').addEventListener('change', function () { var f = this.files && this.files[0]; if (!f) return; if (f.size > 200000) { aviso(t('Arquivo grande demais.')); return; } var rd = new FileReader(); rd.onload = function () { tx.value = String(rd.result || '').replace(/\r/g, '').slice(0, 8000); aviso(t('Arquivo carregado. Confira e guarde.')); }; rd.readAsText(f); });
      if (cordas) {
        $('#tt-gadd').addEventListener('click', function () {
          var gr = $$('.tt-grade input', P), linhas = cordas.map(function (n, r) { var l = n.length > 1 ? n : n + ' '; l += '|'; for (var k = 0; k < COL; k++) { var v = (gr[r * COL + k].value || '').replace(/\D/g, ''); l += (v + '---').slice(0, 3); } return l + '|'; });
          if (!gr.some(function (x) { return x.value; })) { aviso(t('A grade está vazia.')); return; }
          tx.value = (tx.value.replace(/\s+$/, '') + (tx.value.trim() ? '\n\n' : '') + linhas.join('\n')).slice(0, 8000); $$('.tt-grade input', P).forEach(function (x) { x.value = ''; }); aviso(t('Acrescentado ao texto.'));
        });
        $('#tt-glimpa').addEventListener('click', function () { $$('.tt-grade input', P).forEach(function (x) { x.value = ''; }); });
      }
      $('#tt-iago').addEventListener('click', function () {
        var b = this, ms = $('#tt-iams'); if (b.disabled) return;
        if (!CFG.logado) { ms.textContent = t('Entre na sua conta para usar a IA.'); return; }
        if (tx.value.trim() && !confirm(t('Isto troca o texto atual da caixa. Continuar?'))) return;
        b.disabled = true; ms.textContent = t('Criando a tablatura... pode levar alguns segundos.');
        var fd = new FormData(); fd.append('csrf', CFG.csrf || ''); fd.append('inst', i === 'baixo' ? 'baixo' + bc() : i); fd.append('t', c.t); fd.append('a', c.a || ''); fd.append('tom', tomTxt(c)); fd.append('txt', String(c.txt || '').slice(0, 3000)); fd.append('nota', ($('#tt-ianota').value || '').slice(0, 200));
        fetch(CFG.bib + '/ia', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json().catch(function () { return { ok: false, erro: 'rede' }; }); }).then(function (j) {
          b.disabled = false;
          if (j.ok) { tx.value = j.tab; ms.textContent = t('Pronto. Confira, corrija e guarde.'); }
          else ms.textContent = t({ indisponivel: 'A IA ainda não está ligada neste site.', limite: 'Você usou as criações com IA de hoje. Tente amanhã.', entrar: 'Entre na sua conta para usar a IA.' }[j.erro] || 'Não consegui criar agora. Tente de novo.');
        }, function () { b.disabled = false; ms.textContent = t('Sem conexão. Tente de novo.'); });
      });
      if (modo === 'ia') $('#tt-iago').focus();
    }

    // ---------- rolagem automática ----------
    // Começa pelo botão Rolar ou pelo pedal. Um toque na música (ou o pedal) pausa; outro toque continua do mesmo ponto.
    function rola(sim, acabou) {
      if (sim === rolando) return;
      rolando = sim; emPausa = !sim && !acabou;
      if (sim) { rolAnt = 0; rolResto = 0; telaLigada(true); rolT = requestAnimationFrame(rolaPasso); }
      else { cancelAnimationFrame(rolT); if (!Met.on && !doc.classList.contains('tt-palco')) telaLigada(false); }
      pintaRolar();
    }
    function pintaRolar() {
      $$('.tt-rolar', P).forEach(function (b) { b.setAttribute('aria-pressed', String(rolando)); b.querySelector('svg').outerHTML = ic(rolando ? 'pausa' : 'toca'); var sp = b.querySelector('span'); if (sp) sp.textContent = rolando ? t('Pausar') : emPausa ? t('Continuar') : t('Rolar'); });
      var pz = $('#tt-pausa'); if (pz) pz.hidden = !emPausa;
      marcaLinha(true);
    }
    function paraRolagem() { if (rolando) rola(false, true); else if (emPausa) { emPausa = false; pintaRolar(); } }
    function rolaPasso(agora) {
      if (!rolando) return;
      var dt = rolAnt ? Math.min(0.1, (agora - rolAnt) / 1000) : 0, fim = document.documentElement.scrollHeight - window.innerHeight, px;
      rolAnt = agora; rolResto += VEL[pref('vel', 4) - 1] * (pref('fonte', 17) / 17) * dt; px = Math.floor(rolResto);
      if (px > 0) { rolResto -= px; window.scrollTo(0, Math.min(fim, window.pageYOffset + px)); }
      if (window.pageYOffset >= fim - 1) { rola(false, true); if (leitorAtual && leitorAtual.prox) aviso(t('Fim da música. Pise no pedal para abrir a próxima.')); return; }
      marcaLinha();
      rolT = requestAnimationFrame(rolaPasso);
    }
    function pula(dy) {
      var fim = document.documentElement.scrollHeight - window.innerHeight, y = Math.max(0, Math.min(fim, window.pageYOffset + dy));
      if (rolando || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { rolResto = 0; window.scrollTo(0, y); }
      else window.scrollTo({ top: y, behavior: 'smooth' });
    }

    // ---------- v53: gesto muda a velocidade e a linha que está tocando fica em destaque ----------
    // Rolando: arrastar ou rolar para cima (voltar ao que passou) tira um ponto; para baixo (ler o que vem) põe um ponto. Vale também no modo palco.
    var gesto = { t: 0, s: 0, feito: false, y: null }, karT = 0, karEl = null;
    function gestoVel(d) {
      var v = Math.max(1, Math.min(9, pref('vel', 4) + d));
      if (v === pref('vel', 4)) return;
      poePref('vel', v);
      var o = $('#tt-vel'), fb = $('#tt-fabv'); if (o) o.textContent = velTxt(); if (fb) fb.textContent = velTxt();
      aviso(t('Velocidade da rolagem') + ': ' + velTxt());
    }
    window.addEventListener('wheel', function (ev) {
      if (!rolando || !ev.deltaY) return;
      var agora = Date.now(); if (agora - gesto.t > 450) { gesto.s = 0; gesto.feito = false; } gesto.t = agora;
      gesto.s += ev.deltaY; if (!gesto.feito && Math.abs(gesto.s) >= 40) { gesto.feito = true; gestoVel(gesto.s > 0 ? 1 : -1); }
    }, { passive: true });
    window.addEventListener('touchstart', function (ev) { gesto.y = rolando && ev.touches.length === 1 ? ev.touches[0].clientY : null; gesto.feito = false; }, { passive: true });
    window.addEventListener('touchmove', function (ev) {
      if (gesto.y === null || gesto.feito || !rolando) return;
      var dy = ev.touches[0].clientY - gesto.y; if (Math.abs(dy) < 28) return;
      gesto.feito = true; gestoVel(dy < 0 ? 1 : -1);      // dedo subindo = texto anda para a frente = mais rápido
    }, { passive: true });
    window.addEventListener('touchend', function () { gesto.y = null; }, { passive: true });
    function karLigado() { return pref('kar', 1) === 1; }
    function marcaLinha(forca) {
      var agora = Date.now(); if (!forca && agora - karT < 120) return; karT = agora;
      var fo = $('#tt-folha');
      if (!fo || !karLigado() || !(rolando || emPausa)) { if (karEl) { karEl.classList.remove('tt-agora'); karEl = null; } cxMarca(); return; }
      var ls = fo.querySelectorAll('.tt-bl'), y = window.innerHeight * (doc.classList.contains('tt-palco') ? 0.34 : 0.4), alvo = ls[0] || null, i, r;
      for (i = 0; i < ls.length; i++) { r = ls[i].getBoundingClientRect(); if (r.top <= y) alvo = ls[i]; else break; }
      if (alvo && alvo.classList.contains('tt-bl-tab')) alvo = null;      // v64: desenho das cordas não ganha destaque
      if (alvo === karEl) return;
      if (karEl) karEl.classList.remove('tt-agora');
      karEl = alvo; if (karEl) karEl.classList.add('tt-agora');
      cxMarca();
    }
    // v64: na caixa "Acordes da música", em destaque os acordes do trecho que está tocando
    function cxMarca() {
      var tem = {}, prim = null, l = $('#tt-cx .tt-cx-l');
      if (karEl) $$('.tt-ac', karEl).forEach(function (b) { tem[b.getAttribute('data-ac')] = 1; });
      $$('#tt-cx .tt-cx-a').forEach(function (b) { var on = !!tem[b.getAttribute('data-ac')]; b.classList.toggle('tt-cx-on', on); if (on && !prim) prim = b; });
      if (prim && l && l.scrollWidth > l.clientWidth + 4) {      // celular: a faixa de acordes anda até o primeiro em destaque
        var x = prim.offsetLeft - l.offsetLeft;
        if (x < l.scrollLeft || x + prim.offsetWidth > l.scrollLeft + l.clientWidth) l.scrollTo({ left: Math.max(0, x - 8), behavior: 'smooth' });
      }
    }
    window.addEventListener('scroll', function () { if (rolando || emPausa || karEl) marcaLinha(); }, { passive: true });
    function pintaKar() { $$('.tt-karb', P).forEach(function (b) { b.setAttribute('aria-pressed', String(karLigado())); }); marcaLinha(true); }

    // ---------- pedal Bluetooth (ou teclado) ----------
    // Os pedais de virar página (AirTurn, PageFlip, Donner e parecidos) ligam-se por Bluetooth como um teclado e mandam
    // setas, Page Up/Page Down, espaço ou Enter. Direita = avançar; esquerda = voltar. "Ensinar o pedal" aceita qualquer outra tecla.
    var ensina = null, pedalPinta = null;
    function ladoPedal(ev) {
      var pt = D.p.pedalTeclas || {}, k = ev.key, c = ev.code || k;
      if (pt.pausa && pt.pausa === c) return 'pausa';
      if (pt.frente && pt.frente === c) return 'frente';
      if (pt.tras && pt.tras === c) return 'tras';
      if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter' || k === 'MediaTrackNext' || k === 'MediaPlayPause') return 'frente';
      if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'PageUp' || k === 'MediaTrackPrevious') return 'tras';
      return null;
    }
    function nomeTecla(c) { return t({ ArrowDown: 'Seta para baixo', ArrowUp: 'Seta para cima', ArrowLeft: 'Seta para a esquerda', ArrowRight: 'Seta para a direita', Space: 'Espaço', ' ': 'Espaço' }[c] || '') || { PageDown: 'Page Down', PageUp: 'Page Up' }[c] || c; }
    function vaiMusica(h) { if (doc.classList.contains('tt-palco')) voltaPalco = true; vaiPara(h); }
    // Pedal pisado e parado: uns pedais seguram a tecla (o aparelho repete), outros mandam a tecla várias vezes
    // ("Continue Sending" do M-VAVE Cube Turner). Nos dois casos, "repete" = ainda é o mesmo pisão.
    var seg = { sinal: 0, baixo: false, ate: 0, t: 0, raf: 0, resto: 0 };
    function segura(sinal) {               // anda enquanto os sinais continuam a chegar
      seg.sinal = sinal; seg.baixo = true; seg.ate = performance.now() + 320;
      if (!seg.raf) { seg.t = 0; seg.resto = 0; seg.raf = requestAnimationFrame(seguraPasso); }
    }
    function seguraPasso(agora) {
      if (!seg.baixo && agora > seg.ate) { seg.raf = 0; return; }
      var dt = seg.t ? Math.min(0.05, (agora - seg.t) / 1000) : 0, fim = document.documentElement.scrollHeight - window.innerHeight, px;
      seg.t = agora; seg.resto += VEL[pref('vel', 4) - 1] * (pref('fonte', 17) / 17) * 7 * dt; px = Math.floor(seg.resto);
      if (px > 0) { seg.resto -= px; window.scrollTo(0, Math.max(0, Math.min(fim, window.pageYOffset + seg.sinal * px))); }
      seg.raf = requestAnimationFrame(seguraPasso);
    }
    function soltaPedal() { seg.baixo = false; seg.ate = performance.now() + 260; }
    function pedal(lado, repete) {
      var L = leitorAtual, fim = document.documentElement.scrollHeight - window.innerHeight, y = window.pageYOffset, modo = pref('pedalModo', 'segurar');
      if (!L) return;
      if (lado === 'pausa') { if (!repete) rola(!rolando); return; }          // só a tecla de pausa (escolhida pela pessoa) pausa
      if (!repete && lado === 'frente' && !rolando && y >= fim - 2) { if (L.prox) vaiMusica(L.prox); else aviso(t('Fim da música.')); return; }
      if (!repete && lado === 'tras' && y <= 2) { if (L.ant) vaiMusica(L.ant); return; }
      if (modo === 'segurar') { paraRolagem(); segura(lado === 'frente' ? 1 : -1); return; }
      if (lado === 'frente') {
        if (repete) { if (modo === 'tela') segura(1); return; }          // o pedal nunca pausa: no modo rolar só liga a rolagem
        if (modo === 'tela') { paraRolagem(); pula(window.innerHeight * 0.8); } else if (!rolando) rola(true);
      } else if (repete) segura(-1);                                        // pé parado no pedal de voltar: continua a voltar
      else pula(-window.innerHeight * (modo === 'tela' ? 0.8 : 0.5));
    }
    function abrePedal() {
      fechaAcorde(); paraRolagem();
      sheet = document.createElement('div'); sheet.className = 'tt-sheet notr nova'; sheet.pedal = true;
      var vezes = 0;
      function tecla(l) { var pt = D.p.pedalTeclas || {}; return pt[l] ? nomeTecla(pt[l]) : t('padrão'); }
      function pinta(recado) {
        if (vezes++) sheet.classList.remove('nova');
        var modo = pref('pedalModo', 'segurar'), tela = modo === 'tela', sg = modo === 'segurar';
        sheet.innerHTML = '<div class="tt-sheet-cx tt-pedal" role="dialog" aria-modal="true" aria-label="' + esc(t('Pedal Bluetooth')) + '"><header><h3>' + esc(t('Pedal Bluetooth')) + '</h3><button type="button" class="tt-x" data-s="x" aria-label="' + esc(t('Fechar')) + '">' + ic('x') + '</button></header>'
          + '<label class="tt-check"><input type="checkbox" id="tt-pon"' + (pref('pedal', true) ? ' checked' : '') + '> ' + esc(t('Usar pedal ou teclado para controlar a música')) + '</label>'
          + '<label class="tt-campo">' + esc(t('O que o pedal faz')) + '<select id="tt-pmodo"><option value="segurar"' + (sg ? ' selected' : '') + '>' + esc(t('Desce devagar enquanto o pedal está pisado')) + '</option><option value="rolar"' + (modo === 'rolar' ? ' selected' : '') + '>' + esc(t('Liga a rolagem automática')) + '</option><option value="tela"' + (tela ? ' selected' : '') + '>' + esc(t('Passa uma tela de cada vez')) + '</option></select></label>'
          + '<ul class="tt-plista"><li>' + esc(sg ? t('Direita: a música desce enquanto você pisa. No fim, abre a próxima do repertório.') : tela ? t('Direita: desce uma tela. No fim, abre a próxima música do repertório.') : t('Direita: liga a rolagem automática. O pedal não pausa. No fim, abre a próxima música do repertório.')) + '</li><li>' + esc(sg ? t('Esquerda: a música sobe enquanto você pisa. No começo, abre a música anterior.') : tela ? t('Esquerda: sobe uma tela. No começo, abre a música anterior.') : t('Esquerda: volta meia tela. No começo, abre a música anterior.')) + '</li>'
          + (sg ? '<li>' + esc(t('Neste modo, ligue no pedal o envio contínuo (Continue Sending).')) + '</li>' : '') + '</ul>'
          + '<p class="tt-pteste" id="tt-pteste" role="status">' + esc(recado || t('Pise no pedal para testar.')) + '</p>'
          + '<p class="tt-ptec">' + esc(t('Tecla da direita:')) + ' <b id="tt-pf">' + esc(tecla('frente')) + '</b> · ' + esc(t('Tecla da esquerda:')) + ' <b id="tt-pt">' + esc(tecla('tras')) + '</b> · ' + esc(t('Tecla de pausa:')) + ' <b>' + esc(D.p.pedalTeclas && D.p.pedalTeclas.pausa ? nomeTecla(D.p.pedalTeclas.pausa) : t('nenhuma')) + '</b></p>'
          + '<div class="tt-acoes"><button type="button" class="btn ghost small" data-s="ens" data-l="frente">' + esc(t('Ensinar o pedal da direita')) + '</button><button type="button" class="btn ghost small" data-s="ens" data-l="tras">' + esc(t('Ensinar o pedal da esquerda')) + '</button><button type="button" class="btn ghost small" data-s="ens" data-l="pausa">' + esc(t('Ensinar a tecla de pausa (opcional)')) + '</button><button type="button" class="tt-link" data-s="padrao">' + esc(t('Voltar ao padrão')) + '</button></div>'
          + '<details class="tt-dica"><summary>' + esc(t('Como ligar o pedal')) + '</summary><ul>'
          + '<li>' + esc(t('Ligue o pedal e emparelhe no Bluetooth do celular, do tablet ou do computador. Ele aparece como um teclado.')) + '</li>'
          + '<li>' + esc(t('Funciona com pedais de virar página que mandam setas, Page Up e Page Down, espaço ou Enter, como M-VAVE Cube Turner, AirTurn, PageFlip, Donner e parecidos. Se o seu manda outra tecla, use Ensinar o pedal.')) + '</li>'
          + '<li>' + esc(t('M-VAVE Cube Turner: toque no botão do meio para escolher um modo de teclado (setas, PgUp PgDn ou Space Enter). Segure o mesmo botão para ligar ou desligar o Continue Sending. Funciona com ele ligado ou desligado.')) + '</li>'
          + '<li>' + esc(t('No tablet e no celular, o teclado da tela pode sumir enquanto o pedal está ligado. Para escrever, desligue o pedal.')) + '</li>'
          + '<li>' + esc(t('Sem pedal, um teclado comum faz o mesmo: seta para baixo e seta para cima.')) + '</li></ul></details></div>';
      }
      pinta();
      pedalPinta = function (ev, aprendeu) {
        var l = ladoPedal(ev), el = sheet && sheet.querySelector('#tt-pteste');
        if (aprendeu) { pinta(t('Recebi:') + ' ' + nomeTecla(ev.code || ev.key) + ' (' + t(aprendeu === 'frente' ? 'pedal da direita' : aprendeu === 'pausa' ? 'tecla de pausa' : 'pedal da esquerda') + ')'); return; }
        if (el) el.textContent = t('Recebi:') + ' ' + nomeTecla(ev.code || ev.key) + ' (' + t(l === 'frente' ? 'pedal da direita' : l === 'tras' ? 'pedal da esquerda' : l === 'pausa' ? 'tecla de pausa' : 'tecla sem função') + ')';
      };
      sheet.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-s]'), a = b && b.getAttribute('data-s');
        if (ev.target === sheet || a === 'x') { fechaAcorde(); return; }
        if (a === 'ens') { ensina = b.getAttribute('data-l'); b.blur(); sheet.querySelector('#tt-pteste').textContent = t(ensina === 'frente' ? 'Pise agora no pedal da direita.' : ensina === 'pausa' ? 'Pise agora na tecla de pausa.' : 'Pise agora no pedal da esquerda.'); }
        else if (a === 'padrao') { delete D.p.pedalTeclas; salva(false); pinta(); }
      });
      sheet.addEventListener('change', function (ev) {
        if (ev.target.id === 'tt-pon') poePref('pedal', ev.target.checked);
        else if (ev.target.id === 'tt-pmodo') { poePref('pedalModo', ev.target.value); pinta(); }
      });
      document.body.appendChild(sheet);
    }

    // ---------- modo palco ----------
    var voltaPalco = false;
    function palco(sim) {
      if (sim === doc.classList.contains('tt-palco')) return;
      doc.classList.toggle('tt-palco', sim);
      if (sim) { telaLigada(true); var fs = doc.requestFullscreen || doc.webkitRequestFullscreen; if (fs && !CFGapp()) { try { var pr = fs.call(doc); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} } window.scrollTo(0, 0); }
      else { paraRolagem(); if (!Met.on) telaLigada(false); var sai = document.exitFullscreen || document.webkitExitFullscreen; if ((document.fullscreenElement || document.webkitFullscreenElement) && sai) { try { sai.call(document); } catch (e) {} } }
    }
    function CFGapp() { return !!(window.TC && window.TC.app); }
    document.addEventListener('keydown', function (ev) {
      if (ensina) {                                    // "Ensinar o pedal": a próxima tecla fica guardada para aquele lado
        ev.preventDefault();
        var lado0 = ensina; ensina = null;
        if (ev.key !== 'Escape') { (D.p.pedalTeclas = D.p.pedalTeclas || {})[lado0] = ev.code || ev.key; if (D.p.pedalTeclas[lado0 === 'frente' ? 'tras' : 'frente'] === D.p.pedalTeclas[lado0]) delete D.p.pedalTeclas[lado0 === 'frente' ? 'tras' : 'frente']; salva(false); if (pedalPinta) pedalPinta(ev, lado0); }
        else if (pedalPinta) pedalPinta(ev);
        return;
      }
      if (ev.key === 'Escape') { if (!fechaAcorde()) palco(false); return; }
      if (ev.defaultPrevented) return;
      if (sheet && sheet.pedal && pedalPinta && !/^(Tab|Shift|Control|Alt|Meta)$/.test(ev.key)) pedalPinta(ev);       // janela do pedal aberta: só mostra o que chegou
      var tg = ev.target.tagName || '', botao = /^(button|a|summary)$/i.test(tg);
      if (/^(input|textarea|select)$/i.test(tg) || ev.target.isContentEditable || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (aba === 'metronomo') { if (ev.key === ' ' && !botao) { ev.preventDefault(); metLiga(!Met.on); } return; }
      if (aba === 'estudio') {                        // no estúdio o pedal (ou o espaço) pausa e continua a música; o outro lado volta 5 segundos
        var le = ladoPedal(ev), agE = performance.now(), codE = ev.code || ev.key;
        if (!le || !window.Tocastudio || (botao && (ev.key === ' ' || ev.key === 'Enter')) || /^(input)$/i.test(tg)) return;
        ev.preventDefault();
        var repE = ev.repeat || !!pedalBaixo[codE] || agE - pedalUlt[le] < 400; pedalBaixo[codE] = 1; pedalUlt[le] = agE;
        if (!repE) window.Tocastudio.pedal(le);
        return;
      }
      if (aba !== 'cifras' || !leitorAtual || sheet) return;
      var lado = ladoPedal(ev);
      if (!lado || (botao && (ev.key === ' ' || ev.key === 'Enter'))) return;       // quem usa o teclado continua a apertar os botões
      if (!pref('pedal', true) && ev.key !== ' ') return;
      ev.preventDefault();
      var agora = performance.now(), cod = ev.code || ev.key, repete = ev.repeat || !!pedalBaixo[cod] || agora - pedalUlt[lado] < 400;
      pedalBaixo[cod] = 1; pedalUlt[lado] = agora;
      if (!D.p.pedalVisto && ev.key !== ' ') { D.p.pedalVisto = 1; salva(false); aviso(t('Pedal ou teclado: seta para baixo desce devagar, seta para cima volta. O pedal não pausa. Ajuste em Pedal.')); }
      pedal(lado, repete);
    });
    var pedalBaixo = {}, pedalUlt = { frente: -1e9, tras: -1e9 };
    document.addEventListener('keyup', function (ev) { delete pedalBaixo[ev.code || ev.key]; soltaPedal(); });
    window.addEventListener('blur', function () { pedalBaixo = {}; soltaPedal(); });

    // =====================================================================
    // desenho dos acordes
    // =====================================================================
    function svg(w, h, dentro, rotulo) { return '<svg class="tt-svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + esc(rotulo) + '">' + dentro + '</svg>'; }
    /** Caixa de acorde (violão, guitarra, ukulele, cavaquinho): cordas em pé, casas deitadas. */
    function caixa(casas, cordas, rotulo) {
      var n = casas.length, dx = 30, dy = 34, x0 = 34, y0 = 40, usadas = casas.filter(function (x) { return x > 0; }), mx = Math.max.apply(null, usadas.concat([0])), mn = Math.min.apply(null, usadas.concat([99]));
      var ini = mx <= 4 ? 1 : mn, linhas = Math.max(4, mx - ini + 1), w = x0 * 2 + dx * (n - 1), h = y0 + dy * linhas + 30, s = '', i, x, y;
      for (i = 0; i <= linhas; i++) s += '<line class="tt-d-casa' + (i === 0 && ini === 1 ? ' pestana' : '') + '" x1="' + x0 + '" y1="' + (y0 + dy * i) + '" x2="' + (x0 + dx * (n - 1)) + '" y2="' + (y0 + dy * i) + '"/>';
      for (i = 0; i < n; i++) {
        x = x0 + dx * i;
        s += '<line class="tt-d-corda" x1="' + x + '" y1="' + y0 + '" x2="' + x + '" y2="' + (y0 + dy * linhas) + '"/><text class="tt-d-nome" x="' + x + '" y="' + (h - 8) + '">' + cordas[i] + '</text>';
        if (casas[i] < 0) s += '<text class="tt-d-x" x="' + x + '" y="' + (y0 - 12) + '">×</text>';
        else if (casas[i] === 0) s += '<circle class="tt-d-solta" cx="' + x + '" cy="' + (y0 - 17) + '" r="6"/>';
        else { y = y0 + dy * (casas[i] - ini) + dy / 2; s += '<circle class="tt-d-dedo" cx="' + x + '" cy="' + y + '" r="10"/>'; }
      }
      if (ini > 1) s += '<text class="tt-d-pos" x="' + (x0 - 14) + '" y="' + (y0 + dy / 2 + 5) + '">' + ini + '</text>';
      return svg(w, h, s, rotulo);
    }
    /** Braço deitado (baixo): as notas do acorde nas primeiras casas. Em destaque, a nota que o baixo toca primeiro. */
    function bracoDes(tok, i, rotulo) {
      var af = INST[i].af, nomes = INST[i].cordas, casas = 7, b = A.braco(tok, af, casas), n = af.length, dx = 44, dy = 30, x0 = 46, y0 = 22, w = x0 + dx * casas + 20, h = y0 + dy * (n - 1) + 44, s = '', k, y, x;
      for (k = 0; k <= casas; k++) { x = x0 + dx * k; s += '<line class="tt-d-casa' + (k === 0 ? ' pestana' : '') + '" x1="' + x + '" y1="' + y0 + '" x2="' + x + '" y2="' + (y0 + dy * (n - 1)) + '"/>' + (k ? '<text class="tt-d-nome" x="' + (x - dx / 2) + '" y="' + (h - 10) + '">' + k + '</text>' : ''); }
      for (k = 0; k < n; k++) { y = y0 + dy * (n - 1 - k); s += '<line class="tt-d-corda" x1="' + x0 + '" y1="' + y + '" x2="' + (x0 + dx * casas) + '" y2="' + y + '"/><text class="tt-d-nome" x="12" y="' + (y + 5) + '">' + nomes[k] + '</text>'; }
      b.pontos.forEach(function (p) {
        x = p.casa === 0 ? x0 - 14 : x0 + dx * p.casa - dx / 2; y = y0 + dy * (n - 1 - p.corda);
        s += '<circle class="' + (p.baixo ? 'tt-d-raiz' : 'tt-d-dedo') + '" cx="' + x + '" cy="' + y + '" r="11"/><text class="tt-d-grau" x="' + x + '" y="' + (y + 4) + '">' + esc(A.nome(p.pc, bemolAtual)) + '</text>';
      });
      return svg(w, h, s, rotulo);
    }
    /** Teclado: duas oitavas, com as notas do acorde marcadas. */
    function teclas(tok, rotulo) {
      var n = A.notas(tok), lw = 24, h = 110, brancas = [0, 2, 4, 5, 7, 9, 11], s = '', pretas = '', m, o, i, x, marca = {}, base = 48 + n.raiz;
      n.notas.forEach(function (q) { var v = base + ((q.pc - n.raiz + 12) % 12) + (q.grau === '9' ? 12 : 0); while (v > 71) v -= 12; marca[v] = q.pc === n.raiz ? 'raiz' : 'nota'; });
      if (n.baixo != null && n.baixo !== n.raiz) { var bx = 48 + n.baixo; if (bx >= base) bx = Math.max(48, bx - 12); marca[bx] = 'raiz'; if (marca[base] === 'raiz' && bx !== base) marca[base] = 'nota'; }
      for (o = 0; o < 2; o++) for (i = 0; i < 12; i++) {
        m = 48 + o * 12 + i;
        if (brancas.indexOf(i) >= 0) { x = (o * 7 + brancas.indexOf(i)) * lw; s += '<rect class="tt-k' + (marca[m] ? ' ' + marca[m] : '') + '" x="' + x + '" y="0" width="' + lw + '" height="' + h + '" rx="3"/>' + (marca[m] ? '<text class="tt-k-t" x="' + (x + lw / 2) + '" y="' + (h - 10) + '">' + esc(A.nome(i, bemolAtual)) + '</text>' : ''); }
        else { x = (o * 7 + brancas.indexOf(i - 1) + 1) * lw - 8; pretas += '<rect class="tt-kp' + (marca[m] ? ' ' + marca[m] : '') + '" x="' + x + '" y="0" width="16" height="' + (h * 0.62) + '" rx="2"/>'; }
      }
      return svg(lw * 14, h, s + pretas, rotulo);
    }

    var bemolAtual = false, sheet = null;
    function fechaAcorde() { if (!sheet) return false; sheet.remove(); sheet = null; pedalPinta = null; ensina = null; return true; }
    function miniAc(tok) {            // desenho pequeno do acorde para o instrumento escolhido
      var i = inst(), q, r = t('Acorde') + ' ' + tok;
      if (!A.notas(tok)) return '';
      try {
        if (i === 'violao') { q = A.violao(tok); return q ? caixa(q.casas, INST[i].cordas, r) : ''; }
        if (i === 'ukulele' || i === 'cavaquinho') { q = A.quatro(tok, INST[i].af); return q ? caixa(q.casas, INST[i].cordas, r) : ''; }
        if (i === 'teclado') return teclas(tok, r);
        return bracoDes(tok, i, r);
      } catch (e) { return ''; }
    }
    function abreAcorde(tok) {
      var n = A.notas(tok); if (!n) { tok = tok.replace(/\)+$/, ''); n = A.notas(tok); }
      if (!n) return;
      fechaAcorde();
      bemolAtual = /b/.test(tok.slice(1)) && !/#/.test(tok);
      sheet = document.createElement('div'); sheet.className = 'tt-sheet notr nova';
      var vezes = 0;
      function pinta() {
        if (vezes++) sheet.classList.remove('nova');
        var i = inst(), d, exato = n.exato, f, rot = t('Acorde') + ' ' + tok + ', ' + t(INST[i].n);
        if (i === 'violao') { f = A.violao(tok); d = caixa(f.casas, INST[i].cordas, rot); exato = f.exato; }
        else if (i === 'ukulele' || i === 'cavaquinho') { f = A.quatro(tok, INST[i].af); d = f ? caixa(f.casas, INST[i].cordas, rot) : ''; exato = f ? f.exato : false; }
        else if (i === 'teclado') d = teclas(tok, rot);
        else d = bracoDes(tok, i, rot);
        sheet.innerHTML = '<div class="tt-sheet-cx" role="dialog" aria-modal="true" aria-label="' + esc(t('Acorde') + ' ' + tok) + '"><header><h3>' + esc(tok) + '</h3><button type="button" class="tt-x" data-s="x" aria-label="' + esc(t('Fechar')) + '">' + ic('x') + '</button></header>'
          + '<p class="tt-notas">' + n.notas.map(function (q) { return '<span' + (q.pc === n.raiz ? ' class="raiz"' : '') + '>' + esc(A.nome(q.pc, bemolAtual)) + '</span>'; }).join('') + (n.baixo != null ? '<span class="baixo">' + esc(t('baixo em') + ' ' + A.nome(n.baixo, bemolAtual)) + '</span>' : '') + '</p>'
          + '<div class="tt-diag">' + d + '</div>'
          + '<p class="muted tt-obs">' + esc(/^baixo/.test(i) ? t('Em coral, a nota que o baixo toca primeiro. As outras são as notas do acorde.') : !exato ? t('Desenho de uma versão mais simples deste acorde.') : i === 'teclado' ? t('Em coral, a nota que dá nome ao acorde.') : t('Os números ao lado mostram a casa onde a forma começa.')) + '</p>'
          + '<div class="tt-sheet-i">' + Object.keys(INST).map(function (k) { return '<button type="button" class="tt-chip" data-s="i" data-i="' + k + '" aria-pressed="' + (k === i) + '">' + esc(t(INST[k].n)) + '</button>'; }).join('') + '</div>' + cordasBaixo('data-s="bc" data-n')
          + '<button type="button" class="btn ghost" data-s="ouvir">' + ic('som') + '<span>' + esc(t('Ouvir o acorde')) + '</span></button></div>';
      }
      pinta();
      sheet.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-s]');
        if (ev.target === sheet || (b && b.getAttribute('data-s') === 'x')) { fechaAcorde(); return; }
        if (!b) return;
        if (b.getAttribute('data-s') === 'ouvir') tocaAcorde(tok);
        else if (b.getAttribute('data-s') === 'bc') { poePref('bc', +b.getAttribute('data-n')); pinta(); if (leitorAtual && leitorAtual.pinta) leitorAtual.pinta(); }
        else { poePref('inst', b.getAttribute('data-i')); pinta(); if (leitorAtual && leitorAtual.pinta) { var si = $('#tt-inst'); if (si) si.value = inst(); leitorAtual.pinta(); } }
      });
      document.body.appendChild(sheet);
      var x = sheet.querySelector('.tt-x'); if (x) x.focus();
    }

    // =====================================================================
    // repertórios
    // =====================================================================
    // ---------- categorias dos repertórios (criadas por quem usa; um repertório pode estar em várias) ----------
    function catsDe(r) { return Array.isArray(r.cats) ? r.cats : []; }
    function todasCats() {      // [{ n, c }] de A a Z, só as que têm repertório
      var m = {}; reps().forEach(function (r) { catsDe(r).forEach(function (n) { m[n] = (m[n] || 0) + 1; }); });
      return ordGrupos(Object.keys(m).sort(function (a, b) { return a.localeCompare(b); }).map(function (n) { return { n: n, c: m[n] }; }));      // v62: ordem escolhida e fixados primeiro
    }
    function limpaCat(n) { return String(n || '').replace(/\s+/g, ' ').trim().slice(0, 40); }
    function temCat(r, n) { return catsDe(r).some(function (x) { return x.toLowerCase() === n.toLowerCase(); }); }
    function poeCat(r, n) { n = limpaCat(n); if (!n || temCat(r, n)) return; var ja = todasCats().filter(function (x) { return x.n.toLowerCase() === n.toLowerCase(); })[0]; r.cats = catsDe(r).concat(ja ? ja.n : n); r.m = Date.now(); }
    function tiraCat(r, n) { r.cats = catsDe(r).filter(function (x) { return x.toLowerCase() !== n.toLowerCase(); }); r.m = Date.now(); }
    // ---------- grupos e subgrupos em árvore, ordem, fixar no topo e mover músicas (v62) ----------
    // "Show · 1. Abertura" fica dentro de "Show": o nome do pai sai da linha e os filhos abrem com "ver +".
    // Vale para qualquer separador comum entre o pai e o filho. Filhos sem repertório-pai com o mesmo começo
    // (ex.: "Casamento · Entrada" e "Casamento · Jantar") ganham um pai só de título.
    // Ordem e fixar: cada nível tem a sua ordem (o) e os fixados (fx) vêm primeiro. Repertórios guardam em r.o/r.fx;
    // grupos e pais só de título guardam em D.g (sobe para a conta junto com c e r).
    var SEP_ARV = [' · ', ' • ', ' - ', ' – ', ' — ', ': ', ' / ', ' > ', ' | '], ARV_ABERTO = {}, ARV_ORG = false, ARV_NOS = [], ARV_OC = null, ARV_OCM = false, ARV_OCK = '';      // v71: ocultos do repertório aberto
    function GM() { if (!D.g || typeof D.g !== 'object') D.g = {}; return D.g; }
    function icPino() { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 3h6l-1 7 4 3H6l4-3zM12 13v8"/></svg>'; }
    function corteArv(nome, pai) {      // resto do nome depois de "pai + separador", ou null
      var a = String(nome).toLowerCase(), p = String(pai).toLowerCase();
      if (!p || a.indexOf(p) !== 0) return null;
      for (var i = 0; i < SEP_ARV.length; i++) if (a.substr(p.length, SEP_ARV[i].length) === SEP_ARV[i]) { var resto = String(nome).slice(p.length + SEP_ARV[i].length).trim(); return resto || null; }
      return null;
    }
    function metaNo(no) {      // onde ficam a ordem e o fixar deste nó
      if (no.r) return no.r;
      var k = no.g ? 'g:' + no.rot.toLowerCase() : 't:' + no.rot.toLowerCase(), g = GM();
      if (!g[k]) g[k] = { n: no.rot, m: 0 };
      return g[k];
    }
    function ordNivel(l) {      // fixados primeiro; depois a ordem escolhida; sem ordem, pelo nome (2 antes de 10)
      return l.sort(function (a, b) {
        var ma = metaNo(a), mb = metaNo(b), fa = ma.fx ? 1 : 0, fb = mb.fx ? 1 : 0;
        if (fa !== fb) return fb - fa;
        var oa = typeof ma.o === 'number' ? ma.o : 1e9, ob = typeof mb.o === 'number' ? mb.o : 1e9;
        if (oa !== ob) return oa - ob;
        return a.rot.localeCompare(b.rot, undefined, { numeric: true, sensitivity: 'base' });
      });
    }
    function arvoreReps(l, raiz) {      // [{ r, rot, f: [...] }]; r vazio = pai só de título
      var nos = l.map(function (r) { return { r: r, n: String(r.n || ''), f: [], pai: null }; });
      nos.forEach(function (no) {
        var melhor = null;
        nos.forEach(function (p) { if (p !== no && p.n.length < no.n.length && corteArv(no.n, p.n) !== null && (!melhor || p.n.length > melhor.n.length)) melhor = p; });
        if (melhor) { no.pai = melhor; no.rot = corteArv(no.n, melhor.n); }
        else no.rot = (raiz && corteArv(no.n, raiz)) || no.n;
      });
      var topo = [];
      nos.forEach(function (no) { if (no.pai) no.pai.f.push(no); else topo.push(no); });
      var porPai = {}, saida = [];      // filhos soltos com o mesmo começo: junta debaixo de um título
      topo.forEach(function (no) {
        var k = null;
        if (!no.f.length) for (var i = 0; i < SEP_ARV.length && k === null; i++) { var j = no.rot.indexOf(SEP_ARV[i]); if (j > 0) k = no.rot.slice(0, j).trim(); }
        if (k) { var kk = k.toLowerCase(); if (!porPai[kk]) { porPai[kk] = { r: null, rot: k, f: [] }; saida.push(porPai[kk]); } porPai[kk].f.push(no); no.rot0 = no.rot; no.rot = corteArv(no.rot, k) || no.rot; }
        else saida.push(no);
      });
      saida = saida.map(function (no) { return no.r === null && no.f.length === 1 ? (no.f[0].rot = no.f[0].rot0, no.f[0]) : no; });
      (function ord(l) { ordNivel(l); l.forEach(function (x) { ord(x.f); }); })(saida);
      return saida;
    }
    function ordGrupos(l) {      // todasCats() na ordem escolhida, fixados primeiro
      return ordNivel(l.map(function (x) { return { g: 1, rot: x.n, x: x, f: [] }; })).map(function (no) { var m = metaNo(no); no.x.fx = !!m.fx; return no.x; });
    }
    function qtdMus(r) { return r.itens.filter(function (x) { return cifra(x); }).length; }
    function botoesOrg(l, i, cam) {      // subir, descer e fixar dentro do mesmo nível
      var m = metaNo(l[i]), fx = !!m.fx, ant = l[i - 1], prox = l[i + 1];
      var sobe = ant && !!metaNo(ant).fx === fx, desce = prox && !!metaNo(prox).fx === fx;
      return '<span class="tt-org">'
        + '<button type="button" class="tt-org-b" data-org="sobe" data-cam="' + cam + '"' + (sobe ? '' : ' disabled') + ' aria-label="' + esc(t('Subir na ordem')) + '">' + ic('sobe') + '</button>'
        + '<button type="button" class="tt-org-b" data-org="desce" data-cam="' + cam + '"' + (desce ? '' : ' disabled') + ' aria-label="' + esc(t('Descer na ordem')) + '">' + ic('desce') + '</button>'
        + '<button type="button" class="tt-org-b tt-org-fx" data-org="fixa" data-cam="' + cam + '" aria-pressed="' + fx + '" aria-label="' + esc(fx ? t('Tirar do topo') : t('Fixar no topo')) + '" title="' + esc(fx ? t('Tirar do topo') : t('Fixar no topo')) + '">' + icPino() + '</button></span>';
    }
    function htmlArvore(nos, comCats, catsPai, cam) {      // v63: cascata; quem tem subgrupos abre os subgrupos, quem não tem abre as músicas
      cam = cam || 'a';
      return nos.map(function (no, i) {
        var r = no.r, c = cam + '.' + i, fx = !!metaNo(no).fx, cats = r && comCats ? catsDe(r).filter(function (x) { return !(catsPai || []).some(function (y) { return y.toLowerCase() === x.toLowerCase(); }); }) : [];
        var chOc = r ? r.id : 't:' + no.rot.toLowerCase(), oc = ocTem(chOc), todos = ocTodos(), ocOn = ARV_OCM && !!ARV_OC;      // v71: ocultos só somem fora do modo Ocultar
        if (oc && !todos) return '';
        var nf = no.f.length, fv = no.f.filter(function (y) { return todos || !ocTem(y.r ? y.r.id : 't:' + y.rot.toLowerCase()); }), mus = r && !nf ? r.itens.filter(function (x) { return cifra(x) && (todos || !ocTem('m:' + r.id + ':' + x)); }) : [], q = r ? (nf ? qtdMus(r) : mus.length) : 0, ns = nf ? fv.length : mus.length;
        var pills = cats.map(function (x) { return '<span class="pill">' + esc(x) + '</span>'; }).join('') + (r ? '<span class="pill">' + esc(q === 1 ? t('1 música') : t(q + ' músicas')) + '</span>' : '');
        var nome = (fx ? '<span class="tt-pino" title="' + esc(t('Fixado no topo')) + '">' + icPino() + '</span>' : '') + '<span>' + esc(r && ARV_RAIZ && no.rot.toLowerCase() === ARV_RAIZ ? t('Grupo completo') : no.rot) + '</span>';
        var linha = r ? '<a class="tt-item" href="#r/' + esc(r.id) + '"><span class="tt-item-t">' + nome + '</span><span class="tt-item-m">' + pills + '</span></a>'
          : '<div class="tt-item tt-arv-tit"><span class="tt-item-t">' + ic('pasta') + nome + '</span></div>';
        var chave = r ? r.id : 't:' + no.rot.toLowerCase(), ab = !!ARV_ABERTO[chave], id = 'tt-arv-' + String(chave).replace(/[^a-z0-9_-]/gi, '_');
        var ver = ns ? '<button type="button" class="tt-arv-b" data-arv="' + esc(chave) + '" aria-expanded="' + ab + '" aria-controls="' + esc(id) + '"><span>' + esc(ab ? t('ver -') : t('ver +')) + '</span><b>' + ns + '</b></button>' : '';
        var dentro = nf ? htmlArvore(no.f, comCats, r ? catsDe(r) : catsPai, c)
          : mus.map(function (x, k) { var m = cifra(x), tom = tomTxt(m); var km = 'm:' + r.id + ':' + x, om = ocOn && ocTem(km); return '<li class="tt-arv-mus' + (ocOn || ARV_ORG ? ' tt-oc-on' : '') + (om ? ' tt-oculto' : '') + '">' + pega('data-pega="m" data-g="' + esc(r.id) + '" data-c="' + esc(x) + '"') + '<a href="#c/' + esc(x) + '/r/' + esc(r.id) + '"><span class="tt-rep-n">' + (k + 1) + '</span><span class="tt-arv-mt"><b>' + esc(m.t) + '</b><small>' + esc(m.a || '') + (tom ? ' · ' + esc(tom) : '') + '</small></span></a>' + (ocOn ? btnOc(km, om) : '') + (ARV_ORG ? btnMvm(r.id, x) : '') + '</li>'; }).join('');      // v73: trocar de subgrupo
        return '<li class="tt-arv' + (ns ? '' : ' tt-arv-folha') + (ab ? ' aberto' : '') + (ARV_ORG ? ' tt-org-on' : '') + (ocOn ? ' tt-oc-on' : '') + (oc ? ' tt-oculto' : '') + ' tt-com-pega"' + (r && !nf ? ' data-rid="' + esc(r.id) + '"' : '') + '><div class="tt-arv-l">' + pega('data-pega="n" data-cam="' + c + '"') + linha + (ARV_ORG ? botoesOrg(nos, i, c) : '') + (ocOn ? btnOc(chOc, oc) : '') + ver + '</div>'
          + (ns ? '<ul class="tt-lista tt-arv-f' + (nf ? '' : ' tt-arv-musicas') + '" id="' + esc(id) + '"' + (ab ? '' : ' hidden') + '>' + dentro + '</ul>' : '') + '</li>';
      }).join('');
    }
    function botaoOrganizar() {
      return '<button type="button" class="btn ghost small tt-org-liga" aria-pressed="' + ARV_ORG + '">' + (ARV_ORG ? ic('check') : ic('lista')) + '<span>' + esc(ARV_ORG ? t('Pronto') : t('Organizar')) + '</span></button>';
    }
    function noDoCaminho(cam) {      // "a.2.0" -> { l: irmãos, i: 0 } na árvore; "g.3" -> grupos
      var p = cam.split('.'), l = p[0] === 'g' ? ARV_GRUPOS : ARV_NOS, i = +p[1];
      for (var k = 2; k < p.length; k++) { l = l[i].f; i = +p[k]; }
      return { l: l, i: i };
    }
    var ARV_GRUPOS = [], ARV_RAIZ = '';      // v63: na página do grupo, o repertório com o nome do grupo vira "Repertório completo"
    function mexeNivel(cam, acao) {
      var a = noDoCaminho(cam), l = a.l.slice(), i = a.i, no = l[i], m = metaNo(no), agora = Date.now();
      if (acao === 'fixa') {
        m.fx = m.fx ? 0 : 1; l.splice(i, 1);
        var fixos = l.filter(function (x) { return metaNo(x).fx; }), soltos = l.filter(function (x) { return !metaNo(x).fx; });
        l = fixos.concat([no], soltos);      // fixou: fim dos fixados; soltou: começo dos outros
        aviso(m.fx ? t('Fixado no topo.') : t('Saiu do topo.'));
      } else {
        var j = i + (acao === 'sobe' ? -1 : 1); if (!l[j]) return;
        l[i] = l[j]; l[j] = no;
      }
      l.forEach(function (x, k) { var mm = metaNo(x); if (mm.o !== k || x === no) { mm.o = k; mm.m = agora; } });
      salva(); rota();
    }
    function ligaArvore() {
      $$('.tt-arv-b', P).forEach(function (b) {
        b.addEventListener('click', function () {
          var ab = b.getAttribute('aria-expanded') !== 'true', f = document.getElementById(b.getAttribute('aria-controls'));
          b.setAttribute('aria-expanded', ab); b.querySelector('span').textContent = ab ? t('ver -') : t('ver +');
          if (f) f.hidden = !ab; b.closest('.tt-arv').classList.toggle('aberto', ab);
          if (ab) ARV_ABERTO[b.getAttribute('data-arv')] = 1; else delete ARV_ABERTO[b.getAttribute('data-arv')];
        });
      });
      $$('.tt-org-b', P).forEach(function (b) { b.addEventListener('click', function () { mexeNivel(b.getAttribute('data-cam'), b.getAttribute('data-org')); }); });
      $$('.tt-org-liga', P).forEach(function (b) { b.addEventListener('click', function () { ARV_ORG = !ARV_ORG; rota(); }); });
      ligaMvm();      // v73
    }
    // ---------- v75: arrastar pela pega ⠿ (rato, dedo e caneta com Pointer Events; Organizar e as setas continuam como alternativa) ----------
    // Grupos trocam de lugar no mesmo nível (grava a ordem em r.o / D.g, como o Organizar). Músicas trocam de lugar no grupo
    // ou vão para outro grupo da mesma árvore (largar numa música ou no nome de um grupo). Sempre com aviso e Desfazer.
    var ARR = null;
    function pega(d) { return '<span class="tt-pega" ' + d + ' title="' + esc(t('Arraste pela pega para mudar a ordem')) + '" aria-hidden="true">⠿</span>'; }
    function arrAlvo() {
      var a = ARR; a.li.style.transform = 'translateY(' + (a.y - a.y0 + window.pageYOffset - a.s0) + 'px)';
      var al = null, dentro = null;
      document.elementsFromPoint(a.x, a.y).some(function (el) {      // por baixo do aviso ou do topo fixo também vale
        if (!el.closest || a.li.contains(el) || !a.zona.contains(el)) return false;
        if (a.m) {
          var mu = el.closest('.tt-arv-mus, .tt-rep > li'), gl = el.closest('.tt-com-pega[data-rid] > .tt-arv-l');
          if (mu && a.zona.contains(mu) && mu.querySelector('.tt-pega')) al = mu; else if (gl && a.zona.contains(gl)) dentro = gl;
        } else {
          var g = el.closest('.tt-arv'); while (g && g.parentNode !== a.zona) g = g.parentNode.closest('.tt-arv');
          if (g && g !== a.li) al = g;
        }
        return al || dentro;
      });
      if (!al && !dentro) return;      // no meio do caminho: fica o último lugar marcado
      if (a.dentro !== dentro) { if (a.dentro) a.dentro.classList.remove('tt-arr-alvo'); if (dentro) dentro.classList.add('tt-arr-alvo'); a.dentro = dentro; }
      a.alvo = al || dentro; a.linha.hidden = !al;
      if (al) {
        var rr = (a.m ? al : $(':scope > .tt-arv-l', al)).getBoundingClientRect(), r2 = al.getBoundingClientRect(); a.depois = a.y > rr.top + rr.height / 2;
        a.linha.style.left = r2.left + 'px'; a.linha.style.width = r2.width + 'px'; a.linha.style.top = (a.depois ? r2.bottom + 1 : r2.top - 5) + 'px';
      }
    }
    function arrRola() {      // perto das bordas da tela a página rola sozinha
      var a = ARR; if (!a) return;
      var b = 80, h = window.innerHeight, v = a.y < b ? -(b - a.y) / 4 : a.y > h - b ? (a.y - h + b) / 4 : 0;
      if (v && a.mexeu) { window.scrollBy(0, Math.round(v)); arrAlvo(); }      // só depois de o dedo começar a andar
      a.raf = requestAnimationFrame(arrRola);
    }
    function arrFim(aplica) {
      var a = ARR; if (!a) return; ARR = null; cancelAnimationFrame(a.raf);
      a.li.classList.remove('tt-arrasta'); a.li.style.transform = ''; doc.classList.remove('tt-arrastando'); a.linha.remove(); if (a.dentro) a.dentro.classList.remove('tt-arr-alvo');
      if (aplica && a.alvo) arrSolta(a);
    }
    function arrSolta(a) {
      var antes = [], msg = t('Ordem mudada.'), agora = Date.now(), j;
      if (!a.m) {
        var s = noDoCaminho(a.h.getAttribute('data-cam')), d = noDoCaminho($(':scope > .tt-arv-l > .tt-pega', a.alvo).getAttribute('data-cam'));
        if (s.l !== d.l) return;
        var l = s.l.slice(), no = l.splice(s.i, 1)[0]; j = l.indexOf(d.l[d.i]) + (a.depois ? 1 : 0); l.splice(j, 0, no);
        if (l.every(function (x, k) { return x === s.l[k]; })) return;
        l.forEach(function (x, k) { var mm = metaNo(x); if (mm.o !== k) { antes.push([mm, 'o', mm.o]); mm.o = k; mm.m = agora; } });
      } else {
        var g = D.r[a.h.getAttribute('data-g')], c = a.h.getAttribute('data-c'), ph = $('.tt-pega', a.alvo), dest, c2 = null;
        if (a.alvo.classList.contains('tt-arv-l')) dest = D.r[a.alvo.parentNode.getAttribute('data-rid')]; else { dest = D.r[ph.getAttribute('data-g')]; c2 = ph.getAttribute('data-c'); }
        if (!g || !dest || c2 === c) return;
        var li2 = dest.itens.filter(function (x) { return x !== c; });
        j = c2 === null ? li2.length : li2.indexOf(c2) + (a.depois ? 1 : 0); li2.splice(j, 0, c);
        if (dest === g && li2.join('\n') === g.itens.join('\n')) return;
        antes.push([g, 'itens', g.itens]); if (dest !== g) { antes.push([dest, 'itens', dest.itens]); g.itens = g.itens.filter(function (x) { return x !== c; }); g.m = agora; ARV_ABERTO[dest.id] = 1; msg = t('Música movida para') + ' ' + nomeCurto(dest); }
        dest.itens = li2; dest.m = agora;
      }
      function pinta() { var y = window.pageYOffset; salva(); rota(); window.scrollTo(0, y); }
      pinta();
      aviso(msg, function () { antes.forEach(function (x) { x[0][x[1]] = x[2]; x[0].m = Date.now(); }); pinta(); });
    }
    document.addEventListener('pointerdown', function (ev) {
      var h = ev.target.closest ? ev.target.closest('.tt-pega') : null; if (!h || ARR || ev.button > 0) return;
      var m = h.getAttribute('data-pega') === 'm', li = h.closest(m ? 'li' : '.tt-arv'), zona = li && (m ? li.closest('.tt-rep, .tt-arvore') : li.parentNode); if (!zona) return;
      ev.preventDefault(); try { h.setPointerCapture(ev.pointerId); } catch (e) {}
      ARR = { h: h, m: m, li: li, zona: zona, id: ev.pointerId, x: ev.clientX, y: ev.clientY, y0: ev.clientY, s0: window.pageYOffset, alvo: null, dentro: null, linha: document.createElement('div') };
      ARR.linha.className = 'tt-arr-linha'; ARR.linha.hidden = true; document.body.appendChild(ARR.linha);
      li.classList.add('tt-arrasta'); doc.classList.add('tt-arrastando'); arrRola();
    });
    document.addEventListener('pointermove', function (ev) { if (!ARR || ev.pointerId !== ARR.id) return; ev.preventDefault(); ARR.x = ev.clientX; ARR.y = ev.clientY; if (Math.abs(ARR.y - ARR.y0) > 8) ARR.mexeu = 1; arrAlvo(); }, { passive: false });
    document.addEventListener('pointerup', function (ev) { if (ARR && ev.pointerId === ARR.id) arrFim(true); });
    document.addEventListener('pointercancel', function (ev) { if (ARR && ev.pointerId === ARR.id) arrFim(false); });
    document.addEventListener('keydown', function (ev) { if (ARR && ev.key === 'Escape') arrFim(false); });
    function listaArvore(l, raiz, comCats, vazio) {      // a lista inteira, já guardando a árvore para os botões
      ARV_NOS = arvoreReps(l, raiz); ARV_RAIZ = String(raiz || '').toLowerCase();
      return '<ul class="tt-lista tt-arvore">' + (htmlArvore(ARV_NOS, comCats) || '<li class="tt-vazio">' + esc(vazio) + '</li>') + '</ul>';
    }
    function gruposOrg(cs) {      // grupos: pílulas (fixados com alfinete) ou, organizando, lista com subir/descer/fixar
      ARV_GRUPOS = cs.map(function (x) { return { g: 1, rot: x.n, f: [] }; });
      if (!ARV_ORG) return '<div class="tt-filtros" aria-label="' + esc(t('Repertórios')) + '">' + cs.map(function (x) { return '<a class="tt-chip tt-gchip" href="#k/' + encodeURIComponent(x.n) + '">' + (x.fx ? icPino() : ic('pasta')) + esc(x.n) + ' <b>' + x.c + '</b></a>'; }).join('') + '</div>';
      return '<ul class="tt-lista tt-arvore">' + cs.map(function (x, i) { return '<li class="tt-arv tt-arv-folha tt-org-on"><div class="tt-arv-l"><a class="tt-item" href="#k/' + encodeURIComponent(x.n) + '"><span class="tt-item-t">' + (x.fx ? '<span class="tt-pino">' + icPino() + '</span>' : '') + '<span>' + esc(x.n) + '</span></span><span class="tt-item-m"><span class="pill">' + x.c + '</span></span></a>' + botoesOrg(ARV_GRUPOS, i, 'g.' + i) + '</div></li>'; }).join('') + '</ul>';
    }
    function opcoesMover(rid) {      // outros repertórios, na mesma árvore (recuo mostra o nível)
      var out = [];
      (function anda(l, d) { l.forEach(function (no) { if (no.r && no.r.id !== rid) out.push('<option value="' + esc(no.r.id) + '">' + (d ? new Array(d + 1).join('   ') + '↳ ' : '') + esc(no.rot) + '</option>'); else if (!no.r) out.push('<option disabled>' + esc(no.rot) + '</option>'); anda(no.f, d + 1); }); })(arvoreReps(reps(), ''), 0);
      return out.join('');
    }
    function abreMover(r, rid, itens, i) {
      var c = cifra(itens[i]), box = $('#tt-mover'); if (!box || !c) return;
      var ops = opcoesMover(rid);
      if (!ops) { aviso(t('Crie outro grupo para mover músicas.')); return; }
      box.innerHTML = '<p><b>' + esc(c.t) + '</b></p><label class="tt-busca tt-gsel"><span class="sr">' + esc(t('Mover para')) + '</span><select id="tt-mv-dest" aria-label="' + esc(t('Mover para')) + '">' + ops + '</select></label>'
        + '<p class="tt-mv-bts"><button type="button" class="btn small" data-mv="move">' + ic('vai') + '<span>' + esc(t('Mover')) + '</span></button> <button type="button" class="btn ghost small" data-mv="copia">' + ic('copia') + '<span>' + esc(t('Copiar')) + '</span></button> <button type="button" class="btn ghost small" data-mv="nao">' + esc(t('Cancelar')) + '</button></p>';
      box.hidden = false; box.scrollIntoView && box.scrollIntoView({ block: 'nearest' });
      box.onclick = function (ev) {
        var b = ev.target.closest('[data-mv]'); if (!b) return; var a = b.getAttribute('data-mv');
        if (a === 'nao') { box.hidden = true; return; }
        var dest = D.r[$('#tt-mv-dest').value], agora = Date.now(); if (!dest) return;
        if (dest.itens.indexOf(itens[i]) < 0) { dest.itens = dest.itens.concat(itens[i]); dest.m = agora; }
        if (a === 'move') { r.itens = itens.slice(); r.itens.splice(i, 1); r.m = agora; }
        salva(); aviso((a === 'move' ? t('Música movida para') : t('Música copiada para')) + ' ' + dest.n); telaRep(rid);
      };
    }
    // ---------- v63: nome em destaque, mudar o nome com dois toques, subgrupos seguem o pai ----------
    function paiRep(r) { var melhor = null; reps().forEach(function (p) { if (p !== r && String(p.n).length < String(r.n).length && corteArv(r.n, p.n) !== null && (!melhor || p.n.length > melhor.n.length)) melhor = p; }); return melhor; }
    function nomeCurto(r) { var p = paiRep(r); return p ? corteArv(r.n, p.n) : String(r.n); }
    function renomeiaRep(r, novo) {      // muda o nome e leva junto o começo do nome dos subgrupos (a árvore continua igual)
      var velho = String(r.n), agora = Date.now(); if (!novo || novo === velho) return;
      reps().forEach(function (x) { if (x !== r && corteArv(x.n, velho) !== null) { x.n = novo + String(x.n).slice(velho.length); x.m = agora; } });
      r.n = novo; r.m = agora;
    }
    function ligaNome(el, atual, salvar) {      // dois cliques (ou dois toques, ou Enter) no nome abrem a edição; Enter ou sair guarda, Esc desiste
      if (!el) return;
      function abre() {
        if (el.querySelector('input')) return;
        var guarda = el.innerHTML, inp = document.createElement('input'), feito = false;
        inp.className = 'tt-nome-in'; inp.maxLength = 80; inp.value = atual; inp.setAttribute('aria-label', t('Nome'));
        el.innerHTML = ''; el.appendChild(inp); inp.focus(); inp.select();
        function fecha(ok) { if (feito) return; feito = true; var v = inp.value.replace(/\s+/g, ' ').trim(); if (ok && v && v !== atual) salvar(v); else el.innerHTML = guarda; }
        inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); fecha(true); } else if (ev.key === 'Escape') { ev.preventDefault(); fecha(false); } });
        inp.addEventListener('blur', function () { fecha(true); });
      }
      var ult = 0;
      el.addEventListener('dblclick', abre);
      el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target === el) { ev.preventDefault(); abre(); } });
      el.addEventListener('touchend', function (ev) { var a = Date.now(); if (a - ult < 400 && ev.target === el) { ev.preventDefault(); abre(); } ult = a; });
    }
    // ---------- v71: ocultar grupos, subgrupos e músicas só neste repertório (D.g "o:<repertório>", sobe para a conta) ----------
    function ocMeta(n) { var g = GM(), k = 'o:' + String(n).toLowerCase(); if (!g[k]) g[k] = { n: n, m: 0, oc: {} }; if (!g[k].oc || typeof g[k].oc !== 'object') g[k].oc = {}; return g[k]; }
    function ocTem(k) { return !!(ARV_OC && ARV_OC[k]); }
    function ocTodos() { return !ARV_OC || ARV_OCM || ARV_ORG; }
    function icOlho(f) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>' + (f ? '<path d="M4 4l16 16"/>' : '') + '</svg>'; }
    function btnOc(k, oc) { var r = oc ? t('Mostrar neste repertório') : t('Ocultar neste repertório'); return '<button type="button" class="tt-oc-b" data-oc="' + esc(k) + '" aria-pressed="' + oc + '" aria-label="' + esc(r) + '" title="' + esc(r) + '">' + icOlho(oc) + '</button>'; }
    function botaoOcultar() { return '<button type="button" class="btn ghost small tt-oc-liga" aria-pressed="' + ARV_OCM + '">' + (ARV_OCM ? ic('check') : icOlho(true)) + '<span>' + esc(ARV_OCM ? t('Pronto') : t('Ocultar')) + '</span></button>'; }
    function ocQtd(oc, l) {      // conta só o que ainda está neste repertório
      var ids = {}, q = 0; l.forEach(function (r) { ids[r.id] = r; });
      Object.keys(oc).forEach(function (k) { if (!oc[k]) return; if (ids[k] || k.indexOf('t:') === 0) q++; else if (k.indexOf('m:') === 0) { var p = k.split(':'), g = ids[p[1]]; if (g && g.itens.indexOf(p.slice(2).join(':')) >= 0) q++; } });
      return q;
    }
    function htmlOcInfo(n, l) {
      if (ARV_OCM) return '<p class="muted tt-oc-info">' + esc(t('Toque no olho para ocultar ou mostrar neste repertório. Os grupos e as músicas continuam iguais.')) + '</p>';
      var g = GM()['o:' + n.toLowerCase()], q = g && g.oc ? ocQtd(g.oc, l) : 0; if (!q) return '';
      return '<p class="muted tt-oc-info">' + icOlho(true) + '<span>' + q + ' ' + esc(q === 1 ? t('item oculto neste repertório.') : t('itens ocultos neste repertório.')) + '</span><button type="button" class="tt-oc-ver">' + esc(t('Ver ocultos')) + '</button></p>';
    }
    // ---------- v73: tocar sem os ocultos e trocar músicas de grupo/subgrupo dentro da árvore ----------
    function ocultosDe(g) {      // músicas a pular ao tocar este grupo: ocultas nele, nos subgrupos, ou dentro de subgrupos ocultos
      var maps = [], ks = {}, fora = {}, p = g;
      function add(n) { var k = 'o:' + String(n).toLowerCase(); if (ks[k]) return; ks[k] = 1; var m = GM()[k]; if (m && m.oc) maps.push(m.oc); }
      while (p) { add(ocNomeRep(p)); catsDe(p).forEach(add); add('#' + p.id); p = paiRep(p); }
      function tem(k) { return maps.some(function (m) { return !!m[k]; }); }
      var subs = reps().filter(function (s) { return s !== g && corteArv(s.n, g.n) !== null; }), escondidos = subs.filter(function (s) { return tem(s.id); });
      subs.forEach(function (s) {
        var todo = escondidos.some(function (h) { return h === s || corteArv(s.n, h.n) !== null; });
        s.itens.forEach(function (c) { if (todo || tem('m:' + s.id + ':' + c)) fora[c] = 1; });
      });
      g.itens.forEach(function (c) { if (tem('m:' + g.id + ':' + c)) fora[c] = 1; });
      return fora;
    }
    function itensTocar(rep, id) {      // v75: ocultas ficam fora de Tocar o Repertório e do palco; a aberta à mão entra só no lugar dela
      var f = ocultosDe(rep);
      return rep.itens.filter(function (x) { return cifra(x) && (!f[x] || x === id); });
    }
    function btnMvm(g, c) { return '<button type="button" class="tt-org-b tt-mvm" data-g="' + esc(g) + '" data-c="' + esc(c) + '" aria-label="' + esc(t('Mover para outro grupo')) + '" title="' + esc(t('Mover para outro grupo')) + '">' + ic('vai') + '</button>'; }
    function nosPlanos(l, d, out) { l.forEach(function (no) { out.push({ r: no.r, d: d, rot: no.rot }); nosPlanos(no.f, d + 1, out); }); return out; }
    function ligaMvm() {
      var nos = ARV_NOS;
      $$('.tt-mvm', P).forEach(function (b) {
        b.addEventListener('click', function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          var li = b.closest('li'), ja = li.nextElementSibling; if (ja && ja.classList.contains('tt-mvm-box')) { ja.remove(); return; }
          $$('.tt-mvm-box', P).forEach(function (x) { x.remove(); });
          var g = D.r[b.getAttribute('data-g')], c = b.getAttribute('data-c'), m = cifra(c); if (!g || !m) return;
          var ops = nosPlanos(nos, 0, []).map(function (o) { var pre = o.d ? new Array(o.d + 1).join('\u00a0\u00a0') + '↳ ' : ''; return o.r ? '<option value="' + esc(o.r.id) + '"' + (o.r === g ? ' disabled' : '') + '>' + esc(pre + o.rot) + '</option>' : '<option disabled>' + esc(pre + o.rot) + '</option>'; }).join('');
          var box = document.createElement('li'); box.className = 'tt-mvm-box';
          box.innerHTML = '<p><b>' + esc(m.t) + '</b></p><label class="tt-busca tt-gsel"><span class="sr">' + esc(t('Mover para')) + '</span><select aria-label="' + esc(t('Mover para')) + '">' + ops + '</select></label>'
            + '<p class="tt-mv-bts"><button type="button" class="btn small" data-mv="move">' + ic('vai') + '<span>' + esc(t('Mover')) + '</span></button> <button type="button" class="btn ghost small" data-mv="copia">' + ic('copia') + '<span>' + esc(t('Copiar')) + '</span></button> <button type="button" class="btn ghost small" data-mv="nao">' + esc(t('Cancelar')) + '</button></p>';
          li.parentNode.insertBefore(box, li.nextSibling);
          var sel = $('select', box), livre = [].filter.call(sel.options, function (o) { return !o.disabled; })[0]; if (livre) sel.value = livre.value;
          box.addEventListener('click', function (e2) {
            var bb = e2.target.closest('[data-mv]'); if (!bb) return; var a = bb.getAttribute('data-mv');
            if (a === 'nao') { box.remove(); return; }
            var dest = D.r[sel.value]; if (!dest || dest === g) return;
            var agora = Date.now(), i = g.itens.indexOf(c), tinha = dest.itens.indexOf(c) >= 0;
            if (!tinha) { dest.itens = dest.itens.concat(c); dest.m = agora; }
            if (a === 'move' && i >= 0) { g.itens = g.itens.slice(); g.itens.splice(i, 1); g.m = agora; }
            salva(); ARV_ABERTO[dest.id] = 1;
            aviso((a === 'move' ? t('Música movida para') : t('Música copiada para')) + ' ' + nomeCurto(dest), function () {
              if (!tinha) { dest.itens = dest.itens.filter(function (x) { return x !== c; }); dest.m = Date.now(); }
              if (a === 'move' && i >= 0 && g.itens.indexOf(c) < 0) { g.itens = g.itens.slice(); g.itens.splice(Math.min(i, g.itens.length), 0, c); g.m = Date.now(); }
              salva(); rota();
            });
            rota();
          });
        });
      });
    }
    function ocNomeRep(r) { var n = String(r.n).toLowerCase(), c = catsDe(r).filter(function (x) { return x.toLowerCase() === n; })[0]; return c || '#' + r.id; }      // v72: grupo principal usa os ocultos do repertório com o mesmo nome; os outros guardam os seus
    function arvoreOcR(n, l, raiz) { var g = GM()['o:' + n.toLowerCase()]; ARV_OC = (g && g.oc) || {}; var h = listaArvore(l, raiz, false, ''); ARV_OC = null; return h; }
    function arvoreOc(n, l) { var g = GM()['o:' + n.toLowerCase()]; ARV_OC = (g && g.oc) || {}; var h = listaArvore(l, n, false, t('Nenhum grupo neste repertório ainda.')); ARV_OC = null; return h; }
    function ligaOc(n) {
      $$('.tt-oc-liga, .tt-oc-ver', P).forEach(function (b) { b.addEventListener('click', function () { ARV_OCM = !ARV_OCM; if (ARV_OCM) ARV_ORG = false; rota(); }); });
      $$('.tt-oc-b', P).forEach(function (b) {
        b.addEventListener('click', function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          var m = ocMeta(n), k = b.getAttribute('data-oc'), on; if (m.oc[k]) delete m.oc[k]; else m.oc[k] = 1; on = !!m.oc[k]; m.m = Date.now(); salva();
          var r = on ? t('Mostrar neste repertório') : t('Ocultar neste repertório'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', r); b.title = r; b.innerHTML = icOlho(on);
          var li = b.closest('li'); if (li) li.classList.toggle('tt-oculto', on);
        });
      });
    }
    function telaCategoria(n) {
      var l = reps().filter(function (r) { return temCat(r, n); });
      if (ARV_OCK !== n.toLowerCase()) { ARV_OCK = n.toLowerCase(); ARV_OCM = false; }      // v71: o modo Ocultar não passa de um repertório para outro
      P.innerHTML = '<div id="tt-catbox"><p class="tt-volta"><a href="#r">' + ic('volta') + '<span>' + esc(t('Repertórios')) + '</span></a></p><h2 class="tt-nome" id="tt-cnome" tabindex="0" title="' + esc(t('Toque duas vezes para mudar o nome')) + '">' + esc(n) + '</h2><p class="muted">' + esc(t('Repertório seu. Estes são os grupos dentro dele.')) + '</p>'
        + htmlVisCat(n)      // v67: só eu / público
        + htmlCatAdd(n, l)      // v68: criar grupo dentro do repertório ou pôr um que já existe
        + (l.length ? '<p class="tt-oc-bar">' + (ARV_OCM ? '' : botaoOrganizar()) + (ARV_ORG ? '' : botaoOcultar()) + '</p>' + htmlOcInfo(n, l) : '') + arvoreOc(n, l)      // v62: subgrupos em árvore; v71: Ocultar
        + '<p><button class="btn danger small" type="button" id="tt-ccapaga">' + ic('lixo') + '<span>' + esc(t('Apagar repertório')) + '</span></button> <span class="muted">' + esc(t('Os grupos continuam; só sai o repertório.')) + '</span></p></div>';
      ligaArvore(); ligaVisCat(n); ligaCatAdd(n); ligaOc(n);      // v67, v68, v71
      ligaNome($('#tt-cnome'), n, function (v) {      // v63: novo nome do grupo; o repertório com o mesmo nome (e os subgrupos dele) acompanha
        var novo = limpaCat(v); if (!novo || novo === n) { rota(); return; }
        l.forEach(function (r) { tiraCat(r, n); poeCat(r, novo); if (String(r.n).toLowerCase() === n.toLowerCase()) renomeiaRep(r, novo); });
        var go = GM()['o:' + n.toLowerCase()]; if (go && go.oc && novo.toLowerCase() !== n.toLowerCase()) { var gn = ocMeta(novo); gn.oc = go.oc; gn.m = Date.now(); go.oc = {}; go.m = Date.now(); }      // v71: os ocultos acompanham o nome novo
        salva(); vaiPara('k/' + encodeURIComponent(novo));
      });
      $('#tt-ccapaga').addEventListener('click', function () {
        if (!this.getAttribute('data-certo')) { this.setAttribute('data-certo', '1'); this.querySelector('span').textContent = t('Apagar de vez?'); return; }
        l.forEach(function (r) { tiraCat(r, n); }); salva(); vaiPara('r');
      });
    }
    function telaReps(nosGrupos) {      // v68: Repertórios em cima (juntam grupos); grupos são as listas de músicas
      var rs = reps(), cs = todasCats();
      P.innerHTML = '<p class="tt-volta"><a href="#">' + ic('volta') + '<span>' + esc(t('Cifras')) + '</span></a></p><h2>' + esc(t('Repertórios')) + '</h2>'
        + '<p class="muted">' + esc(t('Um repertório (ex.: Concerto de Natal) junta grupos de músicas na ordem do show. O mesmo grupo pode estar em vários repertórios.')) + '</p>'
        + '<form class="tt-barra" id="tt-knovo"><label class="tt-busca"><input name="n" maxlength="40" placeholder="' + esc(t('Novo repertório. Ex.: Concerto de Natal')) + '" aria-label="' + esc(t('Novo repertório')) + '"></label><button class="btn" type="submit">' + ic('mais') + '<span>' + esc(t('Criar repertório')) + '</span></button></form>'
        + '<section class="tt-grupos" id="tt-grupos" aria-labelledby="tt-grupos-t"><h3 class="tt-sub" id="tt-grupos-t">' + ic('pasta') + '<span>' + esc(t('Seus repertórios')) + '</span></h3>'
        + (cs.length ? botaoOrganizar() + gruposOrg(cs) : '<p class="tt-vazio">' + esc(t('Nenhum repertório ainda. Dê um nome e crie o primeiro.')) + '</p>') + '</section>'
        + '<h3 class="tt-sub">' + esc(t('Todos os grupos')) + '</h3><p class="muted">' + esc(t('Grupos são as listas de músicas. Crie um grupo solto aqui ou abra um repertório e crie dentro dele.')) + '</p>'
        + '<form class="tt-barra" id="tt-nrep"><label class="tt-busca"><input name="n" maxlength="80" placeholder="' + esc(t('Nome do grupo. Ex.: Ensaio de sábado')) + '" aria-label="' + esc(t('Nome do grupo')) + '"></label><button class="btn" type="submit">' + ic('mais') + '<span>' + esc(t('Criar grupo')) + '</span></button></form>'
        + (rs.length && !cs.length ? botaoOrganizar() : '') + listaArvore(rs, '', true, t('Nenhum grupo ainda.'));      // v62: subgrupos em árvore
      ligaArvore();
      $('#tt-knovo').addEventListener('submit', function (ev) {      // repertório novo já nasce com o grupo principal (mesmo nome), como o Concerto LP7 Duo
        ev.preventDefault(); var n = limpaCat(this.n.value); if (!n) { this.n.focus(); return; }
        var ja = todasCats().filter(function (x) { return x.n.toLowerCase() === n.toLowerCase(); })[0];
        if (!ja) { var r = { id: novoId(), n: n, itens: [], cats: [n], m: Date.now() }; D.r[r.id] = r; salva(); aviso(t('Repertório criado. Crie os grupos dentro dele.')); }
        vaiPara('k/' + encodeURIComponent(ja ? ja.n : n));
      });
      if (nosGrupos) setTimeout(function () { var g = $('#tt-grupos'); if (g && g.scrollIntoView) g.scrollIntoView({ block: 'start' }); var c = $('#tt-knovo input'); if (c && !cs.length) c.focus(); }, 60);
      $('#tt-nrep').addEventListener('submit', function (ev) {
        ev.preventDefault(); var n = this.n.value.replace(/\s+/g, ' ').trim(); if (!n) { this.n.focus(); return; }
        var r = { id: novoId(), n: n, itens: [], m: Date.now() }; D.r[r.id] = r; salva(); vaiPara('r/' + r.id);
      });
    }
    var porAberto = false;
    // ---------- v65: criar grupo ao lado do nome, busca com filtros e músicas sugeridas (IA) ----------
    var BR = { q: '', es: '', l: '', tom: '', v: '', mais: 6 }, SUG = {}, SUG_CH = 'tocatudo:sug';
    try { SUG = JSON.parse(localStorage.getItem(SUG_CH) || '{}') || {}; Object.keys(SUG).forEach(function (k) { if (!SUG[k] || SUG[k].carregando) delete SUG[k]; }); } catch (e) { SUG = {}; }
    function guardaSug() {      // as últimas sugestões de cada repertório ficam neste aparelho, para não gastar IA a cada visita
      try { var o = {}; Object.keys(SUG).filter(function (k) { return !SUG[k].carregando; }).sort(function (a, b) { return (SUG[b].em || 0) - (SUG[a].em || 0); }).slice(0, 30).forEach(function (k) { o[k] = SUG[k]; }); localStorage.setItem(SUG_CH, JSON.stringify(o)); } catch (e) {}
    }
    function guardaBusca(q) {      // perfil de pesquisas: as últimas 20 buscas, só neste aparelho
      q = String(q || '').replace(/\s+/g, ' ').trim(); if (q.length < 3) return;
      D.p = D.p || {};
      var b = q.toLowerCase(), l = (D.p.busc || []).filter(function (x) { x = x.toLowerCase(); return x !== b && b.indexOf(x) !== 0; });
      l.unshift(q.slice(0, 60)); D.p.busc = l.slice(0, 20); salva(false);
    }
    var VERS = { simplificada: 'Simplificada', baixo: 'Baixo', teclado: 'Teclado', acustica: 'Acústica' }, IDIOMAS = { pt: 'Português do Brasil', 'pt-PT': 'Português de Portugal', es: 'Espanhol', en: 'Inglês' };
    function catBusca() { return bibLista().concat(minhas()); }
    function achaBusca(itens) {
      var ws = normA(BR.q).split(' ').filter(Boolean);
      return catBusca().filter(function (c) {
        if (!c || itens.indexOf(c.id) >= 0) return false;
        if (BR.es && c.es !== BR.es) return false;
        if (BR.l && (c.l || c.lang || '') !== BR.l) return false;
        if (BR.tom && (c.tom || '') !== BR.tom) return false;
        if (BR.v && (c.r || '') !== (BR.v === 'completa' ? '' : BR.v)) return false;
        if (!ws.length) return true;
        var es = estilo(c.es), h = normA(c.t + ' ' + (c.a || '') + ' ' + (es ? es.n : ''));
        return ws.every(function (w) { return h.indexOf(w) >= 0; });
      }).sort(function (a, b) { return ((b.n || 0) + 3 * (b.f || 0)) - ((a.n || 0) + 3 * (a.f || 0)) || String(a.t).localeCompare(String(b.t)); });
    }
    function liPoe(c, motivo) {
      var es = estilo(c.es), info = [motivo || (es ? es.n : ''), c.tom || ''].filter(Boolean).join(' · ');
      return '<li><button type="button" data-r="poe" data-id="' + esc(c.id) + '" aria-label="' + esc(t('Pôr no grupo') + ': ' + c.t) + '">' + ic('mais') + '<span class="tt-poe-t"><span><b>' + esc(c.t) + '</b> ' + esc(c.a || '') + '</span>' + (info ? '<small>' + esc(info) + '</small>' : '') + '</span></button></li>';
    }
    function htmlBusca(vazio) {
      var lib = catBusca(), toms = {}, ls = {}, vs = {}, ests = {};
      lib.forEach(function (c) { if (c.tom) toms[c.tom] = 1; var l = c.l || c.lang || ''; if (l) ls[l] = 1; if (c.r) vs[c.r] = 1; if (c.es) ests[c.es] = 1; });
      function sel(id, rot, val, ops) { return '<label class="tt-rb-f"><span>' + esc(rot) + '</span><select id="' + id + '">' + ops.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
      var corpo = '<div class="tt-barra"><label class="tt-busca">' + ic('busca') + '<input type="search" id="tt-rbq" autocomplete="off" value="' + esc(BR.q) + '" placeholder="' + esc(t('Buscar música, artista ou estilo')) + '" aria-label="' + esc(t('Buscar música, artista ou estilo')) + '"></label></div>'
        + '<div class="tt-rb-fs">'
        + sel('tt-rbes', t('Estilo'), BR.es, [['', t('Todos')]].concat(ESTILOS.filter(function (e) { return ests[e.k]; }).map(function (e) { return [e.k, e.n]; })))
        + sel('tt-rbid', t('Idioma'), BR.l, [['', t('Todos')]].concat(Object.keys(IDIOMAS).filter(function (k) { return ls[k]; }).map(function (k) { return [k, t(IDIOMAS[k])]; })))
        + sel('tt-rbtom', t('Tom'), BR.tom, [['', t('Todos')]].concat(Object.keys(toms).sort().map(function (k) { return [k, k]; })))
        + sel('tt-rbv', t('Versão'), BR.v, [['', t('Todas')], ['completa', t('Completa')]].concat(Object.keys(VERS).filter(function (k) { return vs[k]; }).map(function (k) { return [k, t(VERS[k])]; })))
        + '</div><ul class="tt-por" id="tt-rbres" aria-live="polite"></ul>';
      return vazio ? '<section class="tt-rbusca" aria-labelledby="tt-rbusca-t"><h3 class="tt-sub" id="tt-rbusca-t">' + esc(t('Procurar músicas no site')) + '</h3>' + corpo + '</section>'
        : '<details class="tt-dica tt-rbusca" id="tt-rbusca"' + (porAberto ? ' open' : '') + '><summary>' + esc(t('Procurar músicas no site')) + '</summary>' + corpo + '</details>';
    }
    function pintaBusca(itens) {
      var ul = $('#tt-rbres'); if (!ul) return;
      var l = achaBusca(itens), tot = l.length;
      ul.innerHTML = (l.slice(0, BR.mais).map(function (c) { return liPoe(c, ''); }).join('')
        + (tot > BR.mais ? '<li><button type="button" class="tt-rb-mais" data-rbmais="1">' + esc(t('Mostrar mais')) + ' (' + (tot - BR.mais) + ')</button></li>' : ''))
        || '<li class="muted">' + esc(t('Nada encontrado. Tente outra palavra.')) + '</li>';
    }
    function ligaBusca(itens) {
      var q = $('#tt-rbq'); if (!q) return;
      q.addEventListener('input', function () { BR.q = this.value; BR.mais = 6; pintaBusca(itens); clearTimeout(guardaBusca.t); guardaBusca.t = setTimeout(function () { guardaBusca(BR.q); }, 1500); });
      [['tt-rbes', 'es'], ['tt-rbid', 'l'], ['tt-rbtom', 'tom'], ['tt-rbv', 'v']].forEach(function (p) { $('#' + p[0]).addEventListener('change', function () { BR[p[1]] = this.value; BR.mais = 6; pintaBusca(itens); }); });
      $('#tt-rbres').addEventListener('click', function (ev) { if (ev.target.closest('[data-rbmais]')) { BR.mais += 24; pintaBusca(itens); } });
      pintaBusca(itens);
    }
    // sugestões sem IA (sem conta, IA desligada ou falha): nome do repertório, tema e o que a pessoa toca
    var TEMAS = { natal: ['natal', 'christmas', 'navidad', 'noel', 'jingle', 'santa claus', 'noite feliz', 'silent night', 'merry', 'snow', 'neve'], casamento: ['amor', 'love', 'wedding', 'casamento', 'coracao', 'heart', 'forever', 'perfect'], junina: ['forro', 'sao joao', 'xote', 'baiao'] };
    function sugLocal(r, itens, evita) {
      var ws = normA(r.n).split(' ').filter(function (w) { return w.length > 3 && !/^\d+$/.test(w); }), extra = [], pe = {}, pa = {};
      Object.keys(TEMAS).forEach(function (k) { if (ws.some(function (w) { return w.indexOf(k) === 0 || TEMAS[k].indexOf(w) >= 0; })) extra = extra.concat(TEMAS[k]); });
      itens.concat(D.p.hist || []).forEach(function (x) { var c = cifra(x); if (c) { if (c.es) pe[c.es] = (pe[c.es] || 0) + 1; if (c.a) pa[normA(c.a)] = 1; } });
      var l = bibLista().filter(function (c) { return !c.r && itens.indexOf(c.id) < 0 && (evita || []).indexOf(c.id) < 0; }).map(function (c) {
        var es = estilo(c.es), h = ' ' + normA(c.t + ' ' + (c.a || '') + ' ' + (es ? es.n : '')) + ' ', ht = ' ' + normA(c.t) + ' ', s = 0, m = '';
        ws.forEach(function (w) { if (ht.indexOf(' ' + w + ' ') >= 0) { s += 4; m = t('Combina com o nome do grupo'); } });
        extra.forEach(function (w) { if (h.indexOf(' ' + w + ' ') >= 0) { s += 6; m = t('Combina com o tema do grupo'); } });
        if (pe[c.es]) { s += 1 + Math.min(pe[c.es], 4); if (!m && es) m = t('Do estilo que você toca') + ': ' + es.n; }
        if (pa[normA(c.a)]) { s += 2; m = m || t('De um artista que você toca'); }
        s += Math.min(((c.n || 0) + 3 * (c.f || 0)) / 50, 2);
        return { c: c, s: s, m: m || t('Entre as mais tocadas no site') };
      }).sort(function (a, b) { return b.s - a.s; });
      var vistos = {}, out = [];
      l.forEach(function (o) { var k = normA(o.c.a); if (out.length < 16 && (vistos[k] || 0) < 2) { vistos[k] = (vistos[k] || 0) + 1; out.push({ id: o.c.id, motivo: o.m }); } });
      return out;
    }
    function perfilSug(r, itens, evita) {
      function tit(c) { return c ? c.t + (c.a ? ' · ' + c.a : '') : ''; }
      return { ja: itens.concat(evita || []).slice(0, 300), rep: itens.map(function (x) { return tit(cifra(x)); }).slice(0, 60),
        hist: (D.p.hist || []).map(function (x) { return tit(cifra(x)); }).filter(Boolean).slice(0, 20),
        fav: LIB() ? bibLista().filter(function (c) { return LIB().ehFav(c.id); }).map(tit).slice(0, 30) : [],
        busc: (D.p.busc || []).slice(0, 20), reps: reps().filter(function (x) { return x !== r; }).map(function (x) { return x.n; }).slice(0, 20) };
    }
    function urlSug() { return CFG.ia ? String(CFG.ia).replace(/ia$/, 'sugere') : ''; }
    function htmlSug() {
      return '<section class="tt-sug" aria-labelledby="tt-sug-t"><div class="tt-sug-cab"><h3 class="tt-sub" id="tt-sug-t">' + ic('estrela') + '<span>' + esc(t('Músicas sugeridas para este grupo')) + '</span></h3>'
        + '<button type="button" class="btn ghost small" id="tt-sug-out">' + ic('orig') + '<span>' + esc(t('Outras sugestões')) + '</span></button></div>'
        + '<p class="muted" id="tt-sug-sub"></p><ul class="tt-por tt-sug-l" id="tt-sugl" aria-live="polite"></ul></section>';
    }
    function pintaSug(rid, itens) {
      var box = $('#tt-sugl'), sub = $('#tt-sug-sub'); if (!box) return;
      var s = SUG[rid], l = s && s.lista ? s.lista.filter(function (o) { return itens.indexOf(o.id) < 0 && cifra(o.id); }).slice(0, 8) : [];
      if (sub) sub.textContent = !s || s.carregando ? t('A IA está escolhendo músicas para este grupo...') : s.ia ? (s.tema ? t('Escolhidas pela IA para') + ' ' + s.tema + '.' : t('Escolhidas pela IA pelo nome do grupo e pelo que você toca.')) : (s.msg || t('Escolhidas pelo nome do grupo e pelo que você toca.'));
      var b = $('#tt-sug-out'); if (b) b.disabled = !!(s && s.carregando);
      box.innerHTML = !s || s.carregando ? '<li class="tt-sug-car"></li><li class="tt-sug-car"></li><li class="tt-sug-car"></li>'
        : l.map(function (o) { return liPoe(cifra(o.id), o.motivo); }).join('') || '<li class="muted">' + esc(t('Você já pôs todas as sugestões. Peça outras.')) + '</li>';
    }
    function carregaSug(r, rid, itens, forca) {
      var s = SUG[rid];
      if (s && (s.carregando || (!forca && s.nome === r.n))) { pintaSug(rid, itens); return; }
      var evita = forca && s && s.lista ? s.lista.map(function (o) { return o.id; }) : [];
      function semIA(msg) { SUG[rid] = { nome: r.n, ia: false, lista: sugLocal(r, itens, evita), msg: msg || '', em: Date.now() }; }
      if (!(CFG.logado && CFG.iaLigada && urlSug())) { semIA(''); guardaSug(); pintaSug(rid, itens); return; }
      SUG[rid] = { nome: r.n, carregando: true, lista: [] }; pintaSug(rid, itens);
      var fd = new FormData(); fd.append('csrf', CFG.csrf || ''); fd.append('nome', r.n); fd.append('qtd', '16'); fd.append('perfil', JSON.stringify(perfilSug(r, itens, evita)));
      fetch(urlSug(), { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function (x) { return x.json().catch(function () { return {}; }); })
        .then(function (j) {
          if (j && j.sugestoes && j.sugestoes.length) SUG[rid] = { nome: r.n, ia: true, tema: String(j.tema || '').slice(0, 80), lista: j.sugestoes, em: Date.now() };
          else semIA((j && j.erro ? j.erro + ' ' : '') + t('Por enquanto, escolhidas pelo nome do grupo e pelo que você toca.'));
        }, function () { semIA(t('Sem conexão. Escolhidas pelo nome do grupo e pelo que você toca.')); })
        .then(function () { guardaSug(); if (location.hash === '#r/' + rid && D.r[rid]) pintaSug(rid, D.r[rid].itens.filter(function (x) { return cifra(x); })); });
    }
    // ---------- v67: PDF no repertório e repertórios/grupos públicos ----------
    function urlEst(x) { return CFG.ia ? String(CFG.ia).replace(/ia$/, x) : ''; }
    function urlPdf(id) { return urlEst('pdf') + '?id=' + encodeURIComponent(id); }
    function tokenNovo() { return (novoId() + novoId()).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24); }
    function linkPub(tok) { var u = new URL(String(CFG.base || '/'), location.href); u.hash = 'v/' + tok; return u.href; }
    function descendentes(r) { return reps().filter(function (x) { return x !== r && corteArv(x.n, r.n) !== null; }); }
    function mb(b) { return (Math.round((b || 0) / 104857.6) / 10).toLocaleString() + ' MB'; }
    function htmlVis(pub, rotulo, nota) {
      return '<section class="tt-vis" aria-label="' + esc(t('Quem pode ver')) + '"><div class="tt-vis-l"><span class="tt-vis-t">' + esc(rotulo) + '</span>'
        + '<div class="tt-seg" role="group" aria-label="' + esc(t('Quem pode ver')) + '"><button type="button" data-vis="eu" aria-pressed="' + !pub + '">' + esc(t('Só eu')) + '</button><button type="button" data-vis="pub" aria-pressed="' + !!pub + '">' + esc(t('Público')) + '</button></div></div>'
        + (pub ? '<div class="tt-vis-link"><input type="text" readonly id="tt-vis-url" value="' + esc(linkPub(pub)) + '" aria-label="' + esc(t('Link público')) + '"><button type="button" class="btn small" id="tt-vis-copia">' + ic('copia') + '<span>' + esc(t('Copiar link')) + '</span></button></div>' : '')
        + '<p class="muted">' + esc(!CFG.logado ? t('Entre na sua conta para deixar público.') : pub ? nota : t('Só você vê. Ninguém mais tem acesso.')) + '</p></section>';
    }
    function ligaVis(box, muda) {
      if (!box) return;
      box.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-vis]'), cp = ev.target.closest('#tt-vis-copia');
        if (cp) { var i = $('#tt-vis-url'); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).then(function () { aviso(t('Link copiado.')); }, function () { try { document.execCommand('copy'); aviso(t('Link copiado.')); } catch (e) {} }); return; }
        if (!b || b.getAttribute('aria-pressed') === 'true') return;
        if (!CFG.logado) { aviso(t('Entre na sua conta para deixar público.')); return; }
        muda(b.getAttribute('data-vis') === 'pub'); salva(); sincroniza();
        aviso(b.getAttribute('data-vis') === 'pub' ? t('Agora é público. Quem tiver o link pode ver.') : t('Agora só você vê.'));
      });
    }
    function htmlVisRep(r) { return htmlVis(r.pub, t('Quem pode ver este grupo'), t('Quem tiver o link vê as músicas e os PDFs deste grupo e dos grupos dentro dele. Não vê o seu nome nem o resto da sua conta.')); }
    function ligaVisRep(r, rid) {
      ligaVis($('#tt-repbox .tt-vis'), function (pub) {
        var agora = Date.now();
        [r].concat(descendentes(r)).forEach(function (x) { if (pub) { if (!x.pub) x.pub = tokenNovo(); } else delete x.pub; x.m = agora; });
        telaRep(rid);
      });
    }
    function metaCat(n) { var g = GM(), k = 'g:' + String(n).toLowerCase(); if (!g[k]) g[k] = { n: n, m: 0 }; return g[k]; }
    function htmlVisCat(n) { return htmlVis(metaCat(n).pub, t('Quem pode ver este repertório'), t('Quem tiver o link vê os grupos deste repertório, com as músicas e os PDFs. Não vê o seu nome nem o resto da sua conta.')); }
    function ligaVisCat(n) {
      ligaVis($('#tt-catbox .tt-vis'), function (pub) { var m = metaCat(n); if (pub) { if (!m.pub) m.pub = tokenNovo(); } else delete m.pub; m.m = Date.now(); telaCategoria(n); });
    }
    // PDF: o arquivo fica na conta (servidor); no repertório entra como uma "cifra" com o campo pdf
    function htmlPdfRep() {
      return '<div class="tt-rpdf"><label class="btn ghost small" for="tt-rpdf-in">' + ic('lista') + '<span>' + esc(t('Carregar PDF')) + '</span></label><input type="file" id="tt-rpdf-in" accept="application/pdf,.pdf" multiple hidden>'
        + '<span class="muted">' + esc(t('Partituras e cifras em PDF, até') + ' ' + mb(CFG.pdfMax || 0)) + '</span></div>';
    }
    function ligaPdfRep(r, rid) {
      var inp = $('#tt-rpdf-in'); if (!inp) return;
      inp.addEventListener('click', function (ev) { if (!CFG.logado) { ev.preventDefault(); aviso(t('Entre na sua conta para carregar PDF.')); } });
      inp.addEventListener('change', function () {
        var fs = Array.prototype.slice.call(this.files || []), feitos = 0, erros = [];
        if (!fs.length) return;
        aviso(t('Enviando PDF...'));
        function proximo() {
          var f = fs.shift();
          if (!f) { if (feitos) { r.m = Date.now(); salva(); } aviso(erros.length ? erros.join(' ') : (feitos === 1 ? t('PDF no grupo.') : feitos + ' ' + t('PDFs no grupo.'))); if (location.hash === '#r/' + rid) telaRep(rid); return; }
          if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { erros.push(f.name + ': ' + t('não é PDF.')); proximo(); return; }
          if (CFG.pdfMax && f.size > CFG.pdfMax) { erros.push(f.name + ': ' + t('passa de') + ' ' + mb(CFG.pdfMax) + '.'); proximo(); return; }
          var fd = new FormData(); fd.append('csrf', CFG.csrf || ''); fd.append('pdf', f);
          fetch(urlEst('pdf'), { method: 'POST', body: fd, credentials: 'same-origin' })
            .then(function (x) { return x.json().catch(function () { return { erro: t('Não consegui enviar o PDF.') }; }); })
            .then(function (j) {
              if (!j || !j.id) { erros.push(f.name + ': ' + ((j && j.erro) || t('Não consegui enviar o PDF.'))); return; }
              var k = novoId(); D.c[k] = { id: k, t: j.nome || f.name.replace(/\.pdf$/i, ''), a: '', tom: '', bpm: 0, comp: '4/4', txt: '', pdf: j.id, pdfb: j.bytes || f.size, m: Date.now() };
              r.itens = r.itens.filter(function (x) { return cifra(x); }).concat(k); feitos++;
            }, function () { erros.push(f.name + ': ' + t('Sem conexão.')); })
            .then(proximo);
        }
        proximo();
      });
    }
    function leitorPdf(id, repId) {
      var c = cifra(id), rep = repId && D.r[repId] && !D.r[repId].x ? D.r[repId] : null;
      var itens = rep ? itensTocar(rep, id) : [], pos = itens.indexOf(id), suf = rep ? '/r/' + repId : '';      // v73: pula os ocultos
      var ant = rep && pos > 0 ? '#c/' + itens[pos - 1] + suf : '', prox = rep && pos >= 0 && pos < itens.length - 1 ? '#c/' + itens[pos + 1] + suf : '', u = urlPdf(c.pdf);
      leitorAtual = null;
      P.innerHTML = '<article class="tt-pdfl"><p class="tt-volta"><a href="#' + (rep ? 'r/' + esc(repId) : '') + '">' + ic('volta') + '<span>' + esc(rep ? nomeCurto(rep) : t('Cifras')) + '</span></a>' + (rep && pos >= 0 ? '<span class="pill">' + esc((pos + 1) + ' ' + t('de') + ' ' + itens.length) + '</span>' : '') + '</p>'
        + '<header class="tt-cab"><h2 class="tt-titulo">' + esc(c.t) + '</h2><p class="tt-artista"><span class="pill">PDF</span> ' + esc(c.a || '') + (c.pdfb ? ' <span class="muted">' + esc(mb(c.pdfb)) + '</span>' : '') + '</p></header>'
        + '<div class="tt-pdf-acoes"><a class="btn go" href="' + esc(u) + '" target="_blank" rel="noopener">' + ic('vai') + '<span>' + esc(t('Abrir PDF')) + '</span></a>'
        + (ant ? '<a class="btn ghost" href="' + esc(ant) + '">' + ic('sobe') + '<span>' + esc(t('Anterior')) + '</span></a>' : '') + (prox ? '<a class="btn ghost" href="' + esc(prox) + '">' + ic('desce') + '<span>' + esc(t('Próxima')) + '</span></a>' : '') + '</div>'
        + '<iframe class="tt-pdf-f" src="' + esc(u) + '#view=FitH" title="' + esc(c.t) + '" loading="lazy"></iframe>'
        + '<p class="muted tt-pdf-cel">' + esc(t('No celular o PDF abre em outra aba, no leitor do aparelho.')) + '</p>'
        + '<p class="tt-pdf-nm"><label><span>' + esc(t('Nome')) + '</span><input type="text" maxlength="120" id="tt-pdf-nome" value="' + esc(c.t) + '" aria-label="' + esc(t('Nome')) + '"></label> <button type="button" class="btn danger small" id="tt-pdf-apaga">' + ic('lixo') + '<span>' + esc(t('Apagar este PDF')) + '</span></button></p></article>';
      var nm = $('#tt-pdf-nome'); nm.addEventListener('change', function () { var v = this.value.replace(/\s+/g, ' ').trim(); if (v && v !== c.t) { D.c[id].t = v; D.c[id].m = Date.now(); salva(); aviso(t('Nome guardado.')); leitorPdf(id, repId); } });
      var ap = $('#tt-pdf-apaga');
      ap.addEventListener('click', function () {
        if (!ap.getAttribute('data-certo')) { ap.setAttribute('data-certo', '1'); $('span', ap).textContent = t('Apagar de vez?'); setTimeout(function () { if (ap.isConnected) { ap.removeAttribute('data-certo'); $('span', ap).textContent = t('Apagar este PDF'); } }, 4000); return; }
        var fd = new FormData(); fd.append('csrf', CFG.csrf || ''); fd.append('id', c.pdf);
        fetch(urlEst('pdfapaga'), { method: 'POST', body: fd, credentials: 'same-origin' }).catch(function () {});
        D.c[id] = { id: id, x: 1, m: Date.now() }; salva(); aviso(t('PDF apagado.')); vaiPara(rep ? 'r/' + repId : '');
      });
    }
    // página pública (#v/token): o que o dono deixou público, só para ver; dá para guardar uma cópia
    function telaPub(tok) {
      P.innerHTML = '<p class="muted">' + esc(t('Abrindo...')) + '</p>';
      fetch(urlEst('ver') + '?t=' + encodeURIComponent(tok), { credentials: 'same-origin' })
        .then(function (x) { return x.json().catch(function () { return {}; }); })
        .then(function (j) {
          if (location.hash !== '#v/' + tok) return;
          if (!j || !j.tipo) { P.innerHTML = '<div class="card"><p>' + esc((j && j.erro) || t('Este link não é público ou foi desligado.')) + '</p><p><a class="btn" href="#">' + esc(t('Ir para as cifras')) + '</a></p></div>'; return; }
          function li(o, i) {
            var c = o.id && !o.txt && !o.pdf ? cifra(o.id) : null, tit = esc(o.t || (c && c.t) || '?'), art = esc(o.a || (c && c.a) || '');
            if (o.pdf) return '<li><span class="tt-rep-n">' + (i + 1) + '</span><a href="' + esc(urlPdf(o.pdf)) + '" target="_blank" rel="noopener"><b>' + tit + '</b><small><span class="pill">PDF</span> ' + art + '</small></a></li>';
            if (o.txt) return '<li><span class="tt-rep-n">' + (i + 1) + '</span><details class="tt-pub-c"><summary><b>' + tit + '</b> <small>' + art + (o.tom ? ' · ' + esc(o.tom) : '') + '</small></summary><pre class="tt-pub-txt">' + esc(o.txt) + '</pre></details></li>';
            return '<li><span class="tt-rep-n">' + (i + 1) + '</span>' + (c ? '<a href="#c/' + esc(o.id) + '"><b>' + tit + '</b><small>' + art + '</small></a>' : '<span><b>' + tit + '</b> <small>' + art + '</small></span>') + '</li>';
          }
          function bloco(r, nivel) { return (nivel ? '<h3 class="tt-sub">' + esc(r.n) + '</h3>' : '') + '<ol class="tt-rep tt-pub-l">' + ((r.itens || []).map(li).join('') || '<li class="tt-vazio">' + esc(t('Sem músicas ainda.')) + '</li>') + '</ol>'; }
          var corpo = j.tipo === 'rep' ? bloco(j, 0) + (j.filhos || []).map(function (f) { return bloco(f, 1); }).join('') : (j.reps || []).map(function (r) { return bloco(r, 1); }).join('') || '<p class="muted">' + esc(t('Nenhum grupo neste repertório ainda.')) + '</p>';
          P.innerHTML = '<div class="tt-pub"><p class="tt-volta"><a href="#">' + ic('volta') + '<span>' + esc(t('Cifras')) + '</span></a><span class="pill">' + esc(t('Público')) + '</span></p>'
            + '<h2 class="tt-nome">' + esc(j.n) + '</h2><p class="muted">' + esc(j.tipo === 'rep' ? t('Grupo compartilhado. Toque em uma música para abrir.') : t('Repertório compartilhado. Toque em uma música para abrir.')) + '</p>'
            + corpo + '<p><button type="button" class="btn" id="tt-pub-copia">' + ic('copia') + '<span>' + esc(t('Guardar uma cópia na minha conta')) + '</span></button></p></div>';
          $('#tt-pub-copia').addEventListener('click', function () {
            var agora = Date.now(), lista = j.tipo === 'rep' ? [j].concat((j.filhos || []).map(function (f) { return { n: j.n + ' · ' + f.n, itens: f.itens }; })) : (j.reps || []).map(function (r) { return { n: r.n, itens: r.itens, cat: j.n }; }), primeiro = null;
            lista.forEach(function (x) {
              var ids = []; (x.itens || []).forEach(function (o) {
                if (o.txt) { var k = novoId(); D.c[k] = { id: k, t: o.t || '?', a: o.a || '', tom: o.tom || '', bpm: 0, comp: '4/4', txt: o.txt, m: agora }; ids.push(k); }
                else if (o.id && !o.pdf && cifra(o.id)) ids.push(o.id);
              });
              var r = { id: novoId(), n: x.n, itens: ids, m: agora }; if (x.cat) r.cats = [x.cat]; D.r[r.id] = r; primeiro = primeiro || r;
            });
            salva(); aviso(t('Cópia guardada na sua conta. Os PDFs ficam só no link.')); if (primeiro) vaiPara('r/' + primeiro.id);
          });
        }, function () { if (location.hash === '#v/' + tok) P.innerHTML = '<p class="muted">' + esc(t('Sem conexão. Tente de novo.')) + '</p>'; });
    }
    // ---------- v68: Repertórios em cima (juntam grupos), grupos dentro, duplicar grupo ----------
    function nomeLivre(n) { var k = 2, x = n, usados = reps().map(function (r) { return String(r.n).toLowerCase(); }); while (usados.indexOf(x.toLowerCase()) >= 0) x = n + ' ' + (k++); return x; }
    function duplicaRep(r) {      // copia o grupo e os subgrupos; mesmos repertórios; a cópia começa como Só eu
      var agora = Date.now(), base = String(r.n), novo = nomeLivre(base + ' (' + t('cópia') + ')'), primeiro = null;
      [r].concat(descendentes(r)).forEach(function (x) {
        var c = { id: novoId(), n: novo + String(x.n).slice(base.length), itens: (x.itens || []).slice(), m: agora };
        if (catsDe(x).length) c.cats = catsDe(x).slice();
        D.r[c.id] = c; primeiro = primeiro || c;
      });
      return primeiro;
    }
    function htmlCatAdd(n, l) {
      var fora = reps().filter(function (r) { return l.indexOf(r) < 0; });
      return '<section class="tt-kadd"><form class="tt-barra" id="tt-kgnovo"><label class="tt-busca"><input name="n" maxlength="80" placeholder="' + esc(t('Nome do grupo. Ex.: Abertura')) + '" aria-label="' + esc(t('Nome do grupo')) + '"></label><button class="btn go" type="submit">' + ic('mais') + '<span>' + esc(t('Criar grupo')) + '</span></button></form>'
        + (fora.length ? '<form class="tt-barra" id="tt-kgpoe"><label class="tt-busca tt-gsel"><span class="sr">' + esc(t('Pôr um grupo que já existe')) + '</span><select name="r" aria-label="' + esc(t('Pôr um grupo que já existe')) + '"><option value="">' + esc(t('Pôr um grupo que já existe')) + '</option>' + fora.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.n) + '</option>'; }).join('') + '</select></label><button class="btn ghost" type="submit">' + ic('check') + '<span>' + esc(t('Pôr aqui')) + '</span></button></form>' : '')
        + '<p class="muted">' + esc(t('O mesmo grupo pode estar em vários repertórios. Para mudar só num deles, abra o grupo e toque em Duplicar grupo.')) + '</p></section>';
    }
    function ligaCatAdd(n) {
      var f = $('#tt-kgnovo'), p = $('#tt-kgpoe');
      if (f) f.addEventListener('submit', function (ev) {
        ev.preventDefault(); var v = this.n.value.replace(/\s+/g, ' ').trim().slice(0, 80); if (!v) { this.n.focus(); return; }
        var r = { id: novoId(), n: v, itens: [], cats: [n], m: Date.now() }; if (metaCat(n).pub) r.pub = tokenNovo(); D.r[r.id] = r; salva(); aviso(t('Grupo criado.')); vaiPara('r/' + r.id);
      });
      if (p) p.addEventListener('submit', function (ev) { ev.preventDefault(); var r = D.r[this.r.value]; if (!r) { this.r.focus(); return; } poeCat(r, n); salva(); aviso(t('Grupo posto neste repertório.')); telaCategoria(n); });
    }
    // ---------- v69: um grupo vira repertório (mover ou copiar, com Desfazer) ----------
    function nomeVira(r) { return limpaCat(paiRep(r) ? nomeCurto(r) : r.n); }      // subgrupo vira pelo nome curto
    function podeVirar(r) { var c = catsDe(r); return !!paiRep(r) || !(c.length === 1 && c[0].toLowerCase() === nomeVira(r).toLowerCase()); }      // já é o grupo principal do repertório com o mesmo nome
    function catLivre(n) { var k = 2, x = n, us = todasCats().map(function (c) { return c.n.toLowerCase(); }); while (us.indexOf(x.toLowerCase()) >= 0) x = limpaCat(n.slice(0, 36)) + ' ' + (k++); return x; }
    function notaVira(r, copiar) {
      if (copiar) return t('Copiar: o grupo continua onde está e o repertório novo recebe uma cópia independente (começa como Só eu).');
      var pai = paiRep(r), cs = catsDe(r);
      return t('Mover: o grupo passa a ser o grupo principal do repertório novo.') + ' '
        + (pai ? t('Sai de dentro de') + ' ' + nomeCurto(pai) + '.' : cs.length ? t('Sai de') + ' ' + cs.join(', ') + '.' : t('Hoje não está em nenhum repertório.'));
    }
    function htmlVira(r) {
      if (!podeVirar(r)) return '';
      return '<section class="tt-vira" id="tt-vira" hidden aria-labelledby="tt-vira-t"><h3 class="tt-sub" id="tt-vira-t">' + ic('pasta') + '<span>' + esc(t('Transformar em repertório')) + '</span></h3>'
        + '<p>' + esc(t('Este grupo vira o repertório')) + ' <b>' + esc(nomeVira(r)) + '</b>, ' + esc(t('com as músicas, os PDFs e os grupos.')) + '</p>'
        + '<div class="tt-seg" role="group" aria-label="' + esc(t('Mover ou copiar')) + '"><button type="button" data-vira="mover" aria-pressed="true">' + esc(t('Mover')) + '</button><button type="button" data-vira="copiar" aria-pressed="false">' + esc(t('Copiar')) + '</button></div>'
        + '<p class="muted" id="tt-vira-nota">' + esc(notaVira(r, false)) + '</p>'
        + '<p class="tt-vira-b"><button class="btn go small" type="button" id="tt-vira-ok">' + ic('check') + '<span>' + esc(t('Transformar')) + '</span></button> <button class="btn ghost small" type="button" id="tt-vira-nao">' + esc(t('Cancelar')) + '</button></p></section>';
    }
    function btnVira(r) { return podeVirar(r) ? '<button class="btn ghost small" type="button" id="tt-rvira" aria-expanded="false" aria-controls="tt-vira">' + ic('pasta') + '<span>' + esc(t('Transformar em repertório')) + '</span></button> ' : ''; }
    function viraRep(r, rid, copiar) {
      var agora = Date.now(), base = String(r.n), curto = nomeVira(r), grupo = [r].concat(descendentes(r)), alvo, novos = [], antes;
      if (copiar) {
        var novo = nomeLivre(curto); alvo = catLivre(limpaCat(novo));
        grupo.forEach(function (x) {
          var c = { id: novoId(), n: novo + String(x.n).slice(base.length), itens: (x.itens || []).slice(), m: agora };
          if (x === r || catsDe(x).length) c.cats = [alvo];      // subgrupos que estavam no repertório vão junto
          D.r[c.id] = c; novos.push(c);
        });
      } else {
        var sub = !!paiRep(r), nn = sub ? nomeLivre(curto) : curto, ja = todasCats().filter(function (c) { return c.n.toLowerCase() === limpaCat(nn).toLowerCase(); })[0];
        alvo = ja && temCat(r, ja.n) ? ja.n : catLivre(limpaCat(nn));
        antes = grupo.map(function (x) { return { x: x, n: x.n, cats: catsDe(x).slice() }; });
        if (sub) renomeiaRep(r, nn);      // subgrupo sai de dentro do grupo pai
        grupo.forEach(function (x) { if (x === r || catsDe(x).length) { x.cats = [alvo]; x.m = agora; } });      // subgrupos que estavam no repertório vão junto
      }
      salva();
      aviso(copiar ? t('Cópia criada como repertório novo.') : t('O grupo agora é um repertório.'), function () {
        var a = Date.now();
        if (copiar) novos.forEach(function (c) { D.r[c.id] = { id: c.id, x: 1, m: a }; });
        else antes.forEach(function (s) { s.x.n = s.n; s.x.cats = s.cats; s.x.m = a; });
        salva(); vaiPara('r/' + rid);
      });
      vaiPara('k/' + encodeURIComponent(alvo));
    }
    function ligaVira(r, rid) {
      var b = $('#tt-rvira'), box = $('#tt-vira'), copiar = false; if (!b || !box) return;
      b.addEventListener('click', function () { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden && box.scrollIntoView) box.scrollIntoView({ block: 'nearest' }); });
      box.addEventListener('click', function (ev) {
        var s = ev.target.closest('[data-vira]');
        if (s) { copiar = s.getAttribute('data-vira') === 'copiar'; $$('[data-vira]', box).forEach(function (x) { x.setAttribute('aria-pressed', String(x === s)); }); $('#tt-vira-nota').textContent = notaVira(r, copiar); return; }
        if (ev.target.closest('#tt-vira-nao')) { box.hidden = true; b.setAttribute('aria-expanded', 'false'); b.focus(); return; }
        if (ev.target.closest('#tt-vira-ok')) viraRep(r, rid, copiar);
      });
    }
    function telaRep(rid) {
      var r = D.r[rid], itens = r.itens.filter(function (x) { return cifra(x); }), fora = minhas().concat(exemplos().map(function (e) { return cifra(e.id); })).concat(bibLista().filter(function (c) { return LIB().ehFav(c.id); })).filter(function (c) { return itens.indexOf(c.id) < 0; });
      function muda() { r.m = Date.now(); salva(); telaRep(rid); }
      var pai = paiRep(r), curto = nomeCurto(r), filhos = reps().filter(function (x) { return x !== r && corteArv(x.n, r.n) !== null; });      // v63
      var ocN = ocNomeRep(r); if (ARV_OCK !== ocN.toLowerCase()) { ARV_OCK = ocN.toLowerCase(); ARV_OCM = false; }      // v72: Ocultar também nos subgrupos da página do grupo
      P.innerHTML = '<div id="tt-repbox"><p class="tt-volta"><a href="#r">' + ic('volta') + '<span>' + esc(t('Repertórios')) + '</span></a></p>'
        + '<div class="tt-rcab">' + (pai ? '<a class="tt-rcab-pai" href="#r/' + esc(pai.id) + '">' + ic('pasta') + '<span>' + esc(nomeCurto(pai)) + '</span></a>' : '')      // v63: nome em destaque com Tocar e QR na mesma linha
        + '<h2 class="tt-nome" id="tt-rnomeh" tabindex="0" title="' + esc(t('Toque duas vezes para mudar o nome')) + '">' + esc(curto) + '</h2>'
        + '<button type="button" class="btn tt-rgrupo" id="tt-rgrupo" aria-expanded="false" aria-controls="tt-rgform">' + ic('pasta') + '<span>' + esc(t('Criar Grupo')) + '</span></button>'      // v65; v75: Criar Grupo: criar grupo ao lado do nome
        + (itensTocar(r).length ? '<a class="btn go" href="#c/' + esc(itensTocar(r)[0]) + '/r/' + esc(rid) + '">' + ic('toca') + '<span>' + esc(t('Tocar o Repertório')) + '</span></a>' : '')      // v75: sem as ocultas
        + (CFG.logado ? '<a class="btn ghost" id="tt-slqr" href="' + esc(CFG.base) + '/setlist?rep=' + encodeURIComponent(rid) + '">' + ic('lista') + '<span>' + esc(t('QR de pedidos pagos (Setlist Extra)')) + '</span></a>' : '') + '</div>'      // v55
        + '<form class="tt-rgform" id="tt-rgform" hidden><label class="tt-busca"><input name="n" maxlength="60" placeholder="' + esc(t('Nome do grupo. Ex.: Abertura')) + '" aria-label="' + esc(t('Nome do grupo')) + '"></label><button class="btn go small" type="submit">' + ic('check') + '<span>' + esc(t('Criar Grupo')) + '</span></button><button class="btn ghost small" type="button" id="tt-rgnao">' + esc(t('Cancelar')) + '</button><p class="muted">' + esc(t('O grupo novo fica dentro deste.')) + '</p></form>'      // v66: o grupo nasce dentro do repertório
        + htmlVisRep(r)      // v67: só eu / público
        + (filhos.length ? '<section class="tt-subs"><h3 class="tt-sub">' + esc(t('Grupos')) + '</h3><p class="tt-oc-bar">' + (ARV_OCM ? '' : botaoOrganizar()) + (ARV_ORG ? '' : botaoOcultar()) + '</p>' + htmlOcInfo(ocN, filhos) + arvoreOcR(ocN, filhos, r.n) + '</section><h3 class="tt-sub">' + esc(t('Todas as músicas')) + '</h3>' : '')
        + '<ol class="tt-rep">' + (itens.map(function (x, i) { var c = cifra(x), tom = tomTxt(c); return '<li>' + pega('data-pega="m" data-g="' + esc(rid) + '" data-c="' + esc(x) + '"') + '<span class="tt-rep-n">' + (i + 1) + '</span><a href="#c/' + esc(x) + '/r/' + esc(rid) + '"><b>' + esc(c.t) + '</b><small>' + (c.pdf ? '<span class="pill">PDF</span> ' : '') + esc(c.a || '') + (tom ? ' · ' + esc(tom) : '') + '</small></a>'
          + '<button type="button" data-r="sobe" data-i="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="' + esc(t('Subir na ordem')) + '">' + ic('sobe') + '</button><button type="button" data-r="desce" data-i="' + i + '"' + (i < itens.length - 1 ? '' : ' disabled') + ' aria-label="' + esc(t('Descer na ordem')) + '">' + ic('desce') + '</button><button type="button" data-r="mover" data-i="' + i + '" aria-label="' + esc(t('Mover para outro grupo')) + '" title="' + esc(t('Mover para outro grupo')) + '">' + ic('vai') + '</button><button type="button" data-r="tira" data-i="' + i + '" aria-label="' + esc(t('Tirar do grupo')) + '">' + ic('x') + '</button></li>'; }).join('') || '<li class="tt-vazio">' + esc(t('Este grupo está vazio. Escolha as músicas abaixo.')) + '</li>') + '</ol><div id="tt-mover" hidden></div>'
        + htmlPdfRep()      // v67: carregar PDF
        + htmlBusca(!itens.length) + htmlSug()      // v65: busca com filtros e músicas sugeridas no lugar de "Pôr músicas"
        + '<section class="tt-cats"><h3 class="tt-sub">' + esc(t('Está nos repertórios')) + '</h3><p class="muted">' + esc(t('O mesmo grupo pode estar em vários repertórios. Toque para pôr ou tirar.')) + '</p>'
        + '<div class="tt-filtros">' + catsDe(r).map(function (x) { return '<button type="button" class="tt-chip" data-cat="tira" data-n="' + esc(x) + '" aria-pressed="true" aria-label="' + esc(t('Tirar do repertório') + ' ' + x) + '">' + esc(x) + ' ×</button>'; }).join('')
        + todasCats().filter(function (x) { return !temCat(r, x.n); }).map(function (x) { return '<button type="button" class="tt-chip" data-cat="poe" data-n="' + esc(x.n) + '" aria-pressed="false">+ ' + esc(x.n) + '</button>'; }).join('') + '</div>'
        + '<form class="tt-barra" id="tt-ccnova"><label class="tt-busca"><input name="n" maxlength="40" placeholder="' + esc(t('Novo repertório. Ex.: Concerto de Natal')) + '" aria-label="' + esc(t('Novo repertório')) + '"></label><button class="btn small" type="submit">' + ic('mais') + '<span>' + esc(t('Criar e pôr aqui')) + '</span></button></form></section>'
        + htmlVira(r) + '<p class="tt-racoes">' + btnVira(r) + '<button class="btn ghost small" type="button" id="tt-rdup">' + ic('copia') + '<span>' + esc(t('Duplicar grupo')) + '</span></button> <button class="btn danger small" type="button" id="tt-rapaga">' + ic('lixo') + '<span>' + esc(t('Apagar grupo')) + '</span></button></p></div>';
      var slq = $('#tt-slqr'); if (slq) slq.addEventListener('click', function (ev) { ev.preventDefault(); var h = this.href; sincroniza(); setTimeout(function () { location.href = h; }, 1500); });      // v55: guarda o repertório na conta antes de abrir o Setlist Extra
      $('#tt-ccnova').addEventListener('submit', function (ev) { ev.preventDefault(); var n = limpaCat(this.n.value); if (!n) { this.n.focus(); return; } poeCat(r, n); salva(); telaRep(rid); });
      $('#tt-repbox').addEventListener('click', function (ev) { var b = ev.target.closest('[data-cat]'); if (!b) return; if (b.getAttribute('data-cat') === 'poe') poeCat(r, b.getAttribute('data-n')); else tiraCat(r, b.getAttribute('data-n')); salva(); telaRep(rid); });
      ligaNome($('#tt-rnomeh'), curto, function (v) { renomeiaRep(r, pai ? String(r.n).slice(0, String(r.n).length - curto.length) + v : v); salva(); aviso(t('Nome guardado.')); telaRep(rid); });      // v63
      ligaArvore(); ligaOc(ocN);      // v72
      var bg = $('#tt-rgrupo'), fg = $('#tt-rgform');      // v65: criar grupo pelo repertório
      bg.addEventListener('click', function () { fg.hidden = !fg.hidden; bg.setAttribute('aria-expanded', String(!fg.hidden)); if (!fg.hidden) fg.n.focus(); });
      $('#tt-rgnao').addEventListener('click', function () { fg.hidden = true; bg.setAttribute('aria-expanded', 'false'); bg.focus(); });
      fg.addEventListener('submit', function (ev) {      // v66: grupo = subdivisão do repertório ("Repertório · Grupo", como na árvore)
        ev.preventDefault(); var n = this.n.value.replace(/\s+/g, ' ').trim().slice(0, 60); if (!n) { this.n.focus(); return; }
        var nome = r.n + ' · ' + n, g = reps().filter(function (x) { return String(x.n).toLowerCase() === nome.toLowerCase(); })[0];
        if (!g) { g = { id: novoId(), n: nome, itens: [], m: Date.now() }; if (r.pub) g.pub = tokenNovo(); D.r[g.id] = g; r.m = Date.now(); salva(); aviso(t('Grupo criado dentro de') + ' ' + nomeCurto(r) + ': ' + n); } else aviso(t('Este grupo já existe.'));
        vaiPara('r/' + g.id);
      });
      ligaVisRep(r, rid); ligaPdfRep(r, rid);      // v67
      ligaBusca(itens); carregaSug(r, rid, itens, false);      // v65
      $('#tt-sug-out').addEventListener('click', function () { carregaSug(r, rid, itens, true); });
      $('#tt-repbox').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-r]'); if (!b) return;
        var a = b.getAttribute('data-r'), i = +b.getAttribute('data-i'), x;
        if (a === 'mover') { abreMover(r, rid, itens, i); return; }      // v62
        porAberto = !!b.closest('.tt-rbusca') || !!($('#tt-rbusca') && $('#tt-rbusca').open);      // v65: a busca continua aberta depois de pôr uma música
        r.itens = itens.slice();
        if (a === 'poe') r.itens.push(b.getAttribute('data-id'));
        else if (a === 'tira') { x = r.itens.splice(i, 1)[0]; aviso(t('Música tirada do grupo.'), function () { if (r.itens.indexOf(x) < 0) { r.itens.splice(Math.min(i, r.itens.length), 0, x); r.m = Date.now(); salva(); } if (location.hash === '#r/' + rid) telaRep(rid); }); }      // v63: dá para desfazer
        else { x = r.itens.splice(i, 1)[0]; r.itens.splice(i + (a === 'sobe' ? -1 : 1), 0, x); }
        muda();
      });
      $('#tt-rdup').addEventListener('click', function () { var g = duplicaRep(r); salva(); aviso(t('Grupo duplicado. A cópia é independente.')); vaiPara('r/' + g.id); });      // v68
      ligaVira(r, rid);      // v69
      var ap = $('#tt-rapaga');
      ap.addEventListener('click', function () {
        if (ap.getAttribute('data-certo')) { D.r[rid] = { id: rid, x: 1, m: Date.now() }; salva(); aviso(t('Grupo apagado.')); vaiPara('r'); return; }
        ap.setAttribute('data-certo', '1'); $('span', ap).textContent = t('Apagar de vez?'); setTimeout(function () { if (ap.isConnected) { ap.removeAttribute('data-certo'); $('span', ap).textContent = t('Apagar grupo'); } }, 4000);
      });
    }

    // =====================================================================
    // metrônomo (tela)
    // =====================================================================
    var toques = [];
    function andamento(b) { return b < 60 ? 'Largo' : b < 76 ? 'Adagio' : b < 108 ? 'Andante' : b < 120 ? 'Moderato' : b < 168 ? 'Allegro' : b < 200 ? 'Presto' : 'Prestissimo'; }
    function telaMet() {
      var M = $('#tt-metronomo'), m = D.p.met;
      metAjusta({ bpm: m.bpm, comp: m.comp, sub: m.sub, acento: m.acento });
      M.innerHTML = '<div class="card tt-met"><div class="tt-met-luz" id="tt-luz" aria-hidden="true"></div>'
        + '<div class="tt-met-bpm"><button type="button" data-m="-1" aria-label="' + esc(t('Diminuir o andamento')) + '">' + ic('menos') + '</button><p><output id="tt-bpm"></output><span>BPM</span></p><button type="button" data-m="1" aria-label="' + esc(t('Aumentar o andamento')) + '">' + ic('mais') + '</button></div>'
        + '<p class="tt-met-nome" id="tt-anda" translate="no"></p>'
        + '<input type="range" id="tt-faixa" min="30" max="260" step="1" aria-label="' + esc(t('Andamento em batidas por minuto')) + '">'
        + '<div class="tt-linha"><label>' + esc(t('Compasso')) + '<select id="tt-comp">' + Object.keys(COMPS).map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select></label>'
        + '<label>' + esc(t('Divisão do tempo')) + '<select id="tt-sub"><option value="1">' + esc(t('Só o tempo')) + '</option><option value="2">' + esc(t('Em 2 (colcheias)')) + '</option><option value="3">' + esc(t('Em 3 (tercinas)')) + '</option><option value="4">' + esc(t('Em 4 (semicolcheias)')) + '</option></select></label></div>'
        + '<label class="tt-check"><input type="checkbox" id="tt-acento"> ' + esc(t('Marcar o primeiro tempo com um som mais agudo')) + '</label>'
        + '<div class="tt-acoes"><button type="button" class="btn go tt-grande" id="tt-mgo"></button><button type="button" class="btn ghost" id="tt-tap">' + ic('hand') + '<span>' + esc(t('Marcar o ritmo')) + '</span></button></div>'
        + '<p class="muted">' + esc(t('Para descobrir o BPM de uma música, toque em Marcar o ritmo junto com ela. No computador, a barra de espaço começa e para.')) + '</p></div>';
      $('#tt-comp').value = Met.comp; $('#tt-sub').value = String(Met.sub); $('#tt-acento').checked = Met.acento;
      function guarda() { D.p.met = { bpm: Met.bpm, comp: Met.comp, sub: Met.sub, acento: Met.acento }; salva(false); pintaMet(); }
      M.addEventListener('click', function (ev) { var b = ev.target.closest('[data-m]'); if (b) { metAjusta({ bpm: Met.bpm + (+b.getAttribute('data-m')) }); guarda(); } });
      $('#tt-faixa').addEventListener('input', function () { metAjusta({ bpm: +this.value }); guarda(); });
      $('#tt-comp').addEventListener('change', function () { metAjusta({ comp: this.value }); guarda(); });
      $('#tt-sub').addEventListener('change', function () { metAjusta({ sub: +this.value }); guarda(); });
      $('#tt-acento').addEventListener('change', function () { metAjusta({ acento: this.checked }); guarda(); });
      $('#tt-mgo').addEventListener('click', function () { metLiga(!Met.on); });
      $('#tt-tap').addEventListener('click', function () {
        var agora = performance.now();
        if (toques.length && agora - toques[toques.length - 1] > 2000) toques = [];
        toques.push(agora); if (toques.length > 6) toques.shift();
        if (toques.length >= 2) { metAjusta({ bpm: 60000 / ((toques[toques.length - 1] - toques[0]) / (toques.length - 1)) }); guarda(); }
      });
      pintaMet();
    }
    Met.ouve.push(function (tempo, forte) {
      $$('.tt-pulso').forEach(function (p) { p.classList.remove('on'); if (tempo >= 0) { void p.offsetWidth; p.classList.add('on'); } });
      $$('#tt-luz i').forEach(function (i, k) { i.classList.toggle('on', k === tempo); });
    });
    function pintaMet() {
      $$('[data-a="met"]').forEach(function (b) { b.setAttribute('aria-pressed', String(Met.on)); });
      if (!$('#tt-bpm')) return;
      $('#tt-bpm').textContent = Met.bpm; $('#tt-faixa').value = Met.bpm; $('#tt-anda').textContent = andamento(Met.bpm);
      $('#tt-comp').value = Met.comp; $('#tt-sub').value = String(Met.sub);
      var n = COMPS[Met.comp][0], luz = $('#tt-luz');
      if (luz.children.length !== n) luz.innerHTML = new Array(n + 1).join('<i></i>');
      var go = $('#tt-mgo'); go.innerHTML = ic(Met.on ? 'pausa' : 'toca') + '<span>' + esc(Met.on ? t('Parar') : t('Começar')) + '</span>'; go.classList.toggle('mic', Met.on); go.classList.toggle('go', !Met.on);
    }

    // =====================================================================
    // afinador (tela). O som é analisado só no aparelho, com o mesmo núcleo do afinador.tocatu.com.
    // =====================================================================
    var AF = { crom: { n: 'Qualquer instrumento (cromático)', m: [] }, violao: { n: 'Violão e guitarra', m: [40, 45, 50, 55, 59, 64] }, baixo: { n: 'Baixo', m: [23, 28, 33, 38, 43] },
      ukulele: { n: 'Ukulele', m: [67, 60, 64, 69] }, cavaquinho: { n: 'Cavaquinho', m: [62, 67, 71, 74] } };
    var SOLF = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
    var micOn = false, fluxo = null, fonte = null, anal = null, mudo = null, buf = null, det = null, porta = null, tracker = null, afT = 0, fmin = 27, fmax = 4300, N = window.TocatuNucleo;
    function afModo() { var m = pref('af', 'crom'); if (m === 'baixo4' || m === 'baixo5') m = 'baixo'; return AF[m] ? m : 'crom'; }      // baixo de 4 ou 5 cordas: um só, com a corda B
    function telaAfinador() {
      var F = $('#tt-afinador');
      F.innerHTML = '<div class="card tt-af"><label>' + esc(t('Instrumento')) + '<select id="tt-afi">' + Object.keys(AF).map(function (k) { return '<option value="' + k + '"' + (k === afModo() ? ' selected' : '') + '>' + esc(t(AF[k].n)) + '</option>'; }).join('') + '</select></label>'
        + '<div class="tt-af-nota" aria-live="polite"><span id="tt-afn" class="vazio" translate="no">♪</span><small id="tt-afs"></small></div>'
        + '<div class="tt-af-med" id="tt-afm" aria-hidden="true"><i class="tt-af-ag" id="tt-afa"></i></div>'
        + '<p class="tt-af-dica" id="tt-afd" role="status">' + esc(t('Ligue o microfone e toque uma corda de cada vez.')) + '</p>'
        + '<div class="tt-af-cordas" id="tt-afc"></div>'
        + '<div class="tt-acoes"><button type="button" class="btn mic tt-grande" id="tt-mic">' + ic('mic') + '<span>' + esc(t('Ligar o microfone')) + '</span></button></div>'
        + '<p class="muted">' + esc(t('O som é analisado só no seu aparelho. Nada é gravado nem enviado.')) + ' ' + esc(t('Para outras afinações e outros instrumentos, use o')) + ' <a href="' + esc(CFG.afinador) + '">' + esc(t('afinador completo')) + '</a>.</p></div>';
      $('#tt-afi').addEventListener('change', function () { poePref('af', this.value); afMonta(); });
      $('#tt-mic').addEventListener('click', function () { if (micOn) micDesliga(); else micLiga(); });
      afMonta();
    }
    function nomeNota(m) { return A.nome(m % 12, false).replace('#', '♯'); }
    function afMonta() {
      var m = AF[afModo()].m;
      if (N) { tracker = new N.Tracker({ cordas: m.map(function (x) { return { m: x }; }) }); }
      if (m.length) { fmin = Math.max(22, 440 * Math.pow(2, (Math.min.apply(null, m) - 69) / 12) * 0.5); fmax = Math.max(500, 440 * Math.pow(2, (Math.max.apply(null, m) - 69) / 12) * 2.3); } else { fmin = 27; fmax = 4300; }
      if (actx && N && micOn) det = new N.Detector(actx.sampleRate, N.janela(actx.sampleRate, !m.length || Math.min.apply(null, m) < 35));
      $('#tt-afc').innerHTML = m.map(function (x, i) { return '<span class="tt-af-c" data-i="' + i + '" translate="no">' + nomeNota(x) + '</span>'; }).join('');
      afPinta(null);
    }
    function afPinta(v) {
      var n = $('#tt-afn'); if (!n) return;
      var m = AF[afModo()].m, ativo = v && v.ativo, nota = ativo ? (m.length ? m[v.idx] : v.idx) : null, c = ativo ? Math.max(-50, Math.min(50, v.cents)) : 0;
      n.textContent = nota == null ? '♪' : nomeNota(nota); n.classList.toggle('vazio', nota == null);
      var sol = nota == null ? '' : t(SOLF[nota % 12]);
      $('#tt-afs').textContent = nota == null ? '' : (sol !== nomeNota(nota) ? sol + ' · ' : '') + (ativo ? (v.cents > 0 ? '+' : '') + Math.round(v.cents) + ' cents' : '');
      $('#tt-afa').style.left = (50 + c * 0.92).toFixed(1) + '%';
      var med = $('#tt-afm'); med.classList.toggle('on', !!ativo); med.classList.toggle('certo', !!(ativo && v.noTom));
      $('#tt-afd').textContent = !micOn ? t('Ligue o microfone e toque uma corda de cada vez.') : !ativo ? t('Ouvindo... toque uma corda.') : v.noTom ? t('Afinada!') : v.cents < 0 ? t('Está baixa: aperte a corda.') : t('Está alta: solte a corda.');
      $$('.tt-af-c').forEach(function (e, i) { e.classList.toggle('on', !!ativo && v.idx === i); e.classList.toggle('ok', !!(tracker && tracker.afinadas && tracker.afinadas[i])); });
    }
    function micErro(msg) { var d = $('#tt-afd'); if (d) d.textContent = msg; }
    function micLiga() {
      var c = audio();
      if (!N || !c || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { micErro(t('Este navegador não deixa usar o microfone aqui. Abra no Chrome ou no Safari.')); return; }
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false }).then(function (s) {
        fluxo = s; fonte = c.createMediaStreamSource(s); anal = c.createAnalyser();
        anal.fftSize = Math.min(32768, 2 * N.janela(c.sampleRate, true)); anal.smoothingTimeConstant = 0;
        mudo = c.createGain(); mudo.gain.value = 0; fonte.connect(anal); anal.connect(mudo); mudo.connect(c.destination);
        buf = new Float32Array(anal.fftSize); porta = new N.Porta(); micOn = true; afMonta();
        s.getAudioTracks()[0].addEventListener('ended', micDesliga);
        telaLigada(true);
        var b = $('#tt-mic'); b.innerHTML = ic('stop') + '<span>' + esc(t('Desligar o microfone')) + '</span>'; b.classList.remove('mic'); b.classList.add('ghost');
        afT = setInterval(afLe, 45); afPinta(null);
      }).catch(function (e) {
        var nm = (e && e.name) || '';
        micErro(nm === 'NotAllowedError' || nm === 'SecurityError' ? t('O microfone está bloqueado. Libere o microfone para este site nas configurações do navegador.') : nm === 'NotFoundError' ? t('Não achei nenhum microfone neste aparelho.') : t('Não consegui ligar o microfone. Tente de novo.'));
      });
    }
    function micDesliga() {
      if (!micOn && !fluxo) return;
      clearInterval(afT);
      if (fluxo) fluxo.getTracks().forEach(function (x) { x.stop(); });
      try { if (fonte) fonte.disconnect(); if (anal) anal.disconnect(); if (mudo) mudo.disconnect(); } catch (e) {}
      fluxo = fonte = anal = mudo = null; micOn = false;
      if (!Met.on && !rolando) telaLigada(false);
      var b = $('#tt-mic'); if (b) { b.innerHTML = ic('mic') + '<span>' + esc(t('Ligar o microfone')) + '</span>'; b.classList.add('mic'); b.classList.remove('ghost'); }
      if (tracker) tracker.zera();
      afPinta(null);
    }
    function afLe() {
      if (!anal || !det) return;
      anal.getFloatTimeDomainData(buf);
      var r = det.medir(buf, fmin, fmax), f = porta.vale(r) ? r.freq : 0;
      afPinta(tracker.ler(f, performance.now()));
    }
    window.addEventListener('pagehide', function () { micDesliga(); metLiga(false); });

    // ---------- porta para o app (Android e iOS) e para os testes ----------
    window.Tocatudo = { versao: CFG.v,
      // usados pelo tocastudio: lista de cifras, a folha de uma cifra e o desenho de um acorde no instrumento escolhido
      cifras: function () { return minhas().concat(exemplos().map(function (e) { return cifra(e.id); })).map(function (c) { return { id: c.id, t: c.t, a: c.a || '', es: c.es || '', ex: !!c.ex }; }); },
      folha: function (id, trPedido) { var c = cifra(id); if (!c) return ''; var bl = A.ler(c.txt), base = A.tom(c.tom) || A.primeiro(bl), tr = trPedido == null ? vis(c, 'tr') : +trPedido || 0; return desenhaFolha(bl, tr, { bemol: base ? A.tomBemol(base.pc + tr, base.menor) : false }); },
      desenho: function (tok) {
        var n = A.notas(tok), i = inst(), f, rot = t('Acorde') + ' ' + tok; if (!n) return '';
        bemolAtual = /b/.test(tok.slice(1)) && !/#/.test(tok);
        if (i === 'violao') return caixa(A.violao(tok).casas, INST[i].cordas, rot);
        if (i === 'ukulele' || i === 'cavaquinho') { f = A.quatro(tok, INST[i].af); return f ? caixa(f.casas, INST[i].cordas, rot) : ''; }
        return i === 'teclado' ? teclas(tok, rot) : bracoDes(tok, i, rot);
      },
      // usado pelo tocastudio: guarda uma cifra nova (acordes e letra de uma música criada ou separada) e devolve o id
      texto: function (id) { var c = cifra(id); return c ? c.txt : ''; },
      novaCifra: function (o) { var k = novoId(); D.c[k] = { id: k, t: String(o.t || 'tocastudio').slice(0, 120), a: String(o.a || '').slice(0, 120), tom: o.tom || '', bpm: o.bpm ? Math.max(30, Math.min(260, Math.round(o.bpm))) : 0, comp: '4/4', txt: String(o.txt || ''), tr: o.tr ? ((Math.round(+o.tr) % 12 + 18) % 12) - 6 : 0, capo: 0, m: Date.now() }; salva(); return k; },
      abrir: function (a) { if (ABAS.indexOf(a) >= 0) mostraAba(a); }, ler: function () { return { aba: aba, cifras: minhas().length, repertorios: reps().length, metronomo: { ligado: Met.on, bpm: Met.bpm, compasso: Met.comp }, microfone: micOn, conta: syncEstado }; } };

    // ---------- começa ----------
    if (LIB()) {
      LIB().reps(D.r);
      LIB().aoMudar(function () {
        if (aba !== 'cifras') return;
        var h = location.hash.replace(/^#\/?/, '');
        if (document.activeElement && document.activeElement.id === 'tt-q') return;
        if (/^(|r|s\/.*)$/.test(h) || (/^c\/L/.test(h) && !leitorAtual)) rota();
      });
    }
    try { var qIni = new URLSearchParams(location.search).get('q'); if (qIni) { busca = qIni.slice(0, 80); history.replaceState(null, '', location.pathname + location.hash); } } catch (e) {}
    mostraAba(aba, true);
    if (qIni) { var lq = $('#tt-lista'); if (lq && lq.scrollIntoView) setTimeout(function () { lq.scrollIntoView({ block: 'start' }); }, 60); }
    if (CFG.logado) sincroniza();
    // guarda a casca da página para abrir sem internet (sempre como visitante: nada da conta fica no aparelho)
    if (navigator.serviceWorker) navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage({ tipo: 'casca', lang: CFG.lang, app: (window.TC && window.TC.app) || '' }); }).catch(function () {});
  }
  // espera o app.js (que vem depois na página) para as traduções estarem prontas
  if (window.T || document.readyState === 'complete') inicia(); else document.addEventListener('DOMContentLoaded', inicia);
})();
