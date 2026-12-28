// O celular: ouve, descobre a nota aqui mesmo e manda só números para o palco
import { PREFIXO, opcoes, biblioteca, codigoValido, limpaNome } from '../rede/config.js?v=6';
import { Captador } from '../audio/captador.js?v=6';
import { midiDe, nomeNota } from '../nucleo/detector.js?v=6';
import { VERSAO } from '../versao.js?v=6';
import { aleatorio, guarda, le, telaAcesa, temMicrofone, vibra, comoLiberar } from '../plataforma/plataforma.js?v=6';
import { atualiza } from '../plataforma/atualiza.js?v=6'; atualiza();
const $ = i => document.getElementById(i); let id = le('id'); if (!/^[A-Z2-9]{12}$/.test(id || '')) { id = aleatorio(12); guarda('id', id); }
let sala = (new URLSearchParams(location.search).get('sala') || '').toUpperCase(), peer, con, dentro = false, tent = 0, relo = 0, ultimo = 0, aviso = '', vez = 'espera', titulo = '', parado = false, combo = 0;
$('nome').value = le('nome', ''); if (!codigoValido(sala)) { sala = ''; $('sala').hidden = $('r-sala').hidden = false; }
$('dentes').innerHTML = Array.from({ length: 8 }, (_, i) => `<rect x="${78 + i * 18}" y="${[126, 112, 104, 101, 101, 104, 112, 126][i]}" width="16" height="${[20, 28, 34, 38, 38, 34, 28, 20][i]}" rx="5"/>`).join(''); const dentes = [...$('dentes').children];
let pico = 0; const cap = new Captador(q => {
  if (con?.open && dentro) con.send({ k: 'n', t: Math.round(q.t * 10) / 10, d: Math.round(q.db * 10) / 10, f: Math.round(q.f * 100) / 100, c: Math.round(q.c * 100) / 100 });
  pico = Math.max((q.db + 60) / 50, pico * .8); dentes.forEach((d, i) => d.classList.toggle('on', Math.abs(i - 3.5) - .5 < pico * 4)); $('nota').textContent = q.c > .7 && q.db > -50 ? nomeNota(midiDe(q.f)) : '';
}, () => { diz('Microfone parado', 'Outro aplicativo pegou o microfone. Toque para ligar de novo.', true); manda({ k: 'mic', l: false }); });
const manda = m => { try { if (con?.open) con.send(m); } catch {} };
function diz(t, x = '', religa = false) { $('estado').textContent = t; $('dica').textContent = x; $('mudo').textContent = religa ? 'Ligar de novo' : cap.mudo ? 'Voltar a cantar' : 'Silenciar'; $('mudo').dataset.r = religa ? 1 : ''; }
const DICA = 'Segure perto da boca e longe da caixa de som.';
function mostra() {
  document.body.classList.toggle('vez', vez === 'canta' || vez === 'vez'); if (cap.mudo) return diz('Mudo', 'O palco não está ouvindo você.'); if (aviso) return diz(aviso.t, aviso.x);
  const m = { espera: ['No palco!', DICA], vez: ['É a sua vez!', DICA], canta: [combo > 2 ? `Combo x${combo}` : 'Solta a goela!', titulo], pausa: ['Pausa', 'A música parou no palco.'], fim: [titulo, `${relo.toLocaleString('pt-BR')} pontos`] }[vez]; diz(...m);
}
$('liga').onclick = async () => {
  if (!sala) { sala = $('sala').value.trim().toUpperCase(); if (!codigoValido(sala)) { sala = ''; return alerta('O código tem 6 letras e números. Ele aparece embaixo do QR code.'); } }
  const n = limpaNome($('nome').value) || 'Cantor'; guarda('nome', n); if (!temMicrofone()) return alerta('Este navegador não deixa usar o microfone. Abra o link no Safari ou no Chrome, e não dentro de outro aplicativo.');
  $('liga').disabled = true; $('liga').textContent = 'Ligando...';
  try { await cap.liga(); } catch (e) { $('liga').disabled = false; $('liga').textContent = 'Tentar de novo'; return alerta(e.name === 'NotAllowedError' ? comoLiberar() : 'O microfone não ligou. Feche outros aplicativos que usam o microfone e tente de novo.'); }
  $('entra').hidden = true; $('canta').hidden = false; $('quem').textContent = n; telaAcesa(true); vibra(60); diz('Procurando o palco...'); liga();
};
function alerta(t) { const p = document.querySelector('#entra p'); p.textContent = t; p.setAttribute('role', 'alert'); p.style.color = '#ffc531'; }
async function liga() {
  if (parado) return; try { await biblioteca(); } catch { return caiu(); }
  peer?.destroy(); const p = peer = new window.Peer(opcoes()); const limite = setTimeout(() => { if (peer === p && !dentro) caiu(); }, 11000);
  p.on('open', () => {
    const c = con = p.connect(PREFIXO + sala, { reliable: true, serialization: 'json' });
    c.on('open', () => manda({ k: 'ola', v: VERSAO, id, nome: $('quem').textContent }));
    c.on('data', m => {
      if (!m || typeof m !== 'object' || con !== c) return; ultimo = performance.now();
      if (m.k === 'ping' && typeof m.a === 'number') manda({ k: 'pong', a: m.a, b: performance.now() });
      else if (m.k === 'bem') { clearTimeout(limite); dentro = true; tent = 0; if (/^#[0-9a-f]{6}$/.test(m.cor)) document.documentElement.style.setProperty('--cor', m.cor); $('ping').textContent = `Microfone ${(+m.slot || 0) + 1}`; manda({ k: 'mic', l: cap.ligado }); manda({ k: 'mudo', m: cap.mudo }); vibra(60); vez = 'espera'; mostra(); }
      else if (m.k === 'vez') { const antes = vez; vez = ['vez', 'canta', 'pausa', 'fim'].includes(m.e) ? m.e : 'espera'; titulo = String(m.t || '').slice(0, 90); relo = +m.n || 0; if (vez !== 'canta') combo = 0; if (vez === 'vez' && antes !== 'vez') vibra([80, 60, 80]); mostra(); }
      else if (m.k === 'combo') { const n = Math.max(0, Math.min(9999, +m.n || 0)); if (n > combo && n % 10 === 0) vibra(70); combo = n; if (vez === 'canta') mostra(); }
      else if (m.k === 'diz') { aviso = m.t ? { t: String(m.t).slice(0, 60), x: String(m.x || '').slice(0, 120) } : ''; mostra(); }
      else if (m.k === 'fora') { parado = true; dentro = false; diz('Fora da sala', String(m.m || '').slice(0, 120)); $('mudo').hidden = true; cap.desliga(); telaAcesa(false); }
    });
    c.on('close', () => { if (con === c) caiu(); });
  });
  p.on('error', () => { if (peer === p) caiu(); });
}
let agenda; function caiu() {
  if (parado || agenda) return; dentro = false; document.body.classList.remove('vez'); const p = peer; peer = null; con = null; p?.destroy(); tent++;
  if (tent > 7) { diz('Não achei o palco', 'Use o mesmo Wi-Fi do computador e veja se o jogo está aberto. Algumas redes bloqueiam esta ligação.', true); return; }
  diz('Ligando de novo...', 'Seus pontos continuam guardados no palco.'); agenda = setTimeout(() => { agenda = null; liga(); }, Math.min(6000, 700 * tent));
}
setInterval(() => { if (dentro && performance.now() - ultimo > 7000 && !document.hidden) caiu(); }, 1500);
$('mudo').onclick = async e => {
  if (e.currentTarget.dataset.r) { try { await cap.volta(); if (!cap.ligado) await cap.liga(); } catch { return diz('Microfone parado', comoLiberar(), true); } if (dentro) { manda({ k: 'mic', l: true }); mostra(); } else { tent = 0; caiu(); } return; }
  cap.mudo = !cap.mudo; $('mudo').setAttribute('aria-pressed', cap.mudo); manda({ k: 'mudo', m: cap.mudo }); if (dentro) mostra();
};
$('sai').onclick = () => { parado = true; manda({ k: 'tchau' }); cap.desliga(); telaAcesa(false); setTimeout(() => { peer?.destroy(); location.reload(); }, 250); };
document.addEventListener('visibilitychange', async () => { if (document.hidden || parado || $('canta').hidden) return; ultimo = performance.now(); try { await cap.volta(); } catch { diz('Microfone parado', 'Toque para ligar de novo.', true); } if (!con?.open) { tent = 0; caiu(); } });
addEventListener('pagehide', () => cap.solta());
