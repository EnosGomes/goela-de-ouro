// Abre o microfone deste aparelho e devolve, 30 vezes por segundo, { t, db, f, c }
import { abreMicrofone } from '../plataforma/plataforma.js?v=5';
import { descobreNota } from '../nucleo/detector.js?v=5';
export class Captador {
  constructor(aoQuadro, aoCair = () => {}) { this.aoQuadro = aoQuadro; this.aoCair = aoCair; this.mudo = false; this.difs = []; }
  get ligado() { return !!this.fluxo; }
  async liga() {
    // o AudioContext precisa nascer no toque da pessoa, antes de esperar a permissão (iPhone)
    this.ac ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.ac.resume();
    const fluxo = await abreMicrofone();
    this.fluxo = fluxo;
    const faixa = fluxo.getAudioTracks()[0];
    this.ajustes = faixa.getSettings?.() || {};
    faixa.onended = () => { if (this.fluxo === fluxo) { this.solta(); this.aoCair(); } };
    if (!this.modulo) { await this.ac.audioWorklet.addModule(new URL('./captura-worklet.js?v=5', import.meta.url)); this.modulo = true; }
    await this.ac.resume();
    this.fonte = this.ac.createMediaStreamSource(fluxo);
    this.no = new AudioWorkletNode(this.ac, 'captura', { numberOfInputs: 1, numberOfOutputs: 1 });
    const calado = this.ac.createGain(); calado.gain.value = 0;
    this.fonte.connect(this.no).connect(calado).connect(this.ac.destination);
    this.jan = new Float32Array(2048); this.difs = [];
    this.no.port.onmessage = e => this.bloco(e.data);
  }
  bloco({ b, t }) {
    // relógio do som para relógio da página: a menor diferença recente é a que menos esperou na fila
    const agora = performance.now(); this.difs.push(agora - t * 1000); if (this.difs.length > 150) this.difs.shift();
    this.ultimo = agora;
    const dif = Math.min(...this.difs), n = b.length;
    this.jan.copyWithin(0, n); this.jan.set(b, this.jan.length - n);
    let s = 0; for (let i = 0; i < n; i++) s += b[i] * b[i];
    const db = this.mudo ? -100 : Math.max(-100, 10 * Math.log10(s / n + 1e-10));
    const { f, c } = db > -65 ? descobreNota(this.jan, this.ac.sampleRate) : { f: 0, c: 0 };
    this.aoQuadro({ t: t * 1000 + dif - n / this.ac.sampleRate * 500, db, f, c });
  }
  // depois de bloquear a tela ou atender uma ligação
  async volta() {
    if (!this.fluxo) return;
    const f = this.fluxo.getAudioTracks()[0];
    if (this.ac.state !== 'running') await this.ac.resume().catch(() => {});
    if (f.readyState === 'ended' || performance.now() - (this.ultimo || 0) > 2500) { this.solta(); await this.liga(); }
    this.difs = [];
  }
  solta() { this.no?.port.postMessage(0); this.no?.disconnect(); this.fonte?.disconnect(); this.fluxo?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.fluxo = null; }
  desliga() { this.solta(); this.ac?.close().catch(() => {}); this.ac = null; this.modulo = false; }
}
