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
