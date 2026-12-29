/* tocastudio by tocatu.com: motor de separação (Web Worker). Código próprio da TOCATU.
   Recebe a música já em 44,1 kHz, baixa os quatro arquivos da rede uma vez (ficam guardados no aparelho),
   roda a rede com o ONNX Runtime em WebAssembly e devolve as faixas prontas.
   Mensagens que entram: {tipo: 'separa', esq, dir, quais} | {tipo: 'analisa', mono} | {tipo: 'parar'}.
   Mensagens que saem: modelo, baixando, progresso, faixa, fim, analise, erro, parou. */
var V = (self.location.search.match(/v=([\w.]+)/) || [])[1] || '';
importScripts('/assets/tocastudio-nucleo.js?v=' + V, '/assets/estudio/ort/ort.wasm.min.js');
var N = self.TocastudioNucleo, BASE = '/assets/estudio/', GUARDA = 'tocastudio-rede-2', TAM = 19681064, parar = false, sessoes = null;
ort.env.wasm.wasmPaths = BASE + 'ort/';
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)) : 1;
ort.env.logLevel = 'error';

function baixa(arq, k) {
  var url = BASE + arq;
  return caches.open(GUARDA).then(function (c) {
    return c.match(url).then(function (r) {
      if (r) return r.arrayBuffer();
      return fetch(url).then(function (resp) {
        if (!resp.ok || !resp.body) throw new Error('rede ' + resp.status);
        var total = +resp.headers.get('content-length') || TAM, leitor = resp.body.getReader(), partes = [], lido = 0;
        function le() {
          return leitor.read().then(function (x) {
            if (x.done) return;
            partes.push(x.value); lido += x.value.length; postMessage({ tipo: 'baixando', p: Math.min(1, (k + lido / total) / 4) });
            return le();
          });
        }
        return le().then(function () {
          var tudo = new Uint8Array(lido), o = 0; partes.forEach(function (p) { tudo.set(p, o); o += p.length; });
          return c.put(url, new Response(tudo.buffer.slice(0), { headers: { 'Content-Type': 'application/octet-stream' } })).catch(function () {}).then(function () { return tudo.buffer; });
        });
      });
    });
  });
}
async function prepara() {
  if (sessoes) return sessoes;
  var s = {};
  postMessage({ tipo: 'modelo' });
  for (var k = 0; k < N.FAIXAS.length; k++) {
    if (parar) throw new Error('parou');
    var q = N.FAIXAS[k], buf = await baixa(N.MODELOS[q], k);
    s[q] = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  }
  caches.delete('tocastudio-modelos-1').catch(function () {});
  return (sessoes = s);
}
async function separa(m) {
  var t0 = Date.now(), dois = m.quais.length < 3, ses = await prepara(), n = m.esq.length;
  postMessage({ tipo: 'progresso', p: 0, s: 0 });
  var roda = async function (mag, bins) {
    var o = {};
    for (var k = 0; k < N.FAIXAS.length; k++) {
      if (parar) throw new Error('parou');
      var q = N.FAIXAS[k], ent = new ort.Tensor('float32', mag, [2, 1, N.QUADROS, bins]), sai = await ses[q].run({ x: ent });
      o[q] = sai.y.data;
    }
    return o;
  };
  var res = await N.separa(m.esq, m.dir, roda, function (p) { postMessage({ tipo: 'progresso', p: p, s: (Date.now() - t0) / 1000 }); }, function () { return parar; }, { dois: dois });
  var nomes = Object.keys(res);
  nomes.forEach(function (q, i) { postMessage({ tipo: 'faixa', q: q, esq: res[q][0], dir: res[q][1], ultima: i === nomes.length - 1 }, [res[q][0].buffer, res[q][1].buffer]); });
  postMessage({ tipo: 'fim', s: (Date.now() - t0) / 1000, s_musica: n / N.TAXA, nucleos: ort.env.wasm.numThreads });
}

onmessage = function (ev) {
  var m = ev.data || {};
  if (m.tipo === 'parar') { parar = true; return; }
  if (m.tipo === 'analisa') {
    try { var bpm = N.andamento(m.mono); postMessage({ tipo: 'analise', de: m.de, acordes: { facil: N.acordes(m.mono, 'facil'), medio: N.acordes(m.mono, 'medio') }, tom: N.tom(m.mono), bpm: bpm, grade: N.grade(m.mono, bpm) }); }
    catch (e) { postMessage({ tipo: 'erro', onde: 'analise', msg: String(e && e.message || e) }); }
    return;
  }
  if (m.tipo === 'separa') { parar = false; separa(m).catch(function (e) { postMessage({ tipo: parar ? 'parou' : 'erro', onde: 'separa', msg: String(e && e.message || e) }); }); }
};
