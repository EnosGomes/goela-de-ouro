export const PREFIXO = 'goela-de-ouro-v1-';
// Se alguma rede bloquear a ligação direta, contratar um servidor TURN e preencher aqui:
// { urls: 'turn:endereco:3478', username: 'usuario', credential: 'senha' }
// Atenção: o código no GitHub Pages é público. Usar só credencial temporária.
const TURN = null;
const gelo = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
export function opcoes() {
  const o = { debug: 0, config: { iceServers: TURN ? [...gelo, TURN] : gelo } };
  // só para testes no computador: ?sinal=9000 usa um servidor local
  const porta = new URLSearchParams(location.search).get('sinal');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^\d{2,5}$/.test(porta || '')) Object.assign(o, { host: location.hostname, port: +porta, path: '/', secure: false, config: { iceServers: [] } });
  return o;
}
let carga;
export function biblioteca() { // só baixa quando alguém vai ligar um celular
  if (window.Peer) return Promise.resolve();
  return carga ||= new Promise((ok, erro) => { const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js?v=6', import.meta.url).href; s.onload = ok; s.onerror = () => { carga = null; erro(new Error('lib')); }; document.head.append(s); });
}
export const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : null;
export const limpaNome = s => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
export const codigoValido = s => /^[A-Z2-9]{6}$/.test(s);
