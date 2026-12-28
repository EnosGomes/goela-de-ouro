// Quem canta: celulares, o microfone deste aparelho e o cantor de teste. Todos viram os mesmos quadros.
import { Sala } from '../rede/sala.js?v=5';
import { num, limpaNome } from '../rede/config.js?v=5';
import { Relogio } from '../nucleo/relogio.js?v=5';
import { Captador } from '../audio/captador.js?v=5';
import { VERSAO } from '../versao.js?v=5';
import { guarda, le } from '../plataforma/plataforma.js?v=5';
import { toca } from '../audio/som.js?v=5';
export const CORES = [['#ff5a3c', 'vermelho'], ['#38c6d9', 'azul'], ['#ffc531', 'amarelo'], ['#8fd14f', 'verde']];
const MAX = 4;
export class Cantores extends EventTarget {
  constructor() {
    super(); this.lista = []; this.fora = new Set(); this.ajustes = le('calib', {});
    this.sala = new Sala({ aoMsg: (c, m) => this.msg(c, m), aoSair: c => this.saiu(c), aoEstado: () => this.mudou() });
    setInterval(() => this.pulso(), 1000);
  }
  mudou() { this.dispatchEvent(new Event('mudou')); }
  get(slot) { return this.lista.find(c => c.slot === slot); }
  novo(tipo, id, nome) {
    const slot = [0, 1, 2, 3].find(s => !this.get(s)); if (slot == null || this.lista.length >= MAX) return null;
    const a = this.ajustes[id] || {};
    const c = { slot, tipo, id, nome, cor: CORES[slot][0], ligado: true, micro: tipo !== 'celular', mudo: false, limiar: num(a.limiar, -75, -8) ?? -40, atraso: num(a.atraso, 0, 800) ?? (tipo === 'teste' ? 0 : 60), calibrado: !!a.limiar || tipo === 'teste', relogio: new Relogio(), db: -100, f: 0, c: 0, demora: 0, demoras: [] };
    this.lista.push(c); this.lista.sort((a, b) => a.slot - b.slot); return c;
  }
  guardaAjuste(c) { if (c.tipo === 'teste') return; this.ajustes[c.id] = { limiar: c.limiar, atraso: c.atraso }; const k = Object.keys(this.ajustes); if (k.length > 40) delete this.ajustes[k[0]]; guarda('calib', this.ajustes); }
  quadro(c, q) { // q.t já no relógio do palco
    c.db = q.db; c.f = q.f; c.c = q.c;
    if (c.tipo !== 'teste') { c.demoras.push(performance.now() - q.t); if (c.demoras.length > 45) c.demoras.shift(); }
    this.aoQuadro?.(c, q);
  }
  msg(con, m) {
    if (m.k === 'ola') {
      const id = String(m.id || ''); if (!/^[A-Z2-9]{12}$/.test(id) || con.dono) return;
      const recusa = t => { this.sala.manda(con, { k: 'fora', m: t }); con.dono = 'recusado'; setTimeout(() => con.fim(), 400); };
      if (m.v !== VERSAO) return recusa(m.v > VERSAO ? 'O palco está com uma versão antiga. Recarregue a página do palco.' : 'O jogo foi atualizado. Recarregue esta página.');
      if (this.fora.has(id)) return recusa('O palco tirou este celular da sala.');
      const nome = limpaNome(m.nome) || 'Cantor'; let c = this.lista.find(x => x.id === id);
      if (c) { if (c.con && c.con !== con) { const v = c.con; c.con = null; v.fim(); } c.nome = nome; c.ligado = true; } else c = this.novo('celular', id, nome);
      if (!c) return recusa('A sala já tem 4 microfones.');
      con.dono = c; c.con = con; c.micro = false; c.relogio = new Relogio(); c.demoras = [];
      this.sala.manda(con, { k: 'bem', slot: c.slot, cor: c.cor });
      for (let i = 0; i < 6; i++) setTimeout(() => this.ping(c), i * 120);
      toca.liga(); this.mudou(); this.dispatchEvent(new CustomEvent('voltou', { detail: c })); return;
    }
    const c = con.dono; if (!c || c.con !== con) return;
    if (m.k === 'pong') { const a = num(m.a, 0, 1e12), b = num(m.b, 0, 1e12); if (a != null && b != null) c.relogio.anota(a, b, performance.now()); }
    else if (m.k === 'n' && c.relogio.pronto) {
      const t = num(m.t, 0, 1e12), db = num(m.d, -100, 0), f = num(m.f, 0, 1200), cl = num(m.c, 0, 1); if ([t, db, f, cl].includes(null)) return;
      const p = c.relogio.noPalco(t), agora = performance.now(); if (p > agora + 100 || p < agora - 2500) return;
      if (!c.micro) { c.micro = true; this.mudou(); }
      this.quadro(c, { t: p, db, f, c: cl });
    } else if (m.k === 'mic') { c.micro = m.l === true; this.mudou(); }
    else if (m.k === 'mudo') { c.mudo = m.m === true; this.mudou(); }
    else if (m.k === 'tchau') this.tira(c);
  }
  ping(c) { if (c.con) this.sala.manda(c.con, { k: 'ping', a: performance.now() }); }
  pulso() {
    const agora = performance.now();
    for (const c of this.lista) {
      if (c.con) { this.ping(c); if (agora - c.con.vivo > 6000) c.con.fim(); }
      if (c.tipo !== 'teste' && c.demoras.length) { const d = [...c.demoras].sort((a, b) => a - b); c.demora = d[d.length >> 1]; }
    }
    this.dispatchEvent(new Event('pulso'));
  }
  saiu(con) { const c = con.dono; if (c?.con !== con) return; c.con = null; c.ligado = false; c.micro = false; c.db = -100; toca.caiu(); this.mudou(); this.dispatchEvent(new CustomEvent('caiu', { detail: c })); }
  tira(c, banir = false) {
    if (banir) { this.fora.add(c.id); this.sala.manda(c.con, { k: 'fora', m: 'O palco tirou este celular da sala.' }); }
    const con = c.con; c.con = null; if (con) setTimeout(() => con.fim(), 300);
    c.capta?.desliga(); clearInterval(c.passo); this.lista = this.lista.filter(x => x !== c); c.ligado = false; this.mudou();
    this.dispatchEvent(new CustomEvent('caiu', { detail: c }));
  }
  async local() {
    const velho = this.lista.find(c => c.tipo === 'local'); if (velho) return velho;
    let c; const cap = new Captador(q => { if (c) this.quadro(c, q); }, () => { if (c) { c.ligado = false; this.mudou(); this.dispatchEvent(new CustomEvent('caiu', { detail: c })); } });
    try { await cap.liga(); } catch (e) { cap.desliga(); throw e; }
    c = this.novo('local', 'local', 'Este aparelho'); if (!c) { cap.desliga(); return null; }
    c.capta = cap; this.mudou(); return c;
  }
  // voz simulada: canta quase no tempo certo, com uns escorregões
  teste() {
    const velho = this.lista.find(c => c.tipo === 'teste'); if (velho) return velho;
    const c = this.novo('teste', 'teste', 'Cantor de teste'); if (!c) return null;
    let n = 0;
    c.passo = setInterval(() => {
      const t = performance.now(), j = this.situacao?.(t), v = j?.trechos, p = j?.p; n++; let canta = !j || j.livre && Math.sin((p || 0) * .9) > -.5, m = 60 + [0, 4, 7, 5, 2, 9][Math.floor((p ?? n / 30) * 1.4) % 6];
      if (j?.notas) { const q = j.notas.find(z => p >= z.i && p <= z.f); canta = !!q && q.k % 5 !== 3; if (q?.m) m = q.m - 12 + (q.k % 4 === 2 ? 1.6 : 0); }
      else if (v?.length) canta = v.some((x, i) => { const d = Math.sin(i * 7.3) * .22; return i % 6 !== 4 && p >= x.i + d && p <= x.f + d * .6; });
      if (j?.parado) canta = false; m += .25 * Math.sin(n / 1.4);
      this.quadro(c, canta ? { t, db: -20 + 4 * Math.sin(n / 5), f: 440 * 2 ** ((m - 69) / 12), c: .93 } : { t, db: -62, f: 0, c: .2 });
    }, 33);
    this.mudou(); return c;
  }
  avisa(c, m) { if (c?.con) this.sala.manda(c.con, m); }
}
