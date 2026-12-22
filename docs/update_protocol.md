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
