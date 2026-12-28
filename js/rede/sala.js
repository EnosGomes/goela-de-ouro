// Lado do palco: abre a sala e recebe os celulares
import { PREFIXO, opcoes, biblioteca } from './config.js?v=6';
import { aleatorio, guardaSessao, leSessao } from '../plataforma/plataforma.js?v=6';
export class Sala {
  constructor({ aoMsg, aoSair, aoEstado }) { Object.assign(this, { aoMsg, aoSair, aoEstado, estado: 'fechada', cons: new Set() }); this.codigo = leSessao('sala') || aleatorio(6); guardaSessao('sala', this.codigo); }
  muda(e) { this.estado = e; this.aoEstado(e); }
  async abre() {
    if (this.peer && !this.peer.destroyed) return;
    this.muda('abrindo');
    try { await biblioteca(); } catch { return this.muda('erro'); }
    const p = this.peer = new window.Peer(PREFIXO + this.codigo, opcoes());
    p.on('open', () => { this.falhas = 0; this.muda('aberta'); });
    p.on('connection', c => this.recebe(c));
    p.on('disconnected', () => { if (!p.destroyed && this.peer === p) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
    p.on('error', e => {
      if (['peer-unavailable', 'webrtc'].includes(e.type)) return;
      // o código fica preso alguns segundos quando a página recarrega: tentar de novo
      if (this.estado === 'aberta' && e.type === 'network') return;
      p.destroy(); this.falhas = (this.falhas || 0) + 1;
      if (this.falhas > 8) { this.falhas = 0; return this.muda('erro'); }
      setTimeout(() => { if (this.peer === p) this.abre(); }, 2500);
    });
  }
  recebe(c) {
    if (this.cons.size >= 12) return c.close();
    this.cons.add(c); let conta = 0, seg = 0; c.vivo = performance.now();
    c.on('data', m => {
      const s = Math.floor(performance.now() / 1000); if (s !== seg) { seg = s; conta = 0; }
      if (++conta > 90) { if (conta > 400) c.close(); return; }
      if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.k !== 'string') return;
      c.vivo = performance.now(); this.aoMsg(c, m);
    });
    const fim = () => { if (this.cons.delete(c)) this.aoSair(c); };
    c.on('close', fim); c.on('error', fim); c.fim = () => { fim(); try { c.close(); } catch {} };
    setTimeout(() => { if (!c.dono) c.fim(); }, 12000);
  }
  manda(c, m) { try { if (c?.open) c.send(m); } catch {} }
  fecha() { for (const c of [...this.cons]) { this.manda(c, { k: 'fora', m: 'O palco fechou.' }); } const p = this.peer; this.peer = null; setTimeout(() => p?.destroy(), 200); this.muda('fechada'); }
}
