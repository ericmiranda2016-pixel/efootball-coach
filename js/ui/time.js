// .163 Pacote 5 fatia 5: aba Time/prancheta (campinho + drag com
// proficiencia/tooltip/troca/ima, seletor de vaga, tecnico/boosters,
// diagnostico/coach, ranking de titulares, ATAQUE/DEFESA, odometro
// SOMA OVR) movida verbatim de js/app.js, sem mudar comportamento.
// Interface: initTime({ query, storage, state, visibleCards,
// catalogCard, detailCache, applyDetail, loadCardDetail,
// currentManager, managerPhotoHTML, openManagerLayer, applyManager,
// render, getRenderTools, emptyState, animateOdometer })
// -> { renderLineup, squadCards, currentAssignment, saveLineup }
// state com getters/setters: estado segue sendo do app.js (boot/refresh).
// Sem importar app.js: ficha/elenco/home entram injetados.
import { artUrl } from '../../engine/media.js';
import { effectiveAttributes, allocationCost } from '../../engine/progression.js';
import { addToSquad } from '../../engine/catalog.js';
import { FORMATIONS, fitScore, assignBest, formationScore, evaluateFormations, coachAlerts, compatibility } from '../../engine/coach.js';
import { deriveZonePosition, clampPct, encodeLineup, normalizeLineup, displayPositions, ZONE_RECTS, snapToZoneCenter, nearestSwapTarget } from '../../engine/lineup.js';
import { aptTier, overallAtPosition, autoAlloc, trainedAttrs, DROP_ALERT } from '../../engine/position-rating.js';
import { slotFlag } from '../../engine/slot-flag.js'; // .168 selo por vaga
import { insertIntoSlot, candidatesFor, lineupForStorage } from '../../engine/squad-insert.js'; // .170 insercao sem duplicar
import { cardFacts, ORIGIN_PT } from '../../engine/coach-facts.js'; // .170 fatos do coach com origem
import { squadDiagnosis } from '../../engine/diagnosis.js';
import { prioritize, recordOutcome } from '../../engine/coach-ai.js';
import { TEAM_STYLES, managerProficiency } from '../../engine/managers.js';
import { POS_PT, ATTR_PT, DETAIL_ATTRS } from '../textos.js';
import { esc, initials, needsCardDetail, dropIsNoOp, hasRealBuild, zoneLabelsOnce, alertsAfterPriority, groupDiagAlerts, groupOpportunities, groupEmptySlotAlerts, armConfirm, guardOnce } from '../util.js';

export function initTime({ query = s => document.querySelector(s), storage, state, visibleCards, catalogCard, detailCache, applyDetail, loadCardDetail, currentManager, managerPhotoHTML, openManagerLayer, applyManager, render, getRenderTools, emptyState, animateOdometer, styleName = id => id }) {
const $ = query;
let prevTeamOverall = null, prevTeamScore = null;
// ---- Frente 4: escalação + coach explicável ----
const withBuild = c => { const b = state.builds[c.card_id]?.list?.[0] || state.builds[c.card_id];
  if (!hasRealBuild(b?.alloc, allocationCost) || !c.base_attributes) return c; // .151 build vazia = sem build
  const eff = effectiveAttributes(c, b.alloc, { proficiency: 0, thresholds: state.thresholds });
  return { ...c, base_attributes: Object.fromEntries(Object.entries(eff).map(([k,v]) => [k, v.effective])), _withBuild: true }; };
const squadCards = () => {
  const seen = new Set();
  return [...visibleCards().map(withBuild), ...state.squadRows.map(row => { const c = catalogCard(row); const id = c.catalog_id; if (id && detailCache[id] && needsCardDetail(c, DETAIL_ATTRS)) applyDetail(c, detailCache[id]); return withBuild(c); })]
    .filter(c => !seen.has(c.card_id) && seen.add(c.card_id));
};
function lineupFromAssignment(a) {
  return { formation: a.formation,
    slots: a.slots.map(s => ({ pos: s.pos, x: s.x, y: s.y, cardId: s.card?.card_id || null })),
    prev: null };
}
function currentAssignment() {
  const pool = squadCards();
  state.lineup = normalizeLineup(state.lineup, FORMATIONS);
  if (!state.lineup) state.lineup = lineupFromAssignment(evaluateFormations(pool)[0].assignment);
  const byId = new Map(pool.map(c => [c.card_id, c]));
  const slots = state.lineup.slots.map((s, i) => {
    const card = byId.get(s.cardId) || null;
    return { i, pos: s.pos, x: s.x, y: s.y, card, fit: card ? fitScore(card, s.pos) : null };
  });
  const used = new Set(slots.map(s => s.card?.card_id).filter(Boolean));
  return { formation: state.lineup.formation, slots, bench: pool.filter(c => !used.has(c.card_id)) };
}
function stashCustom() { return state.lineup.formation === 'custom' ? structuredClone(state.lineup.slots) : (state.lineup.customSlots || null); }
async function saveLineup(prev) {
  if (prev) state.lineup.prev = prev; // desfazer e da sessao
  await storage.put('lineup:v1', lineupForStorage(state.lineup)); // .170 .prev nao vaza pro salvo
}

// .149 Prancheta flexivel: segurar 190ms (ou mover >8px) arma o arraste.
// Carta fica onde o dedo pegou (offset de pegada preservado), fantasma na
// origem, grade de zonas acende pela proficiencia REAL da carta (apt
// LABO), tooltip "POS overall calculado", soltar sobre outra carta troca,
// espaco livre mantem posicao com ima suave p/ centro da zona, cancelar
// (pointercancel/Escape) restaura na hora sem salvar.
// Coordenadas: o dedo move a posicao EXIBIDA (displayPositions); o salvo
// recebe origem + delta, entao a fase com/sem bola nao vaza p/ o dado.
let aptMap = null, aptPromise = null;
function loadApt() {
  if (aptMap) return Promise.resolve(aptMap);
  if (!aptPromise) aptPromise = fetch('data/apt.json').then(r => r.json())
    .then(j => aptMap = j.cards || {})
    .catch(() => { aptPromise = null; return null; }); // sem apt: zona neutra, sem numero
  return aptPromise;
}
const ratingCache = new Map();
function dragRating(card, targetPos) {
  const id = card?.catalog_id || card?.external_refs?.efhub_id;
  const apt = id ? aptMap?.[id] : null;
  const tier = aptTier(apt, targetPos);
  if (!card?.base_attributes || !apt) return { tier, overall: null, drop: null };
  const key = `${card.card_id}|${targetPos}|${card._withBuild ? 'build' : 'auto'}`;
  if (ratingCache.has(key)) return ratingCache.get(key);
  const base = DETAIL_ATTRS.map(k => card.base_attributes[k]);
  const attrs = card._withBuild ? base
    : trainedAttrs(base, autoAlloc(base, card.progression_points_total || 0, card.position_main));
  const at = overallAtPosition({ attrs, height: card.height_cm, apt, target: targetPos });
  const main = overallAtPosition({ attrs, height: card.height_cm, apt, target: card.position_main });
  const out = { tier, overall: at?.overall ?? null,
    drop: at && main ? main.overall - at.overall : null };
  ratingCache.set(key, out);
  return out;
}
function bindPitchDrag(pitchEl, assignment, disp) {
  if (!pitchEl) return;
  ratingCache.clear(); // build pode ter mudado desde o ultimo render
  let drag = null;
  const cleanup = () => {
    pitchEl.querySelectorAll('.pitch-zones,.pitch-ghost,.drag-tip').forEach(el => el.remove());
    pitchEl.querySelectorAll('.swap-target').forEach(el => el.classList.remove('swap-target'));
    document.body.classList.remove('dragging');
  };
  pitchEl.addEventListener('pointerdown', e => {
    if (drag || e.button > 0) return; // toque duplo nao arma segundo arraste
    const slotEl = e.target.closest('[data-slot]');
    if (!slotEl) return;
    const idx = Number(slotEl.dataset.slot);
    const slot = assignment.slots[idx];
    if (!slot?.card) return; // vaga vazia: toque abre o seletor
    const rect = pitchEl.getBoundingClientRect();
    const startDisp = { x: disp[idx].x, y: disp[idx].y };
    drag = { idx, pointerId: e.pointerId, rect, slotEl, card: slot.card,
      startX: e.clientX, startY: e.clientY, startDisp,
      orig: { x: slot.x, y: slot.y },
      grabDX: ((e.clientX - rect.left) / rect.width) * 100 - startDisp.x,
      grabDY: ((e.clientY - rect.top) / rect.height) * 100 - startDisp.y,
      x: slot.x, y: slot.y, dispX: startDisp.x, dispY: startDisp.y,
      swapIdx: null, active: false, timer: null };
    drag.timer = setTimeout(() => activateDrag(), 190);
    // .150: se o detalhe/apt ainda nao chegou, busca agora e atualiza
    // tooltip+zonas quando pousar (sem numero inventado enquanto isso)
    if (needsCardDetail(slot.card, DETAIL_ATTRS) || !aptMap) {
      Promise.all([loadCardDetail(slot.card), loadApt()]).then(() => {
        ratingCache.clear();
        if (drag && drag.idx === idx && drag.active) { drag.refreshZones?.(); drag.updateTip?.(); }
      });
    }
    function activateDrag() {
      if (!drag || drag.idx !== idx || drag.active) return;
      drag.active = true;
      try { slotEl.setPointerCapture(e.pointerId); } catch {}
      slotEl.classList.add('is-dragging'); document.body.classList.add('dragging');
      try { slotEl.focus({ preventScroll: true }); } catch {} // Escape cancela
      navigator.vibrate?.(10);
      // Fantasma na origem (posicao exibida de onde saiu)
      const ghost = slotEl.cloneNode(true);
      ghost.className = 'pitch-slot pitch-ghost'; ghost.removeAttribute('data-slot');
      ghost.setAttribute('aria-hidden', 'true'); ghost.tabIndex = -1;
      ghost.style.left = startDisp.x + '%'; ghost.style.top = startDisp.y + '%';
      pitchEl.appendChild(ghost);
      // Grade de zonas pela faixa real da carta; sem apt, neutra
      const id = drag.card.catalog_id || drag.card.external_refs?.efhub_id;
      const apt = id ? aptMap?.[id] : null;
      const zones = document.createElement('div');
      zones.className = 'pitch-zones'; zones.setAttribute('aria-hidden', 'true');
      const paintZones = () => {
        const idNow = drag.card.catalog_id || drag.card.external_refs?.efhub_id;
        const aptNow = idNow ? aptMap?.[idNow] : null;
        zones.innerHTML = zoneLabelsOnce(ZONE_RECTS).map(z => {
          const tier = aptTier(aptNow, z.pos);
          return `<span class="pitch-zone tier-${tier || 'unknown'}" style="left:${z.x0}%;top:${z.y0}%;width:${z.x1 - z.x0}%;height:${z.y1 - z.y0}%">${z.showLabel ? `<i>${esc(POS_PT[z.pos] || z.pos)}</i>` : ''}</span>`;
        }).join('');
      };
      paintZones();
      drag.refreshZones = paintZones;
      pitchEl.appendChild(zones);
      const tip = document.createElement('div');
      tip.className = 'drag-tip'; tip.setAttribute('role', 'status');
      tip.title = 'Overall calculado na posição (build salva ou automática, sem técnico/ímpeto)';
      pitchEl.appendChild(tip);
      drag.tip = tip;
      updateTip();
    }
    drag.activate = activateDrag;
    function updateTip() {
      if (!drag?.tip) return;
      const pos = deriveZonePosition(drag.x, drag.y);
      const r = dragRating(drag.card, pos);
      const label = POS_PT[pos] || pos;
      drag.tip.innerHTML = r.overall == null
        ? `${esc(label)} · a confirmar`
        : `${esc(label)} <b>${r.overall}</b>${r.drop >= DROP_ALERT ? '<span class="drag-tip-alert">!</span>' : ''}`;
      drag.tip.style.left = clampPct(drag.dispX, 14, 86) + '%';
      drag.tip.style.top = clampPct(drag.dispY, 12, 96) + '%';
      drag.tip.dataset.tier = r.tier || 'unknown';
    }
    drag.updateTip = updateTip;
  });
  pitchEl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) {
      clearTimeout(drag.timer); drag.activate();
    }
    if (!drag.active) return;
    e.preventDefault();
    const px = ((e.clientX - drag.rect.left) / drag.rect.width) * 100;
    const py = ((e.clientY - drag.rect.top) / drag.rect.height) * 100;
    drag.dispX = Number(clampPct(px - drag.grabDX, 8, 92).toFixed(1));
    drag.dispY = Number(clampPct(py - drag.grabDY, 10, 88).toFixed(1));
    drag.x = Number(clampPct(drag.orig.x + (drag.dispX - drag.startDisp.x), 8, 92).toFixed(1));
    drag.y = Number(clampPct(drag.orig.y + (drag.dispY - drag.startDisp.y), 10, 88).toFixed(1));
    drag.slotEl.style.left = drag.dispX + '%';
    drag.slotEl.style.top = drag.dispY + '%';
    drag.swapIdx = nearestSwapTarget(disp, drag.idx, drag.dispX, drag.dispY);
    pitchEl.querySelectorAll('.pitch-slot[data-slot]').forEach(el =>
      el.classList.toggle('swap-target', Number(el.dataset.slot) === drag.swapIdx));
    drag.updateTip();
  }, { passive: false });
  const finish = async commit => {
    if (!drag) return;
    clearTimeout(drag.timer);
    const d = drag; drag = null;
    cleanup();
    d.slotEl.classList.remove('is-dragging');
    if (!d.active) return;
    state.justDragged = true; setTimeout(() => { state.justDragged = false; }, 350);
    if (!commit) { // cancelar restaura visual na hora, sem salvar
      d.slotEl.style.left = d.startDisp.x + '%';
      d.slotEl.style.top = d.startDisp.y + '%';
      return;
    }
    const snappedPre = snapToZoneCenter(d.x, d.y);
    if (dropIsNoOp(d.orig, snappedPre, d.swapIdx != null && d.swapIdx !== d.idx ? d.swapIdx : null)) {
      d.slotEl.style.left = d.startDisp.x + '%'; // origem: nada muda, nada salva
      d.slotEl.style.top = d.startDisp.y + '%';
      return;
    }
    const prev = structuredClone({ formation: state.lineup.formation, slots: state.lineup.slots });
    if (d.swapIdx != null && d.swapIdx !== d.idx) {
      const a = state.lineup.slots[d.idx], b = state.lineup.slots[d.swapIdx];
      state.lineup.slots[d.idx] = { ...a, x: b.x, y: b.y, pos: b.pos };
      state.lineup.slots[d.swapIdx] = { ...b, x: a.x, y: a.y, pos: a.pos };
      state.selectedSlot = d.swapIdx;
    } else {
      const snapped = snappedPre;
      state.lineup.slots[d.idx] = { ...state.lineup.slots[d.idx], x: snapped.x, y: snapped.y,
        pos: deriveZonePosition(snapped.x, snapped.y) };
      state.selectedSlot = d.idx;
    }
    state.lineup.formation = 'custom';
    state.lineup.customSlots = structuredClone(state.lineup.slots);
    state.lineup.prev = prev;
    await saveLineup(); renderLineup();
  };
  pitchEl.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.pointerId) finish(true); });
  pitchEl.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pointerId) finish(false); });
  pitchEl.addEventListener('keydown', e => { if (e.key === 'Escape' && drag?.active) finish(false); });
}
function openSlotPicker(slotIdx){
 const host=$('#manager-host'); if(!host||!state.catalogRows)return;
 const slot=state.lineup.slots[slotIdx], pos=POS_PT[slot.pos]||slot.pos;
 const draw=q=>{
  const cand=candidatesFor(state.catalogRows,slot.pos,aptMap,q,24); const rows=cand.map(c=>c.row); const tierOf=Object.fromEntries(cand.map(c=>[String(c.row[0]),c.tier]));
  host.querySelector('.slot-picker-list').innerHTML=rows.map(r=>{const c=catalogCard(r);
   const art=state.photos[c.card_id]||artUrl(c);return `<button type="button" class="lineup-row slot-pick-row" data-slot-pick="${esc(c.card_id)}" data-art="${esc(r[0])}">${art?`<img class="row-art slot-pick-art" src="${esc(art)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span class="row-art slot-pick-art"></span>'}<span class="lineup-pos">${esc(POS_PT[c.position_main]||c.position_main)}</span><span class="lineup-name">${esc(c.player_name)}<small>${esc(c.club_or_nation||'')}</small></span>${tierOf[String(r[0])]?`<span class="fit-pill ${tierOf[String(r[0])]==='fit'?'fit-natural':tierOf[String(r[0])]==='sub'?'fit-adapted':'fit-improv'}">${tierOf[String(r[0])]==='fit'?'Natural':tierOf[String(r[0])]==='sub'?'Adaptado':'Improvisado'}</span>`:''}<b class="fit-badge fit-mid">${c.overall_max_confirmed??'—'}</b></button>`;}).join('')||emptyState('busca','Nenhuma carta encontrada','Confira a grafia do nome.');
  host.querySelectorAll('[data-slot-pick]').forEach(b=>b.addEventListener('click',async()=>{
   const row=state.catalogRows.find(r=>String(r[0])===b.dataset.art);
   if(row&&!state.squadRows.some(r=>String(r[0])===String(row[0]))){state.squadRows=addToSquad(state.squadRows,row);await storage.put('squad:added',state.squadRows);}
   state.lineup=insertIntoSlot(state.lineup,slotIdx,b.dataset.slotPick).lineup; state.selectedSlot=null; host.innerHTML='';
   await saveLineup(); render(); renderLineup(); getRenderTools()();
  }));
 };
 host.innerHTML=`<div class="manager-layer" role="dialog" aria-modal="true" aria-label="Inserir carta na vaga ${pos}">
  <div class="manager-layer-backdrop" data-slot-close></div><div class="manager-layer-sheet">
  <div class="sheet-handle" aria-hidden="true"><span></span></div><h3>INSERIR · ${esc(pos)}</h3>
  <input id="slot-picker-search" type="search" placeholder="Buscar pelo nome…" aria-label="Buscar carta">
  <div class="slot-picker-list lineup-list"></div>
  <button type="button" class="btn" data-slot-close>Fechar</button></div></div>`;
 draw(''); if(!aptMap) loadApt().then(()=>{const i=host.querySelector('#slot-picker-search'); if(i) draw(i.value.trim());});
 host.querySelector('#slot-picker-search').addEventListener('input',e=>draw(e.target.value.trim()));
 host.querySelectorAll('[data-slot-close]').forEach(el=>el.addEventListener('click',()=>host.innerHTML=''));
}
const teamDetailTried = new Set();
function renderLineup() {
  // .150: detalhe (26 atributos) das cartas do time ao abrir a aba,
  // preguiçoso e com cache — tooltip do arraste mostra numero sem
  // precisar abrir a ficha antes. Uma tentativa por carta.
  const pendentes = squadCards().filter(c => needsCardDetail(c, DETAIL_ATTRS)
    && (c.catalog_id || c.external_refs?.efhub_id) && !teamDetailTried.has(c.card_id));
  if (pendentes.length) {
    pendentes.forEach(c => teamDetailTried.add(c.card_id));
    Promise.all(pendentes.map(c => loadCardDetail(c))).then(() => { ratingCache.clear(); renderLineup(); });
  }
  if (!aptMap) loadApt().then(m => { if (m) renderLineup(); }); // .168 faixa real p/ selo da vaga
  const host = $('#lineup'); if (!host) return;
  const pool = squadCards();
  const assignment = currentAssignment();
  const score = formationScore(assignment);
  const ranked = evaluateFormations(pool);
  const best = ranked[0];
  const diag = squadDiagnosis(assignment, { styleId: state.settings.managerStyleId, managerId: state.settings.managerId, proficiency: state.settings.managerProf, thresholds: state.thresholds, rules: state.tacticalRules });
  // Fonte única: fora de posição só no diagnóstico; lista antiga só itens que o diagnóstico não cobre.
  const extraAlerts = groupEmptySlotAlerts(coachAlerts(assignment, pool).filter(a => a.kind !== 'out_of_position'));
  const coachEmpty = !assignment.slots.some(x => x.card);
  const alerts = [...diag.alerts.map(a => ({ level: a.severity === 'red' ? 'alerta' : 'dica', text: a.trigger })), ...extraAlerts];
  const mgr = currentManager();
  const factsSlot = assignment.slots[state.selectedSlot]?.card ? assignment.slots[state.selectedSlot]
    : assignment.slots.filter(x => x.card).sort((a, b) => a.fit.total - b.fit.total)[0];
  const factsHtml = factsSlot?.card ? `<details class="coach-facts"><summary>Fatos que o coach pode citar — ${esc(factsSlot.card.player_name)}</summary>
    <ul>${cardFacts(factsSlot.card, styleName).map(f => `<li><span>${esc(f.label)}</span><b>${f.value == null ? 'a confirmar' : esc(String(f.value))}</b><small>${esc(ORIGIN_PT[f.origin] || f.origin)}</small></li>`).join('')}</ul></details>` : '';
  const disp = displayPositions(assignment.slots, state.settings.ballPhase);
  const slotBtn = s => {
    const url = s.card ? (state.photos[s.card.card_id] || artUrl(s.card)) : null;
    const posPt = esc(POS_PT[s.pos] || s.pos);
    return `<button type="button" class="pitch-slot${state.selectedSlot === s.i ? ' selected' : ''}${s.fit && !s.fit.natural ? ' out-of-pos' : ''}"
      style="left:${disp[s.i].x.toFixed(1)}%;top:${disp[s.i].y.toFixed(1)}%" data-slot="${s.i}" data-x="${disp[s.i].x.toFixed(1)}" data-y="${disp[s.i].y.toFixed(1)}"
      aria-label="${posPt}: ${s.card ? esc(s.card.player_name) : 'vaga vazia'}">
      ${s.card ? `<span class="pitch-card">${url ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="pitch-card-ph">${esc(initials(s.card.player_name))}</span>`}
        <span class="pitch-card-ovr"><span class="pitch-card-pos">${posPt}</span><b>${s.card.overall_max_confirmed ?? '—'}</b></span>
        ${(() => { const flag = slotFlag(s.fit, s.card ? aptTier(aptMap?.[s.card.card_id], s.pos) : null);
          return flag ? `<span class="pitch-flag" data-level="${esc(flag.level)}" role="img" aria-label="${esc(flag.label)}" title="${esc(flag.label)}">${esc(flag.mark)}</span>` : ''; })()}</span>
      <span class="slot-name">${esc(s.card.player_name.length <= 14 ? s.card.player_name : s.card.player_name.split(' ').slice(-1)[0])}</span>`
      : `<span class="pitch-empty"><span class="pitch-plus">+</span><span class="pitch-empty-pos">${posPt}</span></span>`}
    </button>`;
  };
  const teamOverall = assignment.slots.reduce((sum, x) => sum + (x.card?.overall_max_confirmed || 0), 0);
  const bestProf = mgr ? Math.max(...TEAM_STYLES.map(st => managerProficiency(mgr, st.id) ?? -1)) : -1;
  host.innerHTML = `
    <div class="team-head"><div><h2>Meu elenco</h2><p>${state.lineup.formation === 'custom' ? 'Personalizada' : state.lineup.formation} · ${esc(state.settings.managerStyle)} <span aria-hidden="true">⌄</span></p></div>
    <span class="team-score" title="Média de encaixe dos titulares">Encaixe ${coachEmpty ? '—' : score + '/100'}</span></div>
    <div class="view-head view-head-end"><button type="button" class="info-btn" data-info-sheet="time" aria-label="Como funciona a prancheta">ⓘ</button></div>
    <div class="formation-chips" role="group" aria-label="Formação">
      ${(state.lineup.formation === 'custom' || state.lineup.customSlots) ? `<button type="button" data-formation="custom" class="${state.lineup.formation === 'custom' ? 'active' : ''}">Personalizada</button>` : ''}
      ${Object.keys(FORMATIONS).map(f => `<button type="button" data-formation="${f}" class="${f === state.lineup.formation ? 'active' : ''}">${f}</button>`).join('')}
    </div>
    <div class="team-bar">
      <span class="team-bar-ovr" aria-label="Soma OVR máx ${teamOverall}"><span class="team-bar-ovr-label">SOMA OVR MÁX</span><b data-odometer="team" data-odo-cells="1" aria-hidden="true">${String(teamOverall).split('').map(d => `<span class="odo-digit">${d}</span>`).join('')}</b></span>
      <span class="phase-toggle segmented" role="group" aria-label="Fase">
        <button type="button" data-phase="com" aria-pressed="${state.settings.ballPhase!=='sem'}" class="${state.settings.ballPhase!=='sem'?'active':''}">ATAQUE</button>
        <button type="button" data-phase="sem" aria-pressed="${state.settings.ballPhase==='sem'}" class="${state.settings.ballPhase==='sem'?'active':''}">DEFESA</button>
      </span>
      <button type="button" class="team-bar-mgr" id="team-bar-mgr" aria-label="Técnico ${esc(mgr?.name || '')}">${managerPhotoHTML(mgr)}</button>
    </div>
    <div class="pitch" role="group" aria-label="Escalação ${state.lineup.formation}">
      <div class="pitch-lines" aria-hidden="true"></div>
      ${assignment.slots.map(slotBtn).join('')}
    </div>
    ${(() => { const weak = assignment.slots.filter(x=>x.card).sort((a,b)=>a.fit.total-b.fit.total)[0];
      if (!weak) return '';
      const opts = assignment.bench.map(c=>({c,f:fitScore(c,weak.pos)})).sort((a,b)=>b.f.total-a.f.total).slice(0,3);
      return `<section class="weak-link"><h3>Elo fraco: ${esc(weak.card.player_name)} · ${weak.fit.total}/100 em ${esc(POS_PT[weak.pos]||weak.pos)}</h3>
      <p>${esc(weak.fit.reason)} · posição ${weak.fit.position} + função ${weak.fit.quality} + estilo ${weak.fit.style ?? '—'}${weak.card._withBuild?' · com sua build':' · sem build'}</p>
      ${opts.length?`<p>Opções do banco: ${opts.map(o=>`${esc(o.c.player_name)} ${o.f.total}`).join(' · ')}</p>
      ${opts[0].f.total > weak.fit.total ? `<div class="actions"><button type="button" class="btn primary" data-bench-swap="${weak.i}:${esc(opts[0].c.card_id)}">Trocar em 1 toque: ${esc(opts[0].c.player_name)} entra (${opts[0].f.total} vs ${weak.fit.total})</button></div>` : '<p class="hint">Ninguém do banco supera o elo fraco nesta vaga.</p>'}`:'<p>Sem opção no banco — adicione cartas do catálogo ao elenco para comparar.</p>'}</section>`; })()}
    <section class="coach-panel">
      <h3><span class="coach-sparkle" aria-hidden="true">✦</span> Coach</h3>
      <div class="coach-meter" data-band="${score >= 85 && !alerts.some(a => a.level === 'alerta') ? 'good' : score >= 65 ? 'mid' : 'low'}" role="region" aria-label="Resumo do encaixe do coach">
        <div class="coach-meter-top">
          <span class="coach-meter-label">Encaixe do time</span>
          <strong class="coach-meter-val" aria-label="${coachEmpty ? 'Sem titulares ainda' : 'Encaixe ' + score + ' de 100'}">${coachEmpty ? '—' : `<span data-odometer="score" aria-hidden="true">${score}</span>/100`}</strong>
          ${coachEmpty ? '<span class="coach-meter-delta is-flat">monte o time primeiro</span>' : `<span class="coach-meter-delta ${best.score > score ? 'is-up' : 'is-flat'}">${best.score > score ? 'recomendado +' + (best.score - score) : score > best.score ? 'acima da recomendação ✓' : 'na recomendação ✓'}</span>`}
        </div>
        <div class="coach-meter-track" aria-hidden="true"><i class="coach-meter-fill" style="width:${score}%"></i></div>
        <p class="coach-meter-line">${coachEmpty ? 'Toque numa vaga do campo para inserir a primeira carta. Sem titulares, sem recomendação inventada.' : alerts.filter(a => a.level === 'alerta').length
          ? alerts.find(a => a.level === 'alerta').text
          : 'Time encaixado: ninguém fora de posição.'}</p>
      </div>
      ${coachEmpty ? '' : `<p><b>Formação recomendada: ${best.formation}</b> (encaixe ${best.score}/100${best.formation === state.lineup.formation ? ' — é a atual ✓' : `, contra ${score}/100 da atual`}).</p>`}
      ${(()=>{const cp=compatibility(assignment.slots);return cp.total==null?'':`<div class="compat" aria-label="Compatibilidade do time">
        <div class="compat-row"><span>Posição</span><div class="compat-bar"><i style="width:${cp.position}%"></i></div><b>${cp.position}%</b></div>
        <div class="compat-row"><span>Aproveitamento</span><div class="compat-bar"><i style="width:${cp.quality}%"></i></div><b>${cp.quality}%</b></div>
        <p class="hint">Estilo do time × carta: — sem tabela com fonte, fora da conta.</p></div>`;})()}
      <div class="manager-sheet" id="manager-sheet">
        <div class="manager-row"><span class="manager-photo manager-photo-lg" aria-hidden="true">${managerPhotoHTML(mgr)}</span>
          <span class="manager-info"><b>${esc(mgr?.name || 'Técnico')}</b><small>${esc(state.settings.managerStyle)} · prof. ${state.settings.managerProf}</small></span></div>
        ${mgr?.boosts ? `<h4>BOOSTERS DO TIME</h4><p class="hint">Cada um dá +1 a todos os jogadores do elenco.</p>
        <div class="mgr-boosts">${mgr.boosts.split('·').map(x => { const m = x.trim().match(/^(.*?)\s*\+(\d+)$/); return m ? `<span>${esc(m[1])}<b>+${m[2]}</b></span>` : `<span>${esc(x.trim())}</span>`; }).join('')}</div>` : ''}
        <h4>ESTILO DE JOGO DO TIME</h4>
        <p class="hint">Como seu time joga. Cada técnico tem um overall em cada estilo.</p>
        <div class="mgr-grade" role="group" aria-label="Estilo do time">${TEAM_STYLES.map(st => { const pr = managerProficiency(mgr, st.id);
          const ring = pr == null ? 0 : Math.round(pr * 3.6);
          const tone = pr != null && pr === bestProf ? 'best' : pr >= 75 ? 'good' : 'plain';
          return `<button type="button" data-mgr-style="${st.id}" class="${state.settings.managerStyleId === st.id ? 'active' : ''}" ${pr == null ? 'disabled' : ''}>
            <span class="mgr-ring ${tone}" style="--ring:${ring}deg"><b>${pr ?? '—'}</b>${pr != null && pr === bestProf ? '<small>MELHOR</small>' : ''}</span>
            <span class="mgr-style-name">${esc(st.name_pt)}</span></button>`; }).join('')}</div>
      </div>
      ${factsHtml}
      <div class="actions">
        ${!coachEmpty && best.formation !== state.lineup.formation ? '<button class="btn primary" id="apply-best">Aplicar recomendação</button>' : ''}
        ${state.lineup.prev ? '<button class="btn" id="lineup-undo">↺ Desfazer</button>' : ''}
        <button class="btn" id="lineup-share">Compartilhar escalação</button>
      </div>
      <h4>Minhas formações (${state.savedFormations.length})</h4>
      <div class="actions">
        <input id="formation-name" type="text" placeholder="Nome — ex.: Meu 4-2-2-2" maxlength="40" aria-label="Nome da formação">
        <button class="btn primary" id="formation-save">Salvar formação</button>
      </div>
      ${state.savedFormations.map((f, fi) => `<div class="build-card"><p><b>${esc(f.name)}</b> · ${esc(f.lineup.formation === 'custom' ? 'Personalizada' : f.lineup.formation)}</p>
        <div class="actions"><button class="btn primary" data-formation-apply="${fi}">Aplicar</button>
        <button class="btn danger" data-formation-del="${fi}">Excluir</button></div></div>`).join('')}
      <div class="actions">
        ${state.lineup.formation === 'custom' ? '<button class="btn" id="lineup-reopt">Reotimizar encaixe</button>' : ''}
      </div>
      ${(() => {
        const prio = prioritize(diag, { currentFormation: state.lineup.formation, bestFormation: best.formation, score, bestScore: best.score, memory: state.coachMemory });
        const cards = groupDiagAlerts(alertsAfterPriority(diag.alerts, prio[0])).map(a => `<article class="diag-card ${a.severity}">
          <p><b>${a.severity === 'red' ? '⛔ ERRO' : a.severity === 'info' ? 'ℹ DICA' : '⚠ ATENÇÃO'}</b></p>
          ${a.triggers.length > 1
            ? `<ul class="diag-triggers">${a.triggers.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`
            : `<p>${esc(a.triggers[0])}</p>`}
          <p class="diag-why"><span>Por quê:</span> ${esc(a.consequence)}</p>
          <p class="diag-adj"><span>O que fazer:</span> ${esc(a.adjustment)}${a.source_status === 'app_criterion' ? ' <small>(critério do app, não é regra oficial)</small>' : ''}</p></article>`).join('');
        const oppGroups = groupOpportunities(diag.build_opportunities).slice(0, 6);
        const first = diag.build_opportunities[0];
        const opp = oppGroups.length && prio[0]?.id !== 'plus3_one_away' ? `<div class="diag-opp">
          <h5>💡 A 1 ponto do bônus máximo do técnico</h5>
          <p class="hint">Com o técnico em proficiência ${first.manager_proficiency}, atributo em ${first.needed_for_plus3} ou mais recebe <b>+3</b> do técnico (estimativa da comunidade, não é número oficial). Estes estão a 1 ponto: subir 1 na ficha do jogador pode destravar o bônus.</p>
          ${oppGroups.map(g => `<p class="diag-opp-row"><b>${esc(g.name)}</b> — ${g.items.map(o => `${esc(ATTR_PT[o.stat_id] || o.stat_id)} <b>${o.current_base} → ${o.needed_for_plus3}</b>`).join(' · ')}</p>`).join('')}
        </div>` : '';
        const tok = (prio[0]?.id === 'teach_skill' ? [] : diag.token_recommendations).slice(0, 2).map(t => `<p class="hint">🎓 <b>Habilidade para ensinar:</b> ${esc(t.reason)} Custa 100 Tokens de Habilidade Selecionado.</p>`).join('');
        const prioHtml = prio.length ? `<div class="coach-prio"><h4>Próxima melhoria — ${esc(prio[0].title)}</h4>
          <p>${esc(prio[0].trigger)}</p><p class="diag-why"><span>Por quê:</span> ${esc(prio[0].why)}</p>
          <p class="diag-adj"><span>Faça:</span> ${esc(prio[0].then)}${prio[0].source_status === 'app_criterion' ? ' <small>(critério do app)</small>' : prio[0].source_status === 'community_estimate' ? ' <small>(estimativa comunitária)</small>' : ''}</p>
          <div class="actions">${prio[0].action ? `<button class="btn primary" id="coach-apply">${esc(prio[0].action.label)}</button>` : ''}
          <button class="btn" data-coach-outcome="worked" data-coach-id="${esc(prio[0].id)}">Funcionou ✓</button>
          <button class="btn" data-coach-outcome="failed" data-coach-id="${esc(prio[0].id)}">Não funcionou</button></div>
          </div>` : '';
        return (cards || opp || tok || prioHtml) ? `${prioHtml}${cards || opp || tok ? `<div class="view-head"><h4>Diagnóstico do time</h4><button type="button" class="info-btn" data-info-sheet="diagnostico" aria-label="Como funciona o diagnóstico">ⓘ</button></div>` : ''}${cards}${opp}${tok}` : ''; })()}
      ${extraAlerts.length ? `<ul class="coach-alerts">${extraAlerts.map(a => `<li class="alert-${a.level}">${a.level === 'alerta' ? '⛔ ERRO' : a.level === 'dica' ? '⚠ ATENÇÃO' : 'ℹ INCOMPLETO'} ${esc(a.text)}</li>`).join('')}</ul>`
        : (diag.alerts.length ? '' : '<p class="hint">Nenhum alerta: todos na posição natural com estilo confirmado.</p>')}
      <details class="formation-ranking"><summary>Ranking das formações para seu elenco</summary>
        <ol>${ranked.map(r => `<li><b>${r.formation}</b> — encaixe ${r.score}/100</li>`).join('')}</ol>
        <p class="hint">Empate: menos fora de posição vence.</p>
      </details>
    </section>
    <h3 class="lineup-h">Titulares</h3>
    <div class="lineup-list">
      ${assignment.slots.map(s => `<div class="lineup-item"><button type="button" class="lineup-row${state.selectedSlot === s.i ? ' selected' : ''}" data-slot="${s.i}">
        <span class="lineup-pos">${esc(POS_PT[s.pos] || s.pos)}</span>
        <span class="lineup-name">${s.card ? esc(s.card.player_name) : 'vaga vazia'}</span>
        ${s.fit ? `<span class="fit-pill ${s.fit.natural ? 'fit-natural' : s.fit.position >= 38 ? 'fit-adapted' : 'fit-improv'}">${s.fit.natural ? 'Natural' : s.fit.position >= 38 ? 'Adaptado' : 'Improvisado'}</span><b class="fit-badge ${s.fit.total >= 85 ? 'fit-good' : s.fit.total >= 65 ? 'fit-mid' : 'fit-low'}">${s.fit.total}</b>` : '<b class="fit-badge fit-empty" aria-hidden="true">+</b>'}
      </button>${s.fit ? `<button type="button" class="fit-info-btn" data-fit-info="${s.i}" aria-expanded="false" aria-label="Ver fórmula do encaixe de ${esc(s.card.player_name)}">ⓘ</button><p class="fit-formula" id="fit-formula-${s.i}" hidden>${esc(s.fit.reason)} · posição ${s.fit.position} + função ${s.fit.quality} · estilo —${s.card._withBuild ? ' · com sua build' : ' · sem build'}</p>` : ''}</div>`).join('')}
    </div>
    <div class="bench-head"><h3>Reservas</h3><span>${assignment.bench.length}/12</span></div>
    <details class="bench-sheet" ${state.selectedSlot != null ? 'open' : ''}><summary>Banco (${assignment.bench.length}) — toque para abrir</summary>
    ${assignment.bench.length ? `<div class="lineup-list">
      ${assignment.bench.map(c => `<button type="button" class="lineup-row" data-bench="${esc(c.card_id)}">
        <span class="lineup-pos">${esc(POS_PT[c.position_main] || c.position_main || '')}</span>
        <span class="lineup-name">${esc(c.player_name)}<small>${state.selectedSlot != null ? 'toque para entrar no lugar do titular selecionado' : 'selecione um titular primeiro'}</small></span>
        <b class="fit-badge fit-mid">${c.overall_max_confirmed ?? '—'}</b>
      </button>`).join('')}
    </div>` : emptyState('banco','Banco vazio','Adicione cartas do catálogo ao elenco para ter opções de troca.')}</details>`;
  const fSave = $('#formation-save');
  if (fSave) fSave.addEventListener('click', guardOnce(async () => {
    const name = $('#formation-name').value.trim() || 'Formação ' + (state.savedFormations.length + 1);
    state.savedFormations.push({ name, lineup: JSON.parse(JSON.stringify({ formation: state.lineup.formation, slots: state.lineup.slots })) });
    await storage.put('formations:v1', state.savedFormations); renderLineup();
  }));
  host.querySelectorAll('[data-formation-apply]').forEach(b => b.addEventListener('click', async () => {
    const chosen = state.savedFormations[Number(b.dataset.formationApply)];
    if (!chosen) return;
    const prev = { formation: state.lineup.formation, slots: state.lineup.slots };
    state.lineup = { ...JSON.parse(JSON.stringify(chosen.lineup)), ...(stashCustom() ? { customSlots: stashCustom() } : {}), prev };
    await saveLineup(); renderLineup();
  }));
  host.querySelectorAll('[data-formation-del]').forEach(b => b.addEventListener('click', async () => {
    if (!armConfirm(b)) return;
    state.savedFormations.splice(Number(b.dataset.formationDel), 1);
    await storage.put('formations:v1', state.savedFormations); renderLineup();
  }));
  host.querySelectorAll('[data-mgr-style]').forEach(b=>b.addEventListener('click', async()=>{await applyManager(state.settings.managerId,b.dataset.mgrStyle);renderLineup();})); host.querySelectorAll('[data-phase]').forEach(b=>b.addEventListener('click', async()=>{state.settings.ballPhase=b.dataset.phase;await storage.put('settings:v1',state.settings);renderLineup();}));
  host.querySelectorAll('[data-formation]').forEach(b => b.addEventListener('click', async () => {
    const prev = structuredClone({ formation: state.lineup.formation, slots: state.lineup.slots });
    const customSlots = stashCustom();
    state.lineup = b.dataset.formation === 'custom' && customSlots
      ? { formation: 'custom', slots: structuredClone(customSlots), customSlots, prev }
      : { ...lineupFromAssignment(assignBest(pool, b.dataset.formation)), ...(customSlots ? { customSlots } : {}), prev };
    state.selectedSlot = null;
    await saveLineup(); renderLineup();
  }));
  host.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => {
    if (state.justDragged) return;
    const i = Number(b.dataset.slot);
    if(!state.lineup.slots[i].cardId){ openSlotPicker(i); return; }
    state.selectedSlot = state.selectedSlot === i ? null : i;
    renderLineup();
  }));
  host.querySelectorAll('[data-fit-info]').forEach(b => b.addEventListener('click', () => {
    const f = host.querySelector('#fit-formula-' + b.dataset.fitInfo);
    if (f) { f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden)); }
  }));
  host.querySelectorAll('[data-bench-swap]').forEach(b => b.addEventListener('click', async () => {
    const [slot, cardId] = b.dataset.benchSwap.split(':');
    state.lineup = insertIntoSlot(state.lineup, Number(slot), cardId).lineup;
    state.selectedSlot = null;
    await saveLineup(); renderLineup();
  }));
  host.querySelectorAll('[data-bench]').forEach(b => b.addEventListener('click', async () => {
    if (state.selectedSlot == null) return;
    state.lineup = insertIntoSlot(state.lineup, state.selectedSlot, b.dataset.bench).lineup;
    state.selectedSlot = null;
    await saveLineup(); renderLineup();
  }));
  const apply = $('#apply-best');
  if (apply) apply.addEventListener('click', async () => {
    const prev = structuredClone({ formation: state.lineup.formation, slots: state.lineup.slots });
    state.lineup = { ...lineupFromAssignment(best.assignment), ...(stashCustom() ? { customSlots: stashCustom() } : {}), prev };
    state.selectedSlot = null;
    await saveLineup(); renderLineup();
  });
  const coachApply = $('#coach-apply');
  if (coachApply) coachApply.addEventListener('click', async () => {
    const prev = structuredClone({ formation: state.lineup.formation, slots: state.lineup.slots });
    state.lineup = { ...lineupFromAssignment(best.assignment), ...(stashCustom() ? { customSlots: stashCustom() } : {}), prev }; state.selectedSlot = null;
    await saveLineup(); renderLineup();
  });
  host.querySelectorAll('[data-coach-outcome]').forEach(b => b.addEventListener('click', async () => {
    state.coachMemory = recordOutcome(state.coachMemory, b.dataset.coachId, b.dataset.coachOutcome);
    await storage.put('coach-memory:v1', state.coachMemory); renderLineup();
  }));
  loadApt(); bindPitchDrag(host.querySelector('.pitch'), assignment, disp);
  animateOdometer(host.querySelector('[data-odometer="team"]'), prevTeamOverall, teamOverall);
  animateOdometer(host.querySelector('[data-odometer="score"]'), prevTeamScore, score);
  prevTeamOverall = teamOverall; prevTeamScore = score;
  const tbm = $('#team-bar-mgr'); if (tbm) tbm.addEventListener('click', () => openManagerLayer(() => renderLineup()));
  const share = $('#lineup-share');
  if (share) share.addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?state.lineup=' + encodeLineup(state.lineup);
    try { await navigator.share({ title: 'Minha escalação — eFootball Coach', url }); }
    catch { await navigator.clipboard.writeText(url); share.textContent = 'Link copiado ✓'; }
  });
  const reopt = $('#lineup-reopt');
  if (reopt) reopt.addEventListener('click', async () => {
    const prev = structuredClone({ formation: state.lineup.formation, slots: state.lineup.slots });
    const a = assignBest(pool, best.formation);
    state.lineup = { ...lineupFromAssignment(a), prev };
    state.selectedSlot = null;
    await saveLineup(); renderLineup();
  });
  const undo = $('#lineup-undo');
  if (undo) undo.addEventListener('click', async () => {
    if (!state.lineup.prev) return;
    state.lineup = { ...state.lineup.prev, prev: null };
    state.selectedSlot = null;
    await saveLineup(); renderLineup();
  });
}
return { renderLineup, squadCards, currentAssignment, saveLineup };
}
