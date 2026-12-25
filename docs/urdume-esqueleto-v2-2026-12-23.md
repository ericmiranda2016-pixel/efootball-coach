# Urdume — Esqueleto v2 (revisão Claude) — 2026-12-23

**Documento de contexto** (fonte da verdade) + **prompt executor** no fim.
Fonte analisada: `esqueleto-efutcoach-v2.pdf` (Claude, base .112 `3d1a12a`).
**Trava: nada publica sem prova + informe + "pode subir" do Eric.** Exceção
histórica de codificar/subir sem pedir permissão fica suspensa neste pacote
pelo portão do Urdume que o próprio Eric pediu em 23/12 21:26.

## Conferência afirmação × código (23/12, base .112 local)

| Afirmação do PDF | Veredito | Evidência |
|---|---|---|
| app.js 1.797 linhas, engine 15 módulos | Confere (17 arquivos em engine/) | `wc -l`: app.js 1797 |
| **Crítico: backup adulterado executa código** (`photo:<id>` sem escape no `src`) | **Confere** | `cardArt` e `detailHTML` interpolam `photos[id]` direto em `src="${...}"` sem `esc()`; `storage.importAll` valida só a chave e tamanho ≤2 MB, não o valor. Foto legítima é `data:image/...` (canvas) |
| Posição lida 1 vez, 1 limiar; vaga descartada se falhar | **Confere** | `scanBadges`: `posText` lido uma vez fora do loop de limiares; `parseBadgeOcr` retorna null sem posição válida → `if (!resolved) continue` descarta mesmo com overall certo. PDF mediu 23 achados / 16 lidos no print do Eric (medição dele, não reproduzi) |
| Testes conferem texto do código-fonte | Confere em parte | 41 `readFileSync` em tests/engine.test.js; suíte 96/96 verde (rodei). Não contei 206 linhas — ordem de grandeza plausível, número exato **não verifiquei** |
| boot() sem proteção deixa app vazio | Confere em parte | `boot()` sem catch: `data/index.json`, `individual_styles.json` e boxes sem try; thresholds/managers/tactical/catalog têm try. Falha nos 3 primeiros = tela vazia sem aviso |
| importAll grava chave a chave | Confere | loop com `await storage.put` por chave; erro no meio = parcial. Agravante: mensagem diz "nada foi importado" mesmo se parte gravou |
| migrations.js 6 linhas, só carimba | Confere | arquivo inteiro lido |
| renderLineup 242 / renderSimulator 222 / ocrPrint 152 linhas | Confere aprox. | ocrPrint 1227–~1378; funções grandes, fato |
| scanBadges: 2º break cobre o 1º | Confere | os dois `if` de break no loop de limiares; o segundo é redundante |
| Passo "nomes imagem inteira" roda sempre | Confere | após scanBadges/scanLandscape, sempre lê nomes na imagem inteira — tempo gasto à toa quando o selo já leu |
| Tesseract de CDN fora do cache | Confere | jsDelivr em app.js:1149; sw.js não cacheia cross-origin (só boooost.jp). 1ª leitura exige internet; offline completo não existe |
| ADR-001 opção B (módulos ES sem build) | **Decisão do Eric** | Recomendação coerente com custo zero/sem framework; não executar sem OK dele |
| Limites: não revisou ficha/simulador/ímpetos/dados; nada em iPhone | Honesto | registrado; prova no aparelho continua pendente |

Divergência de prioridade com o estado atual: o PDF põe a falha do backup
(passo 1) antes do leitor (passo 2). Concordo — é defeito de segurança
provado no código, correção pequena, e não depende de prova no aparelho.
O leitor continua travado no portão P2 do pacote
`urdume-leitor-print-2026-12-23.md` (prova .112 no iPhone + 2 prints).

## Pacotes de execução (um por vez, portão entre eles)

| # | Pacote | Pronto quando | Portão |
|---|---|---|---|
| E1 ✅ .113 | Fechar XSS do backup: foto só `data:image/`, validar formato por chave no importAll, `esc()` nos dois `src` | Backup malicioso de teste não executa nem grava; teste que falha antes; suíte verde | Informe + OK Eric p/ publicar |
| E2 | Leitor: votar posição entre limiares + manter vaga com overall sem posição ("escolha a posição") | ≥21/23 sem posição errada no print conhecido + 2 prints (aceite do pacote do leitor) | **Bloqueado**: prova .112 no iPhone primeiro (P2) |
| E3 | Testes de tela 390px (4 abas, sem rolagem lateral, sem undefined/NaN) | Roteiro executável repetível; apagar teste de texto só quando coberto | Ferramenta nova = veto+OK Eric (sem instalar nada sem ele) |
| E4 ✅ .114 | boot com tela "não carregou, tentar de novo" + importAll tudo-ou-nada (validar antes, 1 transação) | Simular falha de rede e arquivo ruim; elenco intacto | Informe + OK |
| E5 | Dividir app.js em módulos ES (ADR B), 1 arquivo por publicação, sem mudar comportamento | Testes iguais antes/depois; sw.js atualizado junto | **Decisão Eric** (ADR-001) antes |
| E6 | Glossário/textos.js → tokens/componentes → telas (passos 6–8 do PDF) | Eric aprova lista; ação principal sem rolar | Prévia visual + OK por tela |
| E7 | Banco 1 toque (C1), Coach time inteiro (C2), versão por rosto/fundo, offline completo (Tesseract no cache) | Critérios dos pacotes C1/C2 e do leitor | Depois de E1–E4 |

Fora de escopo até decisão: framework/build (opção C), servidor, login.

## Prompt executor (gerado deste documento — passo atual: E1)
```
PAPEL: revisor sênior — achar onde quebra, não aprovar.
CONTEXTO: leia ~/workspace/efootball-coach/docs/urdume-esqueleto-v2-2026-12-23.md
inteiro; baseline base 2026-12-23.112, suíte 96/96.
TAREFA (uma só): pacote E1 — fechar a falha do backup. Antes de mudar,
diga o que o código faz hoje (cardArt/detailHTML src sem esc, importAll
sem validar valor) e o que vai mudar, em até 5 linhas + o que NÃO mexe.
PASSOS: 1 reproduzir com backup malicioso de teste (photo: com payload)
2 teste que falha antes 3 menor mudança na causa: foto só data:image/,
validar formato por chave, esc() nos src 4 mesmo erro em outros pontos
(build:/settings:/lineup: vindos de backup) 5 suíte verde + validate-data
NÃO TOCAR: leitor de print (portão P2), dados salvos do Eric, nomes do
jogo, motor coach/encaixe, visual.
PARAR E PERGUNTAR se: a correção exigir mudar formato salvo ou publicar.
PROIBIDO: publicar sem informe + "pode subir" do Eric; número inventado;
declarar seguro sem o teste malicioso rodando.
SAÍDA: testado (saída) / lido no código / hipótese; riscos e como
desfazer (revert); próximo portão.
```


## Estado 23/12 22:26 (Eric: "Pode continuar o processo")
- E1 publicado .113 e verificado no publicado. E4 executado e publicado .114:
  importAll tudo-ou-nada (planImport valida antes, 1 transação, recusadas
  contadas e avisadas; arquivo sem chave válida grava nada), boot().catch com
  tela "Não carregou / Tentar de novo". Suíte 98/98, validate-data válido.
- E2 segue **bloqueado**: prova do leitor no iPhone + 2 prints (portão P2).
- E3 bloqueado: ferramenta de teste de tela = veto+OK do Eric.
- E5 bloqueado: decisão ADR-001 opção B. E6: prévia+OK por tela. E7 depois.
- Próximo passo destravável sem aparelho: nenhum pacote inteiro; aguardar
  prova/prints ou decisão ADR/ferramenta. Prompt executor do próximo passo
  = E2, gerado no pacote do leitor (P2).

## Estado 23/12 22:30 (Eric: "continue o que falta") — base .115
- E2 código: posição votada entre 3 limiares do branco + vaga com
  overall sem posição mantida ("escolha a posição"); passo nomes só
  se selo leu <11. Aceite ≥21/23 + 2 prints segue **pendente de
  prova no iPhone** — código pronto não é aceite fechado.
- E3: `scripts/screen-check.mjs` (node puro, sem ferramenta nova):
  8 checks 390px verdes. Não substitui aparelho.
- E5/E6 (1ª fatia): glossário extraído p/ `js/textos.js` (módulo ES,
  sem build), tokens `--tap-min/--radius-sheet` no :root único.
  Dividir o resto do app.js e prévia por tela: próximas fatias.
- E7 (fatia): banco 1 toque no elo fraco (só quando supera),
  Tesseract cacheado no SW após 1º uso online (offline depois).
  Coach time inteiro e memória por rosto já existiam (.105/.112).
- Suíte 99/99, validate-data válido, screen-check verde.

## Estado 23/12 22:52 (Eric: "Pode continuar") — base .116
- E5 (2ª fatia): helpers puros `esc/norm/tier/initials` saíram do
  app.js para `js/util.js` (módulo ES, no shell do SW), testados
  direto em vez de texto-fonte. Comportamento idêntico.
- E6 (2ª fatia): tokens em uso de verdade — `--tap-min` no alvo de
  toque global e `--radius-sheet:28px` em dock/ficha/sheet de ímpeto.
  Visual idêntico (44px/28px), só a fonte do valor mudou.
- E7 (fatia): carta já escolhida numa vaga do print não volta como
  candidata de outra vaga (`excludeIds` no motor + filtro na
  conferência) — antes a duplicata só sumia em silêncio no plano.
- Suíte 100/100 (teste .116 falhou antes), validate-data válido,
  screen-check verde. Aceite do leitor (≥21/23 + 2 prints) e prova
  no iPhone seguem pendentes; E5 resto da divisão e E6 prévia por
  tela são as próximas fatias.

## Estado 23/12 22:59 (Eric: continuar sem pedir, mostrar sequência) — base .117
- Sequência visível: E5 fatias (módulos) → E6 tokens/telas → E7 coach/leitor,
  uma fatia por publicação, sem esperar pedido; portões de prova seguem.
- E5 (3ª fatia): `prettyVersion/fichaStatus/groupDiagAlerts/groupOpportunities`
  saíram do app.js (1812→1777 linhas) para `js/util.js`, testados direto.
  Correção junto: prettyVersion agora normaliza os dois lados ('Rui Costa
  Epic 14 dec 26' → 'Epic'; antes o nome vazava na versão).
- E6 (3ª fatia): token `--radius-card:18px` em uso (.card/.hero), visual igual.
- E7 (fatia): oportunidade repetida do mesmo jogador/atributo não duplica
  mais no Coach (dedupe em groupOpportunities).
- Suíte 101/101 (teste .117 falhou antes), validate-data válido,
  screen-check verde. Próxima fatia (.118): E5 próxima extração pura
  (GROUPS/MINI/CAT_SHORT p/ textos.js) ou E7 banco/coach — a que tiver
  defeito provado primeiro. Aceite do leitor e prova no iPhone pendentes.

## Estado 23/12 23:02 (sequência sem pedir) — base .118
- E5 (4ª fatia): `GROUPS/MINI/CAT_SHORT` saíram do app.js
  (1777→1766 linhas) para `js/textos.js`, valores idênticos,
  testados direto: 26 atributos agrupados todos com nome da tela,
  MINI só posição conhecida, CAT_SHORT 8 categorias.
- Suíte 102/102 (teste .118 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.119): E5 próxima extração pura (SKILL_GROUPS p/
  textos.js) ou E6/E7 com defeito provado — uma por publicação.

## Estado 23/12 23:06 (sequência sem pedir) — base .119
- E5 (5ª fatia): `SKILL_GROUPS` saiu do app.js (1766→1757 linhas)
  para `js/textos.js`, valores idênticos, testado direto: 6 grupos,
  66 habilidades sem repetição, grupo goleiro presente (renderTools
  depende dele sem guarda).
- Suíte 103/103 (teste .119 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.120): E5 próxima extração pura ou E6/E7 com
  defeito provado — uma por publicação, sem esperar pedido.

## Estado 23/12 23:08 (sequência sem pedir) — base .120
- E5 (6ª fatia): `BASIC_BOOSTERS` saiu do app.js (1757→1746 linhas)
  para `js/textos.js`, valores idênticos, testado direto: 7 ímpetos,
  cada um +1 em 4 atributos com nome da tela, sem repetição interna.
- Suíte 104/104 (teste .120 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.121): E5 próxima extração pura (DETAIL_ATTRS ou
  VIEWS) ou E6/E7 com defeito provado — uma por publicação.

## Estado 23/12 23:15 (sequência sem pedir) — base .121
- E5 (7ª fatia): `DETAIL_ATTRS` saiu do app.js (1746→1745 linhas)
  para `js/textos.js`, valores e ordem idênticos, testado direto:
  26 atributos sem repetição, todos com nome da tela, ordem do
  fragmento LABO travada em teste (índice = atributo).
- Suíte 105/105 (teste .121 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.122): E5 próxima extração pura (VIEWS) ou E6/E7
  com defeito provado — uma por publicação, sem esperar pedido.

## Estado 23/12 23:19 (sequência sem pedir) — base .122
- E5 (8ª fatia): `VIEWS` saiu do app.js (1745→1744 linhas) para
  `js/textos.js`, valores e ordem idênticos, testado direto: ordem
  do dock travada e conferida contra abas/seções do index.html
  (índice = dock, deslize lateral e --tab-i).
- Suíte 106/106 (teste .122 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.123): E5 derivação pura `ATTR_CAT` (de CATEGORIES)
  para util testável, ou E6/E7 com defeito provado — uma por publicação.

## Estado 23/12 23:22 (sequência sem pedir) — base .123
- E5 (9ª fatia): derivação `ATTR_CAT` saiu do app.js (1744→1743
  linhas) para `attrCategoryMap` puro em `js/util.js`, testado
  direto: todo atributo aponta p/ sua categoria, entrada vazia
  não quebra, sem derivação duplicada no app.
- Suíte 107/107 (teste .123 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.124): E5 próxima extração pura ou E6/E7 com
  defeito provado — uma por publicação, sem esperar pedido.

## Estado 23/12 23:25 (sequência sem pedir) — base .124
- E5 (10ª fatia): padrões de `settings` saíram do app.js para
  `defaultSettings()` puro em `js/util.js`, valores idênticos,
  testado direto: cópia nova a cada chamada (mutar settings no app
  não polui o padrão), merge do settings salvo intacto.
- Suíte 108/108 (teste .124 falhou antes), validate-data válido,
  screen-check verde. Visual/comportamento iguais; prova no iPhone
  e aceite do leitor (≥21/23 + 2 prints) seguem pendentes.
- Próxima fatia (.125): E5 próxima extração pura (ex.: mapa de tema
  legado duplicado) ou E6/E7 com defeito provado — uma por publicação.

## Estado 23/12 23:27 (Eric: E6 agora) — base .125
- E6 (tela Time): barra do time (overall/fase ATAQUE-DEFESA/técnico)
  subiu para antes do campinho — ação principal sem rolar; formação
  segue acima. Motores/dados salvos/leitor intactos.
- E6 (tokens/componentes): `--radius-panel:24px`, `--radius-surface:20px`,
  `--radius-control:16px`, `--radius-pill:999px` definidos e em uso em
  24 componentes da camada atual, mesmos valores visuais.
- Suíte 109/109 (teste .125 falhou antes), validate-data válido,
  screen-check verde. Prova no iPhone e aceite do leitor pendentes.
- Próxima: E6 próxima tela (prévia do Eric) ou E7 com defeito provado.

## Estado 23/12 23:29 (Eric: E7 agora) — base .126
- E7 (leitor): empate de posição na leitura do selo (ex.: CA x SA
  1x1) não escolhe mais a 1ª leitura em silêncio — pos null
  ("escolha a posição"), dúvida atravessa o slot e aparece na
  conferência ("posição: li CA ou SA, confira"); leitura não para
  na 2ª com posição empatada (3º limiar desempata). Mesma regra que
  o overall já tinha. Motores de encaixe/dados salvos intactos.
- Suíte 110/110 (teste .126 falhou antes), validate-data válido,
  screen-check verde. Prova no iPhone e aceite do leitor pendentes.
- Próxima: E7 próxima fatia com defeito provado ou E6 próxima tela.

## Estado 23/12 23:32 (sequência E6/E7) — base .127
- E7 (salvar sem silêncio): falha de escrita no IndexedDB (ex.:
  armazenamento cheio) agora avisa na tela em qualquer aba/ficha
  ("não salvou" + exportar backup/liberar espaço), ligada na causa
  em `engine/storage.js` (put/remove/importAll), inclusive onde o
  chamador engolia o erro com `catch {}`. O erro continua lançado:
  ninguém afirma "salva ✓" depois de falhar. Antes a tela podia
  dizer salva e o dado sumia ao recarregar.
- Suíte 111/111 (teste .127 falhou antes; escrita que falha dispara
  o aviso e rejeita), validate-data válido, screen-check verde.
  Prova no iPhone e aceite do leitor (≥21/23 + 2 prints) pendentes.
- Próxima: E6 próxima tela ou E7 com defeito provado (ex.: apagar
  build/formação sem confirmação; toque duplo salva duplicado).

## Estado 23/12 23:35 (sequência E6/E7) — base .128
- E7 (excluir em 2 toques): Excluir build (ficha) e Excluir formação
  (Time) não apagam mais no 1º toque — arma "Excluir?" vermelho por
  3s, 2º toque confirma (mesmo padrão do remover do elenco .109).
  Trava pura `armConfirm` em `js/util.js`, testada direto.
- Suíte 112/112 (teste .128 falhou antes), validate-data válido,
  screen-check verde. Prova no iPhone e aceite do leitor pendentes.
- Próxima: E6 próxima tela ou E7 toque duplo salva duplicado
  (Salvar como nova / Salvar formação).

## Estado 23/12 23:42 (crítica Eric, pacote consolidado) — base .129
- Eric: sheet suspensa tirava a visão completa da tabela (prints
  Messi/Tevez: cápsulas CHU/PAS… + barra PTS/Salvar sobre os
  atributos), habilidades sem imagem, leitura de print com
  carregamento genérico e falhas. Um pacote só, sem fatiar.
- Ficha: respiro do fim da tabela = altura REAL da barra suspensa
  medida na tela (`syncFichaClearance`/`fichaClearance`, +24px),
  recalculado ao desenhar, trocar de aba e girar/redimensionar.
  Antes era 220/330px fixo e a fonte grande dele (barra em 2
  linhas) estourava — últimos atributos atrás da barra. Marcador
  "Fim da tabela" nos atributos e nas habilidades; aba
  Habilidades/Builds sem barra = respiro curto (32px).
- Habilidades: hexágono CSS puro + ícone/cor por categoria
  (drible/finalização/passe/defesa/outros/goleiro) na ficha
  (fábrica, especiais, slots livres) e no Registro; lista completa
  com contagem. Sem arte externa nova, sem copiar concorrente.
  Medido nas fichas locais: 68 habilidades distintas, 66 com
  categoria no registro; "Chute em Queda" e "Toque no Pé de Apoio"
  aparecem como categoria a confirmar (sem fonte local, sem chute).
- Print: progresso nomeado por etapa e por vaga (preparando →
  carregando leitor → achando selos N → lendo vaga i/N com o que
  leu/duvidou/falhou → nomes → casando com o catálogo), barra +
  lista das etapas, resumo claro (escolhidas × esperando escolha,
  dúvida de posição/overall, sem candidato, vaga não lida),
  diagnóstico aberto quando há pendência e erro nomeando a etapa
  que falhou. Cancelar durante a leitura não quebra mais ao voltar
  do OCR. Aceite do leitor NÃO fechado: falta prova no iPhone
  (≥21/23, zero posição errada, +2 prints).
- Suíte 113/113 (teste .129 falhou antes), validate-data válido,
  screen-check 8/8. Motores coach/encaixe, formato salvo e nomes
  do jogo intactos. Prova no aparelho pendente: ficha até o fim
  com fonte grande, hexágonos, importação do print etapa a etapa.

## Estado 24/12 01:12 (varredura completa Eric) — base .130
- Pedido: revisao completa, corrigir o que ja tem, pontas soltas e
  organizacao antes de ampliar. Um pacote so, sem fatiar.
- Achado e corrigido (teste .130 falhou antes): (1) viewport com
  maximum-scale/user-scalable=no bloqueava pinch zoom — liberado;
  campinho segue sem zoom de toque duplo via touch-action:none
  (teste antigo que travava o bloqueio atualizado com motivo).
  (2) POS_PT duplicado em engine/coach.js e js/textos.js (valores
  iguais, risco de divergir) — fonte unica no glossario, coach
  reexporta o mesmo objeto; diagnosis/app intactos. (3) toque duplo
  em Salvar como nova / Salvar formacao duplicava — guarda pura
  guardOnce (concorrente ignorado, libera ao terminar). (4) dado
  salvo/backup adulterado quebrava tela: formations:v1 so conferia
  Array e o render lia f.lineup.formation — agora sanitize no boot
  (formacoes 11 vagas validas, favoritas ids unicos, builds lista de
  objetos), sem reescrever o dado salvo nem mudar formato.
  screen-check ganhou trava anti-regressao do zoom (9 checks).
- Lido e OK (sem mexer): SW network-first + shell completa dos
  imports, backup validado por chave/formato (E1/E4), link de
  escalacao sanitizado, nomes do jogo dos prints (LEGACY_PT so
  migra salvo antigo), sem TODO/FIXME no codigo, "a confirmar" so
  onde falta fonte (habilidade sem categoria: Chute em Queda,
  Toque no Pe de Apoio).
- Restou (inventario, nao executado): 41 readFileSync/testes de
  texto-fonte frageis na suite; engine/migrations.js so carimba
  schema_version e nao e importado (esta no shell do SW);
  icons/icon.svg e preview/sem-cara-de-ia.html (dose recusada)
  seguem no repo; fontes 10-11px em selos/mini; apple-touch-icon
  180 dedicado pendente (usa 192); Tesseract 1o uso online antes
  do cache offline; aceite do leitor e prova no iPhone pendentes.
- Suite 114/114, validate-data valido, screen-check 9/9.
- Proximos blocos p/ 100% (ordem sugerida): 1) aceite leitor no
  aparelho + 2 prints; 2) T0 bonus do tecnico no jogo; 3) soma do
  efeito do impeto com fonte; 4) testes de fluxo reais (P2) e
  store unico (P3, so com backup exportado); 5) personalizacao/
  ficha densa 8-10 atributos; 6) expansao coach (contra quem,
  pre-partida).

## Estado 24/12 01:55 (padroes uteis Eric) — base .131
- Pedido: aplicar todos os uteis, etapa por etapa, listar e fazer.
  Uma publicacao consolidada; teste .131 falhou antes.
- Etapa 1 Swipe Actions elenco: FEITO. Deslizar revela Comparar
  (direita)/Remover (esquerda); gesto nunca apaga — Remover arma o
  mesmo 2o toque do X. Regra pura swipeAction (vertical/curto nao
  dispara; nao briga com deslize lateral de abas nem rolagem).
- Etapa 2 Pull to Refresh catalogo: FEITO. So no topo, limiar 72px,
  indicador "Puxe/Solte para atualizar", recarrega a base.
- Etapa 3 Skeleton catalogo/ficha: FEITO. Forma + Pulse enquanto
  catalogo/detalhe carrega; sem numero inventado.
- Etapa 4 Toast: FEITO. Ficha/build salva e time importado confirmam
  sem bloquear (role=status, some em 3,2s, nao cobre a acao).
- Etapa 5 Stepper importar print: FEITO. Ler -> Conferir -> Salvar
  por estado real (printStep); salvar nunca automatico.
- Etapa 6 Speed Dial Elenco: FEITO, contido. So na aba Elenco;
  + expande Carta/Print/Backup reusando controles existentes.
- Etapa 7 Botoes: FEITO. 07 Tactile no Salvar ficha, 08 Morphing
  vira "✓ Salvo", 01 Glass so em sobreposicao (toast/tray/dial),
  02 Liquid (acrescimo Eric 01:56) nos CTAs Importar print e
  confirmar importacao, preenchimento ondulado no toque.
- Etapa 8 Microanimacoes: FEITO. Bar Wave no leitor, Pulse no
  skeleton, Segments/Toggle fase+papel com aria-pressed, Button
  Press no toque (sem hover), Success/Warning/Error no toast,
  Tab Bar indicador+icone, Search expandindo no foco, Sparkles
  so no titulo Coach. prefers-reduced-motion e Movimento reduzido
  do app param as animacoes novas.
- Nao feito de proposito: Carousel extra e Commerce/Media/AI
  decorativo (ruido, ja registrado); Liquid nao no Salvar (Tactile
  e o contrato dele) nem no sucesso (Morphing).
- Suite 115/115, validate-data valido, screen-check 9/9. Motores,
  formato salvo e nomes do jogo intactos. Prova no iPhone pendente:
  swipe sem apagar, pull no topo, skeleton, toast, stepper, dial,
  botoes e fonte grande. Aceite do leitor segue pendente.

## Estado 24/12 (motion mensuravel + FAB) — base .132
- Skills motion-design/animacao-gsap conferidas contra os 19 termos
  do Eric: ja tinham duracoes por elemento, mobile x0,8, feedback
  <100ms, easing direcional, stagger, reduced-motion e
  transform/opacity. Entrou so o que faltava, como criterio
  mensuravel: teto UI <300ms, Doherty <400ms, origin awareness,
  interruptible, frequency of use, Fitts/Hick/Von Restorff.
  Nada comprado, sem inflar.
- App: Liquid .45s -> token --motion-ui:280ms (no :root unico, junto
  de --fast/--move que ja existiam); origin awareness no dial
  (bottom right) e toast (bottom center); transitions reversiveis
  seguem interruptiveis. Defeito da verificacao .131 corrigido:
  FAB speed dial visivel com ficha aberta — regra pura
  speedDialVisible(view, sheetOpen), sincronizada ao abrir/fechar
  ficha e na troca de aba; compare-page tambem esconde.
- Suite 116/116 (teste .132 falhou antes), validate-data valido,
  screen-check 9/9. Prova no iPhone pendente: FAB some com ficha
  aberta e volta ao fechar, botoes com fonte grande.

## Estado 24/12 (60/30/10) — base .133
- Medicao anterior: destaque declarado ~15% fragmentado em 4
  familias (latao/lima/teal/rosa); ficha perto de estourar 10%.
  Eric aprovou o ajuste sem trocar a identidade.
- Orcamento aplicado, um dono por cor: latao = acao/ativo
  (Salvar, chip/dock ativos, PTS overall, icones Ferramentas);
  rosa (--ovr-pink) = so pilula OVR; lima (--lime) = selecionado/
  sucesso (impeto ativo, melhor estilo, boost do tecnico, fit
  bom, hex de drible); teal/liquid (--import-teal #35D6A8,
  aproximado do lima) = so importar print (CTA liquid, progresso,
  resumo e bar-wave do leitor). Teal antigo #2FD4C4 e rosa
  decorativo #FF8FB2 sairam; icones de Ferramentas sem
  blue/amber/orange/pink. Cor de atributo/habilidade segue dado,
  nao destaque de marca; ficha nao ganhou cor nova.
- Nao mexido: motores coach/encaixe, formato de dado salvo,
  nomes do jogo, campinho verde (excecao funcional da tela Time).
- Suite 117/117 (teste .133 falhou antes), validate-data valido,
  screen-check 9/9. Nao verificado: visual publicado/iPhone do
  Eric (fonte grande) e medicao de pixel real; aceite do leitor
  de print segue pendente.

## Estado 24/12 (animacoes nomeadas) — base .134
- Aplicadas as que servem: Drag Lift na escalacao (card interno
  levanta scale/sombra/rotacao 160ms; posicao segue o dedo sem
  transicao), Number Odometer no overall do time e no encaixe
  (plano puro odometerPlan/odometerValue, 240ms, interruptivel por
  token, valor final no aria-label desde o inicio, sem contar do
  zero sem valor anterior, reduced-motion/sistema/app = direto),
  Checkmark Draw no Salvar ficha (SVG stroke-dashoffset 280ms,
  reduced-motion mostra pronto).
- Swipe Actions conferido: ja existia (.131, regra pura + revelar
  comparar/remover, remover pede 2o toque) — sem mudanca.
- Resto catalogado nomeado nas skills motion-design e
  animacao-gsap (Skeleton Pulse, Bar Wave, Toast Slide, Bottom
  Sheet Rise, Tab Indicator Slide, Speed Dial Expand, Button
  Press/Tactile, Morphing Success, Liquid Fill, Pull to Refresh,
  Stepper Progress, Search Expand, Sparkles) com onde serve/nao
  usar; nada decorativo novo aplicado.
- Nao mexido: motores, formato salvo, nomes do jogo, orcamento
  60/30/10. Suite/teste .134 falhou antes; prova no iPhone
  pendente (arrastar carta, trocar titular e ver numeros rolarem,
  salvar e ver check desenhando, fonte grande).

## Estado 24/12 (Ficha primeiro) — base .135
- Eric aprovou ficha primeiro e capsulas em faixa acima da tabela.
  Capsulas sairam da barra fixa (que cobria atributos) para faixa
  acima da tabela; stepper da categoria e PTS/Salvar seguem fixos
  embaixo, com clearance medido. Nome sem clamp/ellipsis, posicao
  na linha dos estilos, tecnico uma vez (foto+select com estilo/
  prof. atuais+boosts), texto instrucional da ficha cortado/selo.
- Coach na ficha: secao "O que fazer com ele" com numero e origem
  (overall estimado* proporcional, PTS restantes, a 1 ponto do +3
  estimativa comunidade com prof., 2o impeto livre +1 em 4).
  Motor nao mudou; nenhum dado da ficha removido (checklist virou
  teste .135, que falhou antes).
- Nao mexido: motores, formato salvo, nomes do jogo, 60/30/10.
  Suite 119/119, validate-data valido, screen-check 9/9.
  Nao verificado: iPhone do Eric fonte grande (nome inteiro,
  capsulas sem cobrir, coach legivel) e visual publicado.

## Estado 24/12 (N5/N7/N8/N11) — base .136
- Eric aprovou corrigir os 4 defeitos sem dependencia do jogo
  (apendice do esquema ficha/coach/visual). N5: proficiencia da
  ficha sempre derivada do tecnico+estilo atuais
  (managerProficiency(currentManager(), settings.managerStyleId));
  a guardada na build e ignorada na leitura, formato salvo nao
  mudou. N7: coach nao soma impeto 2x — carta com build ja traz
  o impeto nos atributos, squadDiagnosis so soma sem build.
  N8: Sugerir build preenche o resto com ganho secundario por
  posicao e gasta o maximo possivel (GK 56/56, CF/SS 62/62;
  categoria Goleiro so p/ GK). N11: rotulo "SOMA OVR MAX"
  (era "OVERALL DO TIME" sobre soma de maximos).
- Nao mexido: formula profMult/teto 99/ordem da soma (calibracao
  C1-C5/H0-H1 pendente), formato de dado salvo, nomes do jogo.
- Suite 120/120 (teste .136 falhou antes), validate-data valido,
  screen-check 9/9. Nao verificado: iPhone do Eric (trocar
  tecnico e ver a ficha recalcular, Sugerir fechando os PTS,
  rotulo novo na barra do Time).

## Estado 24/12 (redesign Eric) — base .137
- Topo sem texto de base/atualizacao; menu Aparencia enxuto (so
  icone, ajustes intactos). Busca vira botao liquid glass
  transparente que expande suave p/ largura toda (mesmo #search;
  fechar limpa e recolhe; reduced-motion para a expansao).
- Ficha so dado/tecnico: tecnico so rostinho no topo, toque abre
  camada SELECIONAR TREINADOR (cartoes foto/nome/estilo/prof./
  boosts, sem select/lista suspensa — tambem no Time). Linha do
  tecnico e abas sairam do congelado (abas rolam com o corpo;
  skill-cats sem sticky). Salvar segue alcancavel na barra glass
  compacta com clearance medido (nao cobre o fim). Carta centro,
  specs embaixo, zoom menor (220px/64vw). Coach enxuto com
  numero/origem; "Bateu com o jogo?" recolhido; fim decorativo
  fora. Checklist anti-perda da ficha no teste .137.
- Previa comparavel p/ escolher antes de trocar o CSS inteiro:
  preview/temas-ficha.html (A Prancheta refinada x B Liquid
  escuro, mesmo conteudo Rodri da base, 390px). Tema do app NAO
  trocado nesta base — aguarda escolha do Eric.
- Nao mexido: motores, formato de dado salvo, nomes do jogo,
  calibracao C1-C5/H0-H1. Suite 121/121 (teste .137 falhou
  antes), validate-data valido, screen-check 9/9.
- Nao verificado: iPhone do Eric 390px fonte grande (busca
  expandindo sem pular, rostinho/camada do tecnico, Salvar sem
  cobrir, zoom menor) e escolha do tema na previa.

## Estado 24/12 (sem Trocar tecnico no Coach) — base .139
- Navegador na .138: rostinho abre selecionar treinador, mas ainda
  havia botao de trocar tecnico na secao Coach abaixo do campo.
  Localizados todos os pontos: rostinho barra do Time, rostinho
  ficha e botao redundante no Coach. Removido so o do Coach
  (foto/nome/estilo/boosters/estilos mantidos, sem acao); trocar
  tecnico so pelo rostinho. Outros Trocar intactos: banco em
  1 toque, print, foto/print.
- Suite 122/122 (teste .139 falhou antes), validate-data valido,
  screen-check 9/9. Nao verificado: iPhone do Eric.

## Estado 24/12 (confirmacao print drastica) — base .140
- Inclui .139 local (sem Trocar tecnico redundante no Coach), cuja
  publicacao expirou; sobe junto neste bloco.
- Prints Eric 03:18: confirmacao densa/generica. Resumo vira 1 linha
  de chips (✓/?/duvida/sem candidato/nao lida), diagnostico fechado
  por padrao, vaga compacta posicao+overall+chip rosto, sem texto
  repetido, candidatos em grade que quebra (nome sem corte na borda),
  Titular/Reserva segmented pequeno, speed dial + some durante a
  confirmacao. Nada salva sem confirmar; dado nao muda.
- Previa 2 direcoes drasticas ficha+confirmacao:
  preview/direcoes-drasticas.html (A Arena Broadcast x B Liquid
  Premium). Gap processo registrado na previa: remendo sem direcao
  visual unica aprovada em imagem antes do codigo.
- Suite 123/123 (teste .140 falhou antes), validate-data valido,
  screen-check 9/9. Nao verificado: iPhone Eric fonte grande e
  escolha da direcao.

## Estado 24/12 (direcao B Liquid Premium) — base .141
- Eric 24/12 09:10 aprovou publicar .140 e travou direcao B
  Liquid Premium (previa direcoes-drasticas.html). .140 sobe
  junto neste bloco (.141 = .139+.140+B, uma publicacao).
- B como tema principal: default liquid, salvo prancheta/gramado
  migra p/ liquid, picker Liquid Premium primeiro (noturno/
  ardosia seguem alternativas). Tokens B: fundo #0b0d10, halo
  latao rgba(201,168,106,.28), vidro rgba(255,255,255,.07),
  linha rgba(255,255,255,.16), latao #c9a86a dono da acao,
  raios 22-30, respiro. Aplicado ficha+confirmacao+dock/cards;
  vidro so superficie/overlay (custo GPU iPhone).
- Regra travada: tela nova nasce dos tokens B; direcao A Arena
  Broadcast descartada. Dado ficha intocado (checklist teste).
- Suite 124/124 (teste .141 falhou antes), validate-data valido,
  screen-check 9/9. Nao verificado: iPhone Eric fonte grande.

## Estado 24/12 (busca/engrenagem vidro B + aviso 1 toque) — base .142
- Navegador na .141: tema/ficha OK; busca topo nao liquid
  (quadrado cinza, expandida retangulo verde opaco), engrenagem
  quadrada, aviso atualizacao precisou 2 toques.
- Causa visual: regra antiga *{border-radius:4px!important}
  vencia .search-shell/.aparencia-btn sem !important; #search
  herdava fundo opaco de camadas velhas. Busca tambem vivia na
  secao catalogo, nao no topo.
- Correcao: busca movida p/ header ao lado da engrenagem; as
  duas capsulas vidro B (blur 18, linha clara, raio 999/50%
  !important, 48px); expandida pilula vidro flex:1 no topo
  (h1 some via :has), input transparente; toque na busca fora
  do catalogo volta p/ Inicio. Mesmo *4px pode afetar outros
  redondos antigos (ex. manager-face) — nao mexido neste bloco.
- Causa 2 toques: reload cego em 600ms podia cair antes do SW
  novo ativar/assumir; pagina voltava sob controlador antigo e
  o aviso reaparecia. Agora applyUpdateOnce: trava botao
  (Atualizando…), registro fresco getRegistration, espera
  installing->installed se preciso, SKIP_WAITING, espera
  controllerchange (teto 3s), recarrega 1 vez. Banner ja
  visivel atualiza o onclick p/ registro mais novo.
- Suite 125/125 (teste .142 falhou antes; pin .7 atualizado p/
  registro fresco), validate-data valido, screen-check 9/9.
- Nao verificado: navegador publicado e iPhone Eric (parent).

## Estado 25/12 (defeitos navegador .143) — base .144
- Rotulo Aproveitamento sobrepunha a barra: coluna fixa 112px
  estreita p/ fonte grande. Camada .144: compat-row
  minmax(0,auto) minmax(40px,1fr) 44px, rotulo quebra, barra
  min-width 0.
- Elo fraco mostrava "estilo null": fit.style e null (sem tabela
  estilo com fonte, N10). Agora "estilo —", igual lista titulares.
- Prioridade frase incompleta: gatilho com condicional pendurado
  ("Se Tevez pressiona...", "Se manter 4-3-3...,"). Gatilhos viram
  frases completas; pin .106 atualizado (exigia o "Se ").
- Suite 127/127 (teste .144 falhou antes), validate-data valido,
  screen-check 9/9. Nao verificado: navegador publicado/iPhone
  (parent). Motores de calculo e dado salvo intactos.

## Estado 25/12 (prints Eric iPhone) — base .145 responsivo fluido
- Defeitos: busca inserir branca estreita, lista sem arte, dock/
  Salvar cobrindo, ERRO vaga 11x, coach 0/100 recomendando,
  specs estourando, NENHUM colado, nome cortado Maiores.
- Responsivo: clamp + container queries + breakpoints
  360/768/1024, pagina max 1120 desktop, grades adaptativas
  (row-list 2 col >=560 container), dock clearance fluido,
  sheet busca largura total vidro com arte na lista.
- ERRO vagas agrupado 1 linha (groupEmptySlotAlerts puro);
  coach sem titulares: encaixe —, sem recomendacao/Aplicar.
- Specs 2 colunas minmax(0,1fr) (4 em container largo),
  nome inteiro sem ellipsis, NENHUM com respiro, ficha
  clearance clamp maior.
- Suite 128/128 (teste .145 falhou antes), validate-data
  valido, screen-check 15/15 larguras 320/390/768/1280.
  Nao verificado: navegador publicado/iPhone Eric (parent).
