# Brief para o Gemini — revisão crítica eFootball Coach × eFootBase (22/12/2026)

Você é o segundo engenheiro: olhar crítico, autocrítico e premiado de produto/engenharia.
Compare nosso app (prints + código anexos) com o eFootBase (prints anexos) por engenharia
reversa de método/estrutura — sem copiar marca, identidade lima, layout idêntico, textos ou código deles.

## Nosso app hoje
PWA vanilla (HTML/CSS/JS, sem framework), GitHub Pages, mobile-first iPhone.
Catálogo 15.658 cartas, home por descoberta (Em alta, Pacotes recentes, Meu elenco),
ficha em página cheia (abas, atributos coloridos, cápsulas, PTS fixo, build por link),
aba Time com campo, 6 formações fixas, coach motor de regras explicável
(encaixe = posição 60 + overall 35 + estilo confirmado 5), dock Liquid Glass, deslize lateral.
Regra dura: nada inventado — sem atributo/overall/tendência sem fonte; overall explicado.

## Pedidos do dono (Eric)
1. Escalação livremente ajustável como no eFootball: arrastar peças no campo, formação
   personalizada de cada usuário, salvar e compartilhar. Como modelar (posições livres x/y,
   posição derivada por zona, encaixe recalculado, limites, gesto no iPhone sem brigar com rolagem)?
2. Gestão visual do coach resumida: barra de progresso/nota bem visível (verde/amarelo/vermelho)
   acima do texto da IA, leitura em 1 segundo. Proponha o componente.
3. Regularidade de CSS/estrutura: hoje parece protótipo. Audite os arquivos e proponha
   design tokens, escala de espaçamento/tipografia, componentes reutilizáveis e plano de
   refatoração sem reescrever tudo de uma vez.
4. Personalização máxima viável: tema, formação, banco, instruções, técnico, builds salvas.
5. O que falta × eFootBase e o que já fazemos melhor; tabela impacto × esforço × risco.
6. Código limpo proposto para os itens 1 e 2 (vanilla, pointer events, acessível),
   para o Muse analisar, ajustar e implementar com testes.
7. Catálogo de etapas ordenado, cada etapa verificável no iPhone.

Responda em português, direto, com tabelas. Aponte defeitos concretos nos prints/código,
não elogie por educação. Separe: fazer agora / depois / não fazer (e por quê).
