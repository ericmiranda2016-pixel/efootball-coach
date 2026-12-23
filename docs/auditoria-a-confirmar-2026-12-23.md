# Auditoria “a confirmar” — 23/12/2026 (base .85 → .86)

Catálogo: 15.658 cartas.

| Campo | Antes | Depois .86 | Fonte / bloqueio |
|---|---|---|---|
| Ímpeto fixo nomeado | 2.746/2.752 com código | igual | Restam 6 cartas/5 códigos sem fonte por ID: 1124 Kimmich, 1127 Rashford (BLUE LOCK condicional), 1251 Haaland+Wolfe, 1274 Dumfries, 1288 Manu Koné. eFootBase/eFHUB/PesMaster abrem a carta exata, não nomeiam booster. |
| Ímpeto fixo na aba Habilidades | 12.906 sem código mostravam “a confirmar” | “sem ímpeto fixo” | LABO slot1=0, mesma fonte da ficha. |
| 2º ímpeto fixo | 15.560 “a confirmar” | “sem 2º fixo”; 98 com código, 26 nomeados, 72 “a confirmar” | LABO slot2. Slot selecionável (+1) é outra coisa, não confundir. |
| Habilidades de fábrica vazias | 242 | 242 | LABO skills=[]; sem fonte por ID em massa, não inventar. |
| Box/pack vazio no shard | 2.910 (1.404 têm slug LABO exibido, 1.506 sem) | igual | Slug é versão, nem sempre box; não renomear sem fonte. |
| Clube/nação | 15.658 a confirmar | igual | Não vem no fragmento LABO; completar exige fonte por ID em massa. |
| Lançamento | 15.658 a confirmar | igual | Data no slug (1.724) é data do evento/partida, não lançamento — não usar. |
| Overall base | — no catálogo | igual | LABO índice só dá máximo; base por ID não em massa. |
| Overall máximo ≤50 | 8 cartas (40) | igual | Big Time sem overall confiável no índice; a confirmar. |

Regra mantida: só carta exata com fonte pública, sem login/paywall, sem chute por vizinhança.

## Atualização .87 (23/12/2026)
- Ímpeto fixo: **2.752/2.752 (100%)**; 2º ímpeto fixo: **98/98 (100%)** — 52 códigos ancorados em carta exata LABO/toolkit.
- Skills vazias 242: rótulo “sem habilidades de fábrica (fonte LABO)”.
- Standard 1.209: “sem box — carta base”; slug LABO exibido como Versão, não Box; 8 `[[NOT USE]]` rotulados registro sem uso.
- Clube/nação/lançamento: seguem a confirmar — eFootBase/PesMaster só conferência pontual, sem extração em massa sem permissão; clube é temporal.

## Atualização .88 — clube/nação primeira metade
- Derivado do pack LABO da carta exata (engine/club.js, allowlist fechada): **2.953/15.658 (18,9%)** com clube/nação literal do pack; 12.705 seguem a confirmar.
- Metade (7.829) não alcançável sem extração em massa indevida: eFootBase/PESDB vedam automação nos Termos; PesMaster/eFHUB sem API/licença. Plano: PlayersDB dataset oficial (CSV, 1 download) para nação por jogador + clube Standard; permissão escrita LABO/PesMaster para clube exato por carta em lotes.
