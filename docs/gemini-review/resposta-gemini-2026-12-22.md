# Resposta do Gemini — revisão crítica × eFootBase (22/12/2026)
Conversa: https://gemini.google.com/app/225510d576dc3928 (conta Seu Agente IA)
Anexos: brief, 4 prints nossos, 2 prints eFootBase, index.html, css/app.css, js/app.js, engine/coach.js.

## Síntese fiel
- Motor de regras é a parte mais madura; app ainda parece protótipo: sobreposição de HUD no
  iPhone, CSS com sobrescritas contraditórias.
- Falta × eFootBase: abas sociais/builds comunidade, comparar cartas, booster com efeito
  confirmado, arrastar peças/formação customizada/salvar-compartilhar, acabamento/respiro.
- Melhor que eles: transparência de fonte/bloqueio honesto, sem ads/PRO, busca local,
  Hungarian + desfazer + explicação, identidade própria, fallback reduced transparency.
- Escalação livre: slots {slotId,pos,x,y,lockedPos,cardId,manualOverride}, posição derivada
  por zona, recalcular só o pino solto, botão Reotimizar, compartilhar por query/hash,
  Pointer Events com long-press 190ms + setPointerCapture (código proposto no chat).
- Coach: barra semântica >=85 verde, 65-84 amarelo, <65 vermelho + delta (HTML/CSS propostos).
- CSS: :root duplicado azul→verde, .grid redeclarada, círculo/linha fixos em body,
  hero sem safe-area (parcial), app.js acoplado. Refatorar: tokens.css, components/views,
  engine/lineup-codec.js.
- Personalização: 2-3 temas em tokens, formação custom, favoritos, seletor técnico/estilo
  auditado, builds salvas + export/import + link.
- Ordem: 1 save/safe-area, 2 barra coach, 3 tokens CSS, 4 arraste x/y, 5 builds/técnico.
- Não fazer: IA generativa inventando atributo, HTML5 draggable no iOS, blur pesado, copiar marca.

## Conferência do Muse (divergências)
- saveLineup: NÃO é bug — formação/Aplicar gravam prev dentro do objeto lineup antes de
  saveLineup(); desfazer funciona (verificado no navegador). Gemini leu errado.
- Estilo: bônus só com estilos confirmados (cartas a confirmar têm estilo nulo, bônus 0);
  overall ausente usa 75 como piso neutro da fórmula, não inventa overall exibido.
- CSS duplicado e fantasma de campo sobre listas: CONFIRMADO nos prints e no arquivo.
