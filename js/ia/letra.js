// Junta tudo: palavras do Whisper, regiões de voz e contorno viram versos com sílabas e notas.
import { encaixa, notasDe } from './notas.js?v=6';
import { silabas } from './silabas.js?v=6';
const limpo = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const LIXO = /^(legendas?|subtitles?|transcri[cç][aã]o|amara\.org|inscreva|obrigad[oa] por assistir|m[uú]sica)/i;

// blocos: [{ o: começo da janela, pals: [{ p, i, f }] }] com tempos dentro da janela
export function juntaPalavras(blocos, regs = []) {
  const r = []; for (const b of blocos) { const t = b.pals.map(w => w.p).join(' '); if (LIXO.test(t.trim()) && b.pals.length < 9) continue; for (const w of b.pals) if (limpo(w.p)) {
    // a palavra começa em algum ponto entre os dois limites; se há uma entrada de voz ali, é nela
    const i = w.i + b.o, n = (w.n ?? w.f) + b.o, e = regs.find(g => g.i > i - .15 && g.i < n + .1); r.push({ p: w.p.replace(/^[-–—]+|[-–—]+$/g, ''), i: e ? Math.max(i, e.i + .06, n - .35) : Math.max(i + .45 * (n - i), n - .35), f: w.f + b.o });
  } }
  for (let k = 1; k < r.length; k++) if (r[k].i < r[k - 1].i + .06) r[k].i = r[k - 1].i + .06;
  for (let k = 0; k < r.length; k++) { const p = r[k + 1]?.i ?? r[k].f, g = regs.find(z => r[k].i < z.f); r[k].f = Math.max(r[k].i + .06, Math.min(p, g ? Math.max(g.f, r[k].i + .1) : p)); } return r;
}
// quebra em versos: pontuação, pausas e tamanho confortável de ler
export function versos(pals, regs, max = 38) {
  const reg = t => { let k = regs.findIndex(r => t < r.f + .12); return k < 0 ? regs.length - 1 : k; }; const L = []; let u = null, tam = 0;
  pals.forEach((w, k) => { const a = pals[k - 1], g = a ? reg(w.i + .12) !== reg(a.i + .12) : true, pt = a && /[.!?;:]$/.test(a.p), maiu = a && /^\p{Lu}/u.test(w.p) && !/^(Deus|Jesus|Maria|Brasil|João|I|I'.*)$/.test(w.p.replace(/\W+$/, '')) && u.length > 2, v = a && /,$/.test(a.p) && tam > max * .55;
    if (!u || (g && w.i - a.i > .35) || pt || maiu || v || tam + w.p.length > max) { u = []; L.push(u); tam = 0; } u.push(w); tam += w.p.length + 1; });
  for (let k = L.length - 1; k > 0; k--) if (L[k].length === 1 && L[k - 1].length < 6 && L[k][0].i - L[k - 1][L[k - 1].length - 1].f < .5) { L[k - 1].push(...L[k]); L.splice(k, 1); }
  return L;
}
// Uma letra colada pela pessoa corrige as palavras e empresta os tempos do que a IA ouviu
export function corrige(pals, texto) {
  const L = texto.split('\n').map(s => s.trim()).filter(s => s && !/^\[.*\]$/.test(s)), A = L.flatMap((l, k) => l.split(/\s+/).filter(p => limpo(p)).map(p => ({ p, l: k }))); if (!A.length || !pals.length) return null;
  const a = A.map(x => limpo(x.p)), b = pals.map(x => limpo(x.p)), n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), dif = (x, y) => { if (x === y) return 0; const s = new Set(x), i = [...new Set(y)].filter(c => s.has(c)).length, u = new Set(x + y).size; return .35 + .9 * (1 - i / u) + (x[0] === y[0] ? 0 : .15); };
  for (let i = 1; i <= n; i++) D[i][0] = i * .8; for (let j = 1; j <= m; j++) D[0][j] = j * .8;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + dif(a[i - 1], b[j - 1]), D[i - 1][j] + .8, D[i][j - 1] + .8);
  let i = n, j = m; while (i && j) { if (Math.abs(D[i][j] - D[i - 1][j - 1] - dif(a[i - 1], b[j - 1])) < 1e-4) { A[i - 1].t = pals[j - 1]; i--; j--; } else if (Math.abs(D[i][j] - D[i - 1][j] - .8) < 1e-4) i--; else j--; }
  const acha = A.filter(x => x.t).length / n; let u = 0; // sem par: divide o espaço entre as vizinhas
  for (let k = 0; k < n; k++) if (!A[k].t) { let e = k; while (e < n && !A[e].t) e++; const t0 = k ? A[k - 1].t.f ?? A[k - 1].t.i : Math.max(0, A[e]?.t.i - (e - k) * .35), t1 = e < n ? A[e].t.i : t0 + (e - k) * .4, d = Math.max(.12, (t1 - t0) / (e - k)); for (let q = k; q < e; q++) A[q].t = { i: t0 + (q - k) * d, f: t0 + (q - k + 1) * d }; k = e; }
  const r = L.map((_, k) => A.filter(x => x.l === k).map(x => ({ p: x.p, i: x.t.i, f: Math.max(x.t.f, x.t.i + .05) }))).filter(l => l.length); return { linhas: r, acha };
}
// versos com tempo fino e notas. Formato final: { i, f, t, s: [[texto, fim de palavra?, i, f, [[nota, i, f]...]]] }
export function montaVersos(c, linhas, regs) {
  const S = encaixa(c, linhas.flat(), regs), fora = []; let w0 = 0;
  linhas.forEach((l, k) => {
    const meu = S.filter(s => s.w >= w0 && s.w < w0 + l.length), prox = S.find(s => s.w >= w0 + l.length); w0 += l.length; if (!meu.length) return;
    const ult = meu[meu.length - 1], N = notasDe(c, meu, Math.min(prox?.i ?? 1e9, ult.i + 6)); const base = w0 - l.length, d = v => Math.round(v * 100) / 100;
    const s = N.map((n, q) => [n.s, q + 1 === N.length || N[q + 1].w !== n.w ? 1 : 0, d(n.i), d(n.f), n.n.map(z => [z.m, d(z.i), d(z.f)])]);
    fora.push({ i: s[0][2], f: s[s.length - 1][3], t: l.map(w => w.p).join(' '), s });
  }); return fora;
}
// Letra lida da legenda do vídeo, sem voz para conferir: sílabas divididas pelo tempo, sem notas
export function versosSemVoz(linhas) {
  const d = v => Math.round(v * 100) / 100; return linhas.map(l => { const s = []; l.forEach(w => { const x = silabas(w.p), t = x.reduce((a, y) => a + y.length + 1, 0); let i = w.i; x.forEach((y, q) => { const f = i + (w.f - w.i) * (y.length + 1) / t; s.push([y, q + 1 === x.length ? 1 : 0, d(i), d(f), []]); i = f; }); }); return { i: s[0][2], f: s[s.length - 1][3], t: l.map(w => w.p).join(' '), s }; });
}
