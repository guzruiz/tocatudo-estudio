# Estúdio do tocatudo (tocastudio)

Estúdio de música que roda no navegador: [tocatudo.com/pt/estudio](https://tocatudo.com/pt/estudio). Este repositório tem a parte do navegador, versão 86.

- Separa voz, bateria, baixo e outros instrumentos no próprio aparelho
- Cria músicas por estilo, com bateria, baixo, harmonia e melodia
- Grava, edita, mixa e exporta em WAV ou MP3
- Para praticar: velocidade, tom, metrônomo, contagem e trecho repetido

## Como rodar

```
./baixar-modelos.sh          # só para separar faixas (cerca de 80 MB)
python3 -m http.server 8000
```

Abra `http://localhost:8000`. Os endereços começam em `/assets`, por isso a pasta tem de ser a raiz do servidor.

## O que não está aqui

As funções que dependem do servidor (contas, letra e harmonia com IA, voz cantada e os pedidos à Sofia) ficam desligadas nesta página. O código do servidor não faz parte do repositório.

## Arquivos

| Arquivo | O que é |
|---|---|
| `assets/tocastudio.js` | telas do estúdio |
| `assets/tocastudio-audio.js` | motor de áudio |
| `assets/tocastudio-compositor.js` | criação de músicas |
| `assets/tocastudio-nucleo.js` | separação, acordes, tom e andamento |
| `assets/tocastudio-sons.js` | sons dos instrumentos |
| `assets/estudio/` | processos em segundo plano, sons gravados e ONNX Runtime |

## Licença

O código próprio deste repositório está sob a licença MIT, ver [LICENSE](LICENSE). © TOCATU, um projeto da Torremundi Digital & IA. As peças de terceiros (ONNX Runtime, Spleeter, FluidR3_GM e lamejs) seguem as licenças em [`assets/estudio/LICENCAS.txt`](assets/estudio/LICENCAS.txt).

As fontes Fredoka e Space Grotesk seguem a SIL Open Font License 1.1.
