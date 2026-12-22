# Catálogo pesquisável de cartas

Pedido do Eric (22/12/2026): qualquer pessoa abre o app, pesquisa o jogador,
vê todas as versões com a concept art completa, escolhe a carta que tem,
adiciona ao elenco e monta a ficha — sem depender de IA para editar.

## Fonte investigada (22/12/2026)

- **eFootball LABO** (ef-labo.com) alimenta a ferramenta de comparação com um
  índice público: `ef-labo.com/tools/data/index.json` — **15.658 cartas**,
  4.403 jogadores, com ID, nome (EN), posição, tipo, overall máximo e, em
  4.399 cartas, a página da versão (slug que identifica box/clube/ano).
  Os IDs são os mesmos da arte: `boooost.jp/img/p/{id}.webp`
  (conferido HTTP 200, inclusive ID curto de Standard, ex.: Haaland 133543).
- **CORS testado:** nem ef-labo.com nem boooost.jp enviam
  `Access-Control-Allow-Origin`. O navegador do usuário **não** consegue
  consultar o índice direto; a arte exibe via `<img>` e cacheia opaca no
  aparelho, como já era.
- PESDB/eFootBase não expõem JSON público estável de busca (só páginas HTML
  com rate limit). Não foi feito scraping de páginas.

## Solução: índice local enxuto e versionado

`data/catalog_index.json` (1.066 KB, ~289 KB gzip no GitHub Pages), gerado
por `scripts/build-catalog-index.py` a partir de **uma** baixa do índice
público da LABO. Nenhuma imagem baixada ou commitada; arte segue automática
por ID. Atualização: 1x por semana junto da atualização do jogo, baixar o
índice uma vez e rodar o script — nunca em loop contra o servidor deles.

Linha: `[id, nome, posição, tipo, overall_max_labo, slug_ou_null]`.
Tipos: highlight 8.108 · trending 3.818 · standard 1.209 · epic 942 ·
show_time 784 · featured 392 · legendary 254 · big_time 151.

## Limites honestos

- **Overall** é o máximo publicado pela LABO com o técnico de referência
  deles; com outro técnico/ficha pode variar (ex.: Rooney do Eric 108 no
  print, 109 na LABO). A tela rotula isso.
- O índice **não traz atributos nem orçamento**: carta do catálogo abre
  detalhe com arte/tipo/posição/overall/versão e ficha **bloqueada com
  aviso** até os dados serem conferidos em fonte. As 6 cartas piloto com
  dados completos abrem a ficha ajustável normalmente, também pelo catálogo.
- Clube/seleção só aparece quando o slug da versão o identifica.
- Fonte comunitária sem SLA: se a LABO sair do ar, o índice local continua
  pesquisável e só a arte nova deixa de carregar (moldura premium segura).

## Caminho para crescer

1. Conferir atributos/orçamento das cartas mais adicionadas ao elenco e
   promovê-las a box versionada (como o piloto), destravando a ficha.
2. Atualizar o índice semanalmente com o script (1 requisição).
3. Se um dia houver fonte com CORS/API oficial, trocar o índice local por
   consulta em tempo real sem mudar a UX.
