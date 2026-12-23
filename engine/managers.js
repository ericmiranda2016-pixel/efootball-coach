// Nomes da tela do jogo pt-BR (prints Eric 23/12/2026, eFootBase/jogo). Técnicos: proficiência é por estilo de time, nunca número único inventado.
export const TEAM_STYLES = [
  { id: 'possession', name_pt: 'Posse de Bola' },
  { id: 'quick_counter', name_pt: 'Contra-ataque Rápido' },
  { id: 'long_ball_counter', name_pt: 'Contra-ataque' },
  { id: 'out_wide', name_pt: 'Por Fora' },
  { id: 'long_ball', name_pt: 'Passe Longo' },
  { id: 'overload', name_pt: 'Sobreposição' },
];
export const styleNamePt = id => TEAM_STYLES.find(s => s.id === id)?.name_pt || id;
const LEGACY_PT = { 'Jogo de Posse de Bola':'possession','Contra-ataque com Bola Longa':'long_ball_counter','Contra-ataque de Bola Longa':'long_ball_counter','Contra-Ataque Longo':'long_ball_counter','Abertura pelas Laterais':'out_wide','Pelas Pontas':'out_wide','Pelas Laterais':'out_wide','Bola Longa':'long_ball','Sobrecarga':'overload' };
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
