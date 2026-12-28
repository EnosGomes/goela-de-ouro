// Transcreve com o Whisper (arquivos do sherpa-onnx) e descobre o tempo de cada palavra
// pelas "atenções" do modelo, que mostram que pedaço do som ele ouvia em cada sílaba.
import { logMel } from './mel.js?v=5';
export const MODELOS = {
  turbo: { nome: 'turbo', bandas: 128, camadas: 4, estado: 1280, cabecas: [[2, 4], [2, 11], [3, 3], [3, 6], [3, 11], [3, 14]], extra: 1 },
  small: { nome: 'small', bandas: 80, camadas: 12, estado: 768, cabecas: [[5, 3], [5, 9], [8, 0], [8, 4], [8, 7], [8, 8], [9, 0], [9, 7], [9, 9], [10, 5]], extra: 0 },
};
export const LINGUAS = { pt: 50267, en: 50259, es: 50262, fr: 50265, it: 50274, de: 50261, ja: 50266 };
const SOT = 50258, EOT = 50257, CTX = 448;

// O decodificador original não mostra as atenções. Em protobuf, juntar bytes no fim do arquivo
// soma campos: dá para pedir as saídas que faltam sem baixar outro modelo.
const saidaDa = c => c ? `/Softmax_${2 * c + 1}_output_0` : '/Softmax_1_output_0';
export function abreAtencao(modelo) {
  const campo = (n, b) => [n << 3 | 2, ...tam(b.length), ...b], tam = n => { const r = []; while (n > 127) { r.push(n & 127 | 128); n >>= 7; } r.push(n); return r; };
  const cs = [...new Set(modelo.cabecas.map(c => c[0]))]; let g = [];
  for (const c of cs) g = g.concat(campo(12, [...campo(1, [...saidaDa(c)].map(x => x.charCodeAt(0))), ...campo(2, campo(1, [8, 1]))]));
  return Uint8Array.from(campo(7, g));
}

export class Fichas { // número da ficha -> texto
  constructor(txt) { this.b = []; for (const l of txt.split('\n')) { const [a, n] = l.split(' '); if (n && a.length > 1) this.b[+n] = Uint8Array.from(atob(a), c => c.charCodeAt(0)); } this.d = new TextDecoder(); }
  texto(ids) { const p = ids.filter(i => i < EOT).map(i => this.b[i] || []); const r = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of p) { r.set(x, k); k += x.length; } return this.d.decode(r); }
  proibidas() { return this.b.map((b, i) => i < EOT && /[♪♫♩♬\[\]{}()<>*#@^~|\\/_"“”«»]/.test(this.d.decode(b)) ? i : -1).filter(i => i >= 0); }
}

export class Whisper {
  constructor(ort, nome, fichas) { this.ort = ort; this.m = MODELOS[nome]; this.f = fichas; this.nada = fichas.proibidas(); this.TR = 50359 + this.m.extra; this.NTS = 50363 + this.m.extra; this.T0 = this.NTS + 1; }
  async codifica(enc, x) { // até 30 s de som em 16 kHz
    const o = await enc.run({ mel: new this.ort.Tensor('float32', logMel(x, this.m.bandas), [1, this.m.bandas, 3000]) }); return { k: o.n_layer_cross_k, v: o.n_layer_cross_v, dur: x.length / 16000 };
  }
  caixas() { const { camadas: c, estado: e } = this.m, z = () => new this.ort.Tensor('float32', new Float32Array(c * CTX * e), [c, 1, CTX, e]); return { k: z(), v: z() }; }
  async passo(dec, a, cx, ids, off, saidas) {
    const T = this.ort.Tensor, o = await dec.run({ tokens: new T('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), in_n_layer_self_k_cache: cx.k, in_n_layer_self_v_cache: cx.v, n_layer_cross_k: a.k, n_layer_cross_v: a.v, offset: new T('int64', BigInt64Array.from([BigInt(off)]), [1]) }, saidas);
    if (o.out_n_layer_self_k_cache) { cx.k.dispose?.(); cx.v.dispose?.(); cx.k = o.out_n_layer_self_k_cache; cx.v = o.out_n_layer_self_v_cache; } return o;
  }
  async lingua(dec, a) { const o = await this.passo(dec, a, this.caixas(), [SOT], 0, ['logits']), l = o.logits.data; return Object.entries(LINGUAS).sort((x, y) => l[y[1]] - l[x[1]])[0][0]; }
  async escreve(dec, a, lingua, contexto = []) {
    const { T0, NTS } = this, cab = [SOT, LINGUAS[lingua] || LINGUAS.pt, this.TR], ini = contexto.length ? [50361 + this.m.extra, ...contexto.slice(-60)] : [], cx = this.caixas(), S = ['logits', 'out_n_layer_self_k_cache', 'out_n_layer_self_v_cache'];
    const pre = [...ini, ...cab], ids = []; let o = await this.passo(dec, a, cx, pre, 0, S), n = pre.length, soma = 0, ultT = T0; const fimT = T0 + Math.min(1500, Math.ceil(a.dur / .02)), lim = Math.min(CTX / 2 - 4, Math.round(20 + a.dur * 9));
    while (ids.length < lim) {
      const d = o.logits.dims, V = d[2], l = o.logits.data.slice((d[1] - 1) * V, d[1] * V); o.logits.dispose?.();
      for (let i = EOT + 1; i < T0; i++) l[i] = -Infinity; for (const i of this.nada) l[i] = -Infinity;
      const u = ids[ids.length - 1], p = ids[ids.length - 2], uT = u >= T0, pT = ids.length < 2 || p >= T0;
      if (!ids.length) { for (let i = 0; i < T0; i++) l[i] = -Infinity; for (let i = T0 + 51; i < V; i++) l[i] = -Infinity; }
      else if (uT) { if (pT) for (let i = T0; i < V; i++) l[i] = -Infinity; else for (let i = 0; i < EOT; i++) l[i] = -Infinity; }
      for (let i = T0; i < ultT + (uT && !pT ? 0 : 1) && ids.length; i++) l[i] = -Infinity; for (let i = fimT + 1; i < V; i++) l[i] = -Infinity;
      let mx = -Infinity; for (let i = 0; i < V; i++) if (l[i] > mx) mx = l[i]; let z = 0, zt = 0, mt = -Infinity, b = 0, bv = -Infinity;
      for (let i = 0; i < V; i++) { const e = Math.exp(l[i] - mx); z += e; if (i >= T0) zt += e; else if (l[i] > mt) mt = l[i]; }
      const soT = zt > Math.exp(mt - mx); for (let i = soT ? T0 : 0; i < V; i++) if (l[i] > bv) { bv = l[i]; b = i; }
      if (!isFinite(bv) || b === EOT) break; soma += bv - mx - Math.log(z); ids.push(b); if (b >= T0) ultT = b;
      if (this.travou(ids)) { ids.length = this.travou(ids); break; }
      o = await this.passo(dec, a, cx, [b], n++, S);
    }
    return { ids, certeza: Math.exp(soma / Math.max(1, ids.length)) };
  }
  // repetição sem fim: o mesmo pedaço 4 vezes ou mais. Devolve onde cortar
  travou(ids) { const t = ids.filter(i => i < EOT), n = t.length; for (let p = 1; p <= 12; p++) if (n >= p * 4 + 4) { let k = 0; while (k < n - p && t[n - 1 - k] === t[n - 1 - k - p]) k++; if (k >= Math.max(p * 3, 8)) return ids.length - k; } return 0; }
  async tempos(dec, a, lingua, ids) {
    const tx = ids.filter(i => i < EOT); if (!tx.length) return []; const cab = [SOT, LINGUAS[lingua] || LINGUAS.pt, this.TR, this.NTS], seq = [...cab, ...tx, EOT], cs = [...new Set(this.m.cabecas.map(c => c[0]))];
    const o = await this.passo(dec, a, this.caixas(), seq, 0, cs.map(saidaDa)), L = seq.length, F = Math.min(1500, Math.ceil(a.dur / .02)), A = Array.from({ length: L }, () => new Float32Array(F)), j = new Float32Array(7);
    for (const [c, h] of this.m.cabecas) {
      const t = o[saidaDa(c)], TT = t.dims[3], d = t.data, M = [];
      for (let i = 0; i < L; i++) { const s = d.subarray((h * L + i) * TT, (h * L + i) * TT + F), r = new Float32Array(F); for (let x = 0; x < F; x++) { for (let q = -3; q <= 3; q++) j[q + 3] = s[Math.min(F - 1, Math.max(0, x + q))]; j.sort(); r[x] = j[3]; } M.push(r); }
      for (let x = 0; x < F; x++) { let s = 0; for (let i = 0; i < L; i++) s += M[i][x] ** 2; s = Math.sqrt(s) || 1; for (let i = 0; i < L; i++) A[i][x] += M[i][x] / s; }
    }
    // caminho de menor custo: cada ficha só anda para a frente no tempo
    const R = A.slice(cab.length - 1, L - 1), n = R.length, D = new Float64Array(n * F).fill(1e12), P = new Uint8Array(n * F);
    for (let i = 0; i < n; i++) for (let x = 0; x < F; x++) { const q = i * F + x, c = -R[i][x]; if (!i && !x) { D[q] = c; continue; } const e = x ? D[q - 1] : 1e12, g = i && x ? D[q - F - 1] : 1e12, v = i ? D[q - F] : 1e12; if (g <= e && g <= v) { D[q] = c + g; P[q] = 1; } else if (e <= v) D[q] = c + e; else { D[q] = c + v; P[q] = 2; } }
    const com = new Array(n + 1).fill(F); let i = n - 1, x = F - 1; while (i >= 0) { com[i] = x; if (!i && !x) break; const p = P[i * F + x]; if (p === 0) { if (!x) i--; else x--; } else if (p === 1) { i--; x--; } else i--; if (x < 0) x = 0; }
    const pal = []; tx.forEach((id, k) => { const s = this.f.texto([id]), t0 = com[k] * .02, t1 = com[k + 1] * .02, u = pal[pal.length - 1]; if (!u || s.startsWith(' ')) pal.push({ ids: [id], i: t0, n: t1, f: t1 }); else { u.ids.push(id); u.f = t1; } });
    return pal.map(p => ({ p: this.f.texto(p.ids).trim(), i: p.i, n: p.n, f: Math.max(p.f, p.i + .02) })).filter(p => p.p);
  }
}
