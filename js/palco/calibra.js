// Calibragem de uns 12 s: silêncio, caixa de som e voz. Também mede o atraso da caixa com bipes.
import { ac, ligaSom, nota, canal } from '../audio/som.js?v=3';
const dorme = ms => new Promise(r => setTimeout(r, ms));
const parte = (v, p) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : -100; };
export async function calibra(c, ouve, diz, segue) {
  ligaSom(); let q = []; const para = ouve((x, y) => { if (x === c) q.push(y); });
  const etapa = async (titulo, texto, ms) => { diz(titulo, texto, ms); await dorme(300); q = []; await dorme(ms); if (!segue()) throw new Error('cancelado'); return q; };
  try {
    const silencio = (await etapa('Silêncio', 'Ninguém fala, por 3 segundos.', 3000)).map(x => x.db);
    if (silencio.length < 25) throw new Error('sem-som');
    // música curta na altura do jogo
    for (let i = 0; i < 12; i++) for (const n of [48, 60, 64, 67]) nota(440 * 2 ** ((n + [0, 5, 7][i % 3] - 69) / 12), 440 * 2 ** ((n + [0, 5, 7][i % 3] - 69) / 12), .28, .16, 'triangle', .3 + i * .25, canal.musica);
    const caixa = (await etapa('Caixa de som', 'Continue calado. O jogo vai tocar uma música.', 3000)).map(x => x.db);
    const ruido = parte(silencio, .8), vaza = parte(caixa, .85);
    // bipes em intervalos diferentes, para achar o atraso
    const base = ac.currentTime + .5, quando = [0, .51, 1.13, 1.68, 2.34, 2.91], pagina = performance.now() + .5 * 1000;
    for (const s of quando) nota(1000, 1000, .14, .7, 'sine', base + s - ac.currentTime, canal.musica);
    diz('Atraso da caixa', 'Só mais um pouco calado, ouvindo os bipes.', 3500); q = []; await dorme(3800); if (!segue()) throw new Error('cancelado');
    const achados = [];
    for (const s of quando) { const t0 = pagina + s * 1000, x = q.find(y => y.t > t0 - 5 && y.t < t0 + 480 && y.db > Math.max(ruido + 9, -62) && Math.abs(y.f - 1000) < 60); if (x) achados.push(x.t - t0 - 8); }
    const meio = parte(achados, .5), bons = achados.filter(a => Math.abs(a - meio) < 45);
    const atraso = bons.length >= 3 ? Math.max(0, Math.round(bons.reduce((a, b) => a + b, 0) / bons.length)) : null;
    const canto = (await etapa('Sua voz', 'Cante bem forte: Aaaaaah!', 3000)).filter(x => x.c > .5).map(x => x.db), voz = canto.length > 12 ? parte(canto, .5) : -100;
    const chao = Math.max(ruido + 8, vaza + 5, -70);
    if (voz < ruido + 10) return { ok: false, texto: 'Quase não ouvi a sua voz. Chegue o microfone perto da boca e tente de novo.' };
    const apertado = voz < vaza + 9;
    return { ok: true, limiar: Math.round(apertado ? (voz + vaza) / 2 + 1 : Math.min(chao + 2, voz - 6)), atraso, apertado, ruido, vaza, voz };
  } finally { para(); }
}
