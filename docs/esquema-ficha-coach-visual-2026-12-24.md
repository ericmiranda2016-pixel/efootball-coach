# eFutCoach — Esquema ficha + coach + visual (Eric, 24/12/2026 02:25)

Base lida: `.134` · código `js/app.js` (1.992 linhas), `css/app.css` (1.048), `engine/diagnosis.js`, `engine/coach-ai.js`, proposta visual sênior, prints do Eric (02:05–02:13).
**Nada aplicado. Nada publicado.** Gemini/Claude: consulta à parte pelo parent; este esquema é conferível contra o código e não depende deles.

## Direção (palavras do Eric, viram regra)

1. **Ficha é o mais importante**: carta real, comparável com o jogo. **Não perder nenhum dado da ficha** — é a credibilidade do app.
2. **Visual é a identidade**: sistema único, respirável, foco no que importa.
3. **Coach IA é o diferencial**: treinamento, posição e cartas certas por time/posição/estilo de jogo/ímpeto/habilidades → melhora real.
4. **Tirar excesso de texto**: só o que importa no jogo. Texto que não muda decisão sai ou vira selo/tooltip de 1 toque.

Defeitos dos prints que este esquema ataca: cápsulas CHU/PAS/… cobrindo atributos; nome cortado ("ZLATAN IBRAHIMO…", "CA" sobreposto ao estilo); diagnóstico repetido (Prioridade nº1 = mesmo alerta em ATENÇÃO + "Depois" repetindo); FAB `+` cobrindo carta do Mbappé; texto longo no Elenco; "Fim da tabela…" como parágrafo.

---

## 1. Ficha completa sem perda — checklist anti-perda

Regra: redesenho **reorganiza**, nunca remove campo. Antes de cada pacote da ficha, rodar checklist campo a campo (teste que falha se campo sumir da tela). Campo sem fonte = "a confirmar" visível, nunca some nem vira número inventado.

### 1.1 Identidade da carta (topo, sem rolar)
- [ ] Arte da carta (Lv1) + foto local do usuário quando existir (prioridade foto local)
- [ ] Nome completo **sem corte** (quebra em 2 linhas, nunca "…"; fonte grande do Eric idem)
- [ ] Posição principal (nome atual da tela do jogo: CA/SA/MAT/VOL/ZC/LE/LD/GOL…)
- [ ] Estilo ofensivo + estilo defensivo (nomes do jogo, ex. Atacante de Área / Básico) — sem sobrepor posição
- [ ] Tipo/versão (Epic/Big Time/Highlight/Standard…; "Versão a confirmar" quando desconhecida)
- [ ] Clube ou nação · altura (cm) · pé forte (D/E ou "a confirmar")
- [ ] Overall **Base** · **Máx confirmado** (com fonte) · **No seu jogo** (digitado por ele) — três números, rótulos curtos, nunca misturar
- [ ] Lv máx · orçamento de pontos `(nível-1)×2`

### 1.2 Ímpetos e técnico
- [ ] Ímpeto fixo (nome + ganho confirmado `+N em X atributos` ou selo "efeito não somado")
- [ ] 2º ímpeto: fixo / slot selecionável (7 básicos +1) / sem slot — estado explícito
- [ ] Técnico selecionado: foto, nome, estilo, proficiência, boosters do time (+1) — **uma vez só** (hoje aparece faixa + select repetindo nome/estilo/prof.)
- [ ] Proficiência por estilo (6 estilos) quando abrir o técnico

### 1.3 Atributos (o coração)
- [ ] **26 atributos base** completos, agrupados ATAQUE/DEFESA/FORÇA/GOLEIRO (GO só p/ goleiro), nomes do jogo
- [ ] Valor efetivo com build + delta vs base (ex. `84 +3`) e cor por faixa (dado, não decoração)
- [ ] Toque no atributo/cápsula ajusta categoria; cápsulas CHU/PAS/DRI/DES/PER/AÉR/DEF(+GOL) **nunca cobrem** a tabela: ou viram barra fixa com clearance medido, ou sobem para faixa própria acima da tabela
- [ ] PTS gasto/total sempre visível; Salvar sempre alcançável; fim da tabela alcançável sem nada atrás da barra (prova com fonte grande)
- [ ] Overall estimado marcado `*` (proporcional, não oficial) — selo curto, explicação em 1 toque

### 1.4 Habilidades
- [ ] Especiais + de fábrica: lista completa com hexágono/ícone por categoria (6 categorias; 2 sem categoria = "a confirmar", sem chute)
- [ ] Slots livres p/ ensinar (5) visíveis como slot vazio, não como texto
- [ ] Estado vazio honesto: "sem habilidades de fábrica (fonte LABO)" = 1 linha curta

### 1.5 Builds e conferência
- [ ] Minhas builds (nome, alocação, aplicar, excluir com 2º toque) · build de referência só com fonte citada + função
- [ ] Sugerir build (regra do app, rotulada como sugestão, não "melhor do jogo")
- [ ] "Bateu com o jogo?" Overall/Finalização/Velocidade + pé forte/pior pé — campos compactos, sem parágrafo
- [ ] Compartilhar link da ficha · exportar/importar · favoritar · comparar · adicionar/remover do elenco · foto/print

### 1.6 Proveniência (credibilidade, curta)
- [ ] Fonte por bloco em selo: LABO / print dele / comunidade / a confirmar — 1 toque abre detalhe (fonte, data)
- [ ] `unverified_fields` visível como selo "a confirmar: X", nunca escondido

**Critério de aceite da ficha**: abrir 3 cartas (piloto, catálogo, sem dados) e conferir checklist 100%; nenhum campo some; nome inteiro; tabela inteira alcançável; PTS/Salvar sem cobrir; fonte grande sem corte. Teste automatizado de presença de campo + prova no iPhone.

---

## 2. Corte de texto — inventário por tela (cortar / resumir / manter)

Princípio: texto só fica se muda decisão no jogo. Explicação vira selo `ⓘ` de 1 toque. Erro/estado vazio = 1 frase com ação.

### Início
| Hoje | Decisão |
|---|---|
| "Maiores overalls do catálogo — toque para abrir a ficha." | **Cortar** (título já diz; carta é tocável) |
| "Lotes mais recentes do índice, agrupados pela data da fonte." | **Resumir**: "Pacotes recentes" |
| "Catálogo completo · 15.658 cartas — maiores overalls primeiro" | **Resumir**: "15.658 cartas" |
| "Nenhuma carta encontrada. Confira a grafia do nome." | **Manter curto**: "Nada encontrado — confira o nome" |
| Placeholder busca longo | **Resumir**: "Buscar jogador" |

### Ficha
| Hoje | Decisão |
|---|---|
| "Arte da carta no Lv1 (overall base). O máximo confirmado está no topo." | **Cortar** (rótulos Base/Máx já dizem) |
| "Ímpeto fixo identificado; efeito não somado…" / "em decodificação — não somado. Sem número inventado." | **Resumir selo**: "efeito não somado ⓘ" |
| "Escolha um ímpeto básico +1 para melhorar… Toque para selecionar." | **Cortar** (botão SELECIONAR ÍMPETO já diz) |
| "Toque num atributo ou numa cápsula… Overall estimado* … *proporcional…" | **Resumir**: "Overall estimado* · Lv X/Y" + ⓘ |
| "Fim da tabela de atributos — role até aqui…" (parágrafo) | **Resumir**: linha "— fim da tabela —" |
| "Digite 3 valores que aparecem no seu eFootball…" | **Resumir**: "Bateu com o jogo?" + 3 campos |
| "O link carrega a alocação atual…" / "Só entra build com fonte citada…" | **Cortar/ⓘ** |
| "Habilidades de fábrica (N) — lista completa" | **Resumir**: "De fábrica · N" |
| Técnico repetido (faixa + select mesmo nome) | **Fundir** num controle só |

### Elenco
| Hoje | Decisão |
|---|---|
| Parágrafo "Seu elenco: deslize… ou importe… Tudo fica só neste aparelho." (5 linhas) | **Cortar** → 1 linha: "Deslize p/ comparar/remover · print importa o time" ou nada (gestos ensinados 1ª vez) |
| Exportar/Importar backup como botões grandes no topo | **Mover** p/ menu/speed dial (não é ação de jogo) |
| FAB `+` cobrindo carta | **Corrigir posição/clearance**, não texto |

### Time / Coach
| Hoje | Decisão |
|---|---|
| Prioridade nº1 + ATENÇÃO mesmo alerta + "Depois:" repetindo | **Uma vez só**: prioridade lidera; diagnóstico lista os demais sem repetir o nº1 |
| "O que o Coach viu no seu time — e o que fazer em cada caso." | **Cortar** |
| "Encaixe: posição 60 + função 35 + estilo 5. Critério do app." | **ⓘ** no número do encaixe |
| "Segure e arraste… Toque num titular e depois num reserva…" | **1ª vez só**, depois some |
| "Cada um dá +1 a todos…" / "Como seu time joga…" | **Cortar** (rótulo BOOSTERS +1 basta) |
| Parágrafo +3 (4 linhas) | **Resumir**: "+3 do técnico a partir de 83* — a 1 ponto:" + lista; *estimativa ⓘ |
| "ERRO Vaga de LE vazia — elenco sem carta suficiente." ×4 | **Agrupar**: "4 vagas vazias: LE · ZC · LD · GOL" + ação |
| Titulares: "posição natural · posição 60 + função 20 + estilo 5 · sem build" por linha | **Resumir**: nome + encaixe; detalhe no toque |
| "Banco vazio — adicione cartas…" | **Manter curto** com ação |

### Ferramentas / importar print
| Hoje | Decisão |
|---|---|
| Descrições longas dos cards de ferramenta | **Resumir**: nome + 3–4 palavras |
| "A leitura roda neste aparelho — a imagem não sai do celular…" | **Resumir selo**: "lê no aparelho · nada sai do celular" |
| Status longos da leitura | **Manter nomeados e curtos** (etapa + contagem), diagnóstico em details fechado |

**Meta mensurável**: nenhuma tela com parágrafo >2 linhas fora de ⓘ/details; Elenco abre direto nas cartas; Time: 1 prioridade + alertas sem duplicar; ficha: zero parágrafo instrucional.

---

## 3. Coach IA — fluxo do diferencial

Motor determinístico calcula; IA (quando houver) só explica o objeto, nunca inventa número. Hoje já existe: `diagnosis.js` (alertas gatilho→consequência→ajuste), `coach-ai.js` (prioridade única, memória funcionou/não), `coach-ai/` (estilos/formações/funções/habilidades/ímpetos/regras).

### Fluxo alvo (1 tela, 1 decisão por vez)
1. **Entrada**: time montado (manual ou print) + técnico/estilo/proficiência.
2. **Prioridade nº1** (única, topo): "Se X → Faça Y · Por quê" + **Aplicar em 1 toque** quando executável (trocar vaga, aplicar formação, abrir ficha no ponto certo) + Funcionou/Não (memória rebaixa o que falhou).
3. **Depois** (máx. 3, sem repetir a nº1): próximo ajuste por impacto.
4. **Cartas certas**: por vaga fraca, candidatos do elenco/catálogo com encaixe e motivo curto (posição/estilo/ímpeto/habilidade) — nunca empurrar moeda/carta sem dado.
5. **Treinamento**: habilidade p/ ensinar (token), build a 1 ponto do +3, ímpeto a selecionar — cada um com custo e ganho esperado rotulado (confirmado vs estimativa).
6. **Contra quem** (pré-partida, depois): estilo do adversário → plano B (counter já existe no motor, falta UI).

### Regras de credibilidade do coach
- Todo número com origem: regra do jogo / estimativa comunidade / critério do app — selo curto.
- Sem build salva, encaixe diz "sem build" (não finge build ótima).
- Recomendação sem fonte = não recomenda; diz "a confirmar".
- Memória local: o que ele marcou "Não funcionou" desce na fila.

**Critério**: time do Eric (7 titulares, 4 vagas) gera prioridade única sem duplicar, vagas agrupadas, ação executável ou caminho de 1 toque; nenhum texto repetido.

---

## 4. Visual — sistema (identidade, não enfeite)

Vale a proposta sênior aprovada em direção: tokens únicos, 60/30/10 um dono de destaque/tela, 1 ação dominante, alvo ≥44px, ≤4 escolhas primárias, feedback <400ms, movimento ≤280ms interrompível nascendo do toque, reduced-motion. Contratos: Tactile grava, Morphing confirma, Liquid só print, Glass só sobreposição. Limpeza das camadas do CSS (1.048 linhas) antes de redesenhar tela, senão vira remendo de novo.

Específico ficha: nome nunca corta; cápsulas fora da tabela; cor de atributo é dado (faixa), resto neutro; rosa só OVR; latão só Salvar/ativo.

---

## 5. Ordem de execução (tela por tela, OK dele em cada uma)

| # | Pacote | Entrega contável | Não mexer |
|---|---|---|---|
| 0 | Tokens + limpeza CSS morto | visual igual, screen-check 9/9, suíte verde | motores, dados salvos |
| 1 | **Ficha** (checklist §1 + corte §2) | checklist 100% em 3 cartas, nome inteiro, tabela sem cobertura, prova iPhone | formato salvo, nomes do jogo |
| 2 | **Coach/Time** (prioridade única, sem duplicar, vagas agrupadas, aplicar 1 toque) | time dele sem repetição, 1 ação dominante | regras do motor sem fonte nova |
| 3 | Início (busca herói, corte) | sem parágrafo, rosa só OVR | catálogo/ordem |
| 4 | Elenco/Ferramentas (backup p/ menu, FAB sem cobrir, swipe) | cartas sem cobertura, abertura direta | swipe nunca apaga |
| 5 | Pré-partida/contra quem (UI do counter existente) | plano B com selo de origem | não inventar counter |

Cada pacote: plano ≤5 linhas → teste que falha antes → suíte → publicar (autorização vigente do Coach) → verificar publicado → prova no iPhone antes de "pronto". Bloco fechado por vez, sem loop de fatias.

## 6. Riscos e desfazer
- **Perder dado da ficha no redesenho** → checklist §1 vira teste; campo some = teste vermelho.
- Limpeza CSS revela regra que segurava tela → 1 tela por vez + comparação visual.
- Cortar texto demais esconde origem do número → selo ⓘ mantém proveniência em 1 toque.
- Coach recomendar sem fonte → selo de origem obrigatório, "a confirmar" quando falta.
- Desfazer: revert do commit do pacote; nenhum formato de dado salvo muda neste esquema.

## 7. O que falta decidir (Eric)
1. Aprovar ordem (ficha primeiro) ou trocar.
2. Cápsulas: barra fixa com clearance ou faixa acima da tabela?
3. Backup fora do topo do Elenco: menu ou speed dial?

---

## Apêndice A — Gemini + Claude, aprofundamento 24/12/2026

Conversas: Gemini `866bb5f61eb54817` · Claude `4b6e13d5-e228-3a02-9060-a0bb839c0b70`.
Extração completa tela por tela pedida após Eric cobrar: "você só conseguiu extrair isso?".
**Nenhuma correção numérica aplicada neste apêndice.** Fórmula comunitária não vira verdade sem calibração no jogo (T0/C1–C5).

### Convergência dos dois
- Ficha = fonte da verdade / espelho do jogo; coach = camada de decisão derivada, nunca substitui a ficha nem vive em aba escondida.
- Texto só label/chip/delta; frase que não muda decisão de treino/posição/ímpeto/habilidade/escalação sai.
- Todo número com origem: jogo (digitado/print), fonte pública, cálculo `~`, ou `—`. Coach nunca inventa: regra + antes → depois.
- Estado em 3 camadas (Gemini): `rawCard` imutável da fonte · `contextState` (técnico/estilo/proficiência, ímpetos, build, vaga, time) · `computedCard` derivado, nunca salvo por cima do raw. Trocar contexto recalcula sem reload.
- Cálculo único (Claude: `computeSheet()`; Gemini: `computeFinalCard(raw, context)`) para Ficha/Time/Elenco/Comparar mostrarem o mesmo atributo final.
- Paridade 1:1 só provada por carta (26 atributos iguais no mesmo contexto), gravada com data/versão — nunca presumida. Selos: `✓ jogo` / `~ calc` / `≠ n divergem`; digitado nunca sobrescreve base.
- Ordem: calibração/paridade → correções numéricas → cálculo único → dados/backup → Ficha → Início/Elenco/Ferramentas → Time/Coach → acabamento visual + prova fonte grande/movimento reduzido. Correções sem dependência do jogo (N5/N7/N8/N11) podem andar antes da calibração.

### Gemini — especificação (genérica de produto, não ancorada no código)
- Schema estrito da carta (26 atributos, posições/proficiência, físico, skills nativas + slots, COM, boosters slot1/2) e do contexto; pipeline resolver versão → hidratar raw → treino (custo 1–4:1, 5–8:2, 9–12:3, 13–16:4) → boosters/ímpeto → técnico → OVR na vaga → coach → render completo + overlay.
- Toggle Raw/Game Parity: só número final na ordem/nomenclatura do jogo, sem delta do coach, p/ conferir lado a lado.
- Coach da ficha em 3 linhas: Joga / Treina / Ensina. Time: prioridade única + abas Treino/Posição/Cartas/Habilidade, cada dica com antes→depois e Aplicar com Desfazer.
- Telas: Início busca+filtros em ≤2 toques pós-digitar, sem subtítulo; Ficha contexto + abas Atributos/Habilidades/Builds/Dados, segurar atributo mostra a conta; Elenco marcador único por prioridade (≠ > ○ sem treino > ✓); Ferramentas só o que não é carta/time (Comparar, Managers, Conferência, Tokens, Backup).
- Exemplo numérico dele mistura manager antes de booster e ímpeto de condição +2 — **hipótese de ordem, não adotada**; vale o teste H0/H1 do Claude.

### Claude — ancorado no código .134 (conferido abaixo contra .135)
- Regras inquebráveis: nenhum dado some; nenhum número sem origem; chaves salvas não mudam formato (dado novo em chave nova aceita pelo validador de backup: `taught:<id>`, `game:<id>`, `posrating:<id>`).
- Fórmulas propostas dele são **comunitárias, não oficiais** (eFootball Explained/PES Mastery): `profMult/profDelta` por proficiência, teto 99 só na parte do técnico, boosters somando depois, final `min(120, raw+mgr+boost)`. Os pisos +3 que ela reproduz (93@85, 85@88, 84@89, 83@90) reforçam a tabela atual, não substituem teste no jogo. Versão citada pela página ("11.1.1 (2026-10)") ≠ versão declarada no app (v6.2.1) — divergência aberta.
- Encaixe continua critério do app (posição 60/38/20/8 + função 35 + estilo 5), rotulado como tal; treino por programação dinâmica gastando o máximo, pesos por função editáveis.

### Conferência N1–N11 contra o código .135 (lido, não corrigido)

| # | Alegação | No código .135 | Classe |
|---|---|---|---|
| N1 | Ímpeto fixo sem `booster_effects` não entra | **Confirmada.** `applyDetail` (js/app.js) só decodifica nome/código; catálogo nunca ganha `booster_effects`. Piloto: 6/11 sem efeitos (Rodri `[]`; Schmeichel/Lahm/Cannavaro/Costacurta/Rui Costa `null`). `effectiveAttributes` só soma o que existe em `booster_effects` | Defeito de dado/código; correção exige tabela nome→atributos **com fonte** |
| N2 | Proficiência <85 não altera atributo | **Confirmada.** Thresholds começam em 85 (`coach-ai/impetos.json`); `managerBonus(92,80)=null`, `(92,52)=null` → app soma 0 | Comportamento confirmado; fórmula p/ <85 é **comunitária não oficial** |
| N3 | Bônus do técnico passa de 99 | **Confirmada.** Sem teto em `effectiveAttributes`: 85+16+3=104 (teste local do motor) | Defeito confirmado; teto 99 na parte do técnico é **hipótese** (C3 decide) |
| N4 | +2 cedo demais (prof. 90, valores 52–55) | **Confirmada.** `managerBonus`: `base >= floor-31` → +2; 52 e 55 @90 retornam 2 | Faixa é regra atual do app; correção depende da fórmula comunitária/calibração |
| N5 | Build salva guarda proficiência antiga | **Confirmada.** `state.proficiency = saved.proficiency ?? settings.managerProf` (js/app.js:514) | Defeito de código, **sem dependência do jogo** |
| N6 | Boosters do técnico +1 só texto | **Confirmada.** `managers.json` guarda `boosts` como string; app só exibe (js/app.js:268/962–963/973), motor nunca soma | Defeito confirmado; ordem/teto da soma = calibração |
| N7 | Coach soma ímpeto 2× em carta com build | **Confirmada.** `withBuild` grava atributos já com `booster_effects` em `base_attributes`; `squadDiagnosis` soma `booster_effects` de novo no gatilho +3 | Defeito de código, **sem dependência do jogo** |
| N8 | Sugerir build deixa pontos sobrando | **Confirmada.** `suggestBuild` só sobe categoria com atributo da função: GK 40/56, CF 60/62 (teste local) | Defeito/limite de regra do app, sem dependência do jogo |
| N9 | Catálogo sem overall base | **Confirmada.** `rowToCard`: `overall_base: null`; ficha mostra `—` | Honesto hoje; aceitar digitado do jogo é evolução, não defeito numérico |
| N10 | 5 pts "estilo" só conferem existência | **Confirmada.** `fitScore`: `styleKnown = offensive && defensive` → 5, sem vaga/time | Critério do app mal rotulado; tabela estilo×posição exige **fonte** ou retirar os 5 |
| N11 | "Overall do time" = soma dos máximos | **Confirmada.** `teamOverall` soma `overall_max_confirmed`, rótulo "OVERALL DO TIME" (js/app.js:925) | Rótulo errado, **sem dependência do jogo** |

### Calibração C1–C5 / H0–H1 — protocolo pendente (prints dentro do jogo, Eric)
Nenhum item abaixo foi executado; todos dependem de tela do jogo, não do app. Até lá, nenhuma fórmula nova entra.

| # | Teste | Decide |
|---|---|---|
| C1 | Atacante Lv1, sem pontos | Base da fonte está certa? |
| C2 | Mesma carta, todos os pontos | Ganho +1/nível e custo por faixa |
| C3 | Goleiro, categoria Goleiro 16 + técnico | Alcance passa de 99? (N3) |
| C4 | Carta com ímpeto fixo conhecido | Atributos do ímpeto e ordem da soma (N1) |
| C5 | Mesma carta, técnico prof. <70 depois 90 | Tela da carta mostra efeito do técnico? (N2) |
| H0 | Messi Big Time, Passe Alto 80, Accuracy +4, prof. 90: ímpeto **antes** do técnico → (80+4)+3=87 | Ordem da soma |
| H1 | Idem, ímpeto **depois**: 80+2+4=86 (app hoje mostra 82, ímpeto ignorado) | Ordem da soma |

Pós-calibração (proposta Claude, não aplicada): Conferir com 26 valores (hoje 3), digitar só divergente, selo `✓/~/≠` com data+versão em `game:<card_id>`, divergência repetida em ≥2 cartas bloqueia a fórmula até explicar.

### O que fica bloqueado até calibrar
- Trocar `managerBonus` pela fórmula `profMult/profDelta`, teto 99, soma de boosters do técnico e ordem ímpeto×técnico: **não aplicar** sem C1–C5/H0–H1.
- Liberado sem calibração: N5, N7, N8, N11 — **corrigidos na base .136** (Eric aprovou 24/12; teste .136 falhou antes, suíte 120/120). Rótulo/selo honesto onde o número é estimativa segue valendo.
