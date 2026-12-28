// Toca MP3 e MP4. O tempo do jogo sai daqui: segue o relógio do próprio arquivo, sem pulos.
import { ligaSom, canal } from './som.js?v=2';
export class Tocador {
  constructor(video) {
    this.el = video; this.vel = 1; this.anc = { m: 0, t: 0 }; this.desde = Infinity; this.fim = 0;
    video.playsInline = true; video.preload = 'auto';
    video.addEventListener('ended', () => { this.acabou = true; });
    for (const e of ['seeking', 'pause', 'waiting']) video.addEventListener(e, () => { this.desde = Infinity; });
  }
  ligaCanal() { const ac = ligaSom(); if (ac && !this.no) { this.no = ac.createMediaElementSource(this.el); this.no.connect(canal.musica); } }
  async carrega(blob, inicio = 0) {
    this.para(); this.url = URL.createObjectURL(blob); this.acabou = false; this.el.src = this.url; this.vel = 1;
    await new Promise((ok, erro) => {
      this.el.onloadedmetadata = ok; this.el.onerror = () => erro(new Error('arquivo')); setTimeout(() => erro(new Error('demora')), 20000); this.el.load();
    }).finally(() => { this.el.onloadedmetadata = this.el.onerror = null; });
    this.vai(inicio);
  }
  // chamar dentro do toque da pessoa: no iPhone só assim o vídeo pode começar depois sozinho
  destrava() { this.ligaCanal(); this.el.muted = true; const p = this.el.play(); return p?.then(() => { this.el.pause(); this.el.muted = false; }, () => { this.el.muted = false; }); }
  async toca() { this.ligaCanal(); this.el.muted = false; this.el.playbackRate = this.vel; await this.el.play(); }
  pausa() { this.el.pause(); }
  vai(s) { this.el.currentTime = Math.max(0, s); this.acabou = false; this.desde = Infinity; this.anc = { m: s, t: performance.now() }; }
  velocidade(v) { this.vel = v; this.el.playbackRate = v; this.desde = Infinity; }
  get tocando() { return !this.el.paused && !this.acabou; }
  // uma vez por quadro: acompanha o relógio do arquivo suavemente e corrige na hora se fugir
  bate() {
    const t = performance.now(), m = this.el.currentTime;
    if (!this.tocando || this.el.seeking || this.el.readyState < 3) { this.anc = { m, t }; this.desde = Infinity; return m; }
    const previsto = this.anc.m + (t - this.anc.t) / 1000 * this.vel, erro = m - previsto;
    if (this.desde === Infinity || Math.abs(erro) > .12) { this.anc = { m, t }; this.desde = t; } else this.anc = { m: previsto + erro * .04, t };
    return this.anc.m;
  }
  get pos() { return this.tocando && this.desde !== Infinity ? this.em(performance.now()) : this.el.currentTime; }
  // ponto da música em um instante passado do palco (ms). NaN se a música não estava tocando
  em(t) { return t < this.desde - 40 ? NaN : this.anc.m + (t - this.anc.t) / 1000 * this.vel; }
  para() { this.el.pause(); if (this.url) { this.el.removeAttribute('src'); this.el.load(); URL.revokeObjectURL(this.url); this.url = null; } }
}
