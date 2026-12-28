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
export async function nova(m, blob) {
  await abre(); if (soMemoria) { mem.info.set(m.id, m); mem.arq.set(m.id, blob); return; }
  const t = loja(['info', 'arq'], 'readwrite'); t.objectStore('info').put(m); t.objectStore('arq').put(blob, m.id); return fim(t);
}
// Troca tudo pela música nova de uma vez: se a gravação falhar, a antiga continua
export async function troca(m, blob) {
  await abre(); if (soMemoria) { mem.info.clear(); mem.arq.clear(); mem.info.set(m.id, m); mem.arq.set(m.id, blob); return; }
  const t = loja(['info', 'arq'], 'readwrite'), i = t.objectStore('info'), a = t.objectStore('arq'); i.clear(); a.clear(); i.put(m); a.put(blob, m.id); return fim(t);
}
export async function arquivo(id) { await abre(); return soMemoria ? mem.arq.get(id) : pede(loja('arq').objectStore('arq').get(id)); }
export async function apaga(id) { await abre(); if (soMemoria) { mem.info.delete(id); mem.arq.delete(id); return; } const t = loja(['info', 'arq'], 'readwrite'); t.objectStore('info').delete(id); t.objectStore('arq').delete(id); return fim(t); }
