// .149 Prancheta: proficiencia real por posicao + overall CALCULADO na
// posicao alvo (tooltip ao arrastar). Numero calculado, nao oficial:
// divergencia esperada de +-1-2 por build/tecnico/versao da formula.
//
// Fontes (25/12/2026, pesquisa em segundo-cerebro fonte-overall-por-posicao):
// - Faixa de proficiencia: campo `apt` dos fragmentos publicos da
//   eFootball LABO (fit=verde forte, sub=verde fraco, ausencia=sem cor).
// - Pesos do overall por posicao: tabela de Amadeusz via eFHUB
//   ("exact Overall Rating weights for the current version", 21/11/2026).
// - Baseline 25 por atributo (eFootball Edge, formula reversa).
// - Corte fora de posicao (eFootball Explained, auditado): verde fraco
//   x0,92/0,94/0,96 e sem cor x0,80/0,82/0,84 por grupo de atributo;
//   conducao firme, dedicacao defensiva e agressividade nunca cortam;
//   booster entra depois do corte.
// - Altura entra como peso x (altura_cm - 125): ajuste que fecha as
//   ancoras de linha; no GOL sobra +1,7 sistematico (3 goleiros
//   conferidos na LABO), corrigido pela calibracao GK abaixo.
// - Categorias reais de treino (LABO): goleiro tem 3 categorias
//   proprias (GK1 consciencia+salto, GK2 defesa+alcance,
//   GK3 firmeza+reflexos), nao uma so.
//
// Ancoras travadas em teste: Rooney Epic Lv1 SA 88 e treinado+booster
// 103 (LABO), Rooney 108 MLG sem cor 69 (foto do Eric), Schmeichel
// Lv1 GOL 87 e treinado+booster 103 (LABO), Cannavaro Lv1 ZC 88 (LABO).
//
// Ordem dos 26 atributos = DETAIL_ATTRS (js/textos.js), contrato dos
// fragmentos data/cards. Nao reordenar.
export const RATING_ATTRS = ['attacking_awareness','ball_control','dribbling','tight_possession','low_pass','lofted_pass','finishing','heading','set_piece_taking','curl','speed','acceleration','kicking_power','jumping','physical_contact','balance','stamina','defensive_awareness','tackling','defensive_engagement','aggression','gk_awareness','gk_catching','gk_clearing','gk_reflexes','gk_reach'];
// Ordem das 13 posicoes no codigo compacto de apt (data/apt.json):
// um caractere por posicao, '2'=fit, '1'=sub, '0'=sem cor.
export const APT_POSITIONS = ['GK','LB','CB','RB','DMF','LMF','CMF','RMF','AMF','LWF','SS','CF','RWF'];
const LABO_TO_POS = { GK:'GK', LSB:'LB', CB:'CB', RSB:'RB', DMF:'DMF', LMF:'LMF', CMF:'CMF', RMF:'RMF', OMF:'AMF', LWG:'LWF', ST:'SS', CF:'CF', RWG:'RWF' };
export function aptCodeFromLabo(apt) {
  if (!apt || typeof apt !== 'object') return null;
  const chars = APT_POSITIONS.map(() => '0');
  let any = false;
  for (const [code, tier] of Object.entries(apt)) {
    const pos = LABO_TO_POS[code];
    if (!pos) continue;
    chars[APT_POSITIONS.indexOf(pos)] = tier === 'fit' ? '2' : tier === 'sub' ? '1' : '0';
    any = true;
  }
  return any ? chars.join('') : null;
}
export function aptTier(code, pos) {
  if (typeof code !== 'string' || code.length !== APT_POSITIONS.length) return null;
  const i = APT_POSITIONS.indexOf(pos);
  if (i < 0) return null;
  return code[i] === '2' ? 'fit' : code[i] === '1' ? 'sub' : 'none';
}
// Pesos por grupo de posicao: 26 atributos (ordem acima) + altura.
// Tabela Amadeusz/eFHUB 21/11/2026, transcrita com credito.
const WEIGHTS = {
  GK:  [0,13,0,0,27,40,0,0,0,0,13,40,53,133,80,0,0,13,0,0,0,279,226,173,173,226,186],
  CB:  [14,27,14,0,41,68,27,14,14,55,136,150,27,109,204,0,68,286,191,14,82,0,0,0,0,0,136],
  LB:  [61,86,61,37,61,147,24,24,24,24,220,184,24,37,98,24,196,147,86,24,37,0,0,0,0,0,49],
  DMF: [61,122,37,24,122,122,37,12,12,61,61,61,49,37,122,12,196,220,122,24,98,0,0,0,0,0,61],
  CMF: [98,171,98,49,208,159,73,12,12,24,61,86,73,12,49,24,196,86,86,24,37,0,0,0,0,0,37],
  LMF: [98,171,122,61,135,196,86,24,24,12,196,159,24,12,24,61,147,49,24,24,12,0,0,0,0,0,12],
  AMF: [171,196,122,73,196,159,184,12,12,24,98,86,73,12,24,24,86,24,24,24,12,0,0,0,0,0,37],
  LWF: [159,159,159,86,73,98,159,12,12,24,220,159,61,24,37,73,49,12,12,24,12,0,0,0,0,0,49],
  SS:  [173,210,123,86,99,74,284,12,12,25,86,99,99,37,37,74,49,0,12,12,12,0,0,0,0,0,62],
  CF:  [210,123,62,37,37,12,358,12,12,62,99,123,123,62,86,86,37,0,12,12,12,0,0,0,0,0,99],
};
WEIGHTS.RB = WEIGHTS.LB; WEIGHTS.RMF = WEIGHTS.LMF; WEIGHTS.RWF = WEIGHTS.LWF;
// Grupos de corte (indices em RATING_ATTRS).
const CUT_HARD = new Set([1,2,4,5,6,7,8,9,10,13,18]); // controle,drible,passes,finalizacao,cabeceio,bola parada,curva,velocidade,salto,desarme
const CUT_MID = new Set([0,11,12,17,21,22,23,24,25]); // talentos,aceleracao,forca chute,atributos GK
const CUT_LEAST = new Set([14,15,16]); // contato fisico,equilibrio,resistencia
const CUT_NEVER = new Set([3,19,20]); // conducao firme,dedicacao,agressividade
const CUT_MULT = { sub: [0.92, 0.94, 0.96], none: [0.80, 0.82, 0.84] };
// Calibracao empirica do GOL: sem ela a formula le +1,7 a +2,0 acima
// do Lv1 publicado (Schmeichel/Cech/Buffon, LABO 25/12/2026).
const GK_CALIBRATION = -1.7;
function cutValue(v, i, tier) {
  if (tier === 'fit' || CUT_NEVER.has(i)) return v;
  const m = CUT_MULT[tier];
  const mult = CUT_HARD.has(i) ? m[0] : CUT_MID.has(i) ? m[1] : CUT_LEAST.has(i) ? m[2] : 1;
  return v + Math.trunc((mult - 1) * v); // mudanca arredondada p/ zero (fonte)
}
// Overall calculado na posicao alvo. Sem apt ou sem atributos: null,
// nunca numero chutado. booster: {atributo: pontos} entra apos o corte.
export function overallAtPosition({ attrs, height, apt, target, booster } = {}) {
  const tier = aptTier(apt, target);
  const w = WEIGHTS[target];
  if (!tier || !w || !Array.isArray(attrs) || attrs.length !== 26) return null;
  if (attrs.some(v => typeof v !== 'number' || !Number.isFinite(v))) return null;
  let sum = w[26] * ((Number(height) || 0) - 125);
  for (let i = 0; i < 26; i++) {
    let v = cutValue(attrs[i], i, tier);
    if (booster && booster[RATING_ATTRS[i]]) v += booster[RATING_ATTRS[i]];
    sum += w[i] * (v - 25);
  }
  const raw = sum / 1000 + (target === 'GK' ? GK_CALIBRATION : 0);
  return { overall: Math.floor(raw), raw, tier };
}
// Categorias reais de treino (indices em RATING_ATTRS).
export const TRAINING_CATEGORIES = {
  shooting: [6,8,9], passing: [4,5], dribbling: [1,2,3],
  dexterity: [0,11,15], lower_body: [10,12,16], aerial: [13,14,7],
  defending: [17,19,18,20], gk1: [21,13], gk2: [23,25], gk3: [22,24],
};
const categoryCost = lv => { let s = 0; for (let l = 1; l <= lv; l++) s += Math.floor((l - 1) / 4) + 1; return s; };
export function allocCost(alloc = {}) {
  return Object.values(alloc).reduce((s, lv) => s + categoryCost(Math.min(16, lv || 0)), 0);
}
export function trainedAttrs(attrs, alloc = {}) {
  const out = [...attrs];
  for (const [cat, lv] of Object.entries(alloc)) {
    const idx = TRAINING_CATEGORIES[cat];
    if (!idx || !lv) continue;
    for (const i of idx) out[i] += lv;
  }
  return out;
}
// Build automatica de overall na posicao principal: gananciosa por
// ganho de overall calculado por ponto gasto. So para o tooltip quando
// nao ha build salva; rotulada como automatica na tela.
export function autoAlloc(attrs, budget, mainPos) {
  const alloc = {};
  if (!Array.isArray(attrs) || !(budget > 0) || !WEIGHTS[mainPos]) return alloc;
  const fitCode = APT_POSITIONS.map(p => p === mainPos ? '2' : '0').join('');
  const score = a => overallAtPosition({ attrs: trainedAttrs(attrs, a), height: 0, apt: fitCode, target: mainPos })?.raw ?? -Infinity;
  while (true) {
    let best = null;
    const cur = score(alloc), spent = allocCost(alloc);
    for (const cat of Object.keys(TRAINING_CATEGORIES)) {
      if (cat.startsWith('gk') && mainPos !== 'GK') continue;
      const lv = alloc[cat] || 0;
      if (lv >= 16) continue;
      const trial = { ...alloc, [cat]: lv + 1 };
      const cost = allocCost(trial);
      if (cost > budget) continue;
      const gain = score(trial) - cur;
      if (gain <= 0) continue;
      const ratio = gain / (cost - spent);
      if (!best || ratio > best.ratio) best = { ratio, cat };
    }
    if (!best) break;
    alloc[best.cat] = (alloc[best.cat] || 0) + 1;
  }
  return alloc;
}
// Queda grande = selo "!" no tooltip (foto: 108 -> 69). Limiar: 10+.
export const DROP_ALERT = 10;
