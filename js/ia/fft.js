// FFT complexa para tamanhos com fatores 2, 3 e 5 (Stockham). Sem dependências.
export class FFT {
  constructor(n) {
    this.n = n; this.fat = []; let r = n; for (const p of [4, 2, 3, 5]) while (r % p === 0) { this.fat.push(p); r /= p; }
    if (r !== 1) throw new Error('tamanho ' + n);
    this.c = new Float64Array(n); this.s = new Float64Array(n); for (let i = 0; i < n; i++) { this.c[i] = Math.cos(2 * Math.PI * i / n); this.s[i] = -Math.sin(2 * Math.PI * i / n); }
    this.br = new Float64Array(n); this.bi = new Float64Array(n);
  }
  // direta, no próprio lugar. Para a inversa: trocar re e im na chamada e dividir por n
  roda(re, im) {
    const N = this.n, { c, s } = this; let ar = re, ai = im, br = this.br, bi = this.bi, m = 1;
    for (const p of this.fat) {
      const L = N / (m * p), passo = L; // m: tamanho já pronto
      for (let k = 0; k < m; k++) for (let j = 0; j < L; j++) {
        const ini = k * L * p + j, e0 = k * L + j;
        if (p === 2) {
          const w = k * passo, a = ar[ini], b = ai[ini], x = ar[ini + L], y = ai[ini + L], tr = x * c[w] - y * s[w], ti = x * s[w] + y * c[w];
          br[e0] = a + tr; bi[e0] = b + ti; br[e0 + N / 2] = a - tr; bi[e0 + N / 2] = b - ti;
        } else if (p === 4) {
          const w = k * passo, w2 = 2 * w, w3 = 3 * w, q = N / 4, x0 = ar[ini], y0 = ai[ini]; let x = ar[ini + L], y = ai[ini + L];
          const x1 = x * c[w] - y * s[w], y1 = x * s[w] + y * c[w]; x = ar[ini + 2 * L]; y = ai[ini + 2 * L]; const x2 = x * c[w2] - y * s[w2], y2 = x * s[w2] + y * c[w2]; x = ar[ini + 3 * L]; y = ai[ini + 3 * L]; const x3 = x * c[w3] - y * s[w3], y3 = x * s[w3] + y * c[w3];
          const a = x0 + x2, b = y0 + y2, d = x0 - x2, e = y0 - y2, f = x1 + x3, g = y1 + y3, h = x1 - x3, i = y1 - y3;
          br[e0] = a + f; bi[e0] = b + g; br[e0 + q] = d + i; bi[e0 + q] = e - h; br[e0 + 2 * q] = a - f; bi[e0 + 2 * q] = b - g; br[e0 + 3 * q] = d - i; bi[e0 + 3 * q] = e + h;
        } else for (let u = 0; u < p; u++) {
          const K = k + u * m; let sr = 0, si = 0;
          for (let v = 0; v < p; v++) { const w = (v * K * passo) % N, x = ar[ini + v * L], y = ai[ini + v * L]; sr += x * c[w] - y * s[w]; si += x * s[w] + y * c[w]; }
          br[u * m * L + e0] = sr; bi[u * m * L + e0] = si;
        }
      }
      m *= p; let t = ar; ar = br; br = t; t = ai; ai = bi; bi = t;
    }
    if (ar !== re) { re.set(ar); im.set(ai); }
  }
}
export const hann = n => Float64Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / n));
