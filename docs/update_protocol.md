# Protocolo de atualização por box (para o Muse)

Rotina mínima de 15 min após a atualização do jogo:

1. Cobrir só cartas que o Eric tirou ou cogita mirar na semana, com print dele quando possível; novos técnicos, proficiências e mudanças de estilo/patch.
2. Carta nova entra em `data/boxes/` copiando `_template.json`. `card_id` é imutável, com sufixo `_01`; IDs de fontes externas vão em `external_refs` (pesdb_id, efhub_id, pesmaster_id).
3. Só entra como confirmado cruzando ao menos duas informações consistentes (ex.: registro em fonte comunitária + tema oficial da box) ou print do Eric. Proveniência em `sources` com `checked_at`.
4. Campo sem confirmação: `null` + nome do campo em `unverified_fields`. Nunca preencher atributo por média ou memória.
5. Correção nunca muda `card_id`: incrementar `revision` e registrar no commit. Se a correção reduzir o orçamento abaixo de ficha salva, marcar a ficha em âmbar pedindo realocação — nunca cortar pontos sozinho.
6. Chave antiga de meta nunca é apagada: marcar `deprecated_since` e `replaced_by`.
7. Rodar `node scripts/validate-data.js` e `node --test "tests/*.test.js"`; só commitar com tudo verde e OK do Eric. Um assunto por commit.
8. Dado pessoal (fichas, times, notas, prints) nunca entra no repo público: fica no IndexedDB do aparelho e em backups locais cobertos pelo `.gitignore`.

## Atualização do app no aparelho (Service Worker)

- Shell e dados são network-first com revalidação: publicação nova não fica presa em cache antigo; cache é só fallback offline. IndexedDB (elenco, fichas, fotos) nunca é apagado na atualização.
- Da base 2026-12-22.6 em diante, quem já está com o app aberto recebe o aviso "Nova versão disponível — Toque para atualizar" sem precisar sair: a página checa atualização ao abrir, ao focar, ao voltar para a aba e a cada 5 minutos; o SW novo instala em espera (`updatefound` → `installed`) e o banner aparece. O toque manda `SKIP_WAITING` e a página recarrega uma vez no `controllerchange` — nunca no meio do uso sem o toque.
- Quem estava numa versão anterior à .6 não tinha o código do banner: a troca acontece ao sair e voltar. Isso é esperado e não se repete da .6 em diante.
- Toda publicação sobe `data_version` em `data/index.json` e a versão do cache em `sw.js` juntas.

## Estado em 22/12/2026 14:02 (pausa do Eric — internet caindo)
- Commit da base 2026-12-22.8 (selo "a confirmar" sem truncar) está no repo, mas o GitHub Pages ainda servia a .7 após 15 min de vigia; deploy pendente de propagação, sem erro de build no deploy anterior.
- Frente 1 (carta hero + ficha recolhida) aprovada pelo Eric, execução pausada antes de começar; retomar quando ele chamar.
- Catálogo de etapas das Frentes 1–4 definido com o Gemini e aprovado em rumo; cada frente só executa com OK item a item e verificação visual pós-commit.

## Estado em 22/12/2026 14:23 (Frente 1 publicada e verificada)
- Eric retomou ("Pode continuar"). Frente 1 (carta hero dominando a tela, ficha recolhida em bottom sheet 50%→90%) publicada: commit a40dfe86, base 2026-12-22.9, cache ef-coach-v9, 15/15 testes. Pages pulou a .8 e serviu a .9 direto, incluindo a correção do selo "A CONFIRMAR".
- Correções pré-subida: proporção da carta hero sem cortar bordas da arte no iPhone; arte que falha revela placeholder legível (grid e hero).
- Verificação visual pós-commit no navegador (desktop): hero Rooney sem ficha embaixo, 3 micro-sinais, folha abre/expande/fecha, Elenco 5 sem arte íntegras com selo inteiro, Schmeichel hero placeholder + ficha bloqueada honesta. Prova no iPhone do Eric segue pendente.
- Frentes 2 (fundo editorial/3D seletivo/simetria), 3 (Liquid Glass + deslize) e 4 (escalação + coach explicável) aguardam OK item a item.

## Estado em 22/12/2026 14:31 (Frente 2 publicada, corrigida e verificada)
- Frente 2 aprovada pelo Eric e publicada: fundo editorial clássico (verde-gramado, giz, latão, título serifado), 3D físico só em .btn.primary, respiros 8/16/24. Commit cf46459, base .10, 16/16 testes.
- Verificação visual achou 3 defeitos (barra translúcida com fantasma, faixas cortando a 2/3, neon residual); correção .11 commit a98cac3, 17/17 testes, reverificada: barra sólida, faixas até o fim, status/contornos suaves, Rodri sem azul vivo.
- Ressalva de uma reverificação (faixas preto/branco, título ilegível) não se reproduziu em conferência de cor separada: faixas verdes sutis, título e kicker legíveis. Se Eric ver faixa clara no iPhone, é defeito de aparelho a investigar com print dele.
- Frentes 3 (Liquid Glass contido + deslize lateral protegido) e 4 (escalação + coach explicável) aguardam OK item a item.

## Estado em 22/12/2026 14:36 (Frente 3 publicada e verificada)
- Frente 3 aprovada pelo Eric e publicada: dock Liquid Glass contido (cápsula flutuante, blur 14px só na barra, indicador dourado deslizante, fallback opaco/reduced-transparency) + deslize lateral protegido Catálogo⇄Elenco (só em main, fora de campos/bordas, intenção horizontal, clique suprimido pós-deslize). Commit 02d8200, base .12, 18/18 testes.
- Verificação visual no publicado: cápsula de vidro com cartas desfocadas atrás e rótulos legíveis, última fileira e "Mostrar mais" acessíveis, indicador nas posições certas nos dois sentidos, hero/folha sem barra por cima, Elenco íntegro. Suavidade da animação e gesto de toque não são prováveis em captura desktop: prova no iPhone do Eric pendente (deslizar Catálogo⇄Elenco sem abrir carta).
- Frente 4 (escalação + coach como motor de regras explicável) aguarda OK item a item.

## Estado em 22/12/2026 14:49 (ficha no padrão conhecido)
- Eric apontou o eFootBase como exemplo de facilidade visual; inspeção pública sem login (conta dele não foi usada) gerou mapa em Segundo Cérebro (engenharia-reversa-efootbase-2026-12-22.md): adotar método, nunca marca/layout idêntico. Lacuna deles: sem montador de time público — Frente 4 é o diferencial.
- Ficha refeita em página cheia (substitui hero+sheet da Frente 1): cabeçalho nome/estilos vermelho-ciano/overall Base→Máx com legenda, abas Visão geral/Habilidades/Builds, atributos 2 colunas coloridos, cápsulas CHU..DEF + barra PTS fixa, ajuste tocando no atributo, ímpeto/técnico em chips, build compartilhável por link (?card=&CHU=) e Aplicar em um toque. Base .13; verificação achou 5 defeitos, corrigidos em .14 e reverificados; rótulos de fonte em PT simples em .15. 18/18 testes.
- Próximos do mapa, com OK dele: home por descoberta (Em alta/Pacotes/Meu elenco) e Frente 4 (escalação + coach explicável).

## Estado em 22/12/2026 14:58 (home por descoberta)
- Home por descoberta publicada: busca em pílula, Em alta (maiores overalls, sem repetir jogador), Pacotes recentes (lotes por data do slug 25/26, Ver lote completo), Meu elenco ordenado, aba Início; busca/filtro esconde a descoberta; deslize de página ignora fileiras horizontais. Base .16; verificação achou ordem quebrada/lote sem ver tudo/slug cru, corrigidos .17; ordem pelo overall exibido (piloto difere 1 ponto do índice) em .18, reverificada sem quebra em 72 cartas. 21/21 testes.
- Resta do mapa: Frente 4 (escalação + coach explicável), aguardando OK do Eric.

## Estado em 22/12/2026 15:05 (Frente 4 fechada — mapa completo)
- Escalação + coach explicável publicados: campo com 11, 6 formações, troca titular/banco, desfazer, salvo no aparelho; encaixe posição 60 + overall 35 + estilo 5, atribuição ótima (Hungarian), ranking com desempate, alertas PT, técnico Arteta proficiência a confirmar. Recomendação no elenco piloto: 4-2-2-2 encaixe 91/100, elo fraco Rui Costa adaptado MAT→SA 67. Base .19; correções .20 (topo ao trocar aba, siglas PT, conta do encaixe, desempate). 23/23 testes. Verificação visual aprovou; prova no iPhone pendente.
- Mapa eFootBase completo: ficha padrão conhecido + home descoberta + Frente 4. Próximos possíveis: filtros ricos/comparar, confirmar versões Schmeichel/Lahm/Cannavaro/Costacurta/Rui Costa, banco do Eric.

## Estado em 22/12/2026 15:31 (revisão Gemini implementada)
- Revisão crítica Gemini × eFootBase com prints/código (docs/gemini-review/); divergências conferidas (saveLineup não é bug; estilo bônus só confirmado).
- Implementado base .21/.22: barra-resumo do coach (verde/amarelo/vermelho + delta), escalação livre arrastável (segurar 190ms, zona derivada, Personalizada, desfazer/reotimizar/compartilhar por link), CSS sem :root duplicado/fantasma, tokens, safe-area. Arraste verificado: Rui Costa SA→MAT encaixe 91→93. 25/25 testes.
- Fila Gemini: comparar 2 cartas, builds salvas múltiplas, seletor técnico/estilo auditado, temas. Prova do arraste no iPhone pendente.

## Estado em 22/12/2026 15:41 (fila Gemini: comparar + builds)
- Comparar até 4 cartas (bandeja acima da ficha, tabela com maior por linha, só confirmado) e builds salvas múltiplas nomeadas por carta (migração da antiga), bases .23-.25, verificados no publicado. 27/27 testes.
- Fila restante: seletor técnico/estilo auditado, temas em tokens, confirmar versões pendentes, banco do Eric, prova arraste/comparar no iPhone.

## Estado em 22/12/2026 15:50 (técnico + temas)
- Seletor estilo do time + proficiência no coach (ficha usa a proficiência), temas Gramado/Noturno/Azul profundo em tokens, base .26, 28/28 testes, verificado no publicado. Temas sutis (matiz do fundo) — observação da verificação.
- Restante: formações nomeadas múltiplas, favoritos/filtros, versões pendentes, banco, prova iPhone (arraste/comparar/temas).

## Estado em 22/12/2026 15:54 (fila Gemini completa)
- Comparar, builds múltiplas, seletor técnico/temas, formações salvas nomeadas e favoritos publicados e verificados (base .27, 29/29 testes).
- Restante: confirmar versões pendentes (Schmeichel/Lahm/Cannavaro/Costacurta/Rui Costa), banco do Eric, prova no iPhone (arraste, comparar, temas, favoritos).

## Estado em 22/12/2026 16:30 (fichas completas)
- 15.658 fichas em data/cards/{id%64}.json (fragmentos LABO transformados, fonte atribuída), ficha do catálogo completa sob demanda, base .30, 31/31 testes, verificado (Messi/Schmeichel catálogo, Lahm piloto).
- Lahm/Cannavaro/Costacurta ligados às cartas exatas. Schmeichel (2 cartas 107) e Rui Costa (104 sem posição batendo) seguem a confirmar — decisão do Eric.
- eFootBase bloqueou navegador (Cloudflare); LABO resolveu.
- 16:31 Eric confirmou: Schmeichel Epic 2026 (88040387255015) e Rui Costa MAT 2026 Firenze V 95-96 (88045755964125, Criador de Jogadas/Bloqueador de Linha). Ligados, base .31, commit 8a3a2f3, 31/31 testes. Elenco piloto 11/11 com arte e ficha. Verificação visual pós-commit em andamento.
- Ímpeto fixo decodificado (blocos regulares A 1001–1055 e B 1064–1093, âncoras conferidas no simulador LABO + ordem Konami v4.0.0): base .32, commit 23db49f, 32/32 testes. Cobre 942 das 2.752 cartas com ímpeto fixo; temáticos/especiais e tipos novos (ex.: Strength 1151, Stealing 1200, Accuracy 1405) seguem "a confirmar" — sondagem LABO bateu 429 em 22/12, retomar depois com calma.

## 2026-12-23 — Discussão Gemini: melhor app (visual + técnica)
- Eric recusou 3 doses anti-IA e negou a subida da base .33 (ajustes visuais da 2ª análise do Gemini ficam só no clone local).
- Gemini: ganhar em precisão auditável, velocidade local e zero fricção — não clone do eFHUB. Reclamações da comunidade: divergência de pontos/bônus, redesign que perde densidade, falta de contexto de pacote/habilidade.
- Pacotes propostos: P1 integridade/avisos de ímpeto parcial; P2 comparador modo diff; P3 arraste cirúrgico; P4 GPU/scroll/offline; P5 polish editorial + acessibilidade. Aguardando escolha do Eric.
- P1 publicado base .33-.35 (23/12): aviso ímpeto parcial, ajustes visuais Gemini; erro de script esvaziou index/sw/testes na .34, restaurado do commit anterior.
- P2 publicado base .36-.37: comparador modo diff com delta, correção do Limpar, bandeja acima da barra da ficha. Verificado no publicado.
- Próximos: P3 arraste cirúrgico, P4 performance/offline, P5 polish/acessibilidade. Decodificação ímpetos restantes agendada 23/12 ~11h40.
- Claude missao 2 (23/12): P0 seguranca link escalacao + P1 coach/retry base .39; P4 tokens/dock/sem emoji base .40. Pendentes P2 CI, P5 Inicio lista, P6 Ficha, P7 Time, P3 store por ultimo com backup.
- .40 confirmada no servidor; iPhone ficou em .38 por cache do SW sem banner na verificacao — fechar e reabrir resolve.
- Claude P4 .40, P5 .41-.42, P6 .43, P7 .44 publicados e verificados 23/12. Pendentes: P2 testes CI, P3 store (backup antes), defeito banner atualizacao dois toques, storage cheio sem aviso, formacao importada sem validacao.

## 2026-12-23 bases .45-.50 (ciclo designer + tarefas Claude)
- .45 Bateu com o jogo? (3 valores, divergência nomeada, check: salvo) 40/40 verificado.
- .46 topo 1 linha + indicador dock /3 (bug /4) 41/41 verificado.
- .47/.48 ficha compacta: 12 atributos sem rolar (meta 10) 42/42 verificado.
- .49 nome ficha 2 linhas 43/43 verificado.
- .50 campo max 62dvh + banco folha recolhível (abre ao selecionar titular) 44/44 verificado; banco piloto = 0 (11 exatos).
- Coleta produto: docs/coleta-produto-2026-12-23.md; skill designer-produto-efootball.
- .51 T1 max referencia LABO + No seu jogo salvo; .52 T2 faixa tecnico foto local; .53 C1 coach funcao (encaixe 91->85); .54 C2 build salva sem bonus tecnico; .55 C3 elo fraco; .56 C4 sugestao por regra (Messi 60/62). 50/50. T0 pendente prints do jogo (Eric pulou p/ T1 23/12).
- .57 V0 topo sem sobreposicao (Messi/Kawaguchi ok); .58 V1 carta 150 amplia (attrs 12->6); .59 V2 impetos lado a lado; .60 V3 attrs 34 zebra carta 128 (8 attrs); .61 V4 barra compacta ultima linha livre; .62/.63 V6 formulario conferir + recarrega; .64 V5 dock icone+texto. 57/57. Meta >=10 attrs NAO batida (8 desktop). Bug coach: atual 87 > recomendada 85 com selo na recomendacao (prints Eric 23/12).
- .64 V5 dock; Mobbin conta gratuita Eric, catalogo docs/referencias-mobbin; Claude frontend-design limite 13:40; Gemini Helio plano P1-P6.
- .65/.66 P1 tokens cantos retos; .67 P2 inicio filete; .68/.69 P3 ficha aba sublinhada giz; .70 dock simetrico centrado (Eric cobrou); .71 P4 treino; .72 P5 campinho faixas; .73/.74 P6 comparador vencedor latao. 64/64.
- .75 impetos fixos rodada 2 (23/12): bloco C 1104-1120 (17 regulares +3, ancoras LABO) + 26 codigos tematicos lidos um a um no simulador LABO (Total Package/Strength/Accuracy/Offence Creator etc.); decodifica 2.305/2.752 cartas com impeto fixo (antes 942). Restam 447 cartas em 232 codigos raros (1-2 cartas cada, faixa 1224+) como "a confirmar" — sem chute por vizinhanca, pois o mesmo nome+ nivel repete em codigos distintos.
- .79 impetos rodada 3: 1139 Regista+2, 1140 Rebuilding+2, 1142 Offence Creator+2, 1144 Balancer+2, 1195 Balancer+4, 1198 Off the Ball+4, 1201 Total Package+3 (ancoras LABO indexadas). Cobertura 2305->2366/2752 (86%). Restam 386 cartas/225 codigos.
- .80 impetos rodada 4: 15 codigos ancoras LABO (1186 Breakthrough+3 Manzambi, 1178 Regista+3 Endo, 1163 Stealing+3 Romero, 1192 Accuracy+4 Xabi etc). Cobertura 2366->2462/2752 (89,5%). Restam 290 cartas/210 codigos sem ancora.
- .81 impetos rodada 5: 990004 Off the Ball+4 (Malen Speedsters), 990008 Stealing+4 (Costacurta Full-Back Icons), 1258 Shooting+3 (Sabitzer Tournament Stars), 1148 Strength+2 (Kolo Muani comparador LABO id exato). Cobertura 2462->2476/2752 (90,0%). Restam 276 cartas sem ancora; maiores: 1165 Everton CB show_time (8), 1149 Vardy (8), 1158 Timber (7), 1150 Nesta 105 (6), 1152 Locatelli (5), 1146 Dan Burn (4) - busca LABO nao ancorou a carta exata, nao chutado.
- .82 impetos rodada 6 (finalizacao): 19 codigos ancoras LABO por pack/atributos exatos (1268 Off the Ball+3 Balogun, 1389 Defending+3 Cubarsi Spain, 1282 Striker's Instinct+3 Merino, 1137 Striking+4 Suarez, 990006 Aerial Block+4 Varane, 1202 Accuracy+6 Del Piero, 1135 Le Petit Prince+3 Griezmann, 1335 Crossing+3 Wirtz POTD etc). Cobertura 2476->2510/2752 (91,2%). Restam 242 cartas/187 codigos sem ancora exata (maiores 1165/1149 8, 1158 7, 1150 6 - LABO nao ancorou carta exata; Nesta Italy2000 LABO diverge atributos do ID, descartado). Teto honesto sem chute; retomar so com ancora nova.

- .83 impetos rodada 7 (meta 100%): 181 codigos ancorados por ID exato (PesLig BOOSTER2/eFHUB +N/toolkit Slot1/LABO carta), +237 cartas. Cobertura medida local 2508->2745/2752 (99.75%). Restam 7 cartas/6 codigos sem ancora: 1127, 1225, 1251, 1274, 1288, 1124 - sem chute; comparador LABO sozinho nao confirma (errou em casos conferidos). Contagem .82 relatada 2510 divergia 2 da medida local 2508.

- .84 tecnicos: catalogo 28 tecnicos recentes (fonte publica efootball.cz conferida 23/12) foto automatica por URL da fonte sem imagem no repo, proficiencia por 6 estilos (null=a confirmar), seletor na ficha e Time, estilo/proficiencia preenchem sozinhos, settings.managerId persiste. Familiar tipo padrao conhecido, identidade prancheta propria.
- .85 Coufal Physicality+3 (toolkit+eFootBase ID exato) 2746/2752.
- .86 auditoria a confirmar: slot1=0 sem impeto (12906), slot2=0 sem 2o fixo (15560), 98 com codigo 26 nomeados.
- .87 impetos 100%: slot1 2752/2752 e slot2 98/98 (52 codigos carta exata LABO/toolkit 23/12, incl BLUE LOCK condicional +3 rotulo). Rotulos honestos: skills=[] sem habilidades de fabrica (242), Standard sem box carta base (1209), slug LABO vira Versao nao Box, [[NOT USE]] registro sem uso. Clube/nacao/lancamento seguem a confirmar (sem fonte em massa legitima; time temporal). 75/75 testes.

- .88 clube/nacao primeira metade (lote honesto): deriveClubNation do pack LABO da carta exata, regras conservadoras allowlist, 2953/15658 (18,9%) preenchidos, resto a confirmar. Metade (7829) sem fonte legitima em massa: eFootBase/PESDB proibem automacao, PesMaster/eFHUB sem licenca; PlayersDB dataset oficial da nacao por jogador (1 download) e proximo lote. 76/76 testes.
- .91 clube/nacao continua: pack campanha allowlist + slug inequivoco (dicionario fechado, quiz/derby/tour barrados) 2953->3376/15658 (21,6%). PlayersDB download 403 nao contornado; Wikidata SPARQL 503/truncado parado. Resto a confirmar sem raspar termos vedados. 78/78 testes.
- .92 nacao PlayersDB: dataset oficial 2026.12.17 (1 download CSV permitido), match nome+altura/codigo unico + nome invertido, codigo->pais conferido por amostras (126 codigos), data/meta/nations.json 15288 cartas. Uniao clube(pack/slug) ou nacao: 3376->15506/15658 (99,0%); restam 152 ambiguos/sem match (ex Luis Alberto BR x ES) a confirmar, sem chute. Wikidata SPARQL 429 parado sem retry. 79/79 testes.

- .93 clube/nacao 100%: 152 ambiguos verificados nome a nome (80 nomes, contexto pack/slug/posicao/altura; fontes publicas Wikipedia/clube/PesLig id exato e PlayersDB nome exato com diacriticos: Bilal Bayazit/Robin Yalcin codigo 190 Turquia, Sumiyoshi codigo 13 Japao; homonimos separados Otavio/Jesus Rodriguez/Pedrinho). Override por id em nations.json cards + nationForCard. Uniao 15506->15658/15658.
- .98 defeitos verificacao: painel Aparencia transparente/coberto pela busca (header e main com z-index 1, main pintava por cima; header overflow-x clip) -> header z35 overflow visible, sheet fundo opaco por tema z36 (abaixo das folhas 40+). Rodri/Vieira sobrepostos com/sem bola: displayPositions (engine/lineup.js) afasta pinos proximos so no render (eixo mais barato, goleiro fixo, clamp bordas), sem mutar posicao salva; todas formacoes x fases sem sobreposicao. 82/82 testes.
- .99 comandos Gemini (3 arquivos): inspecao + compilado + P7. Mantidos Prancheta escura e 3 areas (Gemini pedia claro/5 areas - divergencia registrada, decisao anterior do Eric prevalece). AA escuro: --sem-err #F07E6F (5,72:1 surface), ok/warn/info, focus-visible, inputs/selects 16px, alvos 44px (impeto/attr/skill). Manifest referencia PNG 192/512+maskable ja no repo + apple-touch-icon (PNG novo nao sobe pelo conector UTF-8; 180 dedicado pendente). Selo ganho impeto so com booster_effects confirmado. engine/diagnosis.js squad_diagnosis deterministico offline (double_destroyer, inactive, out_of_position, high_line_slow_cb, no_depth, overload_weak_side, stamina, sweet_spot-1 community_estimate, token) cards Gatilho-Consequencia-Ajuste no Coach; sem regras aposentadas v6.0.0. 83/83 testes.
- .100 fonte unica diagnostico: fora de posicao so nos cards squad_diagnosis (severidade por encaixe: <65 ERRO, >=65 ATENCAO - Rui Costa 67 ATENCAO); lista antiga coachAlerts filtrada kind!=out_of_position, mantem vaga vazia/banco/incompleto. Medidor deriva do diagnostico. 84/84 testes.
- .101 Time rolagem: pitch/pinos touch-action pan-y (none travava rolagem vertical no campinho); arraste segue apos segurar 190ms com JS. 85/85 testes.

- .102 tactical_rules Gemini: JSON validado (6 estilos, 10 regras ids unicos, counter refs ok, thresholds 85/93 88/85 89/84 90/83 conferem com manager_thresholds, retired guard 4 itens) salvo data/meta/tactical_rules.json e registrado no index. Motor diagnosis le regras: limiares speed/stamina <80 da regra (antes 75/70 hardcoded), severidade double_destroyer por estilo, matchup_tip via counter_playstyles, possession->possession_game. Rotulos oficiais do app mantidos (Sobrecarga, nao Sobreposicao do arquivo). Teste novo falhou antes. 86/86 testes.
