#!/bin/sh
# Baixa os quatro arquivos da rede de separação (cerca de 80 MB) para assets/estudio/.
set -e
cd "$(dirname "$0")/assets/estudio"
for q in vocals drums bass other; do
  curl -fL -o "spleeter-$q.onnx" "https://tocatudo.com/assets/estudio/spleeter-$q.onnx"
done
