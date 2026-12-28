// Operário 2: ouve a voz separada e escreve a letra. Baixa o modelo uma vez e deixa guardado.
import * as ort from '../lib/ort/ort.wasm.min.mjs';
import { Whisper, Fichas, abreAtencao, MODELOS } from './whisper.js?v=6';
ort.env.wasm.wasmPaths = new URL('../lib/ort/', import.meta.url).href; ort.env.logLevel = 'error';
const diz = (etapa, v) => postMessage({ k: 'diz', etapa, v }), TAM = { turbo: [674716297, 361080764], small: [112442483, 262226114] };
let base = n => `https://huggingface.co/csukuangfj/sherpa-onnx-whisper-${n}/resolve/main/${n}-`;
async function pega(url, tam, antes, tot) {
  let c = null; try { c = await caches.open('goela-modelos'); const g = await c.match(url); if (g) { const b = await g.arrayBuffer(); if (b.byteLength === tam) { diz('baixa', (antes + tam) / tot); return new Uint8Array(b); } await c.delete(url); } } catch {}
  const b = new Uint8Array(tam); let veio = 0, falhas = 0;
  while (veio < tam) { // continua de onde parou se a internet cair
    try {
      const r = await fetch(url, veio ? { headers: { range: `bytes=${veio}-` } } : {}); if (!r.ok) throw new Error('http ' + r.status); if (veio && r.status !== 206) veio = 0;
      const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; if (veio + value.length > tam) throw new Error('tamanho'); b.set(value, veio); veio += value.length; falhas = 0; diz('baixa', (antes + veio) / tot); } if (veio < tam) throw new Error('cortou');
    } catch (e) { if (++falhas > 5) throw new Error('internet'); await new Promise(r => setTimeout(r, 1500 * falhas)); }
  }
  try { await c?.put(url, new Response(b, { headers: { 'content-length': String(tam) } })); } catch {} return b;
}
onmessage = async ({ data: { x16, J, lingua, qual, raiz } }) => {
  try {
    if (raiz) base = n => `${raiz}/${n}-`; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)) : 1;
    const [te, td] = TAM[qual], tot = te + td, op = { executionProviders: ['wasm'], enableCpuMemArena: false, graphOptimizationLevel: 'all' }, f = new Fichas(await (await fetch(new URL('../../modelos/fichas.txt', import.meta.url))).text()), w = new Whisper(ort, qual, f);
    const som = j => { j.o = Math.max(0, j.i - .4); return x16.slice(Math.round(j.o * 16000), Math.round((j.f + .4) * 16000)); }, blocos = [], n = J.length;
    const abreDec = async () => { const m = await pega(base(qual) + 'decoder.int8.onnx', td, te, tot), e = abreAtencao(MODELOS[qual]), b = new Uint8Array(m.length + e.length); b.set(m); b.set(e, m.length); return ort.InferenceSession.create(b, op); };
    const escreve = async (dec, j, a, k) => { if (lingua === 'auto') lingua = await w.lingua(dec, a); const r = await w.escreve(dec, a, lingua), p = r.ids.length ? await w.tempos(dec, a, lingua, r.ids) : []; blocos.push({ o: j.o, certeza: r.certeza, pals: p }); diz('escreve', (k + 1) / n); postMessage({ k: 'trecho', t: p.map(x => x.p).join(' ') }); };
    let enc = await ort.InferenceSession.create(await pega(base(qual) + 'encoder.int8.onnx', te, 0, tot), op);
    if (qual === 'small') { // os dois modelos cabem juntos: um trecho por vez, gastando pouca memória
      const dec = await abreDec(); for (const [k, j] of J.entries()) { const a = await w.codifica(enc, som(j)); diz('ouve', (k + 1) / n); await escreve(dec, j, a, k); a.k.dispose?.(); a.v.dispose?.(); }
    } else { // primeiro ouve tudo, solta a memória, depois escreve
      const A = []; for (const [k, j] of J.entries()) { const a = await w.codifica(enc, som(j)); A.push({ k: a.k.data.slice(), v: a.v.data.slice(), d: a.k.dims, dur: a.dur }); a.k.dispose?.(); a.v.dispose?.(); diz('ouve', (k + 1) / n); }
      await enc.release(); enc = null; const dec = await abreDec();
      for (const [k, j] of J.entries()) { const a = A[k]; A[k] = null; await escreve(dec, j, { k: new ort.Tensor('float32', a.k, a.d), v: new ort.Tensor('float32', a.v, a.d), dur: a.dur }, k); }
    }
    postMessage({ k: 'ok', r: { blocos, lingua, fios: ort.env.wasm.numThreads } });
  } catch (x) { postMessage({ k: 'erro', m: x?.message || String(x) }); }
};
