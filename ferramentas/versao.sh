#!/bin/sh
# Rodar antes de cada envio: sh ferramentas/versao.sh 3
# Põe ?v=3 em todos os arquivos do jogo, para ninguém ficar com metade nova e metade antiga.
set -e; cd "$(dirname "$0")/.."; V=$1; [ "$V" -gt 0 ]
find js -name '*.js' ! -path 'js/lib/*' -exec sed -i -E "s#((from|import) '\.[^'?]*\.js)(\?v=[0-9]+)?'#\1?v=$V'#g; s#(new URL\('\.[^'?]*\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" {} +
sed -i -E "s#((src|href)=\"(js|css)/[^\"?]*)(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html microfone.html
sed -i -E "s/(JOGO = )[0-9]+/\1$V/" js/versao.js
echo "{\"jogo\":$V}" > versao.json
