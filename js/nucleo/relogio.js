// Acerta o relógio do celular com o do palco. Guarda as idas e voltas e confia nas mais rápidas.
export class Relogio {
  constructor() { this.v = []; }
  // a: saída do palco; b: hora no celular; c: chegada ao palco (tudo em ms)
  anota(a, b, c) { const ida = c - a; if (!(ida >= 0 && ida < 5000)) return; this.v.push({ ida, dif: b - (a + c) / 2 }); if (this.v.length > 24) this.v.shift(); }
  get pronto() { return this.v.length >= 3; }
  get diferenca() { const m = [...this.v].sort((a, b) => a.ida - b.ida).slice(0, 5); return m.length ? m.reduce((s, x) => s + x.dif, 0) / m.length : 0; }
  get ping() { const m = this.v.map(x => x.ida).slice(-9).sort((a, b) => a - b); return m.length ? m[m.length >> 1] : 0; }
  noPalco(tCelular) { return tCelular - this.diferenca; }
}
