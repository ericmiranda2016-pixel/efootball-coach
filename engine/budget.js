// Motor puro: sem window/document. Roda no navegador e no Node.
export function sumPoints(allocated) {
  return Object.values(allocated || {}).reduce((a, b) => a + (Number(b) || 0), 0);
}
export function checkBudget(card, allocated) {
  const total = card?.progression_points_total;
  if (total == null) return { ok: false, reason: 'orcamento_a_confirmar', spent: sumPoints(allocated), total: null };
  const spent = sumPoints(allocated);
  return { ok: spent <= total, reason: spent <= total ? 'dentro_do_orcamento' : 'estourou_orcamento', spent, total, remaining: total - spent };
}
export function managerBonus(base, proficiency, thresholds) {
  const row = [...thresholds].sort((a, b) => a.proficiency - b.proficiency).filter(r => proficiency >= r.proficiency).pop();
  if (!row || base == null) return null;
  const floor = row.base_for_plus3;
  if (base >= floor) return 3;
  if (base >= floor - 31) return 2;
  return 1;
}
