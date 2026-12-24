// Leitor de print por selo (especificacao Eric 23/12/2026, medida no
// print real 2532x1170: prototipo achou 21/23 vagas, 21 posicoes certas,
// 18 overalls certos; a .111 mandava a tela inteira pro OCR esparso e
// achava 5/23). JS puro, sem biblioteca nova: mascara do amarelo do
// overall em varios limiares -> fechar falhas -> componentes conectados
// -> juntar digitos vizinhos -> votar entre limiares por vaga. Depois o
// app recorta cada selo ampliado 3x e le numero (psm 7, so digitos) e
// posicao logo acima em branco (psm 7, so letras). Nada e inventado:
// overall em duvida vira "a confirmar", vaga que faltar entra sem overall.
// Ressalva registrada: limiares ajustados num unico print; nao validado
// em outro print nem no iPhone ate a prova no aparelho.

export const YELLOW_THRESHOLDS = [
  [225, 205, 80], [215, 200, 100], [235, 215, 70], [215, 190, 60],
  [200, 180, 90], [230, 210, 100], [220, 195, 75], [240, 220, 110],
  [180, 160, 80],
];

export function yellowMask(data, w, h, [rMin, gMin, bMax]) {
  const mask = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > rMin && g > gMin && b < bMax && r - b > 70 && g - b > 45) mask[p] = 1;
  }
  return mask;
}
export const WHITE_THRESHOLDS = [[190, 55], [170, 70], [210, 45]];
export function whiteMask(data, w, h, thr = WHITE_THRESHOLDS[0]) {
  const mask = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mn = Math.min(r, g, b);
    if (mn > thr[0] && Math.max(r, g, b) - mn < thr[1]) mask[p] = 1;
  }
  return mask;
}

// Dilatacao/erosao com kernel quadrado via imagem integral: O(w*h) por
// passada, sem depender do tamanho do kernel (print de 2532x1170 no
// aparelho nao pode travar).
function integral(mask, w, h) {
  const sum = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += mask[y * w + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  return sum;
}
function morph(mask, w, h, k, dilate) {
  const sum = integral(mask, w, h), out = new Uint8Array(w * h), r = k >> 1;
  const area = (x0, y0, x1, y1) =>
    sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] -
    sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r);
    const x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
    const n = area(x0, y0, x1, y1);
    out[y * w + x] = dilate ? (n > 0 ? 1 : 0) : (n === (x1 - x0) * (y1 - y0) ? 1 : 0);
  }
  return out;
}
// Fechar falhas do numero (kernel ~0,5% da altura), 2 iteracoes como o
// prototipo (binary_closing com iterations=2).
export function closing(mask, w, h, k) {
  let m = mask;
  for (let i = 0; i < 2; i++) m = morph(morph(m, w, h, k, true), w, h, k, false);
  return m;
}

export function componentBoxes(mask, w, h) {
  const label = new Int32Array(w * h).fill(-1), boxes = [], stack = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || label[start] >= 0) continue;
    const id = boxes.length;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack.length = 0; stack.push(start); label[start] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x; if (y < y0) y0 = y;
      if (x + 1 > x1) x1 = x + 1; if (y + 1 > y1) y1 = y + 1;
      if (x > 0 && mask[p - 1] && label[p - 1] < 0) { label[p - 1] = id; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && label[p + 1] < 0) { label[p + 1] = id; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && label[p - w] < 0) { label[p - w] = id; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && label[p + w] < 0) { label[p + w] = id; stack.push(p + w); }
    }
    boxes.push({ x0, y0, x1, y1 });
  }
  return boxes;
}

// Um limiar: componentes com altura de digito (1,8%-4,6% da imagem),
// digitos vizinhos juntados num grupo (o overall), razao final 1,2-3,2.
export function badgeGroupsForMask(mask, w, h) {
  const k = Math.max(3, Math.round(h * 0.005));
  const closed = closing(mask, w, h, k);
  const boxes = componentBoxes(closed, w, h).filter(b => {
    const bh = b.y1 - b.y0, bw = b.x1 - b.x0;
    return bh >= 0.018 * h && bh <= 0.046 * h && bw <= bh * 3.2;
  }).sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0);
  const groups = [];
  for (const bx of boxes) {
    let joined = false;
    for (const gr of groups) {
      const gh = gr.y1 - gr.y0;
      if (Math.abs(bx.y0 - gr.y0) < gh * 0.3 && bx.x0 - gr.x1 > -gh * 0.3 && bx.x0 - gr.x1 < gh * 0.45) {
        gr.x1 = Math.max(gr.x1, bx.x1); gr.y1 = Math.max(gr.y1, bx.y1);
        gr.y0 = Math.min(gr.y0, bx.y0); joined = true; break;
      }
    }
    if (!joined) groups.push({ ...bx });
  }
  return groups.filter(g => {
    const ratio = (g.x1 - g.x0) / (g.y1 - g.y0);
    return ratio > 1.2 && ratio < 3.2;
  });
}

export function findBadgeGroups(data, w, h) {
  return YELLOW_THRESHOLDS.map((thr, i) => ({
    threshold: i, groups: badgeGroupsForMask(yellowMask(data, w, h, thr), w, h),
  }));
}

// Votar entre limiares: mesma regiao (centros perto) = mesma vaga.
// Caixa final = a de area mediana entre os votos. Painel do tecnico
// (x < 22% da largura: forca coletiva em amarelo, ex. "3253", virava
// vaga falsa no print real) nao e vaga; x > 75% e reserva.
export function voteBadgeGroups(perThreshold, w, h, { minVotes = 2 } = {}) {
  const clusters = [];
  for (const { threshold, groups } of perThreshold || []) {
    for (const g of groups) {
      const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2;
      if (cx < 0.22 * w) continue;
      let cluster = clusters.find(c =>
        Math.abs(c.cx - cx) < 0.02 * w && Math.abs(c.cy - cy) < 0.03 * h &&
        !c.thresholds.includes(threshold));
      if (!cluster) {
        cluster = { cx, cy, boxes: [], thresholds: [] };
        clusters.push(cluster);
      }
      cluster.boxes.push(g); cluster.thresholds.push(threshold);
      cluster.cx = cluster.boxes.reduce((s, b) => s + (b.x0 + b.x1) / 2, 0) / cluster.boxes.length;
      cluster.cy = cluster.boxes.reduce((s, b) => s + (b.y0 + b.y1) / 2, 0) / cluster.boxes.length;
    }
  }
  return clusters
    .filter(c => c.boxes.length >= minVotes)
    .map(c => {
      const sorted = [...c.boxes].sort((a, b) =>
        (a.x1 - a.x0) * (a.y1 - a.y0) - (b.x1 - b.x0) * (b.y1 - b.y0));
      const box = sorted[sorted.length >> 1];
      return {
        box, votes: c.boxes.length, thresholds: c.thresholds,
        x: c.cx / w, y: c.cy / h,
        role: c.cx > 0.75 * w ? 'reserva' : 'titular',
      };
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

// Recortes do selo (coordenadas da imagem): numero e, logo acima, a
// posicao em branco (mesma geometria do prototipo).
export function badgeCropRects(box) {
  const h = box.y1 - box.y0;
  return {
    number: { x0: box.x0 - 4, y0: box.y0 - 4, x1: box.x1 + 4, y1: box.y1 + 4 },
    position: { x0: box.x0 - 4, y0: Math.round(box.y0 - 1.15 * h), x1: Math.round(box.x0 + 2.3 * h), y1: box.y0 - 3 },
    // Rosto+fundo da carta (sem o selo, sem a barra de baixo): assinatura
    // da memoria de confirmacoes. Consistencia entre prints e o que conta.
    face: { x0: Math.round(box.x0 - 0.3 * h), y0: Math.round(box.y0 + 0.2 * h),
      x1: Math.round(box.x0 + 3.4 * h), y1: Math.round(box.y0 + 4.2 * h) },
  };
}

const POS_VALID = {
  CA: 'CF', CF: 'CF', SA: 'SS', SS: 'SS', MAT: 'AMF', AMF: 'AMF',
  VOL: 'DMF', DMF: 'DMF', MLG: 'CMF', CMF: 'CMF', ZC: 'CB', CB: 'CB',
  LD: 'RB', RB: 'RB', LE: 'LB', LB: 'LB', GOL: 'GK', GK: 'GK', GO: 'GK',
  PTD: 'RWF', RWF: 'RWF', PTE: 'LWF', LWF: 'LWF', MLD: 'RMF', RMF: 'RMF',
  MLE: 'LMF', LMF: 'LMF',
  // Trocas comuns do OCR em selo pequeno.
  C4: 'CF', '5A': 'SS', M4T: 'AMF', V0L: 'DMF', ML6: 'CMF', '2C': 'CB',
  LF: 'LB', G0: 'GK', '6O': 'GK',
};
// Aceitar apenas posicao valida e overall 60-199 (faixa larga no app).
export function parseBadgeOcr(numberText, positionText) {
  const numRaw = String(numberText || '').toUpperCase().replace(/[^0-9OQIL]/g, '')
    .replace(/O|Q/g, '0').replace(/I|L/g, '1');
  const overall = Number(numRaw);
  const posRaw = String(positionText || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pos = POS_VALID[posRaw];
  if (!Number.isInteger(overall) || overall < 60 || overall > 199) return null;
  // E2: overall certo sem posicao valida mantem a vaga (pos null =
  // "escolha a posicao" na conferencia), nunca descarta em silencio.
  return { pos: pos || null, overall };
}

// Votos de leitura da mesma vaga: maioria decide; overall divergente
// fica registrado como duvida e empate nao inventa overall.
export function resolveBadgeVotes(readings) {
  const valid = (readings || []).filter(Boolean);
  if (!valid.length) return null;
  const count = (key) => {
    const m = new Map();
    for (const r of valid) m.set(r[key], (m.get(r[key]) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const posVotes = count('pos').filter(([p]) => p), ovrVotes = count('overall');
  const overallDoubt = ovrVotes.length > 1 ? ovrVotes.map(([v]) => v).sort((a, b) => a - b) : [];
  const tied = ovrVotes.length > 1 && ovrVotes[0][1] === ovrVotes[1][1];
  // E7 .126: empate de posicao tambem nao inventa (antes a 1a leitura
  // vencia em silencio); pos null = "escolha a posicao" na conferencia.
  const posTied = posVotes.length > 1 && posVotes[0][1] === posVotes[1][1];
  return {
    pos: posVotes.length && !posTied ? posVotes[0][0] : null,
    posDoubt: posVotes.length > 1 ? posVotes.map(([p]) => p) : [],
    overall: tied ? null : ovrVotes[0][0],
    overallDoubt,
    readings: valid.length,
  };
}

// Vaga que faltar (ex.: goleiro com selo coberto): entra como "toque
// para escolher", sem overall inventado. So quando faltam titulares e
// a leitura ja achou a maioria do time (senao e print errado, nao vaga).
export function missingStarterSlot(slots) {
  const starters = (slots || []).filter(s => s.role !== 'reserva');
  if (starters.length < 8 || starters.length >= 11) return null;
  if (!starters.some(s => s.pos === 'GK'))
    return { pos: 'GK', overall: null, role: 'titular', missing: true, x: 0.5, y: 0.92 };
  if (starters.length === 10)
    return { pos: null, overall: null, role: 'titular', missing: true, x: 0.5, y: 0.5 };
  return null;
}

// ---- Memoria das confirmacoes (fundo + rosto, sem depender de terceiros)
// Assinatura pequena: miniatura 16x16 em cor + histograma de cor 4x4x4.
export function signatureFromPixels(data, w, h, rect) {
  const x0 = Math.max(0, rect.x0), y0 = Math.max(0, rect.y0);
  const x1 = Math.min(w, rect.x1), y1 = Math.min(h, rect.y1);
  const thumb = [], hist = new Array(64).fill(0);
  let counted = 0;
  for (let ty = 0; ty < 16; ty++) for (let tx = 0; tx < 16; tx++) {
    const sx0 = Math.floor(x0 + (x1 - x0) * tx / 16), sx1 = Math.max(sx0 + 1, Math.floor(x0 + (x1 - x0) * (tx + 1) / 16));
    const sy0 = Math.floor(y0 + (y1 - y0) * ty / 16), sy1 = Math.max(sy0 + 1, Math.floor(y0 + (y1 - y0) * (ty + 1) / 16));
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = sy0; y < Math.min(sy1, y1); y++) for (let x = sx0; x < Math.min(sx1, x1); x++) {
      const i = (y * w + x) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      hist[((data[i] >> 6) << 4) | ((data[i + 1] >> 6) << 2) | (data[i + 2] >> 6)]++;
      counted++;
    }
    thumb.push(n ? Math.round(r / n) : 0, n ? Math.round(g / n) : 0, n ? Math.round(b / n) : 0);
  }
  return { thumb, hist: hist.map(v => counted ? Math.round(v / counted * 1000) : 0) };
}
export function signatureDistance(a, b) {
  if (!a?.thumb || !b?.thumb || a.thumb.length !== b.thumb.length) return Infinity;
  let thumb = 0;
  for (let i = 0; i < a.thumb.length; i++) thumb += Math.abs(a.thumb[i] - b.thumb[i]);
  thumb /= a.thumb.length * 255;
  let hist = 0;
  for (let i = 0; i < 64; i++) hist += Math.abs((a.hist[i] || 0) - (b.hist[i] || 0));
  hist /= 2000;
  return thumb * 0.7 + hist * 0.3;
}
// Limiar inicial conservador: so pre-marca quando e quase a mesma carta.
// Sai de teste com prints reais; "trocar" continua disponivel na tela.
export const PRINT_MEMORY_THRESHOLD = 0.08;
export function matchPrintMemory(sig, memory, threshold = PRINT_MEMORY_THRESHOLD) {
  let best = null;
  for (const entry of memory || []) {
    const dist = signatureDistance(sig, entry.sig);
    if (dist <= threshold && (!best || dist < best.dist)) best = { cardId: entry.cardId, dist };
  }
  return best;
}
