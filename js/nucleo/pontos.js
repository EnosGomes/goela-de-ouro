// Regras dos pontos. Sem tela, sem som, sem rede.
import { midiDe } from './detector.js?v=6';
export const NIVEIS = {
  facil: { nome: 'Fácil', cheio: .35, zero: 1.1 },
  medio: { nome: 'Médio', cheio: .25, zero: .85 },
  dificil: { nome: 'Difícil', cheio: .15, zero: .55 },
};
const FOLGA = .18, ESPERA = .5;
const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Pedaços em que houve voz entre a e b. Buraquinhos (consoantes, respiro curto) são emendados.
function vozes(q, a, b) {
  const s = [];
  for (const x of q) {
    if (!x.voz || x.p < a || x.p > b) continue;
    const u = s[s.length - 1];
    if (u && x.p - u[1] <= FOLGA) u[1] = x.p; else s.push([x.p, x.p]);
  }
  return s.filter(([i, f]) => f - i >= .05);
}
const nota = (erro, n) => limita((n.zero - erro) / (n.zero - n.cheio));

// Firmeza: parte do canto em que a nota não treme mais que meio tom em volta do meio
function firmeza(q) {
  const v = q.filter(x => x.voz); let bons = 0, total = 0;
  for (let i = 0; i < v.length; i++) {
    const viz = v.slice(Math.max(0, i - 3), i + 4).filter(x => Math.abs(x.p - v[i].p) < .2 && x.m).map(x => x.m).sort((a, b) => a - b);
    total++;
    if (v[i].m && viz.length >= 4 && Math.abs(v[i].m - viz[viz.length >> 1]) < .7) bons++;
  }
  return total ? limita(bons / total / .8) : 0;
}

export function notaDoTrecho(q, t, antes, depois, nivel) {
  const n = NIVEIS[nivel] || NIVEIS.facil, dur = t.f - t.i;
  const de = Math.max(t.i - 1.2, antes == null ? -9 : (antes + t.i) / 2), ate = Math.min(t.f + 1.2, depois == null ? 1e9 : (t.f + depois) / 2);
  const perto = q.filter(x => x.p >= de && x.p <= ate), s = vozes(perto, de, ate);
  const dentro = vozes(perto, t.i, t.f).reduce((a, [i, f]) => a + Math.min(f, t.f) - Math.max(i, t.i) + .033, 0) / dur;
  if (dentro < .15) return { total: 0, ritmo: 0, energia: 0, firme: 0 };
  // entrada: a hora em que a voz começou, perto do começo do trecho
  let entrada = 0, saida = 0;
  if (t.i - de < .3) entrada = s.some(([i, f]) => i <= t.i + n.cheio + .1 && f > t.i) ? 1 : 0;
  else for (const [i] of s) if (i > de + .05) entrada = Math.max(entrada, nota(Math.abs(i - t.i), n));
  if (ate - t.f < .3) saida = s.some(([i, f]) => f >= t.f - n.cheio - .1 && i < t.f) ? 1 : 0;
  else for (const [i, f] of s) if (f < ate - .05 && i < t.f) saida = nota(Math.abs(f - t.f), n);
  const ritmo = .6 * entrada + .4 * saida, energia = limita(dentro / .72), firme = firmeza(perto.filter(x => x.p >= t.i && x.p <= t.f));
  return { total: Math.round(50 * ritmo + 30 * energia + 20 * firme * Math.min(1, dentro / .4)), ritmo, energia, firme };
}

export class Pontuador {
  // trechos: [{ i, f }] em segundos da música. Sem trechos, é o modo livre.
  constructor({ trechos = [], inicio = 0, fim = 0, nivel = 'facil', limiar = -40 }) {
    Object.assign(this, { trechos, inicio, fim, nivel, limiar, limiarBase: limiar });
    this.livre = !trechos.length;
    if (this.livre) { // janelas de 5 s
      this.janelas = []; for (let t = inicio; t < fim - 1; t += 5) this.janelas.push({ i: t, f: Math.min(fim, t + 5) });
    }
    this.lista = this.livre ? this.janelas : trechos;
    this.peso = this.lista.reduce((s, t) => s + (t.f - t.i), 0) || 1;
    this.q = []; this.vez = 0; this.soma = 0; this.combo = 0; this.maiorCombo = 0; this.notas = [];
    this.longa = 0; this.presa = null; this.ultimaVoz = -9; this.previa = [];
  }
  // p: ponto da música; db: volume; f: frequência; c: clareza. Devolve se contou como voz
  entra(p, db, f, c) {
    if (!isFinite(p) || p < this.inicio - 2 || p > this.fim + 2) return false;
    // Antes do primeiro trecho o microfone só ouve a caixa de som: serve para subir o corte
    const primeiro = this.trechos[0]?.i;
    if (primeiro && p < primeiro - 1.3) { this.previa.push(db); if (this.previa.length >= 60 && this.previa.length % 30 === 0) this.sobeCorte(); }
    const alto = db > this.limiar, claro = c >= .6;
    if (alto && claro) this.ultimaVoz = p;
    const voz = alto && (claro || Math.abs(p - this.ultimaVoz) < .15), m = voz && claro ? midiDe(f) : 0;
    let k = this.q.length; while (k && this.q[k - 1].p > p) k--;
    this.q.splice(k, 0, { p, voz, m });
    if (this.q.length > 600) this.q.splice(0, 200);
    if (m) {
      const a = this.presa;
      if (a && p - a.p < .14 && Math.abs(m - a.m) < .9) { a.p = p; a.m += (m - a.m) * .15; this.longa = Math.max(this.longa, p - a.i); }
      else this.presa = { i: p, p, m };
    }
    return voz;
  }
  sobeCorte() { const v = [...this.previa].sort((a, b) => a - b), meio = v[Math.floor(v.length * .6)]; this.limiar = Math.max(this.limiarBase, Math.min(meio + 6, this.limiarBase + 10)); }
  // chamar sempre, com o ponto atual da música. Devolve os trechos que acabaram de fechar
  anda(p, acabou = false) {
    const saiu = [];
    while (this.vez < this.lista.length && (acabou || p > this.lista[this.vez].f + 1.2 + ESPERA)) {
      const t = this.lista[this.vez]; let r;
      if (this.livre) {
        const q = this.q.filter(x => x.p >= t.i && x.p <= t.f), tem = vozes(q, t.i, t.f).reduce((s, [i, f]) => s + f - i + .033, 0) / (t.f - t.i);
        const e = limita(tem / .5), fi = firmeza(q); r = { total: Math.round(60 * e + 40 * fi * Math.min(1, tem / .25)), ritmo: 0, energia: e, firme: fi };
      } else r = notaDoTrecho(this.q, t, this.lista[this.vez - 1]?.f, this.lista[this.vez + 1]?.i, this.nivel);
      if (r.total >= 60) { this.combo++; this.maiorCombo = Math.max(this.maiorCombo, this.combo); } else if (!this.livre || r.total < 20) this.combo = 0;
      this.soma += r.total * (t.f - t.i); this.notas.push(r.total);
      saiu.push({ ...r, n: this.vez, combo: this.combo }); this.vez++;
    }
    return saiu;
  }
  get pontos() { return Math.round(this.soma / this.peso * 10); } // de 0 a 1000
  final() {
    this.anda(1e9, true);
    const p = this.pontos, melhor = this.notas.length ? this.notas.indexOf(Math.max(...this.notas)) : -1;
    return { pontos: p, estrelas: p >= 850 ? 5 : p >= 700 ? 4 : p >= 500 ? 3 : p >= 280 ? 2 : 1, melhor, melhorNota: this.notas[melhor] || 0,
      maiorCombo: this.maiorCombo, longa: this.longa, titulo: titulo(p, this), livre: this.livre };
  }
}
export function titulo(p, j) {
  if (p < 40) return 'Plateia muda de nascença';
  if (j.longa > 4) return 'Pulmão de mergulhador';
  if (p >= 930) return 'Goela de Ouro legítima';
  if (p >= 850) return 'Dono do palco';
  if (p >= 700) return 'Estrela da firma';
  if (p >= 500) return 'Cantor de carro, vidro fechado';
  if (p >= 280) return 'Rei do chuveiro elétrico';
  return 'Corajoso, isso ninguém tira';
}
