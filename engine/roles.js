// C1: atributos principais por funcao (criterio proprio do app, declarado)
export const ROLE_ATTRS = {
  GK:['gk_awareness','gk_reflexes','gk_catching','gk_reach'],
  CB:['defensive_awareness','tackling','physical_contact','speed'],
  RB:['speed','stamina','defensive_awareness','low_pass'],
  LB:['speed','stamina','defensive_awareness','low_pass'],
  DMF:['defensive_awareness','tackling','low_pass','physical_contact'],
  CMF:['low_pass','ball_control','stamina','defensive_awareness'],
  AMF:['ball_control','tight_possession','low_pass','attacking_awareness'],
  LMF:['speed','stamina','low_pass','dribbling'],
  RMF:['speed','stamina','low_pass','dribbling'],
  LWF:['speed','acceleration','dribbling','finishing'],
  RWF:['speed','acceleration','dribbling','finishing'],
  SS:['attacking_awareness','finishing','ball_control','speed'],
  CF:['attacking_awareness','finishing','speed','physical_contact']
};
export function roleAverage(card, slotPos) {
  const attrs = ROLE_ATTRS[slotPos] || [];
  const vals = attrs.map(a => card.base_attributes?.[a]).filter(v => typeof v === 'number');
  if (vals.length < 2) return null;
  return Math.round(vals.reduce((s,v)=>s+v,0)/vals.length);
}

import { CATEGORIES, CATEGORY_MAX, levelCost, allocationCost } from './progression.js';
// C4: sugestao gananciosa por regra - cada nivel vale pelos atributos da
// funcao que ele sobe, dividido pelo custo. Nao e "a melhor build do jogo".
export function suggestBuild(card) {
  const role = new Set(ROLE_ATTRS[card.position_main] || []);
  const budget = card.progression_points_total || 0;
  const alloc = {};
  while (true) {
    let best = null;
    for (const cat of CATEGORIES) {
      const lv = alloc[cat.id] || 0;
      if (lv >= CATEGORY_MAX) continue;
      const gain = cat.attrs.filter(a => role.has(a)).length;
      if (!gain) continue;
      const cost = levelCost(lv + 1);
      if (allocationCost({ ...alloc, [cat.id]: lv + 1 }) > budget) continue;
      const score = gain / cost;
      if (!best || score > best.score) best = { id: cat.id, score };
    }
    if (!best) break;
    alloc[best.id] = (alloc[best.id] || 0) + 1;
  }
  return alloc;
}
