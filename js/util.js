// Helpers puros (E5): fora do app.js, sem DOM, testaveis direto.
// Comportamento identico ao que vivia inline no app.js ate a .115.
export const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
export const tier = v => v >= 90 ? '90' : v >= 80 ? '80' : v >= 70 ? '70' : v >= 60 ? '60' : 'low';
export const initials = name => name.split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase();

export function prettyVersion(c) {
  let v = ' ' + norm(c.version_label || c.box_origin || '') + ' '; // .117: norm nos dois lados, senao 'Rui' nao casava com 'rui'
  for (const w of norm(c.player_name).split(/\s+/)) v = v.replace(new RegExp('\\b' + w + '\\b', 'g'), ' ');
  v = v.replace(/\b\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec) \d{2}\b/g, ' ')
       .replace(/\s+/g, ' ').trim();
  return v.replace(/\b\w/g, ch => ch.toUpperCase()) || 'Versão do catálogo';
}
export function fichaStatus(c) {
  const pending = (c.unverified_fields || []).length;
  const blocked = c.progression_points_total == null || !c.base_attributes;
  if (blocked) return { ok: false, label: '⚠ Ficha pendente', detail: 'atributos/orçamento a confirmar' };
  if (pending) return { ok: false, label: `⚠ Ficha com ${pending} a confirmar`, detail: 'dados parciais confirmados em fonte' };
  return { ok: true, label: '✓ Ficha confirmada', detail: 'dados conferidos em fonte' };
}
// Coach em linguagem clara (.105): agrupa alertas iguais num card so e
// oportunidades por jogador, pelo nome. ID tecnico nunca vai pra tela.
export function groupDiagAlerts(alerts) {
  const groups = new Map();
  for (const a of alerts) {
    const key = a.id + '|' + a.severity;
    if (!groups.has(key)) groups.set(key, { ...a, triggers: [] });
    groups.get(key).triggers.push(a.trigger);
  }
  return [...groups.values()];
}
export function groupOpportunities(opps) {
  const groups = new Map();
  for (const o of opps) {
    const name = o.player_name || 'Jogador';
    if (!groups.has(name)) groups.set(name, []);
    const items = groups.get(name);
    // E7 .117: mesma oportunidade repetida nao duplica na tela.
    if (!items.some(x => x.attribute === o.attribute && x.from === o.from && x.to === o.to)) items.push(o);
  }
  return [...groups.entries()].map(([name, items]) => ({ name, items }));
}
// E5 .123: atributo -> categoria de progressao (toque no atributo da
// ficha abre a capsula certa). Puro, sem DOM.
export function attrCategoryMap(categories) {
  const map = {};
  for (const cat of categories || []) for (const a of cat.attrs || []) map[a] = cat.id;
  return map;
}
// E5 .124: padroes de settings (aparencia + tecnico). Copia nova a
// cada chamada: o app muta settings, o padrao nao pode ser poluido.
// Valores identicos aos que viviam inline no app.js; settings salvo
// continua vencendo no merge do boot (formato intacto).
export function defaultSettings() {
  return { theme: 'liquid', density: 'confortavel', textSize: 'normal', motion: 'normal', logo: 'completa', pitchPattern: 'vertical', pinStyle: 'overall', ballPhase: 'com', managerId: 'mikel-arteta-2026-11-12', managerStyleId: 'long_ball_counter', managerStyle: 'Contra-ataque', managerProf: 90 };
}
// E7 .128: excluir pede 2o toque (mesmo padrao do remover do elenco).
// 1o toque arma ("Excluir?") e retorna false; 2o confirma. Sem toque
// em 3s, desarma e volta o rotulo original.
export function armConfirm(btn, label = 'Excluir?') {
  if (btn.dataset.armed) return true;
  const original = btn.textContent;
  btn.dataset.armed = '1'; btn.textContent = label; btn.classList.add('armed');
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = original; btn.classList.remove('armed'); } }, 3000);
  return false;
}
// .129 (prints Eric 23:37): a barra suspensa da ficha (capsulas +
// PTS + Salvar) cresce com a fonte grande dele e estourava o respiro
// fixo de 220px — ultimos atributos ficavam atras dela sem rolagem
// que alcancasse. Respiro = altura REAL da barra + folga; sem barra
// (aba Habilidades/Builds) respiro curto de fim de pagina.
export function fichaClearance(fixedHeight) {
  const h = Number(fixedHeight);
  if (!Number.isFinite(h) || h <= 0) return 32;
  return Math.ceil(h) + 24;
}
// .129: habilidade -> categoria do registro (hexagono/icone na ficha).
// Nome fora do vocabulario local = null: nao inventa categoria.
export function skillCategory(name, groups) {
  const target = norm(name).trim();
  if (!target) return null;
  for (const [id, label, icon, skills] of groups || [])
    if ((skills || []).some(s => norm(s).trim() === target))
      return { id, label, icon };
  return null;
}

// .130 varredura: toque duplo em Salvar nao duplica build/formacao.
// Chamadas concorrentes sao ignoradas; terminou, libera de novo.
export function guardOnce(fn) {
  let busy = false;
  return async (...args) => {
    if (busy) return;
    busy = true;
    try { return await fn(...args); } finally { busy = false; }
  };
}
// .130: dado salvo/backup adulterado nao quebra a tela. Favoritas so
// ids texto sem repetir; builds so lista de objetos.
export function sanitizeFavorites(list) {
  return [...new Set((Array.isArray(list) ? list : []).filter(x => typeof x === 'string' && x))];
}
export function sanitizeBuilds(v) {
  const list = v && Array.isArray(v.list) ? v.list.filter(b => b && typeof b === 'object') : [];
  return { ...(v && typeof v === 'object' ? v : {}), list };
}

// .131 padroes uteis (Eric 24/12): regras puras dos gestos/etapas.
// Swipe no elenco so REVELA a acao; remover continua pedindo 2o toque.
export function swipeAction(dx, dy) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.6) return null;
  return dx < 0 ? 'remover' : 'comparar';
}
// Pull to Refresh: so no topo da pagina e puxando p/ baixo alem do limiar.
export function pullRefresh(dy, scrollTop) {
  return Number.isFinite(dy) && dy >= 72 && (scrollTop || 0) <= 0;
}
// .148 reload vivo: progresso 0..1 da puxada ate o limiar (anel/bola).
export function pullProgress(dy, threshold = 72) {
  if (!Number.isFinite(dy) || dy <= 0) return 0;
  return Math.min(1, dy / threshold);
}
// Stepper importar print: 0 ler, 1 conferir (salvar e a acao da etapa 1,
// nunca automatico), sem rascunho = 0.
export function printStep(draft) {
  if (!draft || draft.reading) return 0;
  return 1;
}

// .132: FAB do Elenco nunca compete com ficha/sheet aberta (defeito
// achado na verificacao da .131). Regra pura, testavel sem DOM.
export function speedDialVisible(view, sheetOpen) {
  return view === 'elenco' && !sheetOpen;
}

// .134 Number Odometer: plano puro. Sem valor anterior, igual ou
// reduced-motion = valor final direto (nunca conta do zero nem
// atrasa a leitura); mudanca real anima em 240ms (<300ms).
export function odometerPlan(from, to, reduced = false) {
  const end = Number(to);
  if (!Number.isFinite(end)) return { duration: 0, from: 0, to: 0 };
  const start = from == null || from === '' ? NaN : Number(from);
  if (reduced || !Number.isFinite(start) || start === end)
    return { duration: 0, from: end, to: end };
  return { duration: 240, from: start, to: end };
}
export function odometerValue(from, to, progress) {
  const p = Math.min(1, Math.max(0, Number(progress) || 0));
  const eased = 1 - Math.pow(1 - p, 3); // ease-out: chega rapido, assenta
  return Math.round(from + (to - from) * eased);
}

// .145: 11 vagas vazias nao viram 11 ERRO iguais (print Eric):
// um alerta so, com as posicoes. Outros alertas intactos.
export function groupEmptySlotAlerts(alerts) {
  const empty = (alerts || []).filter(a => a.kind === 'empty_slot');
  if (empty.length <= 1) return alerts || [];
  const pos = empty.map(a => (a.text.match(/Vaga de (\S+) vazia/) || [])[1]).filter(Boolean);
  const grouped = { kind: 'empty_slot', level: 'alerta',
    text: `${empty.length} vagas vazias (${pos.join(', ')}) — toque numa vaga do campo para inserir a carta.` };
  return [grouped, ...(alerts || []).filter(a => a.kind !== 'empty_slot')];
}

// .150 correcao tooltip: carta piloto tem 21/26 atributos (sem GK) e o
// overall calculado exige os 26; detalhe incompleto = carregar shard.
export function needsCardDetail(card, detailAttrs) {
  if (!card || !Array.isArray(detailAttrs) || !detailAttrs.length) return false;
  const a = card.base_attributes;
  if (!a) return true;
  return detailAttrs.some(k => typeof a[k] !== 'number' || !Number.isFinite(a[k]));
}

// .150 soltar de volta na origem (tolerancia 1,5% do campo) sem troca
// nao e mudanca: nao marca Personalizada nem salva customSlots a toa.
export function dropIsNoOp(orig, snapped, swapIdx) {
  if (swapIdx != null) return false;
  if (!orig || !snapped) return false;
  return Math.abs(snapped.x - orig.x) <= 1.5 && Math.abs(snapped.y - orig.y) <= 1.5;
}

// .151 build salva vazia (0 pontos gastos) nao e build: tooltip lia
// Lv1 sem treino (Rooney MAT 79/MLG 62). So gasto real conta; a build
// vazia salva nao e apagada, so nao tratada como build na leitura.
export function hasRealBuild(alloc, costFn) {
  if (!alloc || typeof alloc !== 'object' || typeof costFn !== 'function') return false;
  try { return costFn(alloc) > 0; } catch { return false; }
}

// .154 Pacote 3A — regras puras (sem DOM):
// Grade de zonas: posicao repetida em faixas empilhadas (PTE/PTD 3x)
// ganha rotulo so na faixa de maior area; as outras pintam sem texto.
export function zoneLabelsOnce(rects) {
  const best = new Map();
  for (const z of rects || []) {
    const area = (z.x1 - z.x0) * (z.y1 - z.y0);
    if (!best.has(z.pos) || area > best.get(z.pos).area) best.set(z.pos, { z, area });
  }
  return (rects || []).map(z => ({ ...z, showLabel: best.get(z.pos)?.z === z }));
}
// Diagnostico: alerta que virou "Proxima melhoria" nao repete nos cards.
// Casa por id + ajuste (mesma chave de agrupamento do prioritize).
export function alertsAfterPriority(alerts, prio) {
  if (!prio) return alerts || [];
  return (alerts || []).filter(a => !(a.id === prio.id && a.adjustment === prio.then));
}
// Fonte unica: comparar estado salvo relido com o em memoria.
export function sameSavedState(a, b) {
  try { return JSON.stringify(a ?? null) === JSON.stringify(b ?? null); }
  catch { return false; }
}
// Descoberta de atualizacao sem loop: cooldown entre checagens.
export function updateCheckDue(last, now, cooldownMs) {
  if (!Number.isFinite(now)) return false;
  if (!Number.isFinite(last) || last <= 0) return true;
  return now - last >= (cooldownMs || 0);
}
