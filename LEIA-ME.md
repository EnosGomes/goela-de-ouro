# Goela de Ouro

Karaokê no navegador. O celular é o microfone.

## Publicar no GitHub Pages

1. Crie um repositório chamado `goela-de-ouro`. No plano grátis, ele precisa ser público.
2. Envie todos os arquivos desta pasta para a raiz do repositório, com as pastas.
3. Abra Settings > Pages > Deploy from a branch, escolha o ramo e `/ (root)`, e salve.
4. Em até 3 minutos o jogo abre em `https://SEU-USUARIO.github.io/goela-de-ouro/`.

Abrir o `index.html` com dois cliques não funciona: o navegador só libera o microfone em site com https.
Nunca envie suas músicas para o repositório. O `.gitignore` bloqueia MP3 e MP4 no Git, mas não no envio pelo site.

## Pastas

- `js/nucleo`: nota da voz, relógio e pontos, sem tela
- `js/audio`: microfone, som, tocador e música de teste
- `js/rede`: ligação com os celulares. O TURN fica em `config.js`
- `js/palco`, `js/editor`, `js/biblioteca`: jogo, hora de cantar e músicas guardadas
- `js/microfone`: página do celular
- `js/plataforma`: o que muda quando virar aplicativo

Ao mudar as mensagens entre celular e palco, some 1 em `js/versao.js`.

Antes de enviar uma mudança, rode `sh ferramentas/versao.sh N`, com N maior que o atual. O jogo aberto se atualiza sozinho.

## A IA

Tudo roda no aparelho de quem usa. A música não é enviada para lugar nenhum.

- **Separar a voz:** UVR MDX-Net Karaoke 2 (`modelos/kara2.0`, `.1` e `.2`), servido pelo próprio site. Usa a placa de vídeo quando ela passa no teste, senão o processador.
- **Escrever a letra:** Whisper turbo (1 GB) ou small (375 MB), do OpenAI, nos arquivos do sherpa-onnx. Na primeira vez baixa do Hugging Face e guarda no navegador.
- **Notas e tempo:** código próprio em `js/ia/notas.js` e `js/ia/letra.js`.
- **Legenda do vídeo:** Tesseract, em `js/lib/ocr`.
- **Playback com a original:** `js/ia/casa.js` acha o atraso, o tom e a velocidade.
- O `sw.js` libera todos os núcleos do processador. Na primeira visita a página recarrega uma vez.
