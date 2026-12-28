// Som do jogo: efeitos e música em canais separados. Nenhum som vai direto para a saída.
import { guarda, le } from '../plataforma/plataforma.js?v=6';
export const sons = { efeitos: 80, musica: 80, guia: 40, comEfeitos: true, comMusica: true, comGuia: false }; // guia: voz original
const g = le('sons', {});
for (const k of ['efeitos', 'musica', 'guia']) if (g[k] >= 0 && g[k] <= 100) sons[k] = g[k];
for (const k of ['comEfeitos', 'comMusica', 'comGuia']) if (typeof g[k] === 'boolean') sons[k] = g[k];
const CHAVE = { efeitos: 'comEfeitos', musica: 'comMusica', guia: 'comGuia' };
export const canal = {};
export let ac = null;
const volume = q => sons[CHAVE[q]] ? (sons[q] / 100) ** 1.5 : 0;
export function ligaSom() {
  if (ac) { if (!document.hidden && ac.state !== 'running') ac.resume(); return ac; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const fim = ac.createDynamicsCompressor(); fim.threshold.value = -6; fim.connect(ac.destination);
    for (const q in CHAVE) { canal[q] = ac.createGain(); canal[q].gain.value = volume(q); canal[q].connect(fim); }
    canal.escuta = ac.createAnalyser(); canal.escuta.fftSize = 512; canal.musica.connect(canal.escuta);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ac.resume(); });
  } catch { ac = null; }
  return ac;
}
// quanto o som demora para sair da caixa, segundo o navegador. A letra na tela só espera isso
export const atrasoSaida = () => Math.max(0, Math.min(.35, ac?.outputLatency || ac?.baseLatency || 0));
export function mudaSom(m, lembra = true) {
  Object.assign(sons, m); if (lembra) guarda('sons', sons);
  if (ac) for (const q in CHAVE) canal[q].gain.setTargetAtTime(volume(q), ac.currentTime, .03);
}
export function nota(f0, f1, dur, vol = .2, tipo = 'sine', em = 0, saida = canal.efeitos) {
  if (!ac) return;
  const t = ac.currentTime + em, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(saida); o.start(t); o.stop(t + dur + .02);
}
function chiado(dur, vol, freq, em = 0) {
  if (!ac) return;
  const t = ac.currentTime + em, b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.value = vol; s.connect(f).connect(g).connect(canal.efeitos); s.start(t);
}
export const toca = {
  clique: () => nota(520, 700, .07, .12, 'triangle'),
  conta: () => nota(440, 440, .16, .25, 'triangle'),
  vai: () => { nota(880, 880, .35, .25, 'triangle'); nota(1108, 1108, .35, .14, 'triangle'); },
  boa: () => { nota(660, 660, .12, .1); nota(990, 990, .2, .1, 'sine', .08); },
  tomate: () => { chiado(.25, .5, 500); nota(190, 60, .2, .25); },
  liga: () => { nota(392, 392, .1, .16, 'triangle'); nota(587, 587, .2, .16, 'triangle', .1); },
  caiu: () => nota(330, 150, .35, .2, 'triangle'),
  palmas: n => { for (let i = 0; i < n; i++) chiado(.06, .25, 1100 + Math.random() * 1500, Math.random() * 2.6 * (i / n + .3)); },
};
