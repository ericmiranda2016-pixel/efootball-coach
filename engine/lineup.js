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
export function decodeLineup(text) {
  try {
    const [formation, body] = decodeURIComponent(text).split('|');
    const slots = body.split(';').map(part => {
      const [pos, x, y, cardId] = part.split('.');
      return { pos, x: clampPct(Number(x) || 50, 6, 94), y: clampPct(Number(y) || 50, 6, 94),
        cardId: cardId || null };
    });
    if (slots.length !== 11) return null;
    return { formation: formation || 'custom', slots, prev: null };
  } catch { return null; }
}
// Migra o formato antigo (slots = [cardId]) para objetos com x/y da formação.
export function normalizeLineup(saved, formations) {
  if (!saved || !Array.isArray(saved.slots)) return null;
  if (saved.slots[0] && typeof saved.slots[0] === 'object') return saved;
  const base = formations[saved.formation];
  if (!base) return null;
  return { formation: saved.formation, prev: null,
    slots: base.map(([pos, x, y], i) => ({ pos, x, y, cardId: saved.slots[i] || null })) };
}
