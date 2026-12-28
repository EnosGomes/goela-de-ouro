// Guarda as músicas neste aparelho (IndexedDB). Nada daqui sai pela rede.
let bd = null; export let soMemoria = false; const mem = { info: new Map(), arq: new Map() };
const pede = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
async function abre() {
  if (bd || soMemoria) return;
  try {
    const r = indexedDB.open('goela-de-ouro', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('info', { keyPath: 'id' }); r.result.createObjectStore('arq'); };
    bd = await pede(r); bd.onversionchange = () => bd.close();
  } catch { soMemoria = true; }
}
const loja = (n, modo) => bd.transaction(n, modo);
const fim = t => new Promise((ok, erro) => { t.oncomplete = ok; t.onerror = t.onabort = () => erro(t.error || new Error('espaco')); });
export async function todas() { await abre(); return soMemoria ? [...mem.info.values()] : pede(loja('info').objectStore('info').getAll()); }
export async function salva(m) { await abre(); if (soMemoria) return void mem.info.set(m.id, structuredClone(m)); const t = loja('info', 'readwrite'); t.objectStore('info').put(m); return fim(t); }
// partes: { '': playback, voz, video }. Cada uma vira um arquivo guardado
const chave = (id, n) => n ? id + '/' + n : id, faixa = id => IDBKeyRange.bound(id, id + '/\uffff');
const poe = (a, m, partes) => { for (const [n, b] of Object.entries(partes)) if (b) a.put(b, chave(m.id, n)); };
export async function nova(m, partes) {
  await abre(); if (soMemoria) { mem.info.set(m.id, m); for (const [n, b] of Object.entries(partes)) if (b) mem.arq.set(chave(m.id, n), b); return; }
  const t = loja(['info', 'arq'], 'readwrite'), a = t.objectStore('arq'); a.delete(faixa(m.id)); t.objectStore('info').put(m); poe(a, m, partes); return fim(t);
}
// Troca tudo pela música nova de uma vez: se a gravação falhar, a antiga continua
export async function troca(m, partes) {
  await abre(); if (soMemoria) { mem.info.clear(); mem.arq.clear(); return nova(m, partes); }
  const t = loja(['info', 'arq'], 'readwrite'), i = t.objectStore('info'), a = t.objectStore('arq'); i.clear(); a.clear(); i.put(m); poe(a, m, partes); return fim(t);
}
export async function arquivo(id, parte = '') { await abre(); const k = chave(id, parte); return soMemoria ? mem.arq.get(k) : pede(loja('arq').objectStore('arq').get(k)); }
export async function partesDe(m) { const r = { '': await arquivo(m.id) }; for (const n of m.partes || []) r[n] = await arquivo(m.id, n); return r; }
export async function apaga(id) { await abre(); if (soMemoria) { mem.info.delete(id); for (const k of [...mem.arq.keys()]) if (k === id || k.startsWith(id + '/')) mem.arq.delete(k); return; } const t = loja(['info', 'arq'], 'readwrite'); t.objectStore('info').delete(id); t.objectStore('arq').delete(faixa(id)); return fim(t); }
