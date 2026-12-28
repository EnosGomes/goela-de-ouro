// Tudo que depende do aparelho passa por aqui. No app futuro, só este arquivo muda.
const PREFIXO = 'goela-';
export const guarda = (k, v) => { try { localStorage.setItem(PREFIXO + k, JSON.stringify(v)); } catch {} };
export const le = (k, padrao) => { try { return JSON.parse(localStorage.getItem(PREFIXO + k)) ?? padrao; } catch { return padrao; } };
export const guardaSessao = (k, v) => { try { sessionStorage.setItem(PREFIXO + k, v); } catch {} };
export const leSessao = k => { try { return sessionStorage.getItem(PREFIXO + k); } catch { return null; } };

export const temMicrofone = () => !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia);
// Os filtros do telefone foram feitos para conversa e atrapalham quem canta: pedir tudo desligado.
export const abreMicrofone = () => navigator.mediaDevices.getUserMedia({
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
});

let trava = null, querTrava = false;
export async function telaAcesa(liga) {
  querTrava = liga;
  try {
    if (liga && !trava && navigator.wakeLock && !document.hidden) {
      trava = await navigator.wakeLock.request('screen');
      trava.addEventListener('release', () => { trava = null; });
    } else if (!liga) { await trava?.release(); trava = null; }
  } catch { trava = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && querTrava) telaAcesa(true); });

export const vibra = ms => { try { navigator.vibrate?.(ms); } catch {} };
export const pedeGuardar = async () => { try { return await navigator.storage?.persist?.() ?? false; } catch { return false; } };
export const espaco = async () => { try { return await navigator.storage?.estimate?.() ?? null; } catch { return null; } };
export const eCelular = () => matchMedia('(pointer: coarse) and (hover: none)').matches;
// A prévia dentro do chat não deixa usar microfone nem ligação entre aparelhos.
export const naPrevia = () => window.top !== window || /claude/i.test(location.hostname);
export const aleatorio = (n, letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') =>
  [...crypto.getRandomValues(new Uint8Array(n))].map(b => letras[b % letras.length]).join('');
export function comoLiberar() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
    return 'No iPhone: toque no botão ao lado do endereço, em Ajustes do Site, Microfone, Permitir. Depois recarregue a página.';
  if (/Android/.test(ua)) return 'No Android: toque no símbolo ao lado do endereço, em Permissões, e ligue o Microfone. Depois tente de novo.';
  return 'Clique no símbolo ao lado do endereço do site e permita o microfone. Depois tente de novo.';
}
