// .170 Fatia B3 do patch externo: fatos que o coach pode citar, cada um
// com origem declarada. Sem fonte = a confirmar, nunca numero inventado.
// Adaptacao sem style-registry (Fatia C, fora desta fatia): o rotulo do
// estilo entra injetado (styleName do app); id sem rotulo pt-BR nao vira
// nome do jogo afirmado — origem a confirmar.
// overall_base: origem NAO e print por suposicao (catalogo nasce null;
// piloto nao declara procedencia) — valor exibido, origem a confirmar.
export const ORIGIN_PT = { labo: 'LABO', print: 'seu print', digitado: 'você digitou', calculo: 'cálculo do app',
  criterio_app: 'critério do app', comunidade: 'estimativa da comunidade', nao_confirmado: 'a confirmar' };
const fact = (id, label, value, origin) =>
  ({ id, label, value: value ?? null, origin: value == null ? 'nao_confirmado' : origin });
const styleFact = (id, label, styleId, styleLabel) => {
  if (!styleId) return fact(id, label, null, 'nao_confirmado');
  const shown = styleLabel(styleId);
  const resolved = shown && shown !== styleId || !String(styleId).includes('_');
  return fact(id, label, shown || styleId, resolved ? 'labo' : 'nao_confirmado');
};
export function cardFacts(card, styleLabel = id => id) {
  const c = card || {};
  return [
    fact('position', 'Posição', c.position_main, 'labo'),
    fact('overall_base', 'Overall base', c.overall_base, 'nao_confirmado'),
    fact('overall_max', 'Overall máximo', c.overall_max_confirmed, 'labo'),
    fact('height', 'Altura (cm)', c.height_cm, 'labo'),
    styleFact('style_off', 'Estilo ofensivo', c.offensive_style_id, styleLabel),
    styleFact('style_def', 'Estilo defensivo', c.defensive_style_id, styleLabel),
    fact('skills', 'Habilidades de fábrica', Array.isArray(c.factory_skills) && c.factory_skills.length ? c.factory_skills.join(', ') : null, 'labo'),
    fact('impeto', 'Ímpeto fixo', c.fixed_booster, 'labo'),
  ];
}
