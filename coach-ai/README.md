# coach-ai — contexto técnico do Coach

Pasta única de treinamento/contexto da IA orientadora do eFutCoach (23/12/2026).

## Regra de ouro
- **Motor calcula, IA explica.** Número sem fonte vira "a confirmar" / "estimativa comunitária" / "critério do app" — nunca certeza.
- Nome da tela do jogo (print do Eric) vence nome de qualquer outra fonte.
- Regra aposentada (v6.0.0/v6.1.0) nunca é recomendada — ver `regras.json > aposentadas`.

## Arquivos
- `fontes.json` — de onde veio cada informação, com data e uso.
- `estilos-time.json` — 6 estilos do time + contra-estilos (o que fazer contra cada um).
- `formacoes.json` — formações do app e suas 11 posições.
- `funcoes.json` — atributos-chave por posição (critério do app) + estilos individuais ofensivo/defensivo, com `unverified` onde o nome PT-BR não foi confirmado em print.
- `habilidades.json` — vocabulário de habilidades por categoria (LABO PT).
- `impetos.json` — 7 ímpetos básicos selecionáveis confirmados em print + tabela +3 do técnico (estimativa comunitária).
- `regras.json` — 10 regras do Semáforo (gatilho → consequência → ajuste), baseline de versão e mecânicas aposentadas.

## Como o motor usa
`engine/coach-ai.js` lê o diagnóstico determinístico (`engine/diagnosis.js`, alimentado por `data/meta/tactical_rules.json`) e transforma em **prioridade única**: risco × recompensa, formato "Se X → faça Y", botão **Aplicar** quando a ação é executável no app, e **memória de resultado** (funcionou/não) que rebaixa recomendação que falhou. Consultor IA opcional só recebe esse objeto pronto e explica — nunca calcula OVR/bônus/proficiência.

## Atualizar
Jogo mudou de versão → revisar `regras.json > baseline`, `source_status` das heurísticas e nomes em print novo antes de mexer no motor.
