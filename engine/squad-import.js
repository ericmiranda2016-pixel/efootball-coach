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
  MLE: 'LMF', LMF: 'LMF',
};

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
