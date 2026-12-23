// Escalação livre (revisão Gemini 22/12): pino x/y em %, posição derivada por
// zona do campo, codec compacto para compartilhar por link sem backend.
export function deriveZonePosition(x, y) {
  if (y >= 88) return 'GK';
  if (y >= 68) return x < 26 ? 'LB' : x > 74 ? 'RB' : 'CB';
  if (y >= 56) return x < 22 ? 'LMF' : x > 78 ? 'RMF' : 'DMF';
  if (y >= 42) return x < 22 ? 'LMF' : x > 78 ? 'RMF' : 'CMF';
  if (y >= 28) return x < 24 ? 'LWF' : x > 76 ? 'RWF' : 'AMF';
  return x < 30 ? 'LWF' : x > 70 ? 'RWF' : (y < 18 ? 'CF' : 'SS');
}
export const clampPct = (v, min, max) => Math.max(min, Math.min(max, v));
// Codec: formacao|pos.x.y.cardId;... (cardId pode ser vazio)
export function encodeLineup(lineup) {
  const body = lineup.slots.map(s =>
    [s.pos, Math.round(s.x), Math.round(s.y), s.cardId || ''].join('.')).join(';');
  return encodeURIComponent(`${lineup.formation}|${body}`);
}
const POSITIONS = new Set(['GK','LB','CB','RB','DMF','LMF','CMF','RMF','AMF','LWF','SS','CF','RWF']);
const CARD_ID = /^[A-Za-z0-9_-]{1,64}$/;
export function sanitizeSlots(slots) {
  if (!Array.isArray(slots) || slots.length !== 11) return null;
  const out = slots.map(s => {
    if (!s || !POSITIONS.has(s.pos)) return null;
    const cardId = s.cardId && CARD_ID.test(s.cardId) ? s.cardId : null;
    return { pos: s.pos, x: clampPct(Number(s.x) || 50, 10, 90),
      y: clampPct(Number(s.y) || 50, 10, 88), cardId };
  });
  return out.every(Boolean) ? out : null;
}
export function decodeLineup(text) {
  try {
    const [formation, body] = decodeURIComponent(text).split('|');
    if (!body || body.length > 2000) return null;
    const slots = sanitizeSlots(body.split(';').map(part => {
      const [pos, x, y, cardId] = part.split('.');
      return { pos, x, y, cardId: cardId || null };
    }));
    if (!slots) return null;
    const safeFormation = /^[A-Za-z0-9-]{1,20}$/.test(formation || '') ? formation : 'custom';
    return { formation: safeFormation, slots, prev: null };
  } catch { return null; }
}
// Migra o formato antigo (slots = [cardId]) para objetos com x/y da formação.
export function normalizeLineup(saved, formations) {
  if (!saved || !Array.isArray(saved.slots)) return null;
  if (saved.slots[0] && typeof saved.slots[0] === 'object') {
    const slots = sanitizeSlots(saved.slots);
    return slots ? { formation: /^[A-Za-z0-9-]{1,20}$/.test(saved.formation || '') ? saved.formation : 'custom', slots, prev: null } : null;
  }
  const base = formations[saved.formation];
  if (!base) return null;
  return { formation: saved.formation, prev: null,
    slots: base.map(([pos, x, y], i) => ({ pos, x, y, cardId: saved.slots[i] || null })) };
}
