// Junta o som do microfone em blocos de uns 33 ms e manda para a página
class Captura extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate / 30); this.b = new Float32Array(this.n); this.k = 0; this.vivo = true; this.port.onmessage = () => { this.vivo = false; }; }
  process(ent) {
    const c = ent[0]?.[0]; if (!c) return this.vivo;
    for (let i = 0; i < c.length; i++) {
      this.b[this.k++] = c[i];
      if (this.k === this.n) { this.port.postMessage({ b: this.b, t: currentTime + i / sampleRate }, [this.b.buffer]); this.b = new Float32Array(this.n); this.k = 0; }
    }
    return this.vivo;
  }
}
registerProcessor('captura', Captura);
