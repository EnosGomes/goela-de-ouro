// Descobre a nota da voz (método MPM). Sem tela e sem navegador: dá para testar no Node.
// entrada: amostras de -1 a 1. saída: { f: frequência em Hz ou 0, c: clareza de 0 a 1 }
export function descobreNota(amostras, taxa) {
  const pulo = taxa >= 32000 ? 2 : 1, n = Math.floor(amostras.length / pulo), t = taxa / pulo;
  const x = new Float32Array(n);
  let media = 0;
  for (let i = 0; i < n; i++) { x[i] = pulo === 2 ? (amostras[2 * i] + amostras[2 * i + 1]) / 2 : amostras[i]; media += x[i]; }
  media /= n; for (let i = 0; i < n; i++) x[i] -= media;
  const min = Math.floor(t / 1100), max = Math.min(Math.ceil(t / 70), n - 32), r = new Float32Array(max + 1);
  let energia = 0; for (let i = 0; i < n; i++) energia += x[i] * x[i];
  if (energia / n < 1e-9) return { f: 0, c: 0 };
  let m = 2 * energia;
  for (let l = 0; l <= max; l++) {
    if (l) m -= x[l - 1] * x[l - 1] + x[n - l] * x[n - l];
    let s = 0; for (let i = 0; i + l < n; i++) s += x[i] * x[i + l];
    r[l] = m > 1e-12 ? 2 * s / m : 0;
  }
  // pula o pico do começo e junta o maior ponto de cada morro
  let l = 1; while (l <= max && r[l] > 0) l++;
  const picos = []; let topo = -1;
  for (; l < max; l++) {
    if (r[l] > 0) { if (l >= min && r[l] >= r[l - 1] && r[l] >= r[l + 1] && (topo < 0 || r[l] > r[topo])) topo = l; }
    else if (topo > 0) { picos.push(topo); topo = -1; }
  }
  if (topo > 0) picos.push(topo);
  if (!picos.length) return { f: 0, c: 0 };
  const maior = Math.max(...picos.map(p => r[p])), p = picos.find(q => r[q] >= maior * .88);
  const a = r[p - 1], b = r[p], c = r[p + 1], d = a - 2 * b + c, ajuste = d ? (a - c) / (2 * d) : 0;
  return { f: t / (p + ajuste), c: Math.min(1, Math.max(0, b)) };
}
export const midiDe = f => f > 0 ? 69 + 12 * Math.log2(f / 440) : 0;
const NOTAS = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
export const nomeNota = m => m > 0 ? NOTAS[((Math.round(m) % 12) + 12) % 12] : '';
