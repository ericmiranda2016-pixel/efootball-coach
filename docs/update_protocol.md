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
