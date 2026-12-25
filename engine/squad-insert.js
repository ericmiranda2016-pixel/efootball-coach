import { aptTier } from './position-rating.js';
const RANK = { fit: 2, sub: 1, none: 0 };
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Pura: devolve lineup novo com .prev para o desfazer. Nunca duplica cardId.
export function insertIntoSlot(lineup, slotIdx, cardId) {
  if (!lineup?.slots?.[slotIdx] || !cardId) return { lineup, displaced: null, movedFrom: null };
  const slots = lineup.slots.map(s => ({ ...s }));
  const displaced = slots[slotIdx].cardId ?? null;
  const from = slots.findIndex((s, i) => i !== slotIdx && s.cardId === cardId);
  if (from >= 0) slots[from].cardId = displaced;
  slots[slotIdx].cardId = cardId;
  const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
  return { lineup: { ...lineup, slots, prev }, displaced: from >= 0 ? null : displaced, movedFrom: from >= 0 ? from : null };
}

// rows: [id, nome, posição, tipo, overall]. apt: data/apt.json > cards (ou null).
export function candidatesFor(rows, pos, apt, query = '', limit = 24) {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  const out = [];
  for (const row of rows) {
    const tier = aptTier(apt?.[row[0]], pos) ?? (row[2] === pos ? 'fit' : null);
    if (terms.length) { const n = norm(row[1]); if (!terms.every(t => n.includes(t))) continue; }
    else if (!tier || tier === 'none') continue;
    out.push({ row, tier, natural: row[2] === pos });
  }
  out.sort((a, b) => (RANK[b.tier] ?? -1) - (RANK[a.tier] ?? -1) || b.natural - a.natural || b.row[4] - a.row[4]);
  return out.slice(0, limit);
}
