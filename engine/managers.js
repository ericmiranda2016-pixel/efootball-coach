// Estilos oficiais pt-BR (eFHUB pt-BR, conferido 23/12/2026). Técnicos: proficiência é por estilo de time, nunca número único inventado.
export const TEAM_STYLES = [
  { id: 'possession', name_pt: 'Jogo de Posse de Bola' },
  { id: 'quick_counter', name_pt: 'Contra-ataque Rápido' },
  { id: 'long_ball_counter', name_pt: 'Contra-ataque com Bola Longa' },
  { id: 'out_wide', name_pt: 'Abertura pelas Laterais' },
  { id: 'long_ball', name_pt: 'Bola Longa' },
  { id: 'overload', name_pt: 'Sobrecarga' },
];
export const styleNamePt = id => TEAM_STYLES.find(s => s.id === id)?.name_pt || id;
const LEGACY_PT = { 'Posse de Bola':'possession','Contra-ataque':'quick_counter','Contra-Ataque Rápido':'quick_counter','Contra-ataque de Bola Longa':'long_ball_counter','Contra-Ataque Longo':'long_ball_counter','Pelas Pontas':'out_wide','Pelas Laterais':'out_wide','Sobreposição':'overload' };
export const styleIdFromPt = name => TEAM_STYLES.find(s => s.name_pt === name)?.id || LEGACY_PT[name] || null;
export function findManager(managers, id) {
  return (managers || []).find(m => m.manager_id === id) || null;
}
export function managerProficiency(manager, styleId) {
  const v = manager?.proficiency?.[styleId];
  return Number.isFinite(v) ? v : null;
}
export function bestManagerStyle(manager) {
  let best = null;
  for (const s of TEAM_STYLES) {
    const p = managerProficiency(manager, s.id);
    if (p != null && (!best || p > best.proficiency)) best = { styleId: s.id, name_pt: s.name_pt, proficiency: p };
  }
  return best;
}
