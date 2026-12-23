// Motor puro de progressão. Regras conferidas em fontes comunitárias
// (eFootball LABO / builds públicas, 22/12/2026): categorias de treino,
// custo crescente por nível de categoria e ganho de +1 por nível em cada
// atributo da categoria. Overall é ESTIMATIVA proporcional aos pontos
// gastos entre o overall base Lv1 e o máximo confirmado — nunca oficial.
import { managerBonus } from './budget.js';
export const CATEGORIES = [
  { id:'shooting', name_pt:'Chute', attrs:['finishing','set_piece_taking','curl'] },
  { id:'passing', name_pt:'Passe', attrs:['low_pass','lofted_pass'] },
  { id:'dribbling', name_pt:'Drible', attrs:['ball_control','dribbling','tight_possession'] },
  { id:'dexterity', name_pt:'Destreza', attrs:['attacking_awareness','acceleration','balance'] },
  { id:'lower_body', name_pt:'Força nas Pernas', attrs:['speed','kicking_power','stamina'] },
  { id:'aerial', name_pt:'Força Aérea', attrs:['jumping','physical_contact','heading'] },
  { id:'defending', name_pt:'Defesa', attrs:['defensive_awareness','defensive_engagement','tackling','aggression'] },
  { id:'goalkeeping', name_pt:'Goleiro', attrs:['gk_awareness','gk_catching','gk_clearing','gk_reflexes','gk_reach'] },
];
export const CATEGORY_MAX = 16;
export function levelCost(level) { // custo do próximo nível (1-based)
  return Math.floor((level - 1) / 4) + 1;
}
export function categoryCost(level) {
  let s = 0; for (let l = 1; l <= level; l++) s += levelCost(l); return s;
}
export function allocationCost(alloc = {}) {
  return CATEGORIES.reduce((s, c) => s + categoryCost(Math.min(CATEGORY_MAX, alloc[c.id] || 0)), 0);
}
export function effectiveAttributes(card, alloc = {}, opts = {}) {
  const base = card?.base_attributes || {};
  const out = {};
  const prog = {};
  for (const cat of CATEGORIES) {
    const lv = Math.min(CATEGORY_MAX, alloc[cat.id] || 0);
    for (const a of cat.attrs) prog[a] = (prog[a] || 0) + lv;
  }
  const booster = {};
  for (const b of card?.booster_effects || [])
    for (const a of b.attributes || []) booster[a] = (booster[a] || 0) + b.value;
  if (opts.secondBoosterAttr) booster[opts.secondBoosterAttr] = (booster[opts.secondBoosterAttr] || 0) + 1;
  for (const a of opts.secondBoosterAttrs || []) booster[a] = (booster[a] || 0) + 1;
  for (const [attr, v] of Object.entries(base)) {
    const pre = v + (prog[attr] || 0) + (booster[attr] || 0);
    const mgr = opts.proficiency ? (managerBonus(pre, opts.proficiency, opts.thresholds || []) || 0) : 0;
    const floor = opts.proficiency ? floorFor(opts.proficiency, opts.thresholds || []) : null;
    out[attr] = { base: v, progression: prog[attr] || 0, booster: booster[attr] || 0,
      manager: mgr, effective: pre + mgr,
      sweetSpot: floor != null && pre >= floor,
      oneAway: floor != null && pre === floor - 1 };
  }
  return out;
}
export function floorFor(proficiency, thresholds) {
  const row = [...thresholds].sort((a,b)=>a.proficiency-b.proficiency).filter(r=>proficiency>=r.proficiency).pop();
  return row ? row.base_for_plus3 : null;
}
export function estimateOverall(card, spent) {
  const total = card?.progression_points_total, base = card?.overall_base, max = card?.overall_max_confirmed;
  if (total == null || base == null || max == null) return null;
  return Math.min(max, base + Math.round((max - base) * Math.min(1, spent / total)));
}
export function estimateLevel(card, spent) {
  const total = card?.progression_points_total, max = card?.max_level;
  if (total == null || max == null) return null;
  return 1 + Math.floor((max - 1) * Math.min(1, spent / total));
}
