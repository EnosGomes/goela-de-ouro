// Da voz separada para o mapa da melodia: contorno, ataques, tempo de cada sílaba e notas.
import { descobreNota, midiDe } from '../nucleo/detector.js?v=5';
import { FFT, hann } from './fft.js?v=5';
import { silabas } from './silabas.js?v=5';
export const QPS = 100; // quadros por segundo
const med = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

// voz mono em 44,1 kHz -> { m: nota ou 0, db, fl: ataque }
export function contorno(x, sr, diz = () => {}) {
  const h = sr / QPS, n = Math.floor(x.length / h), m = new Float32Array(n), db = new Float32Array(n), fl = new Float32Array(n), J = 2048, fft = new FFT(1024), W = hann(1024), re = new Float64Array(1024), im = new Float64Array(1024), B = 32; let ant = [];
  const lim = Array.from({ length: B + 1 }, (_, i) => Math.round(2 + (2 ** (i / B * 6.2) - 1) * 4.4));
  for (let t = 0; t < n; t++) {
    const c = Math.round(t * h); let e = 0; for (let i = -h / 2 | 0; i < h / 2; i++) e += (x[c + i] || 0) ** 2; db[t] = 10 * Math.log10(e / h + 1e-10);
    for (let i = 0; i < 1024; i++) { re[i] = (x[c - 512 + i] || 0) * W[i]; im[i] = 0; } fft.roda(re, im);
    const b = new Float64Array(B); for (let k = 0; k < B; k++) { let s = 0; for (let i = lim[k]; i < Math.max(lim[k] + 1, lim[k + 1]); i++) s += re[i] ** 2 + im[i] ** 2; b[k] = Math.log10(1e-3 + s); }
    const a = ant[ant.length - 3]; if (a) { let s = 0; for (let k = 0; k < B; k++) s += Math.max(0, b[k] - a[k]); fl[t] = s / B; } ant.push(b); if (ant.length > 4) ant.shift();
    if (db[t] > -55) { const q = c - J / 2; if (q >= 0 && q + J <= x.length) { const r = descobreNota(x.subarray(q, q + J), sr); if (r.c > .55 && r.f > 65 && r.f < 1050) m[t] = midiDe(r.f); } }
    if (t % 500 === 0) diz(t / n);
  }
  // corte de volume: 26 dB abaixo do canto forte
  const v = [...db].filter((_, i) => m[i]).sort((a, b) => a - b), forte = v.length ? v[Math.floor(v.length * .85)] : -20, corte = forte - 26;
  for (let t = 0; t < n; t++) if (db[t] < corte) m[t] = 0;
  // pulos de oitava: puxa para perto da região em volta
  const o = m.slice(); for (let t = 0; t < n; t++) if (m[t]) { const r = []; for (let k = -60; k <= 60; k += 2) if (o[t + k]) r.push(o[t + k]); const c = med(r); while (m[t] - c > 9) m[t] -= 12; while (c - m[t] > 9) m[t] += 12; }
  const s = m.slice(); for (let t = 2; t < n - 2; t++) if (s[t]) { const r = [-2, -1, 0, 1, 2].map(k => s[t + k]).filter(Boolean); if (r.length >= 3) m[t] = med(r); }
  // ilhas curtas são restos da música, não voz
  for (let t = 0; t < n;) { if (!m[t]) { t++; continue; } let f = t; while (f < n && m[f]) f++; if (f - t < 5) m.fill(0, t, f); t = f; }
  const mf = [...fl].sort((a, b) => a - b)[Math.floor(n * .97)] || 1; for (let t = 0; t < n; t++) fl[t] = Math.min(1.5, fl[t] / mf);
  return { m, db, fl, corte, n };
}

// regiões com voz, juntando pausas curtas
export function regioes(c, junta = .45, minimo = .25) {
  const on = new Uint8Array(c.n), r = []; let q = 0; // precisa haver voz em mais da metade de 0,3 s
  for (let t = 0; t < c.n + 15; t++) { if (t < c.n && c.db[t] > c.corte + 7) q++; if (t >= 30 && c.db[t - 30] > c.corte + 7) q--; if (t >= 15 && q > 13) on[t - 15] = 1; }
  for (let t = 0; t < c.n; t++) if (on[t]) { const u = r[r.length - 1]; if (u && t - u[1] <= junta * QPS) u[1] = t; else r.push([t, t]); }
  return r.filter(([a, b]) => { let v = 0; for (let t = a; t <= b; t++) if (c.m[t]) v++; return b - a >= minimo * QPS && v >= 12; }).map(([a, b]) => ({ i: Math.max(0, a - 6) / QPS, f: (b + 7) / QPS }));
}
// janelas de até 28 s para o Whisper, cortando sempre na maior pausa
export function janelas(regs, max = 28) {
  const j = []; let a = 0;
  while (a < regs.length) {
    let b = a; while (b + 1 < regs.length && regs[b + 1].f - regs[a].i <= max && regs[b + 1].i - regs[b].f < 7) b++;
    if (b + 1 < regs.length && regs[b + 1].i - regs[b].f < 7) { let mv = -1, mk = b; for (let k = a; k <= b; k++) { const g = regs[k + 1].i - regs[k].f + (regs[k].f - regs[a].i) / max * .5; if (regs[k].f - regs[a].i > max * .45 && g > mv) { mv = g; mk = k; } } b = mk; }
    if (regs[a].f - regs[a].i > max) { let t = regs[a].i; while (regs[a].f - t > max) { j.push({ i: t, f: t + max }); t += max; } j.push({ i: t, f: regs[a].f }); a++; continue; }
    j.push({ i: regs[a].i, f: regs[b].f }); a = b + 1;
  }
  return j;
}

// Encaixa as sílabas nos ataques da voz. pals: [{ p, e: tempo estimado, ate }]
export function encaixa(c, pals, regs) {
  const S = []; pals.forEach((w, k) => { const s = silabas(w.p), d = Math.max(.08, w.f - w.i); s.forEach((x, j) => S.push({ s: x, w: k, e: w.i + d * j / s.length })); }); if (!S.length) return S;
  const a = Math.max(0, Math.floor((S[0].e - .8) * QPS)), b = Math.min(c.n, Math.ceil((S[S.length - 1].e + 1) * QPS)), N = b - a, K = S.length; if (N < K * 6) { S.forEach(x => { x.i = x.e; }); return S; }
  // ganho de começar em cada quadro: ataque forte, mudança de nota, começo de voz
  const g = new Float32Array(N); for (let x = 0; x < N; x++) {
    const t = a + x; let y = 0; for (let k = -2; k <= 2; k++) y = Math.max(y, (c.fl[t + k] || 0) * (1 - Math.abs(k) * .15)); const p = [], q = []; for (let k = 2; k <= 9; k++) { if (c.m[t - k]) p.push(c.m[t - k]); if (c.m[t + k]) q.push(c.m[t + k]); }
    if (p.length > 4 && q.length > 4) y += Math.min(1, Math.abs(med(q) - med(p)) / 2) * .8; if (p.length < 2 && q.length > 4) y += 1; if (q.length < 3) y -= .8; g[x] = y; }
  const D = new Float32Array(K * N).fill(1e9), P = new Int32Array(K * N), MIN = 7;
  for (let k = 0; k < K; k++) { const sg = S[k].s && (!k || S[k].w !== S[k - 1].w) ? .14 : .17; let mv = k ? 1e9 : 0, mp = -1;
    for (let x = 0; x < N; x++) { if (k && x >= MIN && D[(k - 1) * N + x - MIN] < mv) { mv = D[(k - 1) * N + x - MIN]; mp = x - MIN; } if (mv < 1e9) { const u = ((a + x) / QPS - S[k].e) / sg; D[k * N + x] = mv + Math.min(u * u, 16 + Math.abs(u)) - 1.6 * g[x]; P[k * N + x] = mp; } } }
  let x = 0, v = 1e9; for (let i = 0; i < N; i++) if (D[(K - 1) * N + i] < v) { v = D[(K - 1) * N + i]; x = i; }
  for (let k = K - 1; k >= 0; k--) { S[k].i = (a + x) / QPS; x = P[k * N + x]; }
  return S;
}

// Notas: cada sílaba ganha a nota do meio dela; se a voz desliza para outra nota firme, vira mais de uma
export function notasDe(c, S, fimLinha) {
  const r = []; S.forEach((s, k) => {
    const lim = Math.min(S[k + 1]?.i ?? fimLinha, s.i + 8), a = Math.round(s.i * QPS); let b = Math.round(lim * QPS), u = a, vazio = 0; for (let t = a; t < b; t++) { if (c.m[t] || c.db[t] > c.corte + 6) { u = t; vazio = 0; } else if (++vazio > 14 && t - a > 12) break; } b = Math.max(a + 6, u + 1);
    const seg = []; for (let t = a; t < b; t++) { const m = c.m[t]; if (!m) continue; const g = seg[seg.length - 1]; if (g) { const z = med(g.v.slice(-12)); if (Math.abs(m - z) < .75) { g.v.push(m); g.b = t; g.x = []; continue; } g.x.push([t, m]); if (g.x.length >= 9 && Math.abs(med(g.x.map(q => q[1])) - z) >= .8) { const y = g.x; g.x = []; seg.push({ a: y[0][0], b: t, v: y.map(q => q[1]), x: [] }); } } else seg.push({ a: t, b: t, v: [m], x: [] }); }
    let bons = seg.filter(g => g.b - g.a >= 8); if (!bons.length && seg.length) bons = [seg.reduce((p, q) => q.v.length > p.v.length ? q : p)];
    if (bons.length > 1 && bons[0].b - bons[0].a < 11) bons.shift(); // escorregada de entrada
    const n = bons.map(g => ({ i: g.a / QPS, f: (g.b + 1) / QPS, m: Math.round(med(g.v) * 10) / 10 })); if (n.length) { n[0].i = s.i; n[n.length - 1].f = Math.max(n[n.length - 1].f, b / QPS); for (let j = 0; j + 1 < n.length; j++) n[j].f = n[j + 1].i; }
    r.push({ s: s.s, w: s.w, i: s.i, f: b / QPS, n });
  }); return r;
}
