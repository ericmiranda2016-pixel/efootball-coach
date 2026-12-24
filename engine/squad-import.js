// Importar print do time + remover do elenco (pedido Eric 23/12/2026).
// Motor puro/offline: recebe o texto lido do print (OCR no aparelho) e o
// catalogo local; casa sobrenome + overall impresso + posicao impressa.
// Nada e inventado: carta so entra se o nome aparece no print, e a tela de
// conferencia deixa o usuario corrigir antes de salvar.
import { norm } from './catalog.js';

const POS_ALIAS = {
  CA: 'CF', CF: 'CF', SA: 'SS', SS: 'SS', MAT: 'AMF', AMF: 'AMF',
  VOL: 'DMF', DMF: 'DMF', MLG: 'CMF', CMF: 'CMF', ZC: 'CB', CB: 'CB',
  LD: 'RB', RB: 'RB', LE: 'LB', LB: 'LB', GOL: 'GK', GK: 'GK',
  PTD: 'RWF', RWF: 'RWF', PTE: 'LWF', LWF: 'LWF', MLD: 'RMF', RMF: 'RMF',
  MLE: 'LMF', LMF: 'LMF', GO: 'GK',
};

// Print real da tela do time (Eric 23/12): a carta so mostra posicao +
// overall + rosto, NENHUM nome. Entao o OCR le pares posicao+overall nos
// recortes ampliados e cada par vira uma vaga com candidatos do catalogo
// (mesma posicao/setor e overall perto) para o usuario escolher pelo rosto
// na conferencia. Nada e chutado: sem nome, quem decide e o usuario.
const POS_OCR = {
  CA: 'CF', C4: 'CF', SA: 'SS', '5A': 'SS', MAT: 'AMF', M4T: 'AMF',
  VOL: 'DMF', V0L: 'DMF', MLG: 'CMF', ML6: 'CMF', ZC: 'CB', '2C': 'CB',
  Z6: 'CB', LD: 'RB', LE: 'LB', LF: 'LB', '1E': 'LB', GO: 'GK', G0: 'GK',
  '6O': 'GK', GOL: 'GK', '60L': 'GK', PTD: 'RWF', PTE: 'LWF',
  MLD: 'RMF', MLE: 'LMF',
};
// Tokeniza posicoes e overalls mesmo colados ("CA107", "107SA"): a .110
// exigia fronteira de palavra e o OCR do selo pequeno cola tudo -> zero.
function ocrTokens(text) {
  let clean = String(text || '').toUpperCase()
    .replace(/(?<!\d)1[OQ](\d)/g, '10$1').replace(/(?<!\d)(\d)[OQ](?![A-Z0-9])/g, '$10')
    .replace(/(?<![A-Z0-9])[IL](\d\d)/g, '1$1');
  // Letras espacadas pelo OCR: "C A", "M L G", "V O L".
  clean = clean.replace(/\b([A-Z0-9])\s+([A-Z0-9])\s+([A-Z0-9])\b/g, (m, a, b, c) =>
    POS_OCR[a + b + c] ? a + b + c : m);
  clean = clean.replace(/\b([A-Z0-9])\s+([A-Z0-9])\b/g, (m, a, b) =>
    POS_OCR[a + b] ? a + b : m);
  const re = /(MAT|M4T|VOL|V0L|MLG|ML6|PTD|PTE|MLD|MLE|GOL|60L|CA|C4|SA|5A|ZC|2C|Z6|LD|LE|LF|1E|GO|G0|6O)|(?<!\d)(\d{2,3})(?!\d)/g;
  const tokens = [];
  for (const m of clean.matchAll(re)) {
    if (m[1]) tokens.push({ pos: POS_OCR[m[1]] });
    else {
      const overall = Number(m[2]);
      if (overall >= 70 && overall <= 120) tokens.push({ overall });
    }
  }
  return tokens;
}
export function parsePosOverallPairs(text) {
  const tokens = ocrTokens(text);
  const usedPos = new Set(), pairs = [];
  tokens.forEach((t, i) => {
    if (!t.overall) return;
    let best = -1, bestDist = 3;
    tokens.forEach((p, j) => {
      if (!p.pos || usedPos.has(j)) return;
      const d = Math.abs(j - i);
      if (d < bestDist || (d === bestDist && j < i)) { best = j; bestDist = d; }
    });
    if (best >= 0) { usedPos.add(best); pairs.push({ pos: tokens[best].pos, overall: t.overall, at: Math.min(best, i) }); }
  });
  // OCR esparso as vezes le todas as posicoes e depois todos os numeros:
  // se quase nada pareou por vizinhanca, pareia pela ordem de leitura.
  const poss = tokens.filter(t => t.pos), nums = tokens.filter(t => t.overall);
  if (poss.length >= 5 && nums.length >= 5 && pairs.length < Math.min(poss.length, nums.length) / 2) {
    return poss.slice(0, nums.length).map((p, i) => ({ pos: p.pos, overall: nums[i].overall }));
  }
  return pairs.sort((a, b) => a.at - b.at).map(({ pos, overall }) => ({ pos, overall }));
}
// Pareia pelas caixas das palavras: no selo a posicao fica acima do
// overall; a ordem do texto (psm 11) nao e confiavel, a geometria e.
export function pairOcrWords(words) {
  const poss = [], nums = [];
  for (const w of words || []) {
    if (!w?.bbox || (w.confidence != null && w.confidence < 15)) continue;
    const cx = (w.bbox.x0 + w.bbox.x1) / 2, cy = (w.bbox.y0 + w.bbox.y1) / 2;
    const h = Math.max(10, w.bbox.y1 - w.bbox.y0);
    for (const t of ocrTokens(w.text)) {
      if (t.pos) poss.push({ ...t, cx, cy, h });
      else nums.push({ ...t, cx, cy, h });
    }
  }
  const cand = [];
  nums.forEach((n, ni) => poss.forEach((p, pi) => {
    const dx = Math.abs(p.cx - n.cx), dy = n.cy - p.cy;
    if (dy < -n.h || dy > n.h * 4 || dx > Math.max(90, n.h * 3)) return;
    cand.push({ ni, pi, d: Math.hypot(dx, Math.max(0, dy) * 0.7) });
  }));
  cand.sort((a, b) => a.d - b.d);
  const usedN = new Set(), usedP = new Set(), out = [];
  for (const c of cand) {
    if (usedN.has(c.ni) || usedP.has(c.pi)) continue;
    usedN.add(c.ni); usedP.add(c.pi);
    out.push({ pos: poss[c.pi].pos, overall: nums[c.ni].overall, x: nums[c.ni].cx, y: nums[c.ni].cy });
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x).map(({ pos, overall }) => ({ pos, overall }));
}
// Diagnostico visivel na tela: sem isso, zero no aparelho vira chute.
export function formatOcrDiagnostic(d) {
  const lines = [`base ${d.version || '?'} · imagem ${d.width || '?'}×${d.height || '?'} · vagas lidas ${d.pairs ?? 0}`];
  for (const p of d.passes || [])
    lines.push(`${p.label}: ${p.pairs} vaga(s)${p.raw ? ' · leu: ' + String(p.raw).replace(/\s+/g, ' ').trim().slice(0, 180) : ' · leu: (nada)'}`);
  if (d.error) lines.push('erro: ' + d.error);
  return lines.join('\n');
}

const SECTOR = {
  GK: ['GK'], CB: ['CB', 'LB', 'RB', 'DMF'], LB: ['LB', 'CB', 'LMF'],
  RB: ['RB', 'CB', 'RMF'], DMF: ['DMF', 'CMF', 'CB'],
  CMF: ['CMF', 'DMF', 'AMF', 'LMF', 'RMF'], AMF: ['AMF', 'CMF', 'SS', 'LMF', 'RMF'],
  LMF: ['LMF', 'LB', 'CMF', 'LWF'], RMF: ['RMF', 'RB', 'CMF', 'RWF'],
  SS: ['SS', 'CF', 'AMF', 'LWF', 'RWF'], CF: ['CF', 'SS', 'LWF', 'RWF'],
  LWF: ['LWF', 'SS', 'CF', 'LMF'], RWF: ['RWF', 'SS', 'CF', 'RMF'],
};
const RARITY = { ballon_dor: 0, big_time: 1, epic: 2, show_time: 3, highlight: 4, trending: 5, featured: 6, legendary: 7, standard: 8 };

export function matchPosOverallSlots(rows, pairs, { limit = 40, excludeIds = [] } = {}) {
  const excluded = new Set(excludeIds); // carta ja escolhida em outra vaga nao volta
  return (pairs || []).map(pair => {
    const sector = SECTOR[pair.pos] || [pair.pos];
    // Overall do print varia com tecnico/ficha (Ferdinand 107 no print,
    // 108/106 no catalogo). Score = distancia do overall + raridade;
    // uma versao por jogador (a de melhor score) para nao lotar de xaras.
    // Overall em duvida/ausente (vaga que faltou): candidatos so pela
    // posicao, ordenados por raridade; posicao ausente = sem candidato.
    const score = r => (pair.overall == null ? 0 : Math.abs(r[4] - pair.overall) * 2) +
      (RARITY[r[3]] ?? 9) - (r[2] === pair.pos ? 1 : 0);
    const byPlayer = new Map();
    for (const r of rows || []) {
      if (!pair.pos || excluded.has(r[0]) || !sector.includes(r[2])) continue;
      if (pair.overall != null && Math.abs(r[4] - pair.overall) > 3) continue;
      const cur = byPlayer.get(norm(r[1]));
      if (!cur || score(r) < score(cur)) byPlayer.set(norm(r[1]), r);
    }
    const candidates = [...byPlayer.values()]
      .sort((a, b) => score(a) - score(b) || b[4] - a[4])
      .slice(0, limit);
    return { pos: pair.pos, overall: pair.overall, overallDoubt: pair.overallDoubt || [], posDoubt: pair.posDoubt || [], missing: !!pair.missing, candidates };
  });
}

function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

// OCR erra 1 letra em nome medio, 2 em nome longo; nome curto so exato
// (senao "Costa" casaria com qualquer coisa).
const tokenMatch = (nameToken, ocrToken) => {
  if (nameToken === ocrToken) return 2;
  const max = nameToken.length >= 8 ? 2 : nameToken.length >= 5 ? 1 : 0;
  return max && editDistance(nameToken, ocrToken) <= max ? 1 : 0;
};

export function matchPrintText(rows, ocrText, { limit = 30 } = {}) {
  const tokens = norm(ocrText).split(/[^a-z0-9]+/).filter(Boolean);
  if (!tokens.length || !rows?.length) return [];
  const numbers = [], positions = [];
  tokens.forEach((t, i) => {
    if (/^\d{2,3}$/.test(t)) {
      const n = Number(t);
      if (n >= 70 && n <= 120) numbers.push({ n, i });
    }
    const pos = POS_ALIAS[t.toUpperCase()];
    if (pos) positions.push({ pos, i });
  });
  const near = (list, i, span = 5) => list.filter(x => Math.abs(x.i - i) <= span);

  // Agrupa versoes do mesmo jogador: o print escolhe a versao pelo
  // overall impresso (ex.: Mbappe 107, nao a Featured 99).
  const byName = new Map();
  for (const row of rows) {
    const key = norm(row[1]);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(row);
  }

  const hits = [];
  for (const [key, versions] of byName) {
    const nameTokens = key.split(/\s+/).filter(t => t.length >= 3);
    if (!nameTokens.length) continue;
    const surname = nameTokens[nameTokens.length - 1];
    let best = null;
    tokens.forEach((t, i) => {
      const m = tokenMatch(surname, t);
      if (!m) return;
      const extra = nameTokens.slice(0, -1)
        .filter(nt => tokens.some((ot, oi) => Math.abs(oi - i) <= 3 && tokenMatch(nt, ot))).length;
      const fullName = extra === nameTokens.length - 1;
      const nums = near(numbers, i);
      const poss = near(positions, i);
      for (const row of versions) {
        let score = m === 2 ? 50 : 35;
        score += extra * 10;
        let printedOverall = null;
        if (nums.length) {
          const closest = nums.reduce((a, b) =>
            Math.abs(b.n - row[4]) < Math.abs(a.n - row[4]) ? b : a);
          const diff = Math.abs(closest.n - row[4]);
          printedOverall = closest.n;
          score += diff === 0 ? 30 : diff === 1 ? 24 : diff === 2 ? 18 : diff === 3 ? 10 : -diff;
        }
        if (poss.length) score += poss.some(p => p.pos === row[2]) ? 15 : -5;
        // Sem overall perto, so entra com o nome inteiro no print.
        if (!nums.length && !fullName) continue;
        if (score < 60) continue;
        if (!best || score > best.score) best = { row, score, printedOverall, ocrIndex: i };
      }
    });
    if (best) hits.push(best);
  }
  // Mesmo sobrenome, jogadores diferentes (Rui Costa x Diego Costa): por
  // ocorrencia no print so entra o melhor casamento; duas ocorrencias
  // distintas podem trazer dois jogadores de mesmo sobrenome.
  const byOccurrence = new Map();
  for (const h of hits) {
    const surname = norm(h.row[1]).split(/\s+/).pop();
    const key = surname + '@' + h.ocrIndex;
    if (!byOccurrence.has(key) || h.score > byOccurrence.get(key).score) byOccurrence.set(key, h);
  }
  const seenPlayers = new Set();
  const deduped = [...byOccurrence.values()]
    .sort((a, b) => a.ocrIndex - b.ocrIndex || b.score - a.score)
    .filter(h => !seenPlayers.has(norm(h.row[1])) && seenPlayers.add(norm(h.row[1])));
  // Ordem de leitura do print: titulares tendem a vir antes das reservas;
  // a tela de conferencia deixa trocar o papel de cada um.
  return deduped.slice(0, limit);
}

// Plano final: maximo 11 titulares + 12 reservas, sem carta nem jogador
// repetido. Titular alem de 11 vira reserva (nao some).
export function planPrintImport(items) {
  const seenIds = new Set(), seenNames = new Set(), starters = [], bench = [];
  for (const item of items || []) {
    if (!item?.row) continue;
    const id = item.row[0], name = norm(item.row[1]);
    if (seenIds.has(id) || seenNames.has(name)) continue;
    seenIds.add(id); seenNames.add(name);
    if (item.role !== 'reserva' && starters.length < 11) starters.push(item);
    else if (bench.length < 12) bench.push(item);
  }
  return { starters, bench };
}

// Elenco piloto removido pelo usuario fica oculto (persistido no aparelho);
// a carta continua no catalogo e pode voltar.
export const visiblePilotCards = (cards, removedIds) =>
  (cards || []).filter(c => !(removedIds || []).includes(c.card_id));

// Escalacao nunca aponta para carta removida: vaga vira vazia.
export function pruneLineup(lineup, removedCardIds) {
  if (!lineup?.slots) return lineup;
  const gone = new Set(removedCardIds || []);
  const prune = l => l ? {
    ...l,
    slots: l.slots.map(s => gone.has(s.cardId) ? { ...s, cardId: null } : s),
    prev: l.prev ? prune(l.prev) : null,
  } : l;
  return prune(lineup);
}

// .129: resumo honesto da leitura do print para a conferencia —
// quantas vagas entraram, quantas esperam escolha e ONDE a leitura
// falhou/duvidou (posicao, overall, sem candidato, vaga nao lida).
// Nao promete aceite: quem fecha e a prova no aparelho do Eric.
export function summarizePrintItems(items) {
  const sum = { total: 0, chosen: 0, pending: 0, posDoubt: 0, overallDoubt: 0, noCandidate: 0, missing: 0 };
  for (const item of items || []) {
    sum.total++;
    if (item?.row) { sum.chosen++; continue; }
    sum.pending++;
    const slot = item?.slot || {};
    if (slot.posDoubt?.length) sum.posDoubt++;
    if (slot.overallDoubt?.length || slot.overall == null) sum.overallDoubt++;
    if (!slot.candidates?.length) sum.noCandidate++;
    if (slot.missing) sum.missing++;
  }
  return sum;
}
