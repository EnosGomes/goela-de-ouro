// Música de teste, original, feita na hora. Serve para experimentar o jogo sem enviar nada.
import { silabas } from '../ia/silabas.js?v=6';
const T = 60 / 104; // um tempo
const FRASES = [ // [verso, [[nota, tempos]...]]
  ['Liguei a goela na tomada', [[67, 1], [67, .5], [69, .5], [71, 1], [69, .5], [67, .5], [64, 1.5]]],
  ['e o bairro inteiro acordou', [[62, .5], [64, .5], [67, 1], [67, .5], [69, .5], [67, 2]]],
  ['O cachorro pediu bis', [[71, 1], [71, .5], [72, .5], [74, 1], [72, .5], [71, 1.5]]],
  ['e a vizinha desmaiou', [[69, .5], [71, .5], [72, 1], [71, .5], [69, .5], [67, 2]]],
  ['Canta, goela, canta', [[74, 1], [74, .5], [72, .5], [71, 1], [67, 2]]],
  ['que o tomate é de papel', [[69, .5], [69, .5], [71, 1], [72, .5], [71, .5], [69, 2]]],
  ['Se a voz sair torta', [[67, .5], [69, .5], [71, 1], [74, 1], [72, 1.5]]],
  ['a gente aplaude o chapéu', [[71, .5], [71, .5], [69, 1], [69, .5], [66, .5], [67, 2.5]]],
];
const ACORDES = [[43, 59, 62, 67], [48, 60, 64, 67], [50, 57, 62, 66], [43, 59, 62, 67]];
export async function fazDemo() {
  const taxa = 32000, dur = 8 * T + FRASES.length * 8 * T + 3, ac = new OfflineAudioContext(1, Math.ceil(dur * taxa), taxa), hz = m => 440 * 2 ** ((m - 69) / 12);
  const fim = ac.createDynamicsCompressor(); fim.connect(ac.destination);
  const som = (m, t, d, v, tipo, corte = 4000) => {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = tipo; o.frequency.value = hz(m); f.frequency.value = corte;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.setTargetAtTime(v * .55, t + .03, .12); g.gain.setTargetAtTime(0, t + d * .86, .04);
    o.connect(f).connect(g).connect(fim); o.start(t); o.stop(t + d + .3);
  };
  const rui = ac.createBuffer(1, taxa * .2, taxa), d = rui.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 900);
  const bate = (t, v, f) => { const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); q.type = 'highpass'; q.frequency.value = f; s.buffer = rui; g.gain.value = v; s.connect(q).connect(g).connect(fim); s.start(t); };
  const bumbo = t => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); g.gain.setValueAtTime(.7, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(fim); o.start(t); o.stop(t + .3); };
  const compassos = 2 + FRASES.length * 2;
  for (let c = 0; c < compassos; c++) {
    const t = c * 4 * T, a = ACORDES[c % 4]; // zabumba e triângulo, no jeito de um xote
    bumbo(t); bumbo(t + 1.5 * T); bumbo(t + 2 * T); bumbo(t + 3.5 * T); bate(t + T, .3, 1200); bate(t + 3 * T, .3, 1200);
    for (let k = 0; k < 8; k++) bate(t + k * T / 2, k % 2 ? .13 : .06, 6500);
    som(a[0], t, 1.4 * T, .3, 'triangle', 700); som(a[0] + 7, t + 2 * T, 1.4 * T, .26, 'triangle', 700);
    for (const n of a.slice(1)) for (const k of [.5, 1.5, 2.5, 3.5]) som(n, t + k * T, .3 * T, .05, 'sawtooth', 1800);
  }
  const trechos = [], versos = [];
  FRASES.forEach(([, notas], k) => {
    let t = (8 + k * 8) * T; const i = t;
    for (const [m, n] of notas) { som(m, t, n * T, .16, 'square', 1500); t += n * T; }
    // sílabas espalhadas pelas notas do verso, como a IA faria
    const S = FRASES[k][0].split(' ').flatMap(w => silabas(w).map((s, q, a) => [s, q + 1 === a.length ? 1 : 0])), tot = notas.reduce((s, n) => s + n[1], 0); let a = i; const N = notas.map(([m, n]) => { const r = [m, +a.toFixed(3), +(a + n * T * .94).toFixed(3)]; a += n * T; return r; });
    const s = S.map(([x, f], q) => { const t0 = i + tot * T * q / S.length, t1 = i + tot * T * (q + 1) / S.length; return [x, f, +t0.toFixed(3), +t1.toFixed(3), []]; }); for (const n of N) { let b = s[0]; for (const x of s) if (x[2] <= n[1] + .01) b = x; b[4].push(n); }
    for (let q = 0; q < s.length; q++) if (!s[q][4].length) { const u = s.slice(0, q).reverse().find(x => x[4].length); const n = u[4][u[4].length - 1]; if (n[2] - s[q][2] > .08) { s[q][4].push([n[0], s[q][2], n[2]]); n[2] = +(s[q][2] - .02).toFixed(3); } else s[q][4].push([n[0], s[q][2], +(s[q][2] + .12).toFixed(3)]); }
    versos.push({ i: +i.toFixed(2), f: +(t - .1).toFixed(2), t: FRASES[k][0], s });
    trechos.push({ i: +i.toFixed(2), f: +(t - .1).toFixed(2) });
  });
  const b = (await ac.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + b.length * 2)), tx = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  tx(0, 'RIFF'); v.setUint32(4, 36 + b.length * 2, true); tx(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, taxa, true); v.setUint32(28, taxa * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tx(36, 'data'); v.setUint32(40, b.length * 2, true);
  for (let i = 0; i < b.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, b[i])) * 32000, true);
  return { blob: new Blob([v], { type: 'audio/wav' }), musica: { id: 'demo', demo: true, titulo: 'Goela na Tomada', cantor: 'Música de teste', tipo: 'mp3', dur, inicio: 0, fim: dur, nivel: 'facil', letra: FRASES.map(f => f[0]).join('\n'), trechos, versos } };
}
