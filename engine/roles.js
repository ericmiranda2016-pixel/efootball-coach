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
