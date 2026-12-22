# eFootball Coach — coach/manager pessoal (open source)

App pessoal, mobile-first e custo zero para montar time, ficha e compatibilidade no eFootball Mobile 27: base de cartas por versão exata, comparação por função, formação × técnico × cartas com semáforo tático explicável.

## Estado
Fase 1 — fundação e catálogo piloto. Ver `docs/update_protocol.md` para a rotina de atualização por box.

## Aviso legal
Projeto de fã, sem afiliação, endosso ou patrocínio da Konami. Nenhuma concept art, imagem ou asset protegido é redistribuído neste repositório: as molduras são desenhadas em CSS e as artes oficiais são apenas referenciadas por fonte externa ou cacheadas localmente no aparelho do usuário. Dados de cartas vêm de fontes comunitárias e de prints do próprio usuário, sempre com selo de confirmação por campo (`unverified_fields`); campo sem fonte fica `null` e marcado como a confirmar — nunca inventado.

## Como rodar
Sirva a pasta com qualquer servidor estático (ex.: `python3 -m http.server`) e abra no celular. Instale como PWA pela tela inicial.

## Testes
`node --test "tests/*.test.js"` e `node scripts/validate-data.js`.
