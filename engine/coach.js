// Coach explicável (Frente 4): motor de regras transparente, sem atributo
// inventado. Nota de encaixe 0-100 = posição (60) + qualidade/overall (35)
// + estilo confirmado (5). Cada recomendação carrega o motivo em uma linha.
import { roleAverage } from './roles.js';
import { POS_PT } from '../js/textos.js';
export { POS_PT }; // .130: fonte unica no glossario (nome do print vence)
export const FORMATIONS = {
  '4-1-2-1-2': [ // losango
    ['CF',38,10],['CF',62,10],['AMF',50,30],['CMF',28,48],['CMF',72,48],['DMF',50,62],
    ['LB',14,76],['CB',38,80],['CB',62,80],['RB',86,76],['GK',50,87]
  ],
  '4-2-2-2': [
    ['CF',38,10],['CF',62,10],['SS',28,26],['SS',72,26],['DMF',38,52],['DMF',62,52],
    ['LB',14,76],['CB',38,80],['CB',62,80],['RB',86,76],['GK',50,87]
  ],
  '4-3-3': [
    ['LWF',16,14],['CF',50,10],['RWF',84,14],['CMF',30,44],['DMF',50,56],['CMF',70,44],
    ['LB',14,76],['CB',38,80],['CB',62,80],['RB',86,76],['GK',50,87]
  ],
  '4-2-3-1': [
    ['CF',50,10],['LMF',16,34],['AMF',50,32],['RMF',84,34],['DMF',38,56],['DMF',62,56],
    ['LB',14,76],['CB',38,80],['CB',62,80],['RB',86,76],['GK',50,87]
  ],
  '4-4-2': [
    ['CF',38,10],['CF',62,10],['LMF',14,44],['CMF',38,50],['CMF',62,50],['RMF',86,44],
    ['LB',14,76],['CB',38,80],['CB',62,80],['RB',86,76],['GK',50,87]
  ],
  '3-5-2': [
    ['CF',38,10],['CF',62,10],['LMF',10,44],['CMF',34,50],['DMF',50,60],['CMF',66,50],['RMF',90,44],
    ['CB',24,80],['CB',50,84],['CB',76,80],['GK',50,87]
  ]
};
const ADJACENT = {
  GK:[], RB:['CB','RMF'], LB:['CB','LMF'], CB:['RB','LB','DMF'],
  DMF:['CB','CMF'], CMF:['DMF','AMF','LMF','RMF'], AMF:['CMF','SS','LMF','RMF'],
  LMF:['LB','CMF','AMF','LWF'], RMF:['RB','CMF','AMF','RWF'],
  LWF:['LMF','SS','CF'], RWF:['RMF','SS','CF'], SS:['CF','AMF','LWF','RWF'], CF:['SS','LWF','RWF']
};
const SECTOR = { GK:'gol', RB:'def', LB:'def', CB:'def', DMF:'meio', CMF:'meio', AMF:'meio',
  LMF:'meio', RMF:'meio', LWF:'ataque', RWF:'ataque', SS:'ataque', CF:'ataque' };

export function fitScore(card, slotPos) {
  const pos = card.position_main;
  let position, reason;
  if (pos === slotPos) { position = 60; reason = 'posição natural'; }
  else if (slotPos === 'GK' || pos === 'GK') { position = 0; reason = 'goleiro fora do gol (ou linha no gol)'; }
  else if ((ADJACENT[pos] || []).includes(slotPos)) { position = 38; reason = `adaptado de ${POS_PT[pos] || pos}`; }
  else if (SECTOR[pos] === SECTOR[slotPos]) { position = 20; reason = `fora de posição (${POS_PT[pos] || pos})`; }
  else { position = 8; reason = `improvisado de ${POS_PT[pos] || pos}`; }
  const roleAvg = roleAverage(card, slotPos);
  const quality = roleAvg != null
    ? Math.round(Math.max(0, Math.min(1, (roleAvg - 60) / 35)) * 35)
    : Math.max(0, Math.min(35, (card.overall_max_confirmed || 75) - 75));
  const styleKnown = Boolean(card.offensive_style_id && card.defensive_style_id);
  // .143 N10: sem tabela estilo x posicao com fonte, estilo nao pontua.
  return { total: position + quality, position, quality, style: null, reason, roleAvg, partial: roleAvg == null,
    natural: pos === slotPos, styleKnown };
}

// Atribuição ótima (Hungarian) vaga x carta maximizando o encaixe total:
// guloso colocava zagueiro de volante e atacante de zagueiro.
function hungarianMax(weights) {
  const n = weights.length, m = weights[0].length, N = Math.max(n, m);
  const a = Array.from({ length: N + 1 }, (_, i) =>
    Array.from({ length: N + 1 }, (_, j) =>
      (i > 0 && j > 0 && i <= n && j <= m) ? weights[i - 1][j - 1] : 0));
  const u = new Array(N + 1).fill(0), v = new Array(N + 1).fill(0);
  const p = new Array(N + 1).fill(0), way = new Array(N + 1).fill(0);
  for (let i = 1; i <= N; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(N + 1).fill(Infinity), used = new Array(N + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = -1;
      for (let j = 1; j <= N; j++) if (!used[j]) {
        const cur = -(a[i0][j]) - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= N; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const assign = new Array(n).fill(-1);
  for (let j = 1; j <= N; j++) if (p[j] > 0 && p[j] <= n && j <= m) assign[p[j] - 1] = j - 1;
  return assign;
}
export function assignBest(cards, formation) {
  const slots = FORMATIONS[formation].map(([pos, x, y], i) => ({ i, pos, x, y }));
  if (!cards.length) return { formation, slots: slots.map(s => ({ ...s, card: null, fit: null })), bench: [] };
  const weights = slots.map(s => cards.map(c => fitScore(c, s.pos).total));
  const chosen = hungarianMax(weights);
  const used = new Set(chosen.filter(j => j >= 0));
  return { formation,
    slots: slots.map((s, i) => { const card = chosen[i] >= 0 ? cards[chosen[i]] : null;
      return { ...s, card, fit: card ? fitScore(card, s.pos) : null }; }),
    bench: cards.filter((_, j) => !used.has(j)) };
}
export function formationScore(assignment) {
  const filled = assignment.slots.filter(s => s.card);
  if (!filled.length) return 0;
  return Math.round(filled.reduce((sum, s) => sum + s.fit.total, 0) / filled.length);
}
export function evaluateFormations(cards) {
  return Object.keys(FORMATIONS)
    .map(f => { const a = assignBest(cards, f); return { formation: f, score: formationScore(a), assignment: a }; })
    .sort((a, b) => b.score - a.score
      || a.assignment.slots.filter(s => s.fit && !s.fit.natural).length
       - b.assignment.slots.filter(s => s.fit && !s.fit.natural).length
      || a.formation.localeCompare(b.formation));
}
export function coachAlerts(assignment, cards) {
  const alerts = [];
  for (const s of assignment.slots) {
    if (!s.card) { alerts.push({ kind:'empty_slot', level:'alerta', text:`Vaga de ${POS_PT[s.pos] || s.pos} vazia — elenco sem carta suficiente.` }); continue; }
    if (!s.fit.natural) alerts.push({ kind:'out_of_position', level:'alerta',
      text:`${s.card.player_name} está ${s.fit.reason} em ${POS_PT[s.pos] || s.pos} (encaixe ${s.fit.total}/100).` });
    if ((s.card.unverified_fields || []).length >= 10) alerts.push({ kind:'unverified', level:'aviso',
      text:`${s.card.player_name}: versão ainda a confirmar — encaixe calculado só por posição e overall.` });
  }
  // Banco que encaixa melhor que titular na mesma vaga.
  for (const s of assignment.slots) {
    if (!s.card) continue;
    const better = assignment.bench
      .map(c => ({ c, fit: fitScore(c, s.pos) }))
      .filter(x => x.fit.total > s.fit.total + 4)
      .sort((a, b) => b.fit.total - a.fit.total)[0];
    if (better) alerts.push({ kind:'bench_better', level:'dica',
      text:`${better.c.player_name} no banco encaixa melhor em ${POS_PT[s.pos] || s.pos} (${better.fit.total} contra ${s.fit.total} de ${s.card.player_name}): ${better.fit.reason}.` });
  }
  const unknownStyle = assignment.slots.filter(s => s.card && !s.fit.styleKnown).length;
  if (unknownStyle) alerts.push({ kind:'unknown_style', level:'aviso',
    text:`${unknownStyle} titular(es) com estilo individual ainda não confirmado na nossa base — o Coach não conta esse estilo no encaixe deles. Ao confirmar a versão da carta, a leitura fica completa.` });
  return alerts;
}

// .143 compatibilidade honesta: posicao+aproveitamento(funcao) conhecidos;
// estilo do time x carta = null (sem fonte), nunca entra na media.
export function compatibility(slots){
 const filled=(slots||[]).filter(x=>x.card&&x.fit);
 if(!filled.length) return {position:null,quality:null,style:null,total:null,filled:0};
 const avg=k=>Math.round(filled.reduce((a,x)=>a+x.fit[k],0)/filled.length);
 const position=Math.round(avg('position')/60*100), quality=Math.round(avg('quality')/35*100);
 return {position,quality,style:null,total:Math.round((position+quality)/2),filled:filled.length};
}
