// Toca as músicas. Dois jeitos com os mesmos botões:
// - arquivo comum (MP3 ou MP4): segue o relógio do próprio arquivo;
// - karaokê da IA: playback e voz original na memória, sempre juntos, com o vídeo mudo acompanhando.
import { ligaSom, canal } from './som.js?v=5';
export class Tocador {
  constructor(video) {
    this.el = video; this.vel = 1; this.anc = { m: 0, t: 0 }; this.desde = Infinity; this.buf = null; this.pm = 0;
    video.playsInline = true; video.preload = 'auto'; video.addEventListener('ended', () => { if (!this.buf) this.acabou = true; });
    for (const e of ['seeking', 'pause', 'waiting']) video.addEventListener(e, () => { if (!this.buf) this.desde = Infinity; });
  }
  ligaCanal() { const ac = ligaSom(); if (ac && !this.no) { this.no = ac.createMediaElementSource(this.el); this.no.connect(canal.musica); } return ac; }
  async carrega(blob, inicio = 0, { voz, video } = {}) {
    this.para(); this.acabou = false; this.vel = 1; const src = voz ? video : blob;
    if (voz) { const ac = this.ligaCanal(), abre = async b => ac.decodeAudioData(await b.arrayBuffer()); const [a, b] = await Promise.all([abre(blob), abre(voz)]); this.buf = { a, b }; }
    if (src) {
      this.url = URL.createObjectURL(src); this.el.src = this.url;
      await new Promise((ok, erro) => { this.el.onloadedmetadata = ok; this.el.onerror = () => erro(new Error('arquivo')); setTimeout(() => erro(new Error('demora')), 20000); this.el.load(); }).finally(() => { this.el.onloadedmetadata = this.el.onerror = null; });
    }
    this.vai(inicio);
  }
  // chamar dentro do toque da pessoa: no iPhone só assim o som pode começar depois sozinho
  destrava() { this.ligaCanal(); if (!this.url) return; this.el.muted = true; const p = this.el.play(), fim = () => { this.el.pause(); this.el.muted = !!this.buf; }; return p?.then(fim, () => { this.el.muted = !!this.buf; }); }
  async toca() {
    const ac = this.ligaCanal();
    if (!this.buf) { this.el.muted = false; this.el.playbackRate = this.vel; return this.el.play(); }
    if (this.fontes) return; await ac.resume(); this.t0 = ac.currentTime + .05; this.fontes = [['a', canal.musica], ['b', canal.guia]].map(([k, c]) => { const s = ac.createBufferSource(); s.buffer = this.buf[k]; s.playbackRate.value = this.vel; s.connect(c); s.start(this.t0, Math.min(this.pm, s.buffer.duration)); return s; }); this.desde = Infinity;
    if (this.url) { this.el.muted = true; this.el.playbackRate = this.vel; this.el.currentTime = this.pm; this.el.play().catch(() => {}); }
  }
  get agora() { return this.fontes ? Math.max(this.pm, this.pm + (ligaSom().currentTime - this.t0) * this.vel) : this.pm; }
  solta() { if (this.fontes) { this.pm = this.agora; for (const s of this.fontes) { try { s.stop(); } catch {} s.disconnect(); } this.fontes = null; } this.desde = Infinity; }
  pausa() { if (this.buf) this.solta(); this.el.pause(); }
  vai(s) {
    s = Math.max(0, s); this.acabou = false; this.desde = Infinity; this.anc = { m: s, t: performance.now() };
    if (this.buf) { const t = !!this.fontes; this.solta(); this.pm = s; if (this.url) this.el.currentTime = s; if (t) this.toca(); } else this.el.currentTime = s;
  }
  velocidade(v) { if (this.buf) { const t = !!this.fontes; this.solta(); this.vel = v; if (t) this.toca(); } else { this.vel = v; this.el.playbackRate = v; } this.desde = Infinity; }
  get tocando() { return this.buf ? !!this.fontes && !this.acabou : !this.el.paused && !this.acabou; }
  get temVideo() { return !!this.url && this.el.videoWidth > 0; }
  // uma vez por quadro: acompanha o relógio suavemente e corrige na hora se fugir
  bate() {
    const t = performance.now(), m = this.buf ? this.agora : this.el.currentTime;
    if (this.buf && this.fontes) { if (m >= this.buf.a.duration - .02) this.acabou = true; if (this.url && !this.el.seeking && Math.abs(this.el.currentTime - m) > .15 && m < this.el.duration - .3) this.el.currentTime = m + .03; }
    if (!this.tocando || (!this.buf && (this.el.seeking || this.el.readyState < 3))) { this.anc = { m, t }; this.desde = Infinity; return m; }
    const previsto = this.anc.m + (t - this.anc.t) / 1000 * this.vel, erro = m - previsto;
    if (this.desde === Infinity || Math.abs(erro) > .12) { this.anc = { m, t }; this.desde = t; } else this.anc = { m: previsto + erro * .04, t }; return this.anc.m;
  }
  get pos() { return this.tocando && this.desde !== Infinity ? this.em(performance.now()) : this.buf ? this.agora : this.el.currentTime; }
  em(t) { return t < this.desde - 40 ? NaN : this.anc.m + (t - this.anc.t) / 1000 * this.vel; }
  para() { if (this.buf) this.solta(); this.buf = null; this.pm = 0; this.el.pause(); if (this.url) { this.el.removeAttribute('src'); this.el.load(); URL.revokeObjectURL(this.url); this.url = null; } }
}
