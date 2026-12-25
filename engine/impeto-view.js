// Só compara "com" e "sem" booster_effects; nome sozinho não vira número.
export function impetoView(card, alloc, effectiveAttributes, opts = {}) {
  const name = card?.fixed_booster || null;
  const effects = (card?.booster_effects || []).filter(b => b.attributes?.length && b.value);
  const extra = opts.secondBoosterAttrs || [];
  if (!effects.length && !extra.length)
    return { state: name ? 'sem_efeito' : 'sem_impeto', name, rows: [], origin: 'nao_confirmado' };
  const after = effectiveAttributes(card, alloc, opts);
  const before = effectiveAttributes({ ...card, booster_effects: [] }, alloc, { ...opts, secondBoosterAttrs: [], secondBoosterAttr: null });
  const rows = Object.keys(after)
    .map(attr => ({ attr, before: before[attr].effective, after: after[attr].effective, delta: after[attr].effective - before[attr].effective }))
    .filter(r => r.delta);
  return { state: 'com_efeito', name, rows, origin: 'calculo' };
}
