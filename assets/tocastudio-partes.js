/* tocastudio by tocatu.com: contas sem tela (dá para testar no Node). Código próprio da TOCATU.
   - partes(): acha as partes da música (intro, verso, refrão...) pelos acordes, pela força do som e pela voz.
   - linhas()/linhasDeTexto(): letra com o tempo de cada palavra ou de cada linha, para o karaokê.
   - entende(): lê uma descrição ("um samba alegre sobre o mar") e devolve estilo, clima, tamanho... sem servidor.
   - comando(): lê um pedido curto para a Sofia ("tira a voz", "mais devagar") e devolve ações, sem gastar pergunta.
   - acoes(): confere as ações que a IA manda; só passa o que o estúdio sabe fazer.
   - capa(): desenho da capa de cada projeto, sempre igual para o mesmo projeto. */
(function (raiz, fabrica) { if (typeof module === 'object' && module.exports) module.exports = fabrica(); else raiz.TocastudioPartes = fabrica(); })(this, function () {
  'use strict';
  function lim(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function limpo(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  // ---------- partes da música ----------
  var PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, NOMES = { i: 'Intro', v: 'Verso', r: 'Refrão', p: 'Ponte', s: 'Instrumental', f: 'Final' };
  function cromaDe(a) {
    var o = new Float32Array(12), m = /^([A-G])([#b]?)(m(?!aj))?/.exec(a || ''); if (!m) return o;
    var r = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
    o[r] = 1; o[(r + (m[3] ? 3 : 4)) % 12] = 0.7; o[(r + 7) % 12] = 0.7; return o;
  }
  function percentil(l, p) { var o = Array.prototype.slice.call(l).sort(function (a, b) { return a - b; }); return o.length ? o[Math.min(o.length - 1, Math.floor(p * o.length))] : 0; }
  function media(l, a, b) { var s = 0, i; for (i = a; i < b; i++) s += l[i]; return b > a ? s / (b - a) : 0; }
  /**
   * op: {acordes: [{t, f, a}], bpm, grade (s), dur (s), forca: [força do som por compasso], voz: [força da voz por compasso] ou null}.
   * Devolve [{tipo, nome, a, b}] em segundos, cobrindo a música toda. Uma parte tem pelo menos 4 compassos.
   */
  function partes(op) {
    var comp = 240 / (op.bpm || 100), g = op.grade || 0, n = Math.max(1, Math.round((op.dur - g) / comp)), i, j, k;
    if (n < 8) return [{ tipo: 'v', nome: 'Música', a: 0, b: op.dur }];
    var ac = op.acordes || [], x = [], teto = Math.max(1e-6, percentil(op.forca || [], 0.9)), forca = [], voz = null;
    for (i = 0; i < n; i++) forca.push(lim(((op.forca || [])[i] || 0) / teto, 0, 1.3));
    if (op.voz) { var tv = Math.max(1e-6, percentil(op.voz, 0.85)); voz = []; for (i = 0; i < n; i++) voz.push((op.voz[i] || 0) > tv * 0.22 ? 1 : 0); for (i = 1; i < n - 1; i++) if (voz[i - 1] === voz[i + 1]) voz[i] = voz[i - 1]; }
    for (i = 0; i < n; i++) {                        // cada compasso: acorde (12 notas) + força + voz
      var v = new Float32Array(14), t0 = g + i * comp, t1 = t0 + comp;
      ac.forEach(function (c) { var d = Math.min(t1, c.f) - Math.max(t0, c.t); if (d > 0 && c.a) { var cr = cromaDe(c.a); for (k = 0; k < 12; k++) v[k] += cr[k] * d / comp; } });
      v[12] = forca[i] * 2.2; v[13] = voz ? voz[i] * 1.6 : 0; x.push(v);
    }
    function trecho(a, b, desl) { var o = new Float32Array(14); for (var q = a; q < b; q++) for (k = 0; k < 14; k++) o[k] += x[lim(q + (desl || 0), 0, n - 1)][k] / (b - a); return o; }
    function dist(p, q) { var s = 0; for (k = 0; k < 14; k++) s += (p[k] - q[k]) * (p[k] - q[k]); return Math.sqrt(s); }
    // onde a música muda: compara os 4 compassos de antes com os 4 de depois
    var nov = new Float32Array(n + 1), cortes = [0];
    for (i = 2; i <= n - 2; i++) nov[i] = dist(trecho(Math.max(0, i - 4), i), trecho(i, Math.min(n, i + 4)));
    // partes costumam cair de 4 em 4 compassos: descobre em qual dos 4 as mudanças caem
    var fase = 0, mf = -1; for (j = 0; j < 4; j++) { var s = 0; for (i = j; i <= n; i += 4) s += nov[i] * nov[i]; if (s > mf) { mf = s; fase = j; } }
    var corte = Math.max(0.42, percentil(nov, 0.72));
    for (i = 2; i <= n - 2; i++) {
      var pico = nov[i] * ((i - fase) % 4 === 0 ? 1.25 : 0.9), maior = true;
      if (pico < corte) continue;
      for (j = Math.max(2, i - 3); j <= Math.min(n - 2, i + 3); j++) if (j !== i && nov[j] * ((j - fase) % 4 === 0 ? 1.25 : 0.9) > pico) maior = false;
      if (maior && i - cortes[cortes.length - 1] >= (cortes.length === 1 ? 2 : 4)) cortes.push(i);
    }
    if (n - cortes[cortes.length - 1] < 2 && cortes.length > 1) cortes.pop();
    cortes.push(n);
    var segs = []; for (i = 0; i < cortes.length - 1; i++) segs.push({ a: cortes[i], b: cortes[i + 1] });
    // parte comprida demais (mais de 16 compassos): divide de 8 em 8
    for (i = 0; i < segs.length; i++) while (segs[i].b - segs[i].a > 20) { var nv = { a: segs[i].a + 16, b: segs[i].b }; segs[i].b = nv.a; segs.splice(++i, 0, nv); }
    segs.forEach(function (q) { q.m = trecho(q.a, q.b); q.e = media(forca, q.a, q.b); q.z = voz ? media(voz, q.a, q.b) : 1; });
    // junta em famílias as partes parecidas
    var fam = [];
    segs.forEach(function (q) { var melhor = null, md = 0.5; fam.forEach(function (f) { var d = dist(f.m, q.m); if (d < md) { md = d; melhor = f; } }); if (!melhor) { melhor = { m: q.m, l: [] }; fam.push(melhor); } melhor.l.push(q); q.fam = melhor; });
    var cant = fam.filter(function (f) { return media(f.l.map(function (q) { return q.z; }), 0, f.l.length) > 0.4; });
    function nota(f) { return media(f.l.map(function (q) { return q.e; }), 0, f.l.length) + Math.min(3, f.l.length) * 0.06; }
    var forte = cant.slice().sort(function (a, b) { return nota(b) - nota(a); })[0], temV = cant.length > 1;
    segs.forEach(function (q, i) {
      var c = cant.indexOf(q.fam) >= 0 && q.z > 0.4;
      if (i === 0 && (voz ? q.z < 0.4 : q.b - q.a <= 8 && segs.length > 2 && q.e < 0.85)) q.tipo = 'i';
      else if (i === segs.length - 1 && segs.length > 2 && (voz ? q.z < 0.5 : q.e < 0.7)) q.tipo = 'f';
      else if (!c) q.tipo = 's';
      else if (temV && q.fam === forte) q.tipo = 'r';
      else if (q.fam.l.length === 1 && i > segs.length / 2 && segs.length > 4) q.tipo = 'p';
      else q.tipo = 'v';
    });
    var out = [], conta = {};
    segs.forEach(function (q) { var u = out[out.length - 1]; if (u && u.tipo === q.tipo && q.tipo !== 'v' && q.tipo !== 'r' && u.nb + q.b - q.a <= 16) { u.b = g + q.b * comp; u.nb += q.b - q.a; return; } out.push({ tipo: q.tipo, a: g + q.a * comp, b: g + q.b * comp, nb: q.b - q.a }); });
    out[0].a = 0; out[out.length - 1].b = op.dur;
    var total = {}; out.forEach(function (o) { total[o.tipo] = (total[o.tipo] || 0) + 1; });
    out.forEach(function (o) { conta[o.tipo] = (conta[o.tipo] || 0) + 1; o.nome = NOMES[o.tipo]; if (total[o.tipo] > 1 && o.tipo !== 'r') o.num = conta[o.tipo]; delete o.nb; });
    return out;
  }
  /** Força média (RMS) por compasso. canais: [{e, d}] em Int16Array, somados. */
  function forcaPorCompasso(canais, taxa, bpm, grade, dur) {
    var comp = 240 / bpm, n = Math.max(1, Math.round((dur - grade) / comp)), out = [], i, j, c;
    for (i = 0; i < n; i++) {
      var a = Math.max(0, Math.round((grade + i * comp) * taxa)), b = Math.round((grade + (i + 1) * comp) * taxa), s = 0, q = 0;
      for (j = a; j < b; j += 16) { var v = 0; for (c = 0; c < canais.length; c++) if (j < canais[c].e.length) v += canais[c].e[j] + canais[c].d[j]; v /= 65536; s += v * v; q++; }
      out.push(q ? Math.sqrt(s / q) : 0);
    }
    return out;
  }

  // ---------- letra no tempo ----------
  /** palavras [{x, t, f}] em linhas de até 8 palavras; pausa de mais de 0,7 s ou ponto final também quebra. */
  function linhas(pal) {
    var out = [], at = null;
    (pal || []).forEach(function (p) {
      var x = String(p.x || '').trim(); if (!x || !(p.f >= p.t)) return;
      if (at && (p.t - at.f > 0.7 || at.w.length >= 8 || (at.w.length >= 3 && /[.!?;]$/.test(at.w[at.w.length - 1].x)))) { out.push(at); at = null; }
      if (!at) at = { t: p.t, f: p.f, w: [] };
      at.w.push({ x: x, t: +p.t, f: +p.f }); at.f = +p.f;
    });
    if (at) out.push(at);
    out.forEach(function (l) { l.x = l.w.map(function (w) { return w.x; }).join(' '); });
    return out;
  }
  /** Linhas cantáveis de um texto de cifra: tira acordes, tablatura e marcações. */
  function linhasDeTexto(txt) {
    return String(txt || '').split(/\r?\n/).map(function (l) {
      var s = l.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim();
      if (!s || /[|]/.test(s) || /^[\d\s.\-x*()]+$/i.test(s)) return '';
      var p = s.split(' '), ac = p.filter(function (w) { return /^[A-G][#b]?(m|maj|min|dim|aug|sus|add|M|º|°|\+|-)?\d{0,2}(M|m|b|#|\d|\(|\)|\/|[A-G])*$/.test(w); }).length;
      return ac / p.length > 0.5 ? '' : s;
    }).filter(Boolean).slice(0, 200);
  }
  /** Reparte linhas por igual entre a e b (segundos), com peso pelo tamanho; cada palavra recebe o seu pedaço. */
  function reparte(ls, a, b) {
    var pesos = ls.map(function (l) { return l.length + 6; }), tot = pesos.reduce(function (s, p) { return s + p; }, 0) || 1, t = a;
    return ls.map(function (l, i) { var d = (b - a) * pesos[i] / tot, o = noTempo(l, t, t + d * 0.94); t += d; return o; });
  }
  function noTempo(l, a, b) {
    var ws = String(l).split(/\s+/).filter(Boolean), tot = ws.reduce(function (s, w) { return s + w.length + 1; }, 0) || 1, t = a;
    return { x: ws.join(' '), t: a, f: b, w: ws.map(function (w) { var d = (b - a) * (w.length + 1) / tot, o = { x: w, t: t, f: t + d }; t += d; return o; }) };
  }

  // ---------- ler uma descrição sem servidor ----------
  var ESTILOS = [['bossa', /bossa/], ['samba', /samba|pagode|sambinha/], ['forro', /forro|baiao|xote|piseiro|arrasta/], ['sertanejo', /sertanej|country|viola caipira|moda de viola/], ['reggae', /reggae|ska\b/],
    ['funk', /funk|soul|groove/], ['blues', /blues/], ['lofi', /lo-?fi|chill|estudar|estudiar|study/], ['eletronica', /eletronic|electronic|house|techno|edm|danc|balada eletron/], ['rock', /rock|punk|metal|grunge|guitarra pesada/], ['balada', /balada|ballad|romantic|lenta|acustic|acoustic|piano e voz/], ['pop', /pop/]];
  var CLIMAS = [['triste', /trist|melanco|saudade|sad\b|chuva|lluvia|rain|solidao|soledad|lonely/], ['calmo', /calm|tranquil|relax|suave|soft|dormir|sleep|noite|quiet/], ['animado', /animad|energ|agitad|festa|fiesta|party|forte|rapid|fast|correr|treino/], ['alegre', /alegr|feliz|happy|sol\b|verao|verano|summer|praia|playa|beach|divertid|crianca|infantil/]];
  function entende(txt) {
    var s = limpo(txt), o = { estilo: null, clima: null, bpm: null, instrumental: /instrumental|sem voz|sin voz|no vocals|without vocals/.test(s) }, m;
    ESTILOS.some(function (e) { if (e[1].test(s)) { o.estilo = e[0]; return true; } return false; });
    CLIMAS.some(function (e) { if (e[1].test(s)) { o.clima = e[0]; return true; } return false; });
    if ((m = /(\d{2,3})\s*bpm/.exec(s)) && +m[1] >= 50 && +m[1] <= 200) o.bpm = +m[1];
    o.tamanho = /curt|short|corta|1 min/.test(s) ? 'curta' : /longa|complet|full|larga|3 min/.test(s) ? 'longa' : 'media';
    return o;
  }

  // ---------- pedidos para a Sofia ----------
  var PAPEIS = [['voz', /\bvo(z|ice|cal|cals)\b|cantor|cantante|singer/], ['bateria', /bateria|drum|percuss/], ['baixo', /\bbaixo\b|\bbajo\b|\bbass\b/], ['gravacao', /gravacao|grabacion|recording/], ['pad', /\bpad\b/], ['melodia', /melod/], ['acordes', /acordes?|chords?|violao|guitarra|guitar|piano|harmonia/], ['resto', /outros|instrument|banda|otros|others/]];
  var PARTES_RX = [['r', /refrao|estribillo|chorus/], ['v', /verso|verse|estrofe|estrofa/], ['p', /ponte|puente|bridge/], ['i', /intro/], ['s', /solo\b|instrumental/], ['f', /final|outro\b/]];
  function acha(l, s) { for (var i = 0; i < l.length; i++) if (l[i][1].test(s)) return l[i][0]; return null; }
  /** Pedido curto e claro vira ações sem ir ao servidor; qualquer dúvida devolve null (aí a IA responde). ctx: {papeis: [], tom, vel, partes: [tipos]} */
  function comando(txt, ctx) {
    var s = limpo(txt).replace(/[.!?,]+/g, ' ').trim(); if (s.length > 60 || / e | y | and /.test(' ' + s + ' ')) return null;
    var p = acha(PAPEIS, s), tem = function (q) { return (ctx.papeis || []).indexOf(q) >= 0; }, m, pt = acha(PARTES_RX, s);
    if (/^(tira|tire|remove|muta|cala|silencia|quita|sem|sin|without|mute|take out)\b/.test(s) && p && tem(p)) return [{ faz: 'mudo', faixa: p, sim: true }];
    if (/^(volta|devolve|liga|poe de volta|vuelve|unmute|bring back)\b/.test(s) && p && tem(p) && !/tom|veloc/.test(s)) return [{ faz: 'mudo', faixa: p, sim: false }];
    if (/^(so|solo|only|just)\b/.test(s) && p && tem(p)) return [{ faz: 'solo', faixa: p, sim: true }];
    if (/^(karaoke|modo karaoke)$/.test(s) && tem('voz')) return [{ faz: 'mudo', faixa: 'voz', sim: true }];
    if ((m = /(\d{2,3})\s*%/.exec(s)) && /veloc|speed|devagar|rapid|lent|slow/.test(s)) return [{ faz: 'velocidade', valor: +m[1] }];
    if (/mais devagar|mais lent|mas lent|slower|slow down/.test(s) && !p) return [{ faz: 'velocidade', valor: Math.round((ctx.vel || 1) * 100) - 10 }];
    if (/mais rapid|mas rapid|faster|speed up/.test(s) && !p) return [{ faz: 'velocidade', valor: Math.round((ctx.vel || 1) * 100) + 10 }];
    if (/velocidade (normal|original)|normal speed|velocidad normal/.test(s)) return [{ faz: 'velocidade', valor: 100 }];
    if (/tom original|tono original|original key/.test(s)) return [{ faz: 'tom', valor: 0 }];
    if ((m = /^(sobe|sube|suba|raise|aumenta|desce|baja|baixa|abaixa|lower)\b.*\b(meio|medio|half|um|un|one|1|2|3|dois|dos|two)\s*(semito[mn]\w*|to[mn]s?|tonos?|steps?)/.exec(s))) {
      var q = { meio: 1, medio: 1, half: 1, um: 2, un: 2, one: 2, 1: 2, dois: 4, dos: 4, two: 4, 2: 4, 3: 6 }[m[2]]; if (/semito/.test(m[3])) q = { um: 1, un: 1, one: 1, 1: 1, dois: 2, dos: 2, two: 2, 2: 2, 3: 3 }[m[2]] || 1;
      return [{ faz: 'tom', valor: (ctx.tom || 0) + (/^(sobe|sube|suba|raise|aumenta)/.test(s) ? q : -q) }];
    }
    if (/^(aumenta|sobe|sube|mais|mas|more|turn up|louder)\b/.test(s) && p && tem(p)) return [{ faz: 'volume', faixa: p, mais: 20 }];
    if (/^(abaixa|baixa|baja|diminui|menos|less|turn down|lower)\b/.test(s) && p && tem(p)) return [{ faz: 'volume', faixa: p, mais: -20 }];
    if (/^(repete|repetir|repite|loop|repeat)\b/.test(s) && pt && (ctx.partes || []).indexOf(pt) >= 0) return [{ faz: 'laco', parte: pt }];
    if (/^(vai|va|ve|go|pula|ir)\b/.test(s) && pt && (ctx.partes || []).indexOf(pt) >= 0) return [{ faz: 'ir', parte: pt }];
    if (/^(para|tira|desliga|stop|quita)\b.*(repet|laco|loop|bucle)/.test(s)) return [{ faz: 'laco', sim: false }];
    if (/metronom/.test(s)) return [{ faz: 'metronomo', sim: !/desliga|tira|sem|apaga|quita|off|stop/.test(s) }];
    return null;
  }
  /** Só passam ações conhecidas, com valores no limite. ctx: {faixas: [{id, papel}], estilos: [], insts: {papel: [..]}, presets: []}. */
  function acoes(l, ctx) {
    var out = []; if (!Array.isArray(l)) return out;
    var ids = {}; (ctx.faixas || []).forEach(function (f) { ids[f.id] = f.id; }); (ctx.faixas || []).forEach(function (f) { if (!ids[f.papel]) ids[f.papel] = f.id; });
    var num = function (v, a, b) { v = +v; return isFinite(v) ? lim(v, a, b) : null; }, tipo = function (p) { return ['i', 'v', 'r', 'p', 's', 'f'].indexOf(p) >= 0 ? p : acha(PARTES_RX, limpo(p)); };
    l.slice(0, 12).forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      var id = x.faixa != null && Object.prototype.hasOwnProperty.call(ids, x.faixa) ? ids[x.faixa] : null, v, i, o = null, sim = x.sim !== false;
      switch (x.faz) {
        case 'volume': if (!id) break; if (x.mais != null) { v = num(x.mais, -100, 100); if (v != null) o = { faz: 'volume', faixa: id, mais: v }; } else { v = num(x.valor, 0, 125); if (v != null) o = { faz: 'volume', faixa: id, valor: v }; } break;
        case 'pan': v = num(x.valor, -100, 100); if (id && v != null) o = { faz: 'pan', faixa: id, valor: v }; break;
        case 'mudo': case 'solo': if (id) o = { faz: x.faz, faixa: id, sim: sim }; break;
        case 'tudo': o = { faz: 'tudo' }; break;
        case 'tom': v = num(x.valor, -6, 6); if (v != null) o = { faz: 'tom', valor: Math.round(v) }; break;
        case 'velocidade': v = num(x.valor, 50, 150); if (v != null) o = { faz: 'velocidade', valor: Math.round(v / 5) * 5 }; break;
        case 'laco': i = tipo(x.parte); if (x.sim === false) o = { faz: 'laco', sim: false }; else if (i) o = { faz: 'laco', parte: i, n: Math.max(1, Math.round(+x.n) || 1) }; break;
        case 'ir': i = tipo(x.parte); if (i) o = { faz: 'ir', parte: i, n: Math.max(1, Math.round(+x.n) || 1) }; break;
        case 'metronomo': case 'masterizar': o = { faz: x.faz, sim: sim }; break;
        case 'efeito': if (id && (ctx.presets || []).indexOf(x.valor) >= 0) o = { faz: 'efeito', faixa: id, valor: x.valor }; break;
        case 'adicionar': if (ctx.insts && ctx.insts[x.papel]) o = { faz: 'adicionar', papel: x.papel, valor: ctx.insts[x.papel].indexOf(x.valor) >= 0 ? x.valor : ctx.insts[x.papel][0] }; break;
        case 'som': i = (ctx.faixas || []).filter(function (f) { return f.id === id; })[0]; if (i && i.tipo === 'inst' && ctx.insts && (ctx.insts[i.papel] || []).indexOf(x.valor) >= 0) o = { faz: 'som', faixa: id, valor: x.valor }; break;
        case 'refazer': i = (ctx.faixas || []).filter(function (f) { return f.id === id; })[0]; if (i && i.tipo === 'inst') o = { faz: 'refazer', faixa: id }; break;
        case 'estilo': if ((ctx.estilos || []).indexOf(x.valor) >= 0) o = { faz: 'estilo', valor: x.valor }; break;
        case 'estender': o = { faz: 'estender' }; break;
        case 'treino': o = { faz: 'treino', de: num(x.de, 50, 100) || 70, ate: num(x.ate, 60, 130) || 100 }; break;
      }
      if (o) out.push(o);
    });
    return out;
  }
  /** Próxima velocidade do treino depois de uma volta do trecho. */
  function proxVel(v, tr) { return Math.min(tr.ate, Math.round(v * 100) + tr.passo) / 100; }

  // ---------- capa ----------
  var PALETAS = { pop: ['#4DA3FF', '#FF7AC6'], rock: ['#FF5A5F', '#2B2B33'], balada: ['#9B8CFF', '#FF9F1C'], samba: ['#FFD23F', '#00C2A8'], bossa: ['#00C2A8', '#4DA3FF'], forro: ['#FF9F1C', '#FF5A5F'], sertanejo: ['#FF9F1C', '#8A5A2B'], reggae: ['#00C2A8', '#FFD23F'], funk: ['#FF7AC6', '#FF9F1C'], blues: ['#2F6BD8', '#14142B'], lofi: ['#9B8CFF', '#00C2A8'], eletronica: ['#4DA3FF', '#9B8CFF'], gravada: ['#FF5A5F', '#FF9F1C'], separada: ['#4DA3FF', '#14142B'] };
  function capa(id, tema) {
    var h = 2166136261, i, s = String(id); for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    function r() { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; }
    var c = PALETAS[tema] || PALETAS[Object.keys(PALETAS)[Math.floor(r() * 12)]], g = 'c' + (h >>> 0).toString(36), f = '', forma = Math.floor(r() * 4), ang = Math.floor(r() * 360);
    if (forma === 0) for (i = 0; i < 9; i++) { var a = 14 + r() * 62; f += '<rect x="' + (8 + i * 9.6).toFixed(1) + '" y="' + (50 - a / 2).toFixed(1) + '" width="5.6" height="' + a.toFixed(1) + '" rx="2.8" fill="#fff" opacity=".82"/>'; }
    else if (forma === 1) { var cx = 25 + r() * 50, cy = 25 + r() * 50; for (i = 5; i > 0; i--) f += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + i * 13 + '" fill="none" stroke="#fff" stroke-width="' + (1 + i * 0.7).toFixed(1) + '" opacity="' + (0.9 - i * 0.13).toFixed(2) + '"/>'; }
    else if (forma === 2) for (i = 0; i < 4; i++) { var y = 30 + i * 14 + r() * 6; f += '<path d="M-5 ' + y.toFixed(1) + 'Q20 ' + (y - 26 * r()).toFixed(1) + ' 50 ' + y.toFixed(1) + 'T105 ' + y.toFixed(1) + '" fill="none" stroke="#fff" stroke-width="' + (2 + r() * 4).toFixed(1) + '" opacity="' + (0.45 + i * 0.14).toFixed(2) + '"/>'; }
    else f += '<g transform="rotate(' + (Math.floor(r() * 50) - 25) + ' 50 50)"><path d="M50 82C28 62 18 46 22 32c3-11 16-14 28-14s25 3 28 14c4 14-6 30-28 50z" fill="#fff" opacity=".88"/><circle cx="50" cy="40" r="' + (7 + r() * 5).toFixed(1) + '" fill="' + c[0] + '"/></g>';
    return '<svg class="st-capa" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><linearGradient id="' + g + '" gradientTransform="rotate(' + ang + ' .5 .5)"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient></defs><rect width="100" height="100" fill="url(#' + g + ')"/>' + f + '</svg>';
  }

  return { partes: partes, NOMES: NOMES, forcaPorCompasso: forcaPorCompasso, linhas: linhas, linhasDeTexto: linhasDeTexto, reparte: reparte, noTempo: noTempo, entende: entende, comando: comando, acoes: acoes, proxVel: proxVel, capa: capa };
});
