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
    if (!slots) return null;
    const customSlots = sanitizeSlots(saved.customSlots);
    return { formation: /^[A-Za-z0-9-]{1,20}$/.test(saved.formation || '') ? saved.formation : 'custom', slots, prev: null,
      ...(customSlots ? { customSlots } : {}) };
  }
  const base = formations[saved.formation];
  if (!base) return null;
  return { formation: saved.formation, prev: null,
    slots: base.map(([pos, x, y], i) => ({ pos, x, y, cardId: saved.slots[i] || null })) };
}
// Posições de exibição no campinho: fase com/sem bola + afastamento de pinos
// próximos (ex.: Rodri/Vieira colados numa formação livre). Só render:
// não muta nem salva as posições do usuário. Pino ~64px de largura e ~70px
// de altura num campo de ~358px => centros precisam de >=17,5% em x ou >=13,5% em y.
export function displayPositions(slots, phase) {
  const out = slots.map(s => ({ gk: s.pos === 'GK', x: clampPct(s.x, 10, 90),
    y: clampPct(s.y + (s.pos === 'GK' ? 0 : phase === 'sem' ? 6 : phase === 'com' ? -4 : 0), 10, 88) }));
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) >= 17.5 || Math.abs(dy) >= 13.5) continue;
      moved = true;
      const wa = a.gk ? 0 : b.gk ? 1 : 0.5, wb = b.gk ? 0 : a.gk ? 1 : 0.5;
      // separa pelo eixo mais barato: dupla lado a lado abre em x,
      // zagueiro sobre o goleiro sobe em y sem atravessar o campo
      const sepX = () => { const push = 17.5 - Math.abs(b.x - a.x), dir = b.x >= a.x ? 1 : -1;
        a.x = clampPct(a.x - dir * push * wa, 10, 90); b.x = clampPct(b.x + dir * push * wb, 10, 90); };
      const sepY = () => { const py = 13.5 - Math.abs(b.y - a.y), dir = b.y >= a.y ? 1 : -1;
        a.y = clampPct(a.y - dir * py * wa, 10, 88); b.y = clampPct(b.y + dir * py * wb, 10, 88); };
      // eixo mais barato primeiro; se o clamp da borda travar, tenta o outro
      if ((17.5 - Math.abs(dx)) / 17.5 <= (13.5 - Math.abs(dy)) / 13.5) { sepX();
        if (Math.abs(b.x - a.x) < 17.5 && Math.abs(b.y - a.y) < 13.5) sepY();
      } else { sepY();
        if (Math.abs(b.x - a.x) < 17.5 && Math.abs(b.y - a.y) < 13.5) sepX();
      }
    }
    if (!moved) break;
  }
  return out.map(({x,y}) => ({x,y}));
}

// .130 varredura: formacao salva/importada adulterada nao quebra a aba
// Time (render lia f.lineup.formation sem validar). So entra formacao
// com nome texto e 11 vagas validas; resto cai fora em memoria, sem
// reescrever o dado salvo.
export function sanitizeSavedFormations(list, formations) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const f of list) {
    if (!f || typeof f.name !== 'string' || !f.name.trim()) continue;
    const lineup = normalizeLineup(f.lineup, formations);
    if (lineup) out.push({ name: f.name.slice(0, 60), lineup: { formation: lineup.formation, slots: lineup.slots } });
  }
  return out;
}

// .149 Prancheta: retangulos das zonas de deriveZonePosition (mesmos
// limiares), para acender a grade de proficiencia ao arrastar. cx/cy =
// centro da zona ja limitado a faixa dos pinos (x 8-92, y 10-88).
export const ZONE_RECTS = [
  { pos:'LWF', x0:0, x1:30, y0:0, y1:18, cx:15, cy:10 },
  { pos:'CF', x0:30, x1:70, y0:0, y1:18, cx:50, cy:10 },
  { pos:'RWF', x0:70, x1:100, y0:0, y1:18, cx:85, cy:10 },
  { pos:'LWF', x0:0, x1:30, y0:18, y1:28, cx:15, cy:23 },
  { pos:'SS', x0:30, x1:70, y0:18, y1:28, cx:50, cy:23 },
  { pos:'RWF', x0:70, x1:100, y0:18, y1:28, cx:85, cy:23 },
  { pos:'LWF', x0:0, x1:24, y0:28, y1:42, cx:12, cy:35 },
  { pos:'AMF', x0:24, x1:76, y0:28, y1:42, cx:50, cy:35 },
  { pos:'RWF', x0:76, x1:100, y0:28, y1:42, cx:88, cy:35 },
  { pos:'LMF', x0:0, x1:22, y0:42, y1:68, cx:11, cy:55 },
  { pos:'CMF', x0:22, x1:78, y0:42, y1:56, cx:50, cy:49 },
  { pos:'RMF', x0:78, x1:100, y0:42, y1:68, cx:89, cy:55 },
  { pos:'DMF', x0:22, x1:78, y0:56, y1:68, cx:50, cy:62 },
  { pos:'LB', x0:0, x1:26, y0:68, y1:88, cx:13, cy:78 },
  { pos:'CB', x0:26, x1:74, y0:68, y1:88, cx:50, cy:78 },
  { pos:'RB', x0:74, x1:100, y0:68, y1:88, cx:87, cy:78 },
  { pos:'GK', x0:0, x1:100, y0:88, y1:100, cx:50, cy:88 },
];
// Ima suave: perto do centro de uma zona (raio 4% do campo), encaixa
// no centro; longe, posicao livre fica onde soltou. Nao prende.
export function snapToZoneCenter(x, y, radius = 4) {
  let best = null;
  for (const z of ZONE_RECTS) {
    const d = Math.hypot(x - z.cx, y - z.cy);
    if (d <= radius && (!best || d < best.d)) best = { d, x: z.cx, y: z.cy };
  }
  return best ? { x: best.x, y: best.y } : { x, y };
}
// Troca ao soltar sobre outra carta: alvo e o pino mais proximo dentro
// do raio de 9% do campo (pinos exibidos distam >=13,5% em y e >=17,5%
// em x, entao 9% nao alcanca dois alvos nem troca sem querer).
export function nearestSwapTarget(points, selfIdx, x, y, radius = 9) {
  let best = null;
  points.forEach((p, i) => {
    if (i === selfIdx || !p) return;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d <= radius && (!best || d < best.d)) best = { d, i };
  });
  return best ? best.i : null;
}
