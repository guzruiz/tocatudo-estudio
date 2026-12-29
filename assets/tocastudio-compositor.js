/* tocastudio by tocatu.com: compositor. Código próprio da TOCATU. Roda no navegador e no Node (testes).
   - gera(op): cria uma música inteira a partir de estilo, clima, tom, andamento e tamanho: seções, harmonia (por graus),
     bateria, baixo, acordes, pad e melodia. A mesma semente dá sempre a mesma música; regera() troca só uma faixa.
   - Os padrões de ritmo e as progressões são regras gerais de cada estilo (domínio comum), escritas aqui.
   - deIA(json): confere a resposta da IA (título, seções, acordes e letra) antes de virar música.
   - notasDoCanto(): transforma um áudio cantarolado em notas. midi(): arquivo MIDI. cifra(): texto para o tocatudo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tocatudo-acordes.js'), require('./tocastudio-sons.js'));
  else root.TocastudioCompositor = factory(root.TocatudoAcordes, root.TocastudioSons);
})(typeof self !== 'undefined' ? self : this, function (A, S) {
  'use strict';
  var ESCALAS = { maior: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], mixo: [0, 2, 4, 5, 7, 9, 10], dorico: [0, 2, 3, 5, 7, 9, 10], blues: [0, 3, 5, 6, 7, 10] };
  var ROM = { I: 0, II: 1, III: 2, IV: 3, V: 4, VI: 5, VII: 6 };
  var NOME_SECAO = { i: 'Intro', v: 'Verso', r: 'Refrão', p: 'Ponte', f: 'Final' };

  // ---------- estilos: andamento, padrões de bateria (16 passos por compasso), baixo, acordes e melodia ----------
  // bateria: X forte, x normal, o leve, g fantasma. baixo: R raiz, 5 quinta, 8 oitava, 3 terça, 7 sétima, 6 sexta, a aproximação, - segura.
  // acordes: bloco (x/X), batida (D desce, U sobe, d/u leves), arpejo (x). Seções: i intro, v verso, r refrão, p ponte, f final.
  var ESTILOS = {
    pop: { nome: 'Pop', bpm: [92, 116], menor: 0.3, kit: 'acustica', inst: { acordes: 'piano', melodia: 'synth', baixo: 'baixo', pad: 'pad' },
      prog: { maior: { v: ['I V vi IV', 'I vi IV V', 'vi IV I V', 'I iii IV V'], r: ['IV I V vi', 'I V vi IV', 'IV V vi I'], p: ['ii IV vi V', 'IV iii ii V'] },
        menor: { v: ['i VI III VII', 'i iv VI V', 'i VII VI VII'], r: ['VI VII i i', 'VI III VII i'], p: ['iv VI III V'] } },
      bat: { i: { K: 'x.......x.......', H: 'x...x...x...x...' }, v: { K: 'x.......x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, r: { K: 'x.....x.x.x.....', S: '....x.......x...', H: 'x.xox.x.x.xox.x.', O: '..............x.' }, p: { K: 'x.......x.......', S: '............x...', R: 'x.x.x.x.x.x.x.x.' } },
      baixo: { i: 'R-------R-------', v: 'R-..R-.5R-..R-5-', r: 'R-R-R-R-R-R-R-8-', p: 'R---..R-R---5-a-' },
      acordes: { tipo: 'bloco', i: 'x-------x-------', v: 'x---..x-x---..x-', r: 'x-x-x-x-x-x-x-xx', p: 'x-------x---x---' },
      mel: { dens: 0.9, sinc: 0.3, longa: 0.35 } },
    rock: { nome: 'Rock', bpm: [112, 140], menor: 0.45, kit: 'acustica', inst: { acordes: 'drive', melodia: 'synth', baixo: 'baixo', pad: null },
      prog: { maior: { v: ['I bVII IV I', 'I IV V IV', 'I V IV IV', 'I bVI bVII I'], r: ['IV V I I', 'I IV V V', 'IV I V V'], p: ['vi IV V V', 'bVI bVII I I'] },
        menor: { v: ['i VI VII i', 'i iv VII III', 'i VII VI V'], r: ['VI VII i i', 'III VII iv i'], p: ['iv VI VII VII'] } },
      bat: { i: { K: 'x.......x.......', H: 'x.x.x.x.x.x.x.x.' }, v: { K: 'x.......x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, r: { K: 'x.x.....x.x.....', S: '....X.......X...', R: 'x.x.x.x.x.x.x.x.' }, p: { K: 'x...x...x...x...', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' } },
      baixo: { i: 'R-R-R-R-R-R-R-R-', v: 'R-R-R-R-R-R-R-R-', r: 'R-R-R-R-R-R-5-8-', p: 'R-R-R-R-5-5-5-5-' },
      acordes: { tipo: 'potencia', i: 'D-------D-------', v: 'D---..D-D---D-D-', r: 'D-D-D-D-D-D-D-D-', p: 'D-------D-D-D-D-' },
      mel: { dens: 0.8, sinc: 0.25, longa: 0.4 } },
    balada: { nome: 'Balada', bpm: [62, 78], menor: 0.35, kit: 'acustica', inst: { acordes: 'piano', melodia: 'flauta', baixo: 'baixo', pad: 'cordas' },
      prog: { maior: { v: ['I iii IV V', 'I V vi IV', 'I vi ii V'], r: ['IV V iii vi', 'IV V I I', 'vi IV I V'], p: ['ii iii IV V'] },
        menor: { v: ['i VI III VII', 'i v VI III'], r: ['VI VII III i', 'iv VII III VI'], p: ['iv v VI VII'] } },
      bat: { i: null, v: { K: 'x.........x.....', S: '........x.......', H: 'o.o.o.o.o.o.o.o.' }, r: { K: 'x.....x...x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, p: { K: 'x...............', R: 'x...x...x...x...' } },
      baixo: { i: 'R---------------', v: 'R-------5-------', r: 'R-------R---5---', p: 'R---------------' },
      acordes: { tipo: 'arpejo', i: 'x.x.x.x.x.x.x.x.', v: 'x.x.x.x.x.x.x.x.', r: 'x-x-x-x-x-x-x-x-', p: 'x.x.x.x.x.x.x.x.' },
      mel: { dens: 0.6, sinc: 0.2, longa: 0.5 } },
    samba: { nome: 'Samba', bpm: [88, 104], menor: 0.25, kit: 'percussao', swing16: 0.12, inst: { acordes: 'violao', melodia: 'flauta', baixo: 'baixo', pad: null },
      prog: { maior: { v: ['I VI7 ii7 V7', 'I I7 IV iv', 'ii7 V7 I I'], r: ['IV V7 I VI7', 'ii7 V7 I I', 'I VI7 ii7 V7'], p: ['iii7 VI7 ii7 V7'] },
        menor: { v: ['i iv7 V7 i', 'i i7 iv7 V7'], r: ['iv7 VII7 III VI', 'ii7b5 V7 i i'], p: ['VI7 ii7b5 V7 i'] } },
      bat: { i: { U: 'o...X...o...X...', Z: 'xgxgxgxgxgxgxgxg' }, v: { U: 'o...X...o...X...', N: 'Xgogxgogxgogxgog', M: 'x.xx.x.x.xx.x.x.', Z: 'xgxgxgxgxgxgxgxg' }, r: { U: 'o...X...o...X...', N: 'Xgogxgogxgogxgog', M: 'x.xx.x.x.xx.x.x.', A: 'x.x..x.x.x..x.x.', S: '..x...x...x.x.x.', Z: 'xgxgxgxgxgxgxgxg' }, p: { U: 'o...X...o...X...', N: 'Xgogxgogxgogxgog', Z: 'xgxgxgxgxgxgxgxg' } },
      virada: { U: 'x.......x.......', S: 'x.xxx.xxx.xxxxxx', M: 'x..x..x..x..x...' },
      baixo: { i: 'R-.5R-.5R-.5R-.a', v: 'R-.5R-.5R-.5R-.a', r: 'R-.5R-.5R-.5R-.a', p: 'R-.5R-.5R-.5R-.a' },
      acordes: { tipo: 'batida', i: 'D.Du.uD.D.Du.uD.', v: 'D.Du.uD.D.Du.uD.', r: 'D.DU.UD.D.DU.UDu', p: 'D.Du.uD.D.Du.uD.' },
      mel: { dens: 1.1, sinc: 0.45, longa: 0.25 } },
    bossa: { nome: 'Bossa nova', bpm: [120, 138], menor: 0.3, kit: 'acustica', inst: { acordes: 'violao', melodia: 'flauta', baixo: 'baixo', pad: null },
      prog: { maior: { v: ['Imaj7 VI7 ii7 V7', 'Imaj7 Imaj7 ii7 V7', 'ii7 V7 Imaj7 VI7'], r: ['IVmaj7 iv7 iii7 VI7', 'ii7 V7 Imaj7 Imaj7'], p: ['iii7 VI7 ii7 V7'] },
        menor: { v: ['i7 iv7 VII7 IIImaj7', 'ii7b5 V7 i7 i7'], r: ['iv7 VII7 IIImaj7 VImaj7', 'ii7b5 V7 i7 i7'], p: ['VImaj7 ii7b5 V7 i7'] } },
      bat: { i: { X: 'x..x..x...x..x..', H: 'o.o.o.o.o.o.o.o.' }, v: { K: 'x.....x.x.....x.', X: 'x..x..x...x..x..', H: 'o.o.o.o.o.o.o.o.' }, r: { K: 'x.....x.x.....x.', X: 'x..x..x..x..x...', H: 'o.o.o.o.o.o.o.o.' }, p: { K: 'x.......x.......', H: 'o.o.o.o.o.o.o.o.' } },
      virada: { K: 'x.......x.......', X: 'x..x..x.x.x.x.x.', H: 'o.o.o.o.o.o.o.o.' },
      baixo: { i: 'R-----5-R-----5-', v: 'R-----5-R-----5-', r: 'R-----5-R-----5-', p: 'R-----5-R-----5-' },
      acordes: { tipo: 'bloco', i: 'x..x..x...x..x..', v: 'x.x..x.x.x..x.x.', r: 'x.x..x.x.x..x.x.', p: 'x..x..x...x..x..' },
      mel: { dens: 0.9, sinc: 0.5, longa: 0.3 } },
    forro: { nome: 'Forró', bpm: [100, 128], menor: 0.25, kit: 'percussao', inst: { acordes: 'sanfona', melodia: 'flauta', baixo: 'baixo', pad: null }, escala: 'mixo',
      prog: { maior: { v: ['I I IV V7', 'I7 bVII I7 bVII', 'I IV I V7'], r: ['IV I V7 I', 'IV V7 I I', 'I7 IV I7 V7'], p: ['vi IV V7 V7'] },
        menor: { v: ['i iv i v', 'i VII i VII'], r: ['iv VII i i', 'VI VII i i'], p: ['VI VII i i'] } },
      bat: { i: { W: 'X..x....X..x....', V: 'xgxoxgxoxgxoxgxo' }, v: { W: 'X..x....X..x....', S: 'g.....x.g.....x.', V: 'xgxoxgxoxgxoxgxo', Z: 'xgxgxgxgxgxgxgxg' }, r: { W: 'X..x..x.X..x..x.', S: 'g.....x.g.....x.', V: 'xgxoxgxoxgxoxgxo', Z: 'xgxgxgxgxgxgxgxg', N: 'x...x...x...x...' }, p: { W: 'X.......X.......', V: 'xgxoxgxoxgxoxgxo' } },
      virada: { W: 'x..x..x.x.x.xxxx', V: 'xgxoxgxoxgxoxgxo' },
      baixo: { i: 'R..5..R.R..5..R.', v: 'R..5..R.R..5..R.', r: 'R..5..R.R..5..8.', p: 'R..5..R.R..5..R.' },
      acordes: { tipo: 'bloco', i: 'x-------x-------', v: 'x..x..x.x-..x-..', r: 'x..x..x.x..x..x.', p: 'x-------x-------' },
      mel: { dens: 1.0, sinc: 0.35, longa: 0.3 } },
    sertanejo: { nome: 'Sertanejo', bpm: [80, 100], menor: 0.2, kit: 'acustica', inst: { acordes: 'violao', melodia: 'sanfona', baixo: 'baixo', pad: null },
      prog: { maior: { v: ['I V vi IV', 'I IV I V', 'I iii IV V'], r: ['IV V I vi', 'IV I V V', 'vi IV I V'], p: ['vi IV I V'] },
        menor: { v: ['i VII VI VII'], r: ['VI VII i i'], p: ['iv VI VII VII'] } },
      bat: { i: { K: 'x.......x.......', H: 'x.x.x.x.x.x.x.x.' }, v: { K: 'x.......x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, r: { K: 'x.....x.x.......', S: '....x.......x...', H: 'x.xox.xox.xox.xo' }, p: { K: 'x.......x.......', S: '............x...', H: 'x.x.x.x.x.x.x.x.' } },
      baixo: { i: 'R-------5-------', v: 'R-------5-------', r: 'R---5---R---5---', p: 'R-------5-------' },
      acordes: { tipo: 'batida', i: 'D-------D-------', v: 'D-D-.UDUD-D-.UDU', r: 'D-DUDUDUD-DUDUDU', p: 'D-D-.UDUD-D-.UDU' },
      mel: { dens: 0.85, sinc: 0.25, longa: 0.4 } },
    reggae: { nome: 'Reggae', bpm: [68, 84], menor: 0.35, kit: 'acustica', swing8: 0.25, inst: { acordes: 'guitarra', melodia: 'synth', baixo: 'baixo', pad: 'orgao' },
      prog: { maior: { v: ['I IV I V', 'I vi IV V', 'I IV V IV'], r: ['IV I V I', 'vi IV I V'], p: ['ii V I I'] },
        menor: { v: ['i iv i v', 'i VII VI VII'], r: ['iv i VII i'], p: ['VI VII i i'] } },
      bat: { i: { H: 'x.x.x.x.x.x.x.x.', X: '........x.......' }, v: { K: '........x.......', X: '........x.......', H: 'x.x.x.x.x.x.x.x.' }, r: { K: '........x.......', X: '........x.......', H: 'x.xox.xox.xox.xo', O: '..............x.' }, p: { K: '........x.......', H: 'x.x.x.x.x.x.x.x.' } },
      baixo: { i: 'R---.-R-5---.-8-', v: 'R---.-R-5---.-8-', r: 'R-.-R-5-8---5-3-', p: 'R---.-R-5---.-8-' },
      acordes: { tipo: 'bloco', curto: true, i: '....x.......x...', v: '....x.......x...', r: '....x.......x...', p: '....x.......x...' },
      mel: { dens: 0.7, sinc: 0.4, longa: 0.35 } },
    funk: { nome: 'Funk e soul', bpm: [96, 112], menor: 0.55, kit: 'acustica', swing16: 0.1, inst: { acordes: 'guitarra', melodia: 'synth', baixo: 'baixo', pad: 'epiano' },
      prog: { maior: { v: ['I7 I7 IV7 IV7', 'I7 IV7 I7 IV7'], r: ['IV7 IV7 I7 I7', 'ii7 V7 I7 I7'], p: ['ii7 V7 ii7 V7'] },
        menor: { v: ['i7 i7 iv7 iv7', 'i7 iv7 i7 VII7'], r: ['VI7 VII7 i7 i7', 'iv7 VII7 i7 i7'], p: ['iv7 v7 iv7 v7'] } },
      bat: { i: { H: 'xoxoxoxoxoxoxoxo', K: 'x.....x.........' }, v: { K: 'x.....x...x..x..', S: '....x..g.g..x..g', H: 'xoxoxoxoxoxoxoxo' }, r: { K: 'x.....x...x..x..', S: '....x..g.g..x..g', H: 'xoxoxoxoxoxoxoxo', O: '..............x.' }, p: { K: 'x.......x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' } },
      baixo: { i: 'R...............', v: 'R..R..8.R..5.8R.', r: 'R.R.8..RR..58.R.', p: 'R-..R-..5-..5-..' },
      acordes: { tipo: 'bloco', curto: true, i: 'x...............', v: '..x...x...x..x.x', r: '..x.x.x...x.xx.x', p: '..x...x...x...x.' },
      mel: { dens: 1.0, sinc: 0.5, longa: 0.2 } },
    blues: { nome: 'Blues', bpm: [70, 96], menor: 0.2, kit: 'acustica', swing8: 1, doze: true, escala: 'blues', inst: { acordes: 'piano', melodia: 'guitarra', baixo: 'baixo', pad: null },
      prog: { maior: { v: ['I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'], r: ['I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'], p: ['IV7 IV7 I7 I7 V7 IV7 I7 V7'] },
        menor: { v: ['i7 iv7 i7 i7 iv7 iv7 i7 i7 VI7 V7 i7 V7'], r: ['i7 iv7 i7 i7 iv7 iv7 i7 i7 VI7 V7 i7 V7'], p: ['iv7 iv7 i7 i7 VI7 V7 i7 V7'] } },
      bat: { i: { H: 'x.x.x.x.x.x.x.x.' }, v: { K: 'x.......x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, r: { K: 'x.......x.......', S: '....x.......x...', R: 'x.x.x.x.x.x.x.x.' }, p: { K: 'x.......x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' } },
      baixo: { i: 'R-3-5-6-8-6-5-3-', v: 'R-3-5-6-8-6-5-3-', r: 'R-3-5-6-8-6-5-3-', p: 'R-3-5-6-8-6-5-3-' },
      acordes: { tipo: 'bloco', curto: true, i: 'x.x.x.x.x.x.x.x.', v: 'x.x.x.x.x.x.x.x.', r: 'x.x.x.x.x.x.x.x.', p: 'x.x.x.x.x.x.x.x.' },
      mel: { dens: 0.8, sinc: 0.35, longa: 0.35 } },
    lofi: { nome: 'Lo-fi', bpm: [70, 88], menor: 0.4, kit: 'eletronica', swing16: 0.35, inst: { acordes: 'epiano', melodia: 'sinos', baixo: 'baixo', pad: null },
      prog: { maior: { v: ['IVmaj7 iii7 ii7 Imaj7', 'ii7 V7 Imaj7 vi7', 'Imaj7 vi7 ii7 V7'], r: ['IVmaj7 V7 iii7 vi7', 'ii7 iii7 IVmaj7 V7'], p: ['vi7 ii7 V7 Imaj7'] },
        menor: { v: ['i7 iv7 VII7 IIImaj7', 'i7 VImaj7 iv7 v7'], r: ['VImaj7 VII7 i7 i7', 'iv7 v7 VImaj7 VII7'], p: ['iv7 VII7 IIImaj7 VImaj7'] } },
      bat: { i: { H: 'o.o.o.o.o.o.o.o.' }, v: { K: 'x......x..x.....', S: '....x.......x...', H: 'o.o.o.o.o.o.o.o.' }, r: { K: 'x......x..x.....', S: '....x.......x..g', H: 'x.o.x.o.x.o.x.o.' }, p: { K: 'x.........x.....', H: 'o.o.o.o.o.o.o.o.' } },
      baixo: { i: 'R---------------', v: 'R-------..R-5---', r: 'R---..R-R---5-a-', p: 'R-------..R-5---' },
      acordes: { tipo: 'bloco', i: 'x-------.x------', v: 'x-------.x------', r: 'x---..x-x---..x-', p: 'x-------.x------' },
      mel: { dens: 0.55, sinc: 0.4, longa: 0.45 } },
    eletronica: { nome: 'Eletrônica', bpm: [118, 126], menor: 0.65, kit: 'eletronica', inst: { acordes: 'piano', melodia: 'synth', baixo: 'baixosynth', pad: 'pad' },
      prog: { maior: { v: ['vi IV I V', 'I V vi IV'], r: ['IV V vi vi', 'vi IV I V'], p: ['IV IV V V'] },
        menor: { v: ['i VI III VII', 'i i VI VII', 'i iv VI V'], r: ['VI VII i i', 'VI III VII i'], p: ['iv iv VI VII'] } },
      bat: { i: { K: 'x...x...x...x...', H: 'o.o.o.o.o.o.o.o.' }, v: { K: 'x...x...x...x...', P: '....x.......x...', O: '..x...x...x...x.', H: 'ogogogogogogogog' }, r: { K: 'x...x...x...x...', P: '....x.......x...', O: '..x...x...x...x.', H: 'xoxoxoxoxoxoxoxo' }, p: { H: 'o.o.o.o.o.o.o.o.', P: '............x...' } },
      virada: { K: 'x...x...x...x...', S: '....x.x.xxxxxxxx' },
      baixo: { i: '..R...R...R...R.', v: '..R...R...R...R.', r: '..R-..R-..R-..8-', p: 'R---------------' },
      acordes: { tipo: 'bloco', curto: true, i: 'x..x..x...x..x..', v: 'x..x..x...x..x..', r: 'x..x..x...x..x..', p: 'x---------------' },
      mel: { dens: 0.9, sinc: 0.4, longa: 0.25 } }
  };
  var VIRADA = { K: 'x.......x.......', S: '....x...xx......', T1: '..........x.x...', T2: '............x.x.', T3: '..............xx' };
  var TONS = { maior: ['C', 'G', 'D', 'A', 'E', 'F', 'Bb'], menor: ['Am', 'Em', 'Dm', 'Bm', 'Gm', 'Cm', 'F#m'] };
  var REGISTRO = { synth: [62, 86], flauta: [67, 91], sanfona: [60, 84], guitarra: [55, 79], drive: [55, 79], sinos: [72, 96], piano: [60, 84], epiano: [60, 84], violao: [55, 79], orgao: [60, 84], cordas: [60, 84], pad: [60, 84], baixo: [36, 55], baixosynth: [36, 55] };

  function rng(seed) { return S.aleat(seed); }
  function hashTxt(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function escolhe(r, l) { return l[Math.floor(r() * l.length) % l.length]; }
  function entre(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }

  // ---------- harmonia ----------
  /** 'ii7' no tom de C maior => 'Dm7'. Em tom menor os graus contam da escala menor natural (III = bIII). */
  function grau(tok, tonica, modo, bemol) {
    var m = /^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(tok); if (!m) return tok;
    var ref = modo === 'menor' ? ESCALAS.menor : ESCALAS.maior, semis = ref[ROM[m[2].toUpperCase()]] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0);
    var menor = m[2] !== m[2].toUpperCase(), suf = m[3] || '', s;
    if (suf === '7b5') s = 'm7(b5)';
    else if (suf === 'dim') s = 'dim';
    else if (suf === 'maj7') s = menor ? 'm7M' : '7M';
    else if (suf === '7') s = menor ? 'm7' : '7';
    else if (suf === '9') s = menor ? 'm7(9)' : '7(9)';
    else if (suf === '6') s = menor ? 'm6' : '6';
    else if (suf === 'sus4') s = 'sus4';
    else s = menor ? 'm' : '';
    return A.nome(tonica + semis, m[1] === 'b' ? true : m[1] === '#' ? false : bemol) + s;
  }
  function tomInfo(tom) { var t = A.tom(tom) || { pc: 0, menor: false }; return { pc: t.pc, modo: t.menor ? 'menor' : 'maior', bemol: A.tomBemol(t.pc, t.menor) }; }
  /** Progressão (texto com graus, um por compasso; "ii7,V7" = dois no mesmo compasso) em acordes, repetida até encher. */
  function progressao(txt, n, k) {
    var barras = txt.trim().split(/\s+/), out = [], i;
    for (i = 0; i < n; i++) out.push(barras[i % barras.length].split(',').map(function (g) { return grau(g, k.pc, k.modo, k.bemol); }));
    return out;
  }
  function acordeEm(sec, b) {                     // b: tempo dentro da seção (em tempos de semínima)
    var bar = Math.min(sec.acordes.length - 1, Math.max(0, Math.floor(b / 4))), l = sec.acordes[bar] || ['C'];
    return l.length > 1 ? l[Math.min(l.length - 1, Math.floor((b - bar * 4) / (4 / l.length)))] : l[0];
  }
  function pcs(nome) { var n = A.notas(nome); return n ? n.notas.map(function (x) { return x.pc; }) : [0, 4, 7]; }
  function raizPc(nome) { var n = A.notas(nome); return n ? (n.baixo != null ? n.baixo : n.raiz) : 0; }
  function perto(pc, alvo, lo, hi) {               // a nota de classe pc mais perto de alvo, dentro de [lo, hi]
    var m = alvo + ((pc - alvo) % 12 + 18) % 12 - 6;
    while (m < lo) m += 12; while (m > hi) m -= 12;
    return m;
  }

  // ---------- estrutura ----------
  function estrutura(tamanho, E) {
    if (E.doze) return tamanho === 'curta' ? [['i', 4], ['v', 12], ['f', 2]] : tamanho === 'longa' ? [['i', 4], ['v', 12], ['r', 12], ['p', 8], ['r', 12], ['f', 2]] : [['i', 4], ['v', 12], ['r', 12], ['f', 2]];
    if (tamanho === 'curta') return [['i', 4], ['v', 8], ['r', 8], ['f', 2]];
    if (tamanho === 'longa') return [['i', 4], ['v', 8], ['r', 8], ['v', 8], ['r', 8], ['p', 8], ['r', 8], ['f', 4]];
    return [['i', 4], ['v', 8], ['r', 8], ['v', 8], ['r', 8], ['f', 4]];
  }

  /** Cria a música. op: {estilo, clima, tom, bpm, tamanho, semente, partes: {bateria, baixo, acordes, pad, melodia}, secoes (da IA), titulo}. */
  function gera(op) {
    op = op || {};
    var semente = op.semente || (Math.floor(Math.random() * 4294967295) >>> 0) || 7, r = rng(semente), id = ESTILOS[op.estilo] ? op.estilo : 'pop', E = ESTILOS[id];
    var modo = op.tom ? tomInfo(op.tom).modo : op.clima === 'triste' ? 'menor' : op.clima === 'alegre' ? 'maior' : (r() < E.menor ? 'menor' : 'maior');
    var tom = op.tom && A.tom(op.tom) ? op.tom : escolhe(r, TONS[modo]), k = tomInfo(tom);
    var lo = E.bpm[0], hi = E.bpm[1], bpm = op.bpm ? Math.max(40, Math.min(220, Math.round(op.bpm))) : op.clima === 'calmo' || op.clima === 'triste' ? entre(r, lo, Math.round((lo + hi) / 2)) : op.clima === 'animado' ? entre(r, Math.round((lo + hi) / 2), hi) : entre(r, lo, hi);
    var progs = {}, secoes = [], ini = 0;
    function prog(tipo) {
      if (!progs[tipo]) { var P = E.prog[k.modo] || E.prog.maior, l = P[tipo === 'i' || tipo === 'f' ? 'v' : tipo] || P.v; progs[tipo] = escolhe(r, l); }
      return progs[tipo];
    }
    var lista = op.secoes && op.secoes.length ? op.secoes : estrutura(op.tamanho, E).map(function (x) { return { tipo: x[0], compassos: x[1] }; });
    lista.forEach(function (s) {
      var n = Math.max(1, Math.min(16, s.compassos || (s.acordes && s.acordes.length) || 4)), ac;
      if (s.acordes && s.acordes.length) ac = s.acordes.slice(0, n).map(function (b) { return Array.isArray(b) ? b : [b]; });
      else if (s.tipo === 'f') ac = progressao(E.doze ? 'I7' : k.modo === 'menor' ? 'i' : 'I', n, k);
      else ac = progressao(prog(s.tipo), n, k);
      while (ac.length < n) ac.push(ac[ac.length - 1]);
      secoes.push({ tipo: s.tipo, nome: s.nome || NOME_SECAO[s.tipo] || 'Parte', ini: ini, compassos: n, acordes: ac, letra: s.letra || null });
      ini += n;
    });
    var proj = { estilo: id, tom: tom, modo: k.modo, bpm: bpm, compasso: 4, semente: semente, swing8: E.swing8 || 0, swing16: E.swing16 || 0, secoes: secoes, titulo: op.titulo || '', faixas: [] };
    var partes = op.partes || { bateria: true, baixo: true, acordes: true, pad: true, melodia: true };
    if (partes.bateria !== false) proj.faixas.push(faixa(proj, 'bateria', { kit: E.kit }, semente + 11));
    if (partes.baixo !== false) proj.faixas.push(faixa(proj, 'baixo', { inst: E.inst.baixo }, semente + 23));
    if (partes.acordes !== false) proj.faixas.push(faixa(proj, 'acordes', { inst: typeof partes.acordes === 'string' ? partes.acordes : E.inst.acordes }, semente + 37));
    if (partes.pad !== false && E.inst.pad) proj.faixas.push(faixa(proj, 'pad', { inst: E.inst.pad }, semente + 41));
    if (partes.melodia !== false) proj.faixas.push(faixa(proj, 'melodia', { inst: typeof partes.melodia === 'string' ? partes.melodia : E.inst.melodia }, semente + 53));
    return proj;
  }

  /** Uma faixa nova (ou de novo) para um papel: bateria, baixo, acordes, pad ou melodia. Um clipe por seção. */
  function faixa(proj, papel, o, semente) {
    var E = ESTILOS[proj.estilo] || ESTILOS.pop, f = { papel: papel, semente: semente >>> 0, clipes: [] };
    if (papel === 'bateria') f.kit = o.kit || E.kit; else f.inst = o.inst || E.inst[papel] || 'piano';
    var cache = {};
    proj.secoes.forEach(function (sec, i) {
      var chave = sec.tipo + ':' + sec.compassos + ':' + JSON.stringify(sec.acordes) + (papel === 'bateria' ? ':' + !!proj.secoes[i + 1] + ':' + (i > 1) : '');
      var r = rng((f.semente ^ hashTxt(chave)) >>> 0), notas;
      if (cache[chave]) notas = cache[chave];          // seções iguais tocam igual (o refrão volta igual)
      else {
        if (papel === 'bateria') notas = bateria(proj, sec, r, E, f.kit, i);
        else if (papel === 'baixo') notas = baixo(proj, sec, r, E, f.inst);
        else if (papel === 'acordes') notas = comp(proj, sec, r, E, f.inst);
        else if (papel === 'pad') notas = pad(proj, sec, r, E, f.inst);
        else notas = melodia(proj, sec, r, E, f.inst);
        cache[chave] = notas;
      }
      if (notas.length) f.clipes.push({ ini: sec.ini * 4, dur: sec.compassos * 4, secao: i, notas: notas.map(function (n) { return { t: n.t, d: n.d, n: n.n, v: n.v }; }) });
    });
    return f;
  }
  function balanco(proj, passo) {                  // atraso do "balanço" para cada posição de semicolcheia
    var s8 = proj.swing8 || 0, s16 = proj.swing16 || 0;
    if (passo % 4 === 2 && s8) return s8 / 6;
    if (passo % 2 === 1 && s16) return s16 / 12;
    return 0;
  }
  function vel(ch) { return { X: 1, x: 0.8, D: 0.85, U: 0.65, o: 0.55, d: 0.55, u: 0.45, g: 0.3 }[ch] || 0.75; }

  // ---------- bateria ----------
  function bateria(proj, sec, r, E, kit, idx) {
    var notas = [], b, ultima = idx === proj.secoes.length - 1, temProx = !!proj.secoes[idx + 1];
    var base = E.bat[sec.tipo === 'f' ? 'v' : sec.tipo];
    if (sec.tipo === 'i' && !('i' in E.bat)) base = E.bat.v;
    if (base === null || base === undefined) { if (sec.tipo === 'i' || sec.tipo === 'p') return []; base = E.bat.v; }
    for (b = 0; b < sec.compassos; b++) {
      var pad = base, pecas;
      if (sec.tipo === 'f') { if (b > 0) break; pad = { K: 'X...............', C: 'X...............', U: 'X...............', W: 'X...............' }; }
      else if (temProx && !ultima && b === sec.compassos - 1 && sec.compassos >= 2) pad = E.virada || VIRADA;
      pecas = Object.keys(pad);
      if (sec.tipo !== 'i' && sec.tipo !== 'f' && b === 0 && (sec.tipo === 'r' || sec.tipo === 'p' || idx > 1) && S.KITS[kit].pecas.indexOf('C') >= 0) notas.push({ t: b * 4, d: 0.25, n: S.GM.C, v: 0.85 });
      pecas.forEach(function (p) {
        var s = pad[p];
        for (var i = 0; i < 16; i++) if (s[i] && s[i] !== '.' && s[i] !== '-') {
          if (p === 'H' && i === 0 && b === 0 && notas.some(function (n) { return n.t === b * 4 && n.n === S.GM.C; })) continue;
          notas.push({ t: b * 4 + i / 4 + balanco(proj, i), d: 0.25, n: S.GM[p], v: Math.min(1, vel(s[i]) * (0.92 + r() * 0.12)) });
        }
      });
    }
    return notas;
  }
  // ---------- baixo ----------
  function baixo(proj, sec, r, E, inst) {
    var reg = REGISTRO[inst] || [28, 52], notas = [], ant = 40, pad = E.baixo[sec.tipo] || E.baixo.v, b, i;
    if (sec.tipo === 'f') pad = 'R---------------';
    for (b = 0; b < sec.compassos; b++) {
      for (i = 0; i < 16; i++) {
        var ch = pad[i]; if (!ch || ch === '.' || ch === '-') continue;
        var dur = 1; while (pad[i + dur] === '-') dur++;
        var t = b * 4 + i / 4, nome = acordeEm(sec, t), rz = raizPc(nome), ns = A.notas(nome), m, alvo;
        var raiz = perto(rz, ant, 28, 50);
        if (ch === 'R') m = raiz;
        else if (ch === '5') m = raiz + 7 > 52 ? raiz - 5 : raiz + 7;
        else if (ch === '8') m = raiz + 12 <= 55 ? raiz + 12 : raiz;
        else if (ch === '3' || ch === '7' || ch === '6') {
          var g = ch === '3' ? /^3/ : ch === '7' ? /^7/ : /^6/, x = ns && ns.notas.filter(function (q) { return g.test(q.grau); })[0];
          m = x ? perto(x.pc, raiz + (ch === '3' ? 4 : ch === '7' ? 10 : 9), raiz, raiz + 12) : raiz + (ch === '3' ? 4 : ch === '7' ? 10 : 9);
        } else if (ch === 'a') {
          var prox = acordeEm(sec, Math.min(sec.compassos * 4 - 0.01, (b + 1) * 4)), alvoP = perto(raizPc(prox), raiz, 28, 50);
          m = alvoP + (alvoP > raiz ? -1 : 1);
        } else m = raiz;
        while (m < reg[0] - 8) m += 12; while (m > reg[1]) m -= 12;
        ant = ch === 'R' ? m : ant;
        alvo = Math.min(1, (i % 4 === 0 ? 0.88 : 0.72) * (0.94 + r() * 0.1));
        notas.push({ t: t + balanco(proj, i), d: dur / 4 * 0.9, n: m, v: alvo });
      }
    }
    return notas;
  }
  // ---------- acordes ----------
  var CORDAS = [40, 45, 50, 55, 59, 64];
  function voz(nome, inst, ant) {
    var ns = pcs(nome);
    if (inst === 'violao' || inst === 'guitarra') {
      var v = A.violao(nome);
      if (v && v.casas) { var out = []; v.casas.forEach(function (c, i) { if (c >= 0) out.push(CORDAS[i] + c); }); if (out.length >= 3) return out; }
    }
    if (inst === 'drive') { var rz = perto(raizPc(nome), 45, 40, 52); return [rz, rz + 7, rz + 12]; }
    var reg = REGISTRO[inst] || [55, 76], lo = inst === 'pad' || inst === 'cordas' ? 55 : reg[0] - 8, hi = lo + 22;
    if (ns.length > 4) ns = ns.filter(function (p, i) { return i !== 2; });
    var melhor = null, custo = 1e9, k;
    for (k = 0; k < ns.length; k++) {
      var rot = ns.slice(k).concat(ns.slice(0, k)), notas = [], m = lo - 1;
      rot.forEach(function (p) { var x = m + 1 + ((p - (m + 1)) % 12 + 12) % 12; notas.push(x); m = x; });
      for (var sobe = 0; sobe < 2; sobe++) {
        var cand = notas.map(function (x) { return x + sobe * 12; });
        if (cand[cand.length - 1] > hi + 6) continue;
        var c = ant ? Math.abs(cand.reduce(function (a, b) { return a + b; }, 0) / cand.length - ant.reduce(function (a, b) { return a + b; }, 0) / ant.length) : Math.abs(cand[0] - (lo + 6));
        if (c < custo) { custo = c; melhor = cand; }
      }
    }
    return melhor || [60, 64, 67];
  }
  function comp(proj, sec, r, E, inst) {
    var notas = [], P = E.acordes, pad = P[sec.tipo] || P.v, tipo = P.tipo, ant = null, b, i, k, arp = 0, seg = 60 / proj.bpm;
    if (sec.tipo === 'f') { pad = 'X---------------'; tipo = tipo === 'potencia' ? 'potencia' : 'bloco'; }
    for (b = 0; b < sec.compassos; b++) {
      for (i = 0; i < 16; i++) {
        var ch = pad[i]; if (!ch || ch === '.' || ch === '-') continue;
        var dur = 1; while (pad[i + dur] === '-') dur++;
        var t = b * 4 + i / 4 + balanco(proj, i), nome = acordeEm(sec, b * 4 + i / 4), vs = voz(nome, inst, ant), v = Math.min(1, vel(ch) * (0.93 + r() * 0.1)), d = P.curto ? Math.min(dur / 4, 0.22) : dur / 4 * 0.95;
        ant = vs;
        if (tipo === 'arpejo') {
          var ord = vs.slice().sort(function (a, c) { return a - c; }), seq = ord.concat(ord.slice(1, -1).reverse());
          notas.push({ t: t, d: Math.max(d, 0.5), n: seq[arp++ % seq.length], v: v * 0.85 });
        } else if (tipo === 'batida' || tipo === 'potencia') {
          var desce = ch === 'D' || ch === 'd' || ch === 'X' || ch === 'x', cordas = desce ? vs.slice() : vs.slice(-4).reverse(), passo = 0.012 / seg;
          if (!desce) cordas.sort(function (a, c) { return c - a; });
          for (k = 0; k < cordas.length; k++) notas.push({ t: t + k * passo, d: Math.max(0.1, d - k * passo), n: cordas[k], v: v * (desce ? 1 - k * 0.03 : 0.85) });
        } else for (k = 0; k < vs.length; k++) notas.push({ t: t, d: d, n: vs[k], v: v * 0.8 });
      }
    }
    return notas;
  }
  function pad(proj, sec, r, E, inst) {
    var notas = [], ant = null, b, leve = sec.tipo === 'v' || sec.tipo === 'i';
    if (leve && proj.estilo !== 'balada' && proj.estilo !== 'lofi' && proj.estilo !== 'eletronica') return [];
    for (b = 0; b < sec.compassos; b++) {
      var l = sec.acordes[b] || sec.acordes[sec.acordes.length - 1];
      l.forEach(function (nome, j) {
        var vs = voz(nome, inst, ant); ant = vs;
        var t = b * 4 + j * 4 / l.length, d = 4 / l.length * (sec.tipo === 'f' && b === sec.compassos - 1 ? 1 : 0.98);
        vs.forEach(function (n) { notas.push({ t: t, d: d, n: n, v: leve ? 0.35 : 0.5 }); });
      });
    }
    return notas;
  }
  // ---------- melodia ----------
  var CELULAS = [                                  // ritmos de um tempo (em semicolcheias): [início, duração]
    { r: [[0, 4]], p: 1.2 }, { r: [[0, 2], [2, 2]], p: 1.4 }, { r: [[2, 2]], p: 0.7, sinc: 1 }, { r: [[0, 3], [3, 1]], p: 0.6 },
    { r: [[0, 1], [1, 1], [2, 2]], p: 0.5 }, { r: [[0, 2], [2, 1], [3, 1]], p: 0.5 }, { r: [[0, 1], [1, 2], [3, 1]], p: 0.4, sinc: 1 }, { r: [[0, 8]], p: 0.6, dois: 1 }, { r: [[0, 2], [2, 6]], p: 0.5, sinc: 1, dois: 1 }
  ];
  function ritmo(r, M, compassos) {               // ritmo de "compassos" compassos, com nota longa no fim da frase
    var out = [], tempos = compassos * 4, b = 0;
    while (b < tempos) {
      if (b >= tempos - 2) { if (r() < 0.75) out.push([b * 4, (tempos - b) * 4 - (r() < 0.4 ? 2 : 0)]); break; }
      if (r() < 0.12 / M.dens) { b++; continue; }
      var soma = 0, cs = CELULAS.filter(function (c) { return !c.dois || b < tempos - 3; }).map(function (c) {
        var p = c.p * (c.sinc ? 0.4 + M.sinc * 2 : 1) * (c.r.length >= 3 ? M.dens : c.r.length === 1 && !c.sinc ? M.longa * 2 + 0.4 : 1); soma += p; return [c, p];
      }), x = r() * soma, c = cs[0][0];
      for (var i = 0; i < cs.length; i++) { x -= cs[i][1]; if (x <= 0) { c = cs[i][0]; break; } }
      c.r.forEach(function (q) { out.push([b * 4 + q[0], q[1]]); });
      b += c.dois ? 2 : 1;
    }
    return out;
  }
  function melodia(proj, sec, r, E, inst) {
    if (sec.tipo === 'i' || sec.tipo === 'f') return [];
    var reg = REGISTRO[inst] || [60, 84], k = tomInfo(proj.tom), esc = (ESCALAS[E.escala === 'blues' ? 'blues' : E.escala === 'mixo' && k.modo === 'maior' ? 'mixo' : k.modo] || ESCALAS.maior).map(function (x) { return (x + k.pc) % 12; });
    var centro = Math.round((reg[0] + reg[1]) / 2) + (sec.tipo === 'r' ? 3 : sec.tipo === 'v' ? -2 : 0), notas = [], ant = perto(k.pc, centro, reg[0], reg[1]);
    var unid = sec.compassos >= 8 ? 2 : sec.compassos >= 4 ? 2 : sec.compassos, motivos = [ritmo(r, E.mel, unid), ritmo(r, E.mel, unid)], plano, u;
    var n = Math.max(1, Math.round(sec.compassos / unid));
    if (E.doze) plano = [0, -1, 0, -1, 1, -1];
    else if (n >= 4) plano = [0, 0, 1, 0]; else if (n === 3) plano = [0, 0, 1]; else plano = [0, 0];
    while (plano.length < n) plano = plano.concat(plano);
    var escNotas = []; for (var m = reg[0] - 12; m <= reg[1] + 12; m++) if (esc.indexOf(((m % 12) + 12) % 12) >= 0) escNotas.push(m);
    function passo(de, dir) { var i = escNotas.indexOf(de); if (i < 0) { i = 0; while (i < escNotas.length - 1 && escNotas[i] < de) i++; } return escNotas[Math.max(0, Math.min(escNotas.length - 1, i + dir))]; }
    for (u = 0; u < n; u++) {
      var qual = plano[u], base = u * unid * 4, fim = u === n - 1;
      if (qual < 0) { if (r() < 0.5) { var nm = acordeEm(sec, base); notas.push({ t: base + 0.5, d: 1.5, n: perto(raizPc(nm), ant, reg[0], reg[1]), v: 0.7 }); } continue; }
      var rit = motivos[qual], arco = r() < 0.5 ? 1 : -1;
      rit.forEach(function (q, j) {
        var t = base + q[0] / 4, d = q[1] / 4, nome = acordeEm(sec, t), tons = pcs(nome), forte = q[0] % 8 === 0 || d >= 1, ultima = j === rit.length - 1, m;
        var alvo = centro + arco * 3 * Math.sin(Math.PI * (j + 1) / (rit.length + 1));
        if (forte || ultima) {
          var cands = []; for (var x = reg[0]; x <= reg[1]; x++) if (tons.indexOf(((x % 12) + 12) % 12) >= 0) cands.push(x);
          if (ultima && fim) cands = cands.filter(function (x) { return ((x - k.pc) % 12 + 12) % 12 === 0; }).concat(cands.length ? [] : [ant]);
          var melhor = cands[0] || ant, cm = 1e9;
          cands.forEach(function (x) { var c = Math.abs(x - ant) * 1.0 + Math.abs(x - alvo) * 0.5 + (Math.abs(x - ant) > 7 ? 6 : 0) + r() * 2; if (c < cm) { cm = c; melhor = x; } });
          m = melhor;
        } else {
          var dir = ant < alvo - 1 ? 1 : ant > alvo + 1 ? -1 : (r() < 0.5 ? 1 : -1), s = r();
          m = s < 0.15 ? ant : s < 0.85 ? passo(ant, dir) : passo(ant, dir * 2);
        }
        m = Math.max(reg[0], Math.min(reg[1], m));
        notas.push({ t: t + balanco(proj, q[0] % 16), d: Math.max(0.12, d * (ultima ? 1 : 0.92)), n: m, v: Math.min(1, (forte ? 0.85 : 0.7) * (0.95 + r() * 0.1)) });
        ant = m;
      });
    }
    return notas;
  }

  /** Troca só uma faixa por outra versão (outra semente), mantendo seções e harmonia. */
  function regera(proj, f, semente) {
    var nova = faixa(proj, f.papel, { kit: f.kit, inst: f.inst }, semente);
    f.semente = nova.semente; f.clipes = nova.clipes;
    return f;
  }
  /** Seções a partir dos acordes lidos de uma gravação: um bloco só, com um acorde por compasso, na grade de tempo da música. */
  function secoesDoAudio(acordes, bpm, inicio, dur) {
    var comp = 240 / bpm, n = Math.max(1, Math.floor((dur - inicio) / comp)), ac = [], i;
    function em(t) { for (var j = 0; j < acordes.length; j++) if (acordes[j].t <= t && acordes[j].f > t) return acordes[j].a; return acordes.length ? acordes[acordes.length - 1].a : 'C'; }
    for (i = 0; i < n; i++) { var t = inicio + i * comp, a = em(t + 0.05), b = em(t + comp / 2 + 0.05); ac.push(a && b && a !== b ? [a, b] : [a || b || 'C']); }
    return [{ tipo: 'v', nome: 'Música', ini: 0, compassos: n, acordes: ac }];
  }

  // ---------- cantarolar: áudio para notas ----------
  /** mono: Float32Array; Detector: o detector do afinador. op: {bpm, grade (em tempos, 0.25 = semicolcheia), tom}. Devolve [{t, d, n, v}] em tempos. */
  function notasDoCanto(mono, taxa, Detector, op) {
    op = op || {};
    var W = 2048, salto = 256, det = new Detector(taxa, W), fr = [], i, j;
    for (i = 0; i + W <= mono.length; i += salto) {
      var x = det.detectar(mono.subarray(i, i + W), 65, 1100), ok = x.freq > 0 && x.clareza > 0.82 && x.rms > 0.012;
      fr.push({ t: (i + W / 2) / taxa, m: ok ? 69 + 12 * Math.log(x.freq / 440) / Math.LN2 : NaN });
    }
    for (i = 2; i < fr.length - 2; i++) {          // mediana de 5 para tirar saltos de oitava isolados
      var viz = [fr[i - 2].m, fr[i - 1].m, fr[i].m, fr[i + 1].m, fr[i + 2].m].filter(function (v) { return !isNaN(v); }).sort(function (a, b) { return a - b; });
      fr[i].f = viz.length >= 3 ? viz[viz.length >> 1] : fr[i].m;
    }
    var notas = [], atual = null, buraco = 0, dt = salto / taxa;
    function fecha() {
      if (atual && atual.ms.length * dt >= 0.09) { var o = atual.ms.slice().sort(function (a, b) { return a - b; }); notas.push({ t0: atual.t0, t1: atual.t1 + dt, m: Math.round(o[o.length >> 1]) }); }
      atual = null;
    }
    for (i = 0; i < fr.length; i++) {
      var m = fr[i].f != null ? fr[i].f : fr[i].m;
      if (isNaN(m)) { if (++buraco > 3) fecha(); continue; }
      buraco = 0;
      if (atual && Math.abs(m - atual.ref) < 0.8) { atual.ms.push(m); atual.t1 = fr[i].t; if (atual.ms.length <= 6) atual.ref = (atual.ref * (atual.ms.length - 1) + m) / atual.ms.length; }
      else { fecha(); atual = { t0: fr[i].t - W / 2 / taxa + dt, t1: fr[i].t, ms: [m], ref: m }; }
    }
    fecha();
    var bpm = op.bpm || 100, g = op.grade || 0.25, seg = 60 / bpm, esc = null;
    if (op.tom) { var k = tomInfo(op.tom); esc = (ESCALAS[k.modo]).map(function (x) { return (x + k.pc) % 12; }); }
    var out = [];
    notas.forEach(function (q) {
      var t = Math.round(q.t0 / seg / g) * g, f = Math.max(t + g, Math.round(q.t1 / seg / g) * g), m = q.m;
      if (esc && esc.indexOf(((m % 12) + 12) % 12) < 0) m += esc.indexOf(((m + 1) % 12 + 12) % 12) >= 0 ? 1 : -1;
      if (out.length && out[out.length - 1].t + out[out.length - 1].d > t) { out[out.length - 1].d = Math.max(g, t - out[out.length - 1].t); if (out[out.length - 1].t >= t) out.pop(); }
      out.push({ t: t, d: f - t, n: m, v: 0.8 });
    });
    return out;
  }

  // ---------- MIDI ----------
  function vlq(n) { var b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; }
  /** faixas: [{nome, inst|kit, papel, clipes: [{ini, notas}]}] (tempos em semínimas). Devolve Uint8Array (MIDI tipo 1). */
  function midi(bpm, faixas, nome) {
    var PPQ = 480, trilhas = [], canal = 0;
    function trilha(evs) { var out = [], t = 0; evs.sort(function (a, b) { return a[0] - b[0] || a[2] - b[2]; }).forEach(function (e) { out.push.apply(out, vlq(Math.max(0, e[0] - t))); out.push.apply(out, e[1]); t = e[0]; }); out.push(0, 0xff, 0x2f, 0); return out; }
    function txt(tipo, s) { var b = Array.from(unescape(encodeURIComponent(s))).map(function (c) { return c.charCodeAt(0); }).slice(0, 120); return [0xff, tipo].concat(vlq(b.length), b); }
    var us = Math.round(60000000 / bpm);
    trilhas.push(trilha([[0, txt(3, nome || 'tocastudio'), 0], [0, [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255], 0], [0, [0xff, 0x58, 4, 4, 2, 24, 8], 0]]));
    faixas.forEach(function (f) {
      var ch = f.papel === 'bateria' ? 9 : canal++ % 16; if (ch === 9 && f.papel !== 'bateria') ch = canal++ % 16;
      var evs = [[0, txt(3, f.nome || f.papel), 0]], gm = f.inst && S.INST[f.inst] ? S.INST[f.inst].gm : 0;
      if (ch !== 9) evs.push([0, [0xc0 | ch, gm], 1]);
      f.clipes.forEach(function (c) {
        c.notas.forEach(function (n) {
          var a = Math.round((c.ini + n.t) * PPQ), b = Math.max(a + 1, Math.round((c.ini + n.t + n.d) * PPQ)), v = Math.max(1, Math.min(127, Math.round(n.v * 110 + 10))), nn = Math.max(0, Math.min(127, n.n));
          evs.push([a, [0x90 | ch, nn, v], 3]); evs.push([b, [0x80 | ch, nn, 0], 2]);
        });
      });
      trilhas.push(trilha(evs));
    });
    var out = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, trilhas.length, PPQ >> 8, PPQ & 255];
    trilhas.forEach(function (t) { var n = t.length; out.push(0x4d, 0x54, 0x72, 0x6b, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); for (var i = 0; i < n; i++) out.push(t[i]); });
    return new Uint8Array(out);
  }

  // ---------- cifra para o tocatudo ----------
  /** secoes: [{nome, compassos, acordes, letra}]. Com letra, os acordes entram no meio do texto ([C]palavra); sem letra, uma linha de acordes a cada 4 compassos. */
  function cifra(secoes) {
    var out = [];
    secoes.forEach(function (s) {
      out.push('[' + s.nome + ']');
      var linhas = (s.letra || []).filter(function (l) { return String(l).trim(); });
      if (linhas.length) {
        var porLinha = s.compassos / linhas.length;
        linhas.forEach(function (l, i) {
          var pal = String(l).trim().split(/\s+/), marcas = {}, b0 = Math.floor(i * porLinha), b1 = Math.max(b0 + 1, Math.floor((i + 1) * porLinha)), ant = null;
          for (var b = b0; b < b1 && b < s.acordes.length; b++) s.acordes[b].forEach(function (a, j) {
            if (a === ant) return; ant = a;
            var pos = Math.min(pal.length - 1, Math.floor(((b - b0) + j / s.acordes[b].length) / (b1 - b0) * pal.length));
            while (marcas[pos] && pos < pal.length - 1) pos++;
            marcas[pos] = (marcas[pos] || '') + '[' + a + ']';
          });
          out.push(pal.map(function (w, k) { return (marcas[k] || '') + w; }).join(' '));
        });
      } else {
        for (var b = 0; b < s.acordes.length; b += 4) out.push(s.acordes.slice(b, b + 4).map(function (l) { return l.join(' '); }).join('  |  '));
      }
      out.push('');
    });
    return out.join('\n').trim() + '\n';
  }

  // ---------- resposta da IA ----------
  var TIPOS = { intro: 'i', introducao: 'i', verso: 'v', estrofe: 'v', verse: 'v', estribillo: 'r', refrao: 'r', 'refrão': 'r', chorus: 'r', coro: 'r', ponte: 'p', puente: 'p', bridge: 'p', final: 'f', outro: 'f', fim: 'f' };
  /** Confere e limpa o que a IA mandou. Devolve {titulo, estilo, tom, bpm, secoes} ou null. */
  function deIA(j) {
    if (!j || typeof j !== 'object' || !Array.isArray(j.secoes)) return null;
    var estilo = ESTILOS[j.estilo] ? j.estilo : 'pop', tom = typeof j.tom === 'string' && A.tom(j.tom) && A.acorde(j.tom.trim()) ? j.tom.trim() : null;
    var bpm = +j.bpm >= 40 && +j.bpm <= 220 ? Math.round(+j.bpm) : null, secoes = [];
    j.secoes.slice(0, 12).forEach(function (s) {
      if (!s || typeof s !== 'object') return;
      var tipo = TIPOS[String(s.tipo || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')] || TIPOS[String(s.tipo || '').toLowerCase()] || (['i', 'v', 'r', 'p', 'f'].indexOf(s.tipo) >= 0 ? s.tipo : 'v');
      var validos = 0, ac = (Array.isArray(s.acordes) ? s.acordes : []).slice(0, 16).map(function (b) {
        var l = String(b).trim().split(/[\s,]+/).filter(function (a) { return A.acorde(a) && A.notas(a); }).slice(0, 2); validos += l.length; return l;
      }), ant = tom || 'C';
      ac = ac.map(function (b) { if (!b.length) return [ant]; ant = b[b.length - 1]; return b; });
      var n = Math.max(1, Math.min(16, +s.compassos || ac.length || 4));
      if (!ac.length || !validos) return;
      var letra = (Array.isArray(s.letra) ? s.letra : []).slice(0, 8).map(function (l) { return String(l).replace(/[\r\n]+/g, ' ').replace(/[\[\]{}]/g, '').trim().slice(0, 90); }).filter(Boolean);
      secoes.push({ tipo: tipo, nome: String(s.nome || NOME_SECAO[tipo]).replace(/[\[\]]/g, '').slice(0, 30), compassos: n, acordes: ac, letra: letra.length ? letra : null });
    });
    if (!secoes.length) return null;
    return { titulo: String(j.titulo || '').replace(/[<>]/g, '').slice(0, 80), estilo: estilo, tom: tom, bpm: bpm, secoes: secoes };
  }

  return { ESTILOS: ESTILOS, NOME_SECAO: NOME_SECAO, ESCALAS: ESCALAS, REGISTRO: REGISTRO, gera: gera, faixa: faixa, regera: regera, grau: grau, tomInfo: tomInfo, progressao: progressao, acordeEm: acordeEm, secoesDoAudio: secoesDoAudio, notasDoCanto: notasDoCanto, midi: midi, cifra: cifra, deIA: deIA, voz: voz, pcs: pcs };
});
