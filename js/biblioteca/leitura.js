// Copia o arquivo inteiro para dentro da página antes de qualquer outra coisa.
// Alguns Androids dizem que o arquivo tem 0 bytes ou só entregam na segunda tentativa:
// por isso há quatro jeitos de ler e três rodadas.
export const LIMITE_MB = 20, LIMITE = LIMITE_MB * 1024 * 1024; // no celular: 1 música, até 20 MB
const dorme = ms => new Promise(r => setTimeout(r, ms));
const prazo = (p, ms) => Promise.race([p, dorme(ms).then(() => { throw Object.assign(new Error(), { name: 'Demora' }); })]);
const JEITOS = [
  f => f.arrayBuffer(),
  f => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => erro(r.error); r.readAsArrayBuffer(f); }),
  async f => { const u = URL.createObjectURL(f); try { return await (await fetch(u)).arrayBuffer(); } finally { URL.revokeObjectURL(u); } },
  f => new Response(f.stream()).arrayBuffer(),
];
export async function leTudo(f) {
  const erros = new Set();
  for (const espera of [0, 500, 1500]) {
    await dorme(espera);
    for (const le of JEITOS) {
      try { const b = await prazo(le(f), 20000); if (b.byteLength) return new File([b], f.name, { type: f.type }); erros.add('vazio'); } catch (e) { erros.add(e?.name || 'erro'); }
    }
  }
  throw Object.assign(new Error(`O celular não entregou o conteúdo do arquivo. (código ${f.size} ${f.type || 'sem tipo'} ${[...erros].join(' ')})`), { semConteudo: true });
}
