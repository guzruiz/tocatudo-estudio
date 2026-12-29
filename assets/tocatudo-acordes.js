/* tocatudo by tocatu.com: núcleo das cifras (sem tela). Roda igual no navegador e no Node, para poder ser testado.
   - ler(texto): separa a cifra em blocos (seção, acordes, acordes + letra, tablatura, letra).
     Aceita o formato comum (acordes na linha de cima da letra) e o ChordPro ([C]letra).
   - mostra(acorde, semitons, opções): troca de tom, bemol ou sustenido, versão simplificada.
   - notas(acorde), violao(acorde), quatro(acorde, afinação), braco(acorde, afinação): dados para os desenhos.
   Sem dependências. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TocatudoAcordes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SUS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var RE = /^([A-G][#b♯♭]?)((?:maj|min|dim|aug|sus|add|m|M|º|°|ø|Δ|\+|-|[0-9]|\(|\)|#|b|♯|♭|,|\^)*)(?:\/([A-G][#b♯♭]?))?$/;

  function pc(n) {
    var p = BASE[n.charAt(0)], c = n.charAt(1);
    if (c === '#' || c === '♯') p++; else if (c === 'b' || c === '♭') p--;
    return (p + 12) % 12;
  }
  function nome(p, bemol) { return (bemol ? BEM : SUS)[((p % 12) + 12) % 12]; }

  /** "C#m7/G#" => {raiz: 'C#', suf: 'm7', baixo: 'G#'}; null quando não é acorde. */
  function acorde(tok) {
    var m = RE.exec(tok);
    return m ? { raiz: m[1], suf: m[2] || '', baixo: m[3] || '' } : null;
  }

  // ---------- qualidade do acorde: intervalos (em semitons) e nome curto ----------
  var INTS = { maj: [0, 4, 7], m: [0, 3, 7], '5': [0, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mM7: [0, 3, 7, 11], m7b5: [0, 3, 6, 10],
    dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '9': [0, 4, 7, 10, 2], add9: [0, 4, 7, 2] };
  var REGRAS = [
    [/^(|M|maj)$/, 'maj', 1], [/^(m|min|-)$/, 'm', 1], [/^5$/, '5', 1],
    [/^(m|min|-)(7M|M7|maj7)/, 'mM7', 0], [/^((m|min|-)7b5|ø)/, 'm7b5', 1],
    [/^(7M|M7|maj7|maj9|M9|Δ|\^)/, 'maj7', 0], [/^(m|min|-)6/, 'm6', 0], [/^(m|min|-)7$/, 'm7', 1], [/^(m|min|-)(7|9|11|13)/, 'm7', 0], [/^(m|min|-)/, 'm', 0],
    [/^(dim7|º|°)/, 'dim7', 1], [/^dim/, 'dim', 1], [/^(aug|\+|#5|5\+|5#)/, 'aug', 1],
    [/^(7sus4|7sus|sus4|sus$|4$|11$)/, 'sus4', 0], [/^(sus2|sus9|2$)/, 'sus2', 1], [/^6/, '6', 0],
    [/^(add9|add2)/, 'add9', 1], [/^(9$|79$)/, '9', 1], [/^7$/, '7', 1], [/^(7|9|11|13)/, '7', 0]
  ];
  /** {id, exato}: exato = false quando o desenho mostra uma versão mais simples do acorde. */
  function qualidade(suf) {
    var s = suf.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/[()\s,]/g, ''), i;
    for (i = 0; i < REGRAS.length; i++) if (REGRAS[i][0].test(s)) return { id: REGRAS[i][1], exato: !!REGRAS[i][2] || s === REGRAS[i][1] };
    return { id: 'maj', exato: false };
  }
  var GRAU = { 0: 'T', 1: 'b9', 2: '9', 3: '3m', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: '#5', 9: '6', 10: '7', 11: '7M' };

  /** Notas do acorde: [{pc, grau}], mais o baixo quando houver (C/E). */
  function notas(tok) {
    var a = acorde(tok); if (!a) return null;
    var q = qualidade(a.suf), r = pc(a.raiz), ints = INTS[q.id];
    var l = ints.map(function (i) { return { pc: (r + i) % 12, grau: q.id === 'dim7' && i === 9 ? '7d' : GRAU[i] }; });
    return { raiz: r, q: q.id, exato: q.exato, notas: l, baixo: a.baixo ? pc(a.baixo) : null };
  }

  // ---------- troca de tom ----------
  function gira(n, semis, bemol) { return semis % 12 === 0 ? n : nome(pc(n) + semis, bemol); }      // sem troca de tom, fica como a pessoa escreveu
  /** opções: {bemol: true|false, simples: true|false}. Mantém o que vier em volta do acorde, como "(C)" e "C,". */
  function mostra(tok, semis, o) {
    o = o || {};
    var a = acorde(tok), m = ['', '', tok, ''];
    if (!a) { m = /^([(\[|:]*)(.*?)([)\]|:,.;]*)$/.exec(tok); a = m && acorde(m[2]); }
    if (!a) return tok;
    var suf = a.suf, baixo = a.baixo;
    if (o.simples) {
      var q = qualidade(suf).id;
      suf = { m: 'm', m7: 'm', m6: 'm', mM7: 'm', m7b5: 'm7(b5)', '7': '7', '9': '7', dim: 'dim', dim7: 'º' }[q] || '';
      baixo = '';
    }
    return m[1] + gira(a.raiz, semis || 0, o.bemol) + suf + (baixo ? '/' + gira(baixo, semis || 0, o.bemol) : '') + m[3];
  }
  /** Tom com bemóis? (Fá, Si bemol, Mi bemol... e os menores relativos) */
  function tomBemol(p, menor) { return (menor ? [2, 7, 0, 5, 10, 3] : [5, 10, 3, 8, 1]).indexOf(((p % 12) + 12) % 12) >= 0; }

  // ---------- leitura do texto ----------
  var ENCHE = /^(\||\|\||\|:|:\||-|–|%|\/|\/\/|x\d+|\d+x|\(\d+x\)|\(x\d+\)|n\.?c\.?|\.\.\.|\(|\))$/i;
  var SECAO = /^(intro(du[cç][aã]o|ducci[oó]n|duction)?|refr[aã]o|verso|estrofe|ponte|solo|final|pr[eé][- ]?refr[aã]o|coro|estribillo|puente|chorus|verse|bridge|outro|interl[uú]dio|interludio|interlude|parte|tema|riff|base|passagem|primeira parte|segunda parte)\b[^:]{0,24}:?\s*$/i;

  function ehTab(l) {
    return (/^\s*[A-Ga-g]?[#b]?\s*\|[-\d|hpbrsxX\/\\~().<>*\s]+$/.test(l) || /^\s*[-\d|hpbrsxX\/\\~().]{8,}\s*$/.test(l)) && (l.match(/-/g) || []).length >= 4;
  }
  /** Linha só de acordes? Devolve as peças com a coluna de cada uma, ou null. */
  function linhaAcordes(l) {
    var re = /\S+/g, m, itens = [], n = 0, nu;
    while ((m = re.exec(l))) {
      nu = acorde(m[0]) ? m[0] : m[0].replace(/^[(\[|:]+/, '').replace(/[)\]|:,.;]+$/, '');
      if (nu && acorde(nu)) { itens.push({ col: m.index, txt: m[0], ac: true }); n++; }
      else if (ENCHE.test(m[0]) || nu === '') itens.push({ col: m.index, txt: m[0], ac: false });
      else return null;
    }
    return n ? itens : null;
  }
  /** "[C]Ciranda, ciran[G7]dinha" => linha de acordes + letra. */
  function deChordPro(l) {
    var re = /\[([^\]]*)\]/g, m, letra = '', ac = [], ult = 0, tem = false, min;
    while ((m = re.exec(l))) {
      if (!acorde(m[1].trim())) return null;
      letra += l.slice(ult, m.index); ult = m.index + m[0].length;
      min = ac.length ? ac[ac.length - 1].col + ac[ac.length - 1].txt.length + 1 : 0;
      while (letra.length < min) letra += letra.length && /\S$/.test(letra) && /^\S/.test(l.slice(ult)) ? '-' : ' ';
      ac.push({ col: letra.length, txt: m[1].trim(), ac: true }); tem = true;
    }
    if (!tem) return null;
    letra += l.slice(ult);
    return { ac: ac, letra: letra.replace(/\s+$/, '') };
  }

  /** Texto => blocos: {t: 'vazia' | 'secao' | 'tab' | 'acordes' | 'par' | 'letra', ...}. */
  function ler(texto) {
    var linhas = String(texto || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), out = [], i, l, s, m, ac, cp, prox;
    for (i = 0; i < linhas.length; i++) {
      l = linhas[i].replace(/\s+$/, ''); s = l.trim();
      if (!s) { if (out.length && out[out.length - 1].t !== 'vazia') out.push({ t: 'vazia' }); continue; }
      if ((m = /^\{\s*(\w+)\s*:?\s*(.*?)\s*\}$/.exec(s))) {            // comandos do ChordPro
        if (/^(c|comment|ci|comment_italic)$/i.test(m[1]) && m[2]) out.push({ t: 'secao', txt: m[2] });
        else if (/^(soc|start_of_chorus)$/i.test(m[1])) out.push({ t: 'secao', txt: 'Refrão' });
        continue;
      }
      if (ehTab(l)) { out.push({ t: 'tab', txt: l }); continue; }
      if ((m = /^\[([^\]]+)\]\s*(.*)$/.exec(s)) && !acorde(m[1].trim())) {   // [Refrão] ou [Intro] C G
        out.push({ t: 'secao', txt: m[1].trim() });
        if (m[2]) { ac = linhaAcordes(m[2]); out.push(ac ? { t: 'acordes', itens: ac } : { t: 'letra', txt: m[2] }); }
        continue;
      }
      if ((m = /^([^:\[\]|]{2,26}):\s*(\S.*)$/.exec(s)) && (ac = linhaAcordes(m[2]))) {   // Intro: C G Am F
        out.push({ t: 'secao', txt: m[1].trim() }); out.push({ t: 'acordes', itens: ac }); continue;
      }
      if (SECAO.test(s) && !linhaAcordes(s)) { out.push({ t: 'secao', txt: s.replace(/:\s*$/, '') }); continue; }
      if ((ac = linhaAcordes(l))) {
        prox = i + 1 < linhas.length ? linhas[i + 1].replace(/\s+$/, '') : '';
        if (prox.trim() && !linhaAcordes(prox) && !ehTab(prox) && !/^\s*\[[^\]]+\]/.test(prox) && !SECAO.test(prox.trim()) && !/^\{.*\}$/.test(prox.trim()) && ac.every(function (x) { return x.ac; })) {
          out.push({ t: 'par', ac: ac, letra: prox.replace(/\t/g, '    ') }); i++;
        } else out.push({ t: 'acordes', itens: ac });
        continue;
      }
      if ((cp = deChordPro(l))) { out.push(cp.letra.trim() ? { t: 'par', ac: cp.ac, letra: cp.letra } : { t: 'acordes', itens: cp.ac }); continue; }
      out.push({ t: 'letra', txt: l });
    }
    while (out.length && out[out.length - 1].t === 'vazia') out.pop();
    return out;
  }

  /** Primeiro acorde da cifra: serve de palpite para o tom. */
  function primeiro(blocos) {
    var i, j, l, a;
    for (i = 0; i < blocos.length; i++) {
      l = blocos[i].t === 'par' ? blocos[i].ac : blocos[i].t === 'acordes' ? blocos[i].itens : [];
      for (j = 0; j < l.length; j++) if (l[j].ac) {
        a = acorde(l[j].txt) || acorde(l[j].txt.replace(/^[(\[|:]+/, '').replace(/[)\]|:,.;]+$/, ''));
        if (a) return { pc: pc(a.raiz), menor: /^(m(?!aj)|dim)/.test(qualidade(a.suf).id) };
      }
    }
    return null;
  }
  function tom(txt) { var a = acorde(String(txt || '').trim()); return a ? { pc: pc(a.raiz), menor: /^(m|min|-)(?!aj)/.test(a.suf) } : null; }

  /** Trecho de letra debaixo de cada acorde: [{a: acorde, l: letra}]. */
  function pedacos(ac, letra) {
    var segs = [], i, fim;
    if (ac[0].col > 0 && letra.slice(0, ac[0].col)) segs.push({ a: '', l: letra.slice(0, ac[0].col) });
    for (i = 0; i < ac.length; i++) {
      fim = i + 1 < ac.length ? ac[i + 1].col : Math.max(letra.length, ac[i].col);
      segs.push({ a: ac[i].txt, l: letra.slice(ac[i].col, fim) });
    }
    return segs;
  }

  // ---------- violão e guitarra: formas abertas conhecidas e formas com pestana ----------
  var ABERTAS = { '0:maj': 'x32010', '2:maj': 'xx0232', '4:maj': '022100', '7:maj': '320003', '9:maj': 'x02220', '9:m': 'x02210', '4:m': '022000', '2:m': 'xx0231',
    '0:7': 'x32310', '2:7': 'xx0212', '4:7': '020100', '7:7': '320001', '9:7': 'x02020', '11:7': 'x21202', '9:m7': 'x02010', '4:m7': '022030', '2:m7': 'xx0211',
    '0:maj7': 'x32000', '2:maj7': 'xx0222', '5:maj7': 'xx3210', '7:maj7': '320002', '9:maj7': 'x02120', '4:maj7': '021100',
    '2:sus4': 'xx0233', '9:sus4': 'x02230', '4:sus4': '022200', '2:sus2': 'xx0230', '9:sus2': 'x02200', '0:add9': 'x32030', '7:add9': '320203',
    '0:6': 'x32210', '7:6': '320000', '2:6': 'xx0202', '9:6': 'x02222', '9:m6': 'x02212', '4:m6': '022020', '2:m6': 'xx0201', '2:dim7': 'xx0101', '4:5': '022xxx', '9:5': 'x022xx' };
  var X = null;
  var FORMA_E = { maj: [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, X, 1, 1, 0, X], sus4: [0, 2, 2, 2, 0, 0], '5': [0, 2, 2, X, X, X] };
  var FORMA_A = { maj: [X, 0, 2, 2, 2, 0], m: [X, 0, 2, 2, 1, 0], '7': [X, 0, 2, 0, 2, 0], m7: [X, 0, 2, 0, 1, 0], maj7: [X, 0, 2, 1, 2, 0], sus4: [X, 0, 2, 2, 3, 0], sus2: [X, 0, 2, 2, 0, 0],
    dim: [X, 0, 1, 2, 1, X], dim7: [X, 0, 1, 2, 1, 2], m7b5: [X, 0, 1, 0, 1, X], aug: [X, 0, 3, 2, 2, 1], '6': [X, 0, 2, 2, 2, 2], m6: [X, 0, 2, 2, 1, 2], '9': [X, 0, -1, 0, 0, X], '5': [X, 0, 2, 2, X, X] };
  var TROCA = { mM7: 'm', add9: 'maj' };
  /** Casas das 6 cordas, da mais grave para a mais aguda (-1 = não toca). */
  function violao(tok) {
    var n = notas(tok); if (!n) return null;
    var q = n.q, exato = n.exato, ab = ABERTAS[n.raiz + ':' + q], c;
    if (ab) return { casas: ab.split('').map(function (x) { return x === 'x' ? -1 : +x; }), exato: exato };
    if (!FORMA_E[q] && !FORMA_A[q]) { q = TROCA[q] || 'maj'; exato = false; }
    function monta(f, r) {
      if (!f) return null;
      var mn = Math.min.apply(null, f.filter(function (x) { return x !== X; }));
      if (r + mn < 0) r += 12;
      return { r: r, casas: f.map(function (x) { return x === X ? -1 : x + r; }) };
    }
    var e = monta(FORMA_E[q], (n.raiz + 8) % 12), a = monta(FORMA_A[q], (n.raiz + 3) % 12);
    c = !e ? a : !a ? e : (a.r <= e.r ? a : e);
    return { casas: c.casas, exato: exato };
  }

  // ---------- instrumentos de 4 cordas (ukulele, cavaquinho): procura a forma mais fácil ----------
  /** afinacao: notas das cordas soltas, na ordem em que aparecem no desenho. */
  function quatro(tok, afinacao) {
    var n = notas(tok); if (!n) return null;
    var tons = n.notas.map(function (x) { return x.pc; }), precisa = tons.length > afinacao.length ? tons.filter(function (x, i) { return i !== 2; }) : tons;
    var melhor = null, base, i, f = [0, 0, 0, 0], k, ok, p, lo, hi, nota, tem;
    function tenta(exige) {
      for (base = 0; base <= 9; base++) {
        for (i = 0; i < 256; i++) {
          ok = true; lo = 99; hi = 0; tem = {};
          for (k = 0; k < 4; k++) {
            f[k] = base + ((i >> (2 * k)) & 3);
            p = (afinacao[k] + f[k]) % 12;
            if (tons.indexOf(p) < 0) { ok = false; break; }
            tem[p] = 1; if (f[k] > 0) lo = Math.min(lo, f[k]); hi = Math.max(hi, f[k]);
          }
          if (!ok) continue;
          for (k = 0; k < exige.length; k++) if (!tem[exige[k]]) { ok = false; break; }
          if (!ok) continue;
          nota = base * 3 + (hi ? hi - Math.min(lo, hi) : 0) + (f[0] + f[1] + f[2] + f[3]) / 10;
          if (!melhor || nota < melhor.nota) melhor = { nota: nota, casas: f.slice() };
        }
        if (melhor && base >= 2) break;
      }
    }
    tenta(precisa);
    if (!melhor) tenta([tons[0], tons[1]]);
    return melhor ? { casas: melhor.casas, exato: n.exato } : null;
  }

  /** Braço (baixo): onde ficam as notas do acorde nas primeiras casas. [{corda, casa, pc, grau, baixo}] */
  function braco(tok, afinacao, casas) {
    var n = notas(tok); if (!n) return null;
    var out = [], s, c, p, i, g;
    for (s = 0; s < afinacao.length; s++) for (c = 0; c <= casas; c++) {
      p = (afinacao[s] + c) % 12; g = null;
      for (i = 0; i < n.notas.length; i++) if (n.notas[i].pc === p) g = n.notas[i].grau;
      if (g || p === n.baixo) out.push({ corda: s, casa: c, pc: p, grau: g || '', baixo: p === (n.baixo == null ? n.raiz : n.baixo) });
    }
    return { pontos: out, exato: n.exato, info: n };
  }

  return { acorde: acorde, pc: pc, nome: nome, notas: notas, qualidade: qualidade, mostra: mostra, tomBemol: tomBemol, ler: ler, primeiro: primeiro, tom: tom, pedacos: pedacos,
    violao: violao, quatro: quatro, braco: braco, linhaAcordes: linhaAcordes, ehTab: ehTab };
});
