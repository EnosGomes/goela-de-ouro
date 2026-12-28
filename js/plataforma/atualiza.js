// O navegador guarda os arquivos por alguns minutos. Aqui o jogo pergunta qual é a versão
// no ar e, se for mais nova que a aberta, recarrega sozinho. As músicas guardadas não mudam.
import { JOGO } from '../versao.js?v=2';
import { naPrevia } from './plataforma.js?v=2';
export async function atualiza() {
  if (naPrevia()) return;
  try {
    const { jogo } = await (await fetch('versao.json?t=' + Date.now(), { cache: 'no-store' })).json(), u = new URL(location.href);
    if (!(jogo > JOGO) || u.searchParams.get('v') === String(jogo)) return;
    u.searchParams.set('v', jogo); location.replace(u);
  } catch {}
}
