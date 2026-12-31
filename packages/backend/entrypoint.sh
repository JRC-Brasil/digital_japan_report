#!/bin/sh
# Entrypoint do contêiner de desenvolvimento.
# Espera o PostgreSQL, carrega os dados de exemplo se o banco estiver vazio e
# inicia o servidor, que recarrega quando um arquivo de src/ muda.

set -e

npm run --silent seed
# Pasta montada do Windows ou do macOS não avisa mudanças; é preciso consultar.
export CHOKIDAR_USEPOLLING=true
exec node_modules/.bin/tsx watch src/index.ts
