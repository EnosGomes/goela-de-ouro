// Pontos por afinação, de 0 a 10.000: cada nota da música vale pelo tempo que a pessoa ficou nela.
import { midiDe } from './detector.js?v=6';
import { titulo } from './pontos.js?v=6';
export const AFINA = { facil: 2.1, medio: 1.3, dificil: .75 }; // erro aceito em semitons, em qualquer oitava
export const MAXIMO = 10000;
const FOLGA = .07, CHEIO = .75, AJ = [-.3, -.25, -.2, -.15, -.1, -.05, 0, .05, .1, .15, .2];
export const dobra = (m, alvo) => alvo + ((((m - alvo + 6) % 12) + 12) % 12) - 6; // leva a voz para a oitava da música
export function notasDosVersos(versos) {
  const r = []; versos.forEach((v, k) => v.s.forEach((s, q) => { if (s[4].length) s[4].forEach((n, j) => r.push({ m: n[0], i: n[1], f: Math.max(n[2], n[1] + .06), k, q, s: j ? '' : s[0] })); else r.push({ m: 0, i: s[2], f: Math.max(s[3], s[2] + .06), k, q, s: s[0] }); })); return r.sort((a, b) => a.i - b.i);
}
export class PontuadorNotas {
  constructor({ notas, versos, inicio = 0, fim = 1e9, nivel = 'facil', limiar = -40 }) {
    Object.assign(this, { inicio, fim, limiar, limiarBase: limiar, tol: AFINA[nivel] || AFINA.facil }); this.N = notas.filter(n => n.f > inicio && n.i < fim).map(n => ({ ...n, ok: 0, a: [] }));
    this.lista = versos.map((v, k) => ({ f: v.f, k, n: this.N.filter(n => n.k === k) })).filter(v => v.n.length); this.peso = this.N.reduce((s, n) => s + n.f - n.i, 0) || 1;
    this.melodia = this.N.some(n => n.m); this.vez = 0; this.nota = 0; this.combo = 0; this.maiorCombo = 0; this.notas = []; this.longa = 0; this.presa = null; this.ultV = -9; this.ultP = -9; this.previa = []; this.eventos = []; this.pts = 0; this.aj = 0; this.prova = AJ.map(() => 0); this.vistos = 0;
  }
  acha(p) { let a = 0, b = this.N.length - 1, r = null; while (a <= b) { const m = a + b >> 1; if (this.N[m].i - FOLGA <= p) { r = m; a = m + 1; } else b = m - 1; } for (let k = r; k != null && k >= 0 && k > r - 3; k--) if (p <= this.N[k].f + FOLGA) { const n = this.N[k]; return k === r && p < n.i && k && p <= this.N[k - 1].f ? this.N[k - 1] : n; } return null; }
  vale(n) { return Math.min(1, n.ok / (n.f - n.i) / CHEIO) * (n.f - n.i) / this.peso * MAXIMO; }
  // O atraso do microfone se acerta sozinho: vê em qual deslocamento a voz combina mais com a melodia
  aprende(p, m) {
    const c = AJ.map(d => { const n = this.acha(p + d); return n?.m ? Math.abs(dobra(m, n.m) - n.m) <= 1 ? 1 : 0 : -1; }); if (c.every(x => x < 0)) return; this.vistos++;
    for (let k = 0; k < AJ.length; k++) this.prova[k] = this.prova[k] * .998 + Math.max(0, c[k]); if (this.vistos < 240 || this.vistos % 60) return;
    let b = 0; this.prova.forEach((x, k) => { if (x > this.prova[b]) b = k; }); const at = this.prova[AJ.indexOf(this.aj)] || 0; if (this.prova[b] > at * 1.12 + 6) this.aj = AJ[b];
  }
  // devolve { p, voz, m: nota na oitava da música, certo }
  entra(p0, db, f, c) {
    if (!isFinite(p0) || p0 < this.inicio - 2 || p0 > this.fim + 2) return { p: p0, voz: false, m: 0, certo: false };
    const pri = this.N[0]?.i; if (pri && p0 < pri - 1.3) { this.previa.push(db); if (this.previa.length >= 60 && this.previa.length % 30 === 0) { const v = [...this.previa].sort((a, b) => a - b); this.limiar = Math.max(this.limiarBase, Math.min(v[Math.floor(v.length * .6)] + 6, this.limiarBase + 10)); } }
    const alto = db > this.limiar, claro = c >= .6 && f > 0; if (alto && claro && this.melodia) this.aprende(p0, midiDe(f)); const p = p0 + this.aj; if (alto && claro) this.ultV = p;
    const voz = alto && (claro || Math.abs(p - this.ultV) < .12), dt = Math.max(0, Math.min(.07, p - this.ultP)); this.ultP = p; const n = this.acha(p); let m = voz && claro ? midiDe(f) : 0, certo = false;
    if (n) {
      if (!n.m) certo = voz; else if (m) { m = dobra(m, n.m); certo = Math.abs(m - n.m) <= this.tol; }
      if (certo) { this.pts -= this.vale(n); n.ok += dt; this.pts += this.vale(n); const u = n.a[n.a.length - 1], x = Math.min(n.f, Math.max(n.i, p)), y = Math.max(n.i, x - dt); if (u && y - u[1] < .09) u[1] = x; else n.a.push([y, x]); const l = this.presa; if (l && l.n === n && p - l.p < .12) { l.p = p; this.longa = Math.max(this.longa, p - l.i); } else this.presa = { n, i: p, p }; }
    } else if (m) { const z = this.N.find(q => q.f > p && q.m) || this.N[this.N.length - 1]; if (z?.m) m = dobra(m, z.m); }
    return { p, voz, m, certo };
  }
  anda(p, acabou = false) {
    while (this.nota < this.N.length && (acabou || p > this.N[this.nota].f + .16)) { // combo: nota por nota
      const n = this.N[this.nota++], q = n.ok / (n.f - n.i); if (q >= .45) { this.maiorCombo = Math.max(this.maiorCombo, ++this.combo); this.eventos.push({ t: q >= .8 ? 'perfeita' : 'boa', n, combo: this.combo, vale: Math.round(this.vale(n)) }); }
      else if (n.f - n.i > .11) { if (this.combo > 4) this.eventos.push({ t: 'perdeu', n, combo: this.combo }); this.combo = 0; } }
    const r = []; while (this.vez < this.lista.length && (acabou || p > this.lista[this.vez].n[this.lista[this.vez].n.length - 1].f + .4)) {
      const v = this.lista[this.vez], d = v.n.reduce((s, n) => s + n.f - n.i, 0), ok = v.n.reduce((s, n) => s + Math.min(n.ok, n.f - n.i), 0), total = Math.round(100 * Math.min(1, ok / d / CHEIO)); this.notas.push(total); r.push({ total, n: this.vez, k: v.k }); this.vez++; } return r;
  }
  get pontos() { return Math.round(this.pts); }
  final() {
    this.anda(1e9, true); const p = this.pontos, q = p / 10, melhor = this.notas.length ? this.notas.indexOf(Math.max(...this.notas)) : -1, com = this.N.filter(n => n.m);
    return { pontos: p, estrelas: q >= 850 ? 5 : q >= 700 ? 4 : q >= 500 ? 3 : q >= 280 ? 2 : 1, melhor: this.lista[melhor]?.k ?? -1, melhorNota: this.notas[melhor] || 0, maiorCombo: this.maiorCombo, longa: this.longa, certas: com.length ? Math.round(com.filter(n => n.ok >= (n.f - n.i) * .45).length / com.length * 100) : null, titulo: titulo(q, this), livre: false };
  }
}
