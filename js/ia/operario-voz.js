// Operário 1: separa a voz (placa de vídeo se der, senão processador), tira as notas e comprime.
import * as ort from '../lib/ort/ort.webgpu.min.mjs';
import { separa } from './separa.js?v=6';
import { contorno, regioes, janelas } from './notas.js?v=6';
import { montaVersos, juntaPalavras, versos, corrige, versosSemVoz } from './letra.js?v=6';
import { casa } from './casa.js?v=6';
import { Mp3Encoder } from '../lib/lamejs.js?v=6';
ort.env.wasm.wasmPaths = new URL('../lib/ort/', import.meta.url).href; ort.env.logLevel = 'error';
const diz = (etapa, v) => postMessage({ k: 'diz', etapa, v });
// arquivos grandes ficam em pedaços de até 20 MB, porque o GitHub não aceita mais que 25 pelo site
async function junta(url, partes, tot, conta) {
  const p = []; let veio = 0;
  for (let n = 0; n < partes; n++) { const r = await fetch(new URL(url + n, import.meta.url)); if (!r.ok) throw new Error('modelo'); const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); veio += value.length; if (conta) diz('baixa', veio / tot); } }
  const b = new Uint8Array(veio); let k = 0; for (const x of p) { b.set(x, k); k += x.length; } return b;
}
export function reduz(x, de, para) { // filtro e troca de taxa
  if (de === para) return x; const r = de / para, n = Math.floor(x.length / r), y = new Float32Array(n), Z = 16, c = Math.min(1, 1 / r) * .94, meia = Math.ceil(Z / c);
  const T = 512, tab = new Float32Array((meia + 1) * T + 2); for (let i = 0; i < tab.length; i++) { const d = i / T, a = Math.PI * d * c; tab[i] = d >= meia ? 0 : (d ? Math.sin(a) / a : 1) * c * (.5 + .5 * Math.cos(Math.PI * d / meia)); }
  for (let i = 0; i < n; i++) { const p = i * r, a = Math.max(0, Math.ceil(p - meia)), b = Math.min(x.length - 1, Math.floor(p + meia)); let s = 0; for (let k = a; k <= b; k++) s += x[k] * tab[Math.abs(k - p) * T + .5 | 0]; y[i] = s; } return y;
}
const i16 = x => { const r = new Int16Array(x.length); for (let i = 0; i < r.length; i++) r[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return r; };
// O MP3 atrasa 1105 amostras ao tocar: cortar do começo deixa tudo no tempo certo
function mp3(canais, sr, kbps, etapa) {
  const e = new Mp3Encoder(canais.length, sr, kbps), p = [], c = canais.map(x => i16(x.subarray(1105))), n = c[0].length; for (let i = 0; i < n; i += 1152 * 40) { for (let j = i; j < Math.min(n, i + 1152 * 40); j += 1152) { const b = e.encodeBuffer(...c.map(x => x.subarray(j, j + 1152))); if (b.length) p.push(b); } diz(etapa, i / n); }
  const f = e.flush(); if (f.length) p.push(f); return new Blob(p, { type: 'audio/mpeg' });
}
let sessao = null, onde = '', C = null, R = null, I = null;
const modelo = () => junta('../../modelos/kara2.', 3, 52787030, true);
const prazo = (p, ms, t) => Promise.race([p, new Promise((_, e) => setTimeout(() => e(new Error(t)), ms))]);
const cpu = b => ort.InferenceSession.create(b, { executionProviders: ['wasm'] });
// Placa de vídeo só vale depois de provar: o mesmo pedaço nela e no processador tem que dar igual
async function abre(forca, l, r) {
  ort.env.wasm.wasmBinary ||= (await junta('../lib/ort/ort-wasm-simd-threaded.asyncify.wasm.', 2, 28747738)).buffer; const b = await modelo(); ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)) : 1;
  if (!forca && navigator.gpu) {
    let g = null, c = null;
    try {
      const ad = await prazo(navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), 6000, 'demora'); if (!ad || ad.info?.isFallbackAdapter) throw new Error('sem placa');
      postMessage({ k: 'diz', etapa: 'gpu', v: 1 }); g = await prazo(ort.InferenceSession.create(b.slice(), { executionProviders: ['webgpu'] }), 60000, 'demora');
      const n = Math.min(l.length, 256000), i = Math.max(0, Math.floor(l.length / 2 - n / 2)), pl = l.subarray(i, i + n), pr = r.subarray(i, i + n), t = performance.now(), x = await prazo(separa(ort, g, pl, pr), 90000, 'demora'), dt = performance.now() - t;
      c = await cpu(b.slice()); const t2 = performance.now(), y = await separa(ort, c, pl, pr), dc = performance.now() - t2; let s = 1e-9, e = 0; for (let k = 0; k < n; k++) { s += y.l[k] ** 2; e += (y.l[k] - x.l[k]) ** 2; }
      const snr = 10 * Math.log10(s / Math.max(e, 1e-12)); postMessage({ k: 'diz', etapa: 'gpu', v: 0 }); if (!(snr > 25) || dt > dc * 2) throw new Error('placa reprovada ' + snr.toFixed(0) + ' dB');
      await c.release(); sessao = g; onde = 'placa de vídeo'; return;
    } catch (e) { console.warn('usando o processador:', e.message); postMessage({ k: 'diz', etapa: 'gpu', v: 0 }); try { g?.release(); } catch {} if (c) { sessao = c; onde = 'processador'; return; } }
  }
  sessao = await cpu(b); onde = 'processador';
}
const feito = {
  async separa({ l, r, forca }) {
    await abre(forca, l, r); let i; const bom = x => { let s = 0; for (let k = 0; k < x.length; k += 97) s += x[k] * x[k]; return isFinite(s); };
    try { i = await separa(ort, sessao, l, r, v => diz('separa', v)); if (!bom(i.l)) throw new Error('resultado inválido'); }
    catch (e) { if (onde !== 'placa de vídeo') throw e; await sessao.release?.().catch(() => {}); await abre(true, l, r); i = await separa(ort, sessao, l, r, v => diz('separa', v)); }
    await sessao.release?.().catch(() => {}); sessao = null;
    const voz = new Float32Array(l.length); for (let k = 0; k < l.length; k++) voz[k] = (l[k] - i.l[k] + r[k] - i.r[k]) / 2;
    C = contorno(voz, 44100, v => diz('notas', v)); R = regioes(C); const J = janelas(R), x16 = reduz(voz, 44100, 16000);
    // sobra de música não é voz: a voz de verdade tem volume parecido com o da mistura
    const rms = (x, f) => { const v = []; for (let k = 0; k + 4410 < x.length; k += 4410) { let s = 0; for (let q = 0; q < 4410; q += 3) s += f(k + q) ** 2; v.push(10 * Math.log10(s / 1470 + 1e-10)); } return v.sort((a, b) => a - b)[Math.floor(v.length * .85)] ?? -99; };
    const dif = rms(voz, k => voz[k]) - rms(l, k => (l[k] + r[k]) / 2), cantado = dif < -17 ? 0 : R.reduce((s, g) => s + g.f - g.i, 0); if (self.name === 'teste') console.log('voz x mistura', dif);
    I = reduz(i.l.map((v, k) => (v + i.r[k]) / 2), 44100, 11025);
    const inst = mp3([i.l, i.r], 44100, 160, 'guarda'), vz = mp3([voz], 44100, 96, 'guarda');
    return { inst, voz: vz, x16, J, cantado, dif, onde };
  },
  // só a voz já separada: para revisar a letra depois
  async ouve({ voz }) { C = contorno(voz, 44100, v => diz('notas', v)); R = regioes(C); return { ok: true }; },
  // legenda lida do vídeo: usa a melodia da voz guia, se houver
  async legenda({ linhas, comVoz }) { return { versos: comVoz && C ? montaVersos(C, linhas, R) : versosSemVoz(linhas), pals: linhas.flat() }; },
  async monta({ blocos, pals, texto }) {
    const P = pals || juntaPalavras(blocos, R), q = texto ? corrige(P, texto) : null, L = q && q.acha > .3 ? q.linhas : versos(P, R);
    return { versos: montaVersos(C, L, R), pals: P.map(w => ({ p: w.p, i: Math.round(w.i * 100) / 100, f: Math.round(w.f * 100) / 100 })), acha: q?.acha ?? null };
  },
  // b: playback em 11025 Hz. A original já está aqui, sem a voz
  async casa({ b, fixo }) { return casa(I, b, 11025, v => diz('casa', v), fixo); },
};
onmessage = async e => { const { n, f, a } = e.data; try { const r = await feito[f](a); postMessage({ k: 'ok', n, r }, Object.values(r).filter(x => x?.buffer instanceof ArrayBuffer).map(x => x.buffer)); } catch (x) { postMessage({ k: 'erro', n, m: x?.message || String(x) }); } };
