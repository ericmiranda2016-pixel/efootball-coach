import { styleView } from './style-registry.js';
export const ORIGIN_PT = { labo: 'LABO', print: 'seu print', digitado: 'você digitou', calculo: 'cálculo do app',
  criterio_app: 'critério do app', comunidade: 'estimativa da comunidade', nao_confirmado: 'a confirmar' };
const fact = (id, label, value, origin) =>
  ({ id, label, value: value ?? null, origin: value == null ? 'nao_confirmado' : origin });
// Entrada única do coach (e de qualquer IA): só o que está aqui pode ser citado.
export function cardFacts(card) {
  const off = styleView(card.offensive_style_id), def = styleView(card.defensive_style_id);
  return [
    fact('position', 'Posição', card.position_main, 'labo'),
    fact('overall_base', 'Overall base', card.overall_base, 'print'),
    fact('overall_max', 'Overall máximo', card.overall_max_confirmed, 'labo'),
    fact('height', 'Altura (cm)', card.height_cm, 'labo'),
    fact('style_off', 'Estilo ofensivo', card.offensive_style_id ? off.label : null, off.status === 'a_confirmar' ? 'nao_confirmado' : 'labo'),
    fact('style_def', 'Estilo defensivo', card.defensive_style_id ? def.label : null, def.status === 'a_confirmar' ? 'nao_confirmado' : 'labo'),
    fact('skills', 'Habilidades de fábrica', card.factory_skills, 'labo'),
    fact('impeto', 'Ímpeto fixo', card.fixed_booster, 'labo'),
  ];
}
