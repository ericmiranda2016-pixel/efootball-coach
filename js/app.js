import { frameClass, artUrl } from '../engine/media.js';
import { CATEGORIES, CATEGORY_MAX, allocationCost, categoryCost, levelCost, effectiveAttributes, estimateOverall, estimateLevel } from '../engine/progression.js';
import { storage, setStorageErrorHandler } from '../engine/storage.js';
import { searchCatalog, rowToCard, addToSquad, removeFromSquad, inSquad } from '../engine/catalog.js';
import { trending, recentPacks, formatPackDate } from '../engine/discovery.js';
import { suggestBuild } from '../engine/roles.js';
import { FORMATIONS, fitScore, assignBest, formationScore, evaluateFormations, coachAlerts, compatibility } from '../engine/coach.js';
import { deriveZonePosition, clampPct, encodeLineup, decodeLineup, normalizeLineup, displayPositions, sanitizeSavedFormations, ZONE_RECTS, snapToZoneCenter, nearestSwapTarget } from '../engine/lineup.js';
import { aptTier, overallAtPosition, autoAlloc, trainedAttrs, DROP_ALERT } from '../engine/position-rating.js';
import { decodeBooster } from '../engine/boosters.js';
import { deriveClubNationPack, deriveClubNationSlug, nationFor, nationForCard } from '../engine/club.js';
import { squadDiagnosis, boosterGain } from '../engine/diagnosis.js';
import { computeReadiness, readinessTone } from '../engine/readiness.js';
import { prioritize, recordOutcome } from '../engine/coach-ai.js';
import { matchPrintText, planPrintImport, pruneLineup, visiblePilotCards, parsePosOverallPairs, matchPosOverallSlots, pairOcrWords, formatOcrDiagnostic, summarizePrintItems } from '../engine/squad-import.js';
import { findBadgeGroups, voteBadgeGroups, badgeCropRects, yellowMask, whiteMask, WHITE_THRESHOLDS, YELLOW_THRESHOLDS, parseBadgeOcr, resolveBadgeVotes, missingStarterSlot, signatureFromPixels, matchPrintMemory } from '../engine/print-reader.js';
import { TEAM_STYLES, styleNamePt, styleIdFromPt, findManager, managerProficiency, bestManagerStyle } from '../engine/managers.js';
import { TYPE_PT, POS_PT, ATTR_PT, GROUPS, MINI, CAT_SHORT, SKILL_GROUPS, BASIC_BOOSTERS, DETAIL_ATTRS, VIEWS } from './textos.js';
import { norm, esc, tier, initials, prettyVersion, fichaStatus, groupDiagAlerts, groupOpportunities, groupEmptySlotAlerts, attrCategoryMap, defaultSettings, armConfirm, fichaClearance, skillCategory, guardOnce, sanitizeFavorites, sanitizeBuilds, swipeAction, pullRefresh, pullProgress, printStep, speedDialVisible, odometerPlan, odometerValue, needsCardDetail, dropIsNoOp, hasRealBuild, zoneLabelsOnce, alertsAfterPriority, sameSavedState, updateCheckDue } from './util.js';
const $ = s => document.querySelector(s);
// E7 (.127): salvar que falha aparece na tela, em qualquer aba/ficha.
setStorageErrorHandler(text => {
  const box = $('#storage-alert'), label = $('#storage-alert-text');
  if (!box || !label) return;
  label.textContent = text; box.hidden = false;
});
$('#storage-alert-close')?.addEventListener('click', () => { $('#storage-alert').hidden = true; });
// .131 Etapa 4 Toast: confirma sem bloquear (nunca cobre a acao, some sozinho).
let toastTimer = null;
function showToast(text, kind = 'success') {
  const t = $('#toast'); if (!t) return;
  t.textContent = (kind === 'success' ? '✓ ' : kind === 'warning' ? '⚠ ' : '✕ ') + text;
  t.dataset.kind = kind; t.hidden = false;
  t.classList.remove('toast-in'); void t.offsetWidth; t.classList.add('toast-in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
// .134 Number Odometer: numero final ja esta no aria-label do pai;
// o visual rola em 240ms, interruptivel (novo valor cancela o anterior).
const reducedMotion = () => settings.motion === 'reduzido' || matchMedia('(prefers-reduced-motion: reduce)').matches;
function animateOdometer(el, from, to) {
  if (!el) return;
  const plan = odometerPlan(from, to, reducedMotion());
  const token = (el._odoToken = (el._odoToken || 0) + 1);
  const paint = v => { // .150 odometro em casas latão quando o host pede
    if (el.dataset.odoCells) el.innerHTML = String(v).split('').map(d => `<span class="odo-digit">${d}</span>`).join('');
    else el.textContent = v;
  };
  paint(plan.from);
  if (!plan.duration) { paint(plan.to); return; }
  const t0 = performance.now();
  const frame = now => {
    if (el._odoToken !== token || !el.isConnected) return; // interrompido
    const p = (now - t0) / plan.duration;
    paint(odometerValue(plan.from, plan.to, p));
    if (p < 1) requestAnimationFrame(frame); else paint(plan.to);
  };
  requestAnimationFrame(frame);
}
let prevTeamOverall = null, prevTeamScore = null;
// .131 Etapa 3 Skeleton: forma do conteudo enquanto carrega (Pulse leve).
// .150 estado vazio desenhado: icone em vidro, 1 frase, sem frase cinza solta.
const EMPTY_ICONS = {
  elenco: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 2.9-4.5 5.5-4.5S13.7 16 14.5 19"/><circle cx="17" cy="9" r="2.6"/><path d="M15.8 14.7c2.3.2 4 1.6 4.7 4.3"/>',
  busca: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  banco: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M3.5 10h17M8 15h5"/>',
  build: '<path d="M5 20V10M12 20V4M19 20v-8"/>',
};
const emptyState = (icon, title, sub = '') =>
  `<div class="empty-state" role="status"><span class="empty-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${EMPTY_ICONS[icon] || EMPTY_ICONS.busca}</svg></span><b>${title}</b>${sub ? `<p>${sub}</p>` : ''}</div>`;
const skeletonHTML = (n = 4, label = 'Carregando…', kind = 'row') =>
  `<div class="skeleton-wrap skeleton-${kind}-wrap" role="status" aria-label="${label}">${kind==='card'
    ? '<div class="skeleton skeleton-card"><i></i><i class="short"></i></div>'.repeat(n)
    : kind==='manager' ? '<div class="skeleton skeleton-manager"><span class="sk-face"></span><i></i><i class="short"></i></div>'.repeat(n)
    : '<div class="skeleton"><span class="pulse-dot"></span><i></i><i class="short"></i></div>'.repeat(n)}</div>`;
// Trava o fundo com a ficha aberta: iOS ignora overflow:hidden no body,
// entao fixa o body na posicao atual e restaura ao fechar.
// .146 Carousel depth: carta no centro do rail cresce, bordas recuam
// (scale/opacity/rotateY via --depth; rAF, passivo, interruptivel).
function bindRailDepth(host) {
  host.querySelectorAll('.rail').forEach(rail => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const mid = rail.getBoundingClientRect().left + rail.clientWidth / 2;
      rail.querySelectorAll('.card').forEach(card => {
        if (reducedMotion()) { card.style.removeProperty('--depth'); return; }
        const r = card.getBoundingClientRect();
        const d = Math.min(1, Math.abs(r.left + r.width / 2 - mid) / (rail.clientWidth / 2));
        card.style.setProperty('--depth', (1 - d).toFixed(3));
      });
    };
    rail.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    requestAnimationFrame(update);
  });
}
// .146 Tilt: carta da ficha inclina no toque (max 7deg), volta ao soltar.
function bindCardTilt(wrap) {
  if (!wrap || reducedMotion()) return;
  const card = wrap.querySelector('.ficha-card'); if (!card) return;
  const move = e => {
    const r = wrap.getBoundingClientRect(); if (!r.width || !r.height) return;
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    card.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg');
    card.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
  };
  const reset = () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); };
  wrap.addEventListener('pointermove', move, { passive: true });
  wrap.addEventListener('pointerdown', move, { passive: true });
  wrap.addEventListener('pointerleave', reset);
  wrap.addEventListener('pointerup', reset);
  wrap.addEventListener('pointercancel', reset);
}
let lockedScrollY = null;
function lockBodyScroll() {
  if (lockedScrollY != null) return;
  lockedScrollY = window.scrollY;
  document.body.style.position = 'fixed';
  document.body.style.top = `-${lockedScrollY}px`;
  document.body.style.left = '0'; document.body.style.right = '0';
  document.body.classList.add('hero-open');
}
function unlockBodyScroll() {
  if (lockedScrollY == null) { document.body.classList.remove('hero-open'); return; }
  const y = lockedScrollY; lockedScrollY = null;
  document.body.style.position = ''; document.body.style.top = '';
  document.body.style.left = ''; document.body.style.right = '';
  document.body.classList.remove('hero-open');
  window.scrollTo(0, y);
}
let cards = [], filter = 'all', styleNames = {}, photos = {}, thresholds = [], builds = {}, tacticalRules = null, skillCounts = {}, coachMemory = {}, printMemory = [], skillCat = 'todos';
let catalogRows = null, catalogShown = 24, squadRows = [], removedPilot = [], printDraft = null, packView = null, managers = [], lineup = null, selectedSlot = null, justDragged = false, compareIds = [], settings = defaultSettings(), favorites = [], savedFormations = []; // packView: {label, rows} // catálogo pesquisável + elenco do usuário (IndexedDB)
const styleName = id => id ? (styleNames[id] || id) : 'a confirmar';
const currentManager = () => findManager(managers, settings.managerId) || managers[0] || null;
// .137: tecnico so rostinho; toque abre camada SELECIONAR TREINADOR
// (lista de cartoes, sem select/lista suspensa). Mesmo tecnico na
// ficha e no Time; applyManager e o formato salvo nao mudam.
let managerPickCb = null;
function closeManagerLayer() { const h = $('#manager-host'); if (h) h.innerHTML = ''; managerPickCb = null; }
let managersPreloaded=false;
function preloadManagerPhotos(){ if(managersPreloaded||!managers.length)return; managersPreloaded=true;
 const run=()=>managers.forEach(m=>{if(m.photo_url){const i=new Image();i.referrerPolicy='no-referrer';i.src=m.photo_url;}});
 (window.requestIdleCallback||((f)=>setTimeout(f,800)))(run); }
function openManagerLayer(onPick) { preloadManagerPhotos();
  const host = $('#manager-host'); if (!host) return;
  managerPickCb = onPick || null;
  const cur0 = currentManager();
  host.innerHTML = `<div class="manager-layer" role="dialog" aria-modal="true" aria-label="Selecionar treinador">
    <div class="manager-layer-backdrop" data-manager-close></div>
    <div class="manager-layer-sheet">
      <div class="sheet-handle" aria-hidden="true"><span></span></div>
      <h3>SELECIONAR TREINADOR</h3>
      ${cur0 ? `<p class="manager-current"><b>${esc(cur0.name)}</b> · ${esc(settings.managerStyle)} · prof. <b>${settings.managerProf}</b>${cur0.boosts ? ` · <span class="manager-boosts">${esc(cur0.boosts)}</span>` : ''}</p>` : ''}
      <div class="manager-list">${managers.length?managers.map(m => { const b = bestManagerStyle(m); const cur = settings.managerId === m.manager_id;
        return `<button type="button" class="manager-pick-card${cur ? ' active' : ''}" data-manager-pick="${esc(m.manager_id)}" aria-pressed="${cur}">
          <span class="manager-photo">${managerPhotoHTML(m)}</span>
          <span class="manager-card-main"><b>${esc(m.name)}</b><small>${esc(cur ? settings.managerStyle : (b?.name_pt || ''))} · prof. ${cur ? settings.managerProf : (b?.proficiency ?? 'a confirmar')}</small>${m.boosts ? `<small class="manager-boosts">${esc(m.boosts)}</small>` : ''}</span>
          ${cur ? '<span class="manager-check" aria-hidden="true">✓</span>' : ''}</button>`; }).join(''):skeletonHTML(4,'Carregando treinadores','manager')}</div>
      <button type="button" class="btn" data-manager-close>Fechar</button>
    </div></div>`;
  host.querySelectorAll('[data-manager-close]').forEach(el => el.addEventListener('click', closeManagerLayer));
  host.querySelectorAll('[data-manager-pick]').forEach(b => b.addEventListener('click', async () => {
    const cb = managerPickCb; closeManagerLayer();
    await applyManager(b.dataset.managerPick); if (cb) cb();
  }));
  host.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeManagerLayer(); } });
  host.querySelector('.manager-pick-card.active')?.scrollIntoView({ block: 'center' });
}
const managerPhotoHTML = m => m?.photo_url ? `<span class="mgr-initials">${esc(initials(m.name))}</span><img src="${esc(m.photo_url)}" alt="Foto de ${esc(m.name)}" loading="eager" referrerpolicy="no-referrer" data-retry="1" onerror="if(this.dataset.retry){this.dataset.retry='';this.src=this.src.split('?')[0]+'?r=1'}else{this.remove()}">` : esc(initials(m?.name || 'Técnico'));
async function applyManager(id, styleId) {
  const m = findManager(managers, id); if (!m) return null;
  const best = bestManagerStyle(m);
  const sid = styleId && managerProficiency(m, styleId) != null ? styleId : best?.styleId;
  settings.managerId = m.manager_id; settings.managerStyleId = sid;
  settings.managerStyle = styleNamePt(sid); settings.managerProf = managerProficiency(m, sid) ?? 0;
  await storage.put('settings:v1', settings); return m;
}
const versionUnknown = c => (c.unverified_fields || []).includes('card_type');

function miniHTML(c) {
  const a = c.base_attributes; if (!a) return '';
  const items = (MINI[c.position_main] || []).filter(([k]) => a[k] != null);
  if (!items.length) return '';
  return `<div class="mini">${items.map(([k,label]) => `<span>${label} <b class="t${tier(a[k])}">${a[k]}</b></span>`).join('')}</div>`;
}
function cardArt(c) {
  if (photos[c.card_id]) return `<img class="card-art" src="${esc(photos[c.card_id])}" alt="" loading="lazy">`;
  const url = artUrl(c);
  return url ? `<img class="card-art" src="${url}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
}
function placeholderHTML(c, pos, hero=false) {
  const label = versionUnknown(c) ? 'a confirmar' : (TYPE_PT[c.card_type] || c.card_type);
  // Layout em linhas separadas, sem nenhuma sobreposição:
  // linha 1 overall + posição · linha 2 selo · centro iniciais · base nome inteiro.
  return `<div class="placeholder${hero ? ' placeholder-hero' : ''}">
    <div class="ph-top"><span class="overall">${c.overall_max_confirmed ?? '—'}</span><span class="pos">${pos}</span></div>
    <span class="badge ph-badge">${esc(label)}</span>
    <span class="watermark" aria-hidden="true">${esc(initials(c.player_name))}</span>
    <span class="ph-name">${esc(c.player_name)}</span>
  </div>`;
}
function cardHTML(c, i) {
  const un = c.unverified_fields?.length;
  const hasArt = Boolean(photos[c.card_id] || artUrl(c));
  const pos = esc(POS_PT[c.position_main] || c.position_main || '');
  // Arte completa do jogo já traz overall/posição/nome: nada sobreposto sobre ela.
  // Overall evoluído do Eric vai em faixa limpa abaixo da arte.
  const artArea = hasArt
    ? `<div class="art-wrap has-art">${placeholderHTML(c, pos)}${cardArt(c)}</div>`
    : `<div class="art-wrap no-art">${placeholderHTML(c, pos)}</div>`;
  return `<button type="button" class="card compact ${frameClass(c.card_type)}" style="--i:${i}" data-card="${esc(c.card_id)}" aria-label="Abrir detalhe de ${esc(c.player_name)}">
    ${artArea}
    <div class="card-info">
      <h3 class="${c.player_name.length > 18 ? 'long-name' : ''}" title="${esc(c.player_name)}">${esc(c.player_name)}</h3>
      <p class="card-max">Máx <b>${c.overall_max_confirmed ?? '—'}</b> · ${pos}${hasArt ? '' : ' · versão a confirmar'}</p>
      ${(c.version_label || c.box_origin) && c.catalog_id ? `<p class="card-version${prettyVersion(c).length > 26 ? ' long-version' : ''}" title="${esc(prettyVersion(c))}">${esc(prettyVersion(c))}</p>` : ''}
      ${miniHTML(c)}
      ${un && !c.catalog_id ? `<p class="unverified"><span class="dot"></span>${un} a confirmar</p>` : ''}
    </div>
  </button>`;
}
const pilotByArtId = () => new Map(cards.map(c => [c.external_refs?.efhub_id, c]).filter(([k]) => k));
const visibleCards = () => visiblePilotCards(cards, removedPilot);
function catalogCard(row) { return pilotByArtId().get(row[0]) || rowToCard(row); }
function rowHTML(c, i = 0) {
  const pos = esc(POS_PT[c.position_main] || c.position_main || '');
  const url = photos[c.card_id] || artUrl(c);
  const off = c.offensive_style_id ? styleName(c.offensive_style_id) : null;
  const def = c.defensive_style_id ? styleName(c.defensive_style_id) : null;
  return `<button type="button" class="row-card" style="--i:${i}" data-card="${esc(c.card_id)}" aria-label="Abrir detalhe de ${esc(c.player_name)}">
    ${url ? `<img class="row-art" src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="row-art row-art-empty"></span>'}
    <span class="row-main"><strong>${esc(c.player_name)}</strong>
    <small>${pos} · ${esc(TYPE_PT[c.card_type] || c.card_type || '')}${c.club_or_nation ? ' · ' + esc(c.club_or_nation) : ''}</small>
    ${off ? `<small class="row-style"><span class="style-off">⚔</span> ${esc(off)}${def ? ` &nbsp;<span class="style-def">🛡</span> ${esc(def)}` : ''}</small>` : ''}</span>
    <span class="row-ovr-pill">${c.overall_max_confirmed ?? '—'} OVR</span></button>`;
}
function railHTML(title, sub, cardsHtml, extra = '') {
  return `<section class="rail-section">
    <div class="rail-head"><h2>${title}</h2>${extra}</div>
    ${sub ? `<p class="rail-sub">${sub}</p>` : ''}
    <div class="rail">${cardsHtml}</div>
  </section>`;
}
function renderDiscovery() {
  const host = $('#discovery');
  if (!catalogRows) { host.innerHTML = ''; return; }
  const mine = [...visibleCards(), ...squadRows.map(row => catalogCard(row))].sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0));
  const packs = recentPacks(catalogRows, 3, 12);
  host.innerHTML =
    `<section class="rail-section"><div class="rail-head"><h2>Maiores overalls</h2></div>
      <p class="rail-sub">Maiores overalls do catálogo — toque para abrir a ficha.</p>
      <div class="row-list">${trending(catalogRows, 16).map(row => catalogCard(row))
        .sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0))
        .slice(0, 8).map(rowHTML).join('')}</div></section>` +
    `<section class="rail-section"><div class="rail-head"><h2>Pacotes recentes</h2></div>
      <p class="rail-sub">Lotes mais recentes do índice, agrupados pela data da fonte.</p>
      ${packs.map((p, pi) => `<div class="pack-head"><h3>Lote de ${formatPackDate(p.date)}</h3><span>${p.total} cartas</span><button type="button" class="rail-link" data-pack="${pi}">Ver lote →</button></div>
        <div class="rail">${p.rows.map((row, i) => cardHTML(catalogCard(row), i)).join('')}</div>`).join('')}
    </section>`;
  host.querySelectorAll('[data-pack]').forEach(b => b.addEventListener('click', () => {
    const p = packs[Number(b.dataset.pack)];
    packView = { label: 'Lote de ' + formatPackDate(p.date), rows: p.allRows };
    catalogShown = 48; render(); window.scrollTo({ top: 0 });
  }));
  bindRailDepth(host);
}

// .156 Pacote 4: Home Prontidão 7 pilares (cara aprovada em imagem).
// Pilar sem dado = "a confirmar", fora da média; tocar mostra a origem.
const PILLAR_ACTION = {
  'formacao': ['Abrir a prancheta', 'time'], 'cartas': ['Ver meu elenco', 'elenco'],
  'upagem': ['Abrir meu elenco', 'elenco'], 'estilo-individual': ['Abrir registro de habilidades', 'ferramentas'],
  'tecnico': ['Abrir a prancheta', 'time'], 'estilo-tecnico': ['Abrir a prancheta', 'time'],
  'posicoes': ['Abrir a prancheta', 'time'],
};
const readinessDetailTried = new Set();
function renderReadiness() {
  const host = $('#readiness'); if (!host) return;
  const pool = squadCards();
  if (!pool.length) {
    host.innerHTML = `<div class="empty-state empty-elenco" role="status"><b>Elenco vazio</b>
      <p>Importe o print do seu time ou busque uma carta para ver a prontidão.</p>
      <div class="empty-actions"><label class="btn primary" for="print-import">Importar print</label>
      <button type="button" class="btn" data-empty-search>Buscar carta</button></div></div>`;
    return;
  }
  const assignment = currentAssignment();
  // .157 score estável: titular sem ficha completa (fragmento local ainda
  // não pousou) muda estilo/atributo ao carregar e o diagnóstico muda junto
  // (3 alertas -> 1 no publicado .156, score 70 -> 74 sem mexer no elenco).
  // Enquanto qualquer titular estiver incompleto, prontidão fica
  // "a confirmar" sem número; carrega uma vez e re-renderiza a Home.
  const pendingCards = assignment.slots.filter(s => s.card && needsCardDetail(s.card, DETAIL_ATTRS)
    && (s.card.catalog_id || s.card.external_refs?.efhub_id));
  const readinessPending = pendingCards.length > 0;
  if (readinessPending) {
    const toLoad = pendingCards.filter(s => !readinessDetailTried.has(s.card.card_id));
    if (toLoad.length) {
      toLoad.forEach(s => readinessDetailTried.add(s.card.card_id));
      Promise.all(toLoad.map(s => loadCardDetail(s.card))).then(() => {
        if (!$('#search').value.trim() && filter === 'all' && !packView && !host.hidden) renderReadiness();
      });
    }
  }
  const diag = squadDiagnosis(assignment, { styleId: settings.managerStyleId, managerId: settings.managerId, proficiency: settings.managerProf, thresholds, rules: tacticalRules });
  const styleAlerts = diag.alerts.filter(a => ['defensive_line','fluid_formation','attack','stamina'].includes(a.category)).length;
  const mgr = currentManager();
  const bestProf = mgr ? Math.max(...TEAM_STYLES.map(st => managerProficiency(mgr, st.id) ?? -1)) : -1;
  const slots = assignment.slots.map(s => ({ ...s, hasBuild: Boolean(s.card?._withBuild) }));
  const r = computeReadiness({ slots, pending: readinessPending,
    manager: mgr ? { proficiency: managerProficiency(mgr, settings.managerStyleId), bestProficiency: bestProf > 0 ? bestProf : null, styleName: settings.managerStyle } : null,
    styleAlerts });
  const tone = r.tone;
  const pillarHTML = p => {
    const t = readinessTone(p.value);
    return `<button type="button" class="pillar" data-pillar="${p.id}" aria-expanded="false">
      <span>${esc(p.label)}</span>
      <span class="pillar-track">${p.value == null ? '' : `<i style="transform:scaleX(${p.value/100});background:${t.color}"></i>`}</span>
      <b style="color:${t.color}">${p.value == null ? 'a confirmar' : p.value + '%'}</b></button>
      <p class="pillar-origin" hidden>${esc(p.origin)}</p>`;
  };
  const weak = r.weakest;
  const [actionLabel, actionView] = weak ? PILLAR_ACTION[weak.id] : ['Abrir a prancheta', 'time'];
  const starters = assignment.slots.filter(s => s.card);
  host.innerHTML = `
    <section class="readiness-hero" style="--tone:${tone.color}" aria-label="Prontidão do Elenco">
      <div class="readiness-eyebrow">Prontidão do Elenco</div>
      <div class="readiness-score-row"><span class="readiness-score">${r.score == null ? '—' : r.score + '%'}</span>
        <span class="readiness-badge">${esc(tone.label)}</span></div>
      <div class="readiness-bar"><i style="transform:scaleX(${(r.score ?? 0)/100})"></i></div>
      ${r.pillars.map(pillarHTML).join('')}
      ${readinessPending ? `<p class="readiness-note">Carregando as fichas dos titulares — o score entra uma vez, sobre a base completa.</p>`
        : r.knownCount < 7 ? `<p class="readiness-note">${7 - r.knownCount} pilar(es) a confirmar, fora da média. Média: ${esc(r.formula || '—')}</p>`
        : `<p class="readiness-note">Média dos 7 pilares: ${esc(r.formula)}</p>`}
    </section>
    ${weak ? `<section class="next-improvement"><div class="readiness-eyebrow">Próxima melhoria</div>
      <p>${esc(weak.label)} em ${weak.value}% — ${esc(weak.origin)}</p>
      <button type="button" class="btn primary readiness-cta" data-readiness-go="${actionView}">${esc(actionLabel)}</button></section>` : ''}
    ${starters.length ? `<div class="readiness-eyebrow starters-title">Titulares</div>
      <div class="starter-list">${starters.map(s => {
        const c = s.card, pos = esc(POS_PT[s.pos] || s.pos);
        const style = c.offensive_style_id ? styleName(c.offensive_style_id) : (c.defensive_style_id ? styleName(c.defensive_style_id) : '');
        return `<button type="button" class="starter-row" data-card="${esc(c.card_id)}" aria-label="Abrir ficha de ${esc(c.player_name)}">
          <span class="starter-avatar" aria-hidden="true">${esc(initials(c.player_name))}</span>
          <span class="starter-who"><b>${esc(c.player_name)}</b><span>${pos}${style ? ' · ' + esc(style) : ''}</span></span>
          <span class="row-ovr-pill">${c.overall_max_confirmed ?? '—'} OVR</span></button>`;
      }).join('')}</div>` : ''}`;
  host.querySelectorAll('[data-pillar]').forEach(b => b.addEventListener('click', () => {
    const origin = b.nextElementSibling;
    const open = origin.hidden;
    host.querySelectorAll('.pillar-origin').forEach(o => { o.hidden = true; });
    host.querySelectorAll('[data-pillar]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    origin.hidden = !open; b.setAttribute('aria-expanded', String(open));
  }));
  host.querySelector('[data-readiness-go]')?.addEventListener('click', e => setView(e.currentTarget.dataset.readinessGo));
}

function render() {
  const q = $('#search').value;
  const discovering = !q.trim() && filter === 'all' && !packView;
  $('#discovery').hidden = !discovering;
  const readinessHost = $('#readiness'); if (readinessHost) { readinessHost.hidden = !discovering; if (discovering) renderReadiness(); }
  if (!catalogRows) {
    $('#catalog-status').textContent = 'Carregando catálogo de cartas…';
    $('#discovery').innerHTML = skeletonHTML(4,'Carregando catálogo','card');
    $('#cards').innerHTML = visibleCards().map(cardHTML).join('');
  } else {
    if (discovering) renderDiscovery();
    // Ordena pelo overall EXIBIDO (carta piloto pode diferir 1 ponto do índice).
    const byShown = rows => rows.map(row => catalogCard(row))
      .sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0));
    const found = packView && !q.trim() && filter === 'all'
      ? { total: packView.rows.length, page: byShown(packView.rows).slice(0, catalogShown) }
      : (() => { const r = searchCatalog(catalogRows, q, { type: filter, limit: catalogRows.length });
          return { total: r.total, page: q.trim() ? r.page.slice(0, catalogShown).map(row => catalogCard(row))
            : byShown(r.page).slice(0, catalogShown) }; })();
    const { total, page } = found;
    $('#catalog-status').textContent = discovering
      ? `Catálogo completo · ${catalogRows.length.toLocaleString('pt-BR')} cartas — maiores overalls primeiro`
      : packView && !q.trim() && filter === 'all'
        ? `${packView.label} · ${total} cartas — limpe a busca ou toque em Todas para voltar`
        : `${total} carta(s) encontrada(s) — mostrando ${page.length}`;
    const asList = Boolean(q.trim());
    $('#cards').className = asList ? 'row-list search-list' : 'grid';
    $('#cards').innerHTML = page.map((c, i) => asList ? rowHTML(c, i) : cardHTML(c, i)).join('') || emptyState('busca','Nenhuma carta encontrada','Confira a grafia do nome ou limpe a busca.');
    $('#load-more').hidden = page.length >= total;
  }
  const added = squadRows.map(row => catalogCard(row));
  const favCards = favorites.map(id => findCard(id)).filter(Boolean);
  const favHost = $('#favorites');
  if (favHost) favHost.innerHTML = favCards.length
    ? `<div class="rail-head"><h2>★ Favoritas</h2><span>${favCards.length}</span></div><div class="grid">${favCards.map(cardHTML).join('')}</div>` : '';
  const squadSeen = new Set();
  $('#squad').innerHTML = [...visibleCards(), ...added]
    .filter(c => !squadSeen.has(c.card_id) && squadSeen.add(c.card_id))
    .sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0))
    .map((c, i) => `<div class="squad-cell" data-squad-cell="${esc(c.card_id)}"><span class="swipe-actions" aria-hidden="true"><button type="button" tabindex="-1" class="swipe-compare" data-swipe-compare="${esc(c.card_id)}">Comparar</button><button type="button" tabindex="-1" class="swipe-remove" data-swipe-remove="${esc(c.card_id)}">Remover</button></span>${cardHTML(c, i)}<button type="button" class="squad-remove" data-remove-squad="${esc(c.card_id)}" aria-label="Remover ${esc(c.player_name)} do elenco">✕</button></div>`).join('')
    || `<div class="empty-state empty-elenco" role="status"><span class="empty-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${EMPTY_ICONS.elenco}</svg></span><b>Elenco vazio</b><p>Importe o print do seu time ou busque uma carta no catálogo.</p><div class="empty-actions"><label class="btn primary" for="print-import">Importar print</label><button type="button" class="btn" data-empty-search>Buscar carta</button></div></div>`;
}
function attrRows(c, keys) {
  const a = c.base_attributes || {};
  const rows = keys.filter(k => a[k] != null).map(k =>
    `<div class="attr"><label>${ATTR_PT[k] || k}</label><b class="t${tier(a[k])}">${a[k]}</b><div class="bar"><i class="bg${tier(a[k])}" style="width:${Math.min(100, a[k])}%"></i></div></div>`).join('');
  return rows || '<p class="hint">Atributos a confirmar — sem fonte, sem número inventado.</p>';
}
// Ficha no padrão conhecido (mapa eFootBase 22/12, aprovado pelo Eric):
// página cheia, cabeçalho nome/estilos/overall com legenda única, abas
// Visão geral/Habilidades/Builds, atributos em 2 colunas coloridos por faixa,
// cápsulas de progressão + barra PTS fixa, ajuste tocando no atributo.
// Identidade própria (verde-gramado/giz/latão); método adotado, marca não.
const ATTR_CAT = attrCategoryMap(CATEGORIES);
function detailHTML(c) {
  const photo = photos[c.card_id];
  const pos = esc(POS_PT[c.position_main] || c.position_main || '');
  const st = fichaStatus(c);
  const art = placeholderHTML(c, pos, true) + (photo
    ? `<img class="hero-card-art" src="${esc(photo)}" alt="Foto local de ${esc(c.player_name)}">`
    : (artUrl(c)
      ? `<img class="hero-card-art" src="${artUrl(c)}" alt="Carta completa de ${esc(c.player_name)}" referrerpolicy="no-referrer" onerror="this.remove()">`
      : ''));
  const chips = [
    pos, c.club_or_nation, c.height_cm ? c.height_cm + ' cm' : null,
    c.strong_foot ? 'Pé ' + c.strong_foot : null,
    c.max_level ? 'Lv máx ' + c.max_level : null,
    versionUnknown(c) ? 'Versão a confirmar' : (TYPE_PT[c.card_type] || c.card_type)
  ].filter(Boolean);
  return `<div class="ficha-page ${frameClass(c.card_type)}" role="dialog" aria-modal="true" aria-label="Ficha de ${esc(c.player_name)}">
    <div class="sheet-handle" aria-hidden="true"><span></span></div>
    <header class="ficha-top">
      <button class="icon-btn" id="close-sheet" aria-label="Voltar">←</button>
      <div class="ficha-title"><h2>${esc(c.player_name)}</h2></div>
      <span class="ficha-ovr-badge" title="Overall máximo confirmado">OVR ${c.overall_max_confirmed ?? '—'}</span>
      <button type="button" class="manager-face" id="ficha-mgr-face" aria-label="Técnico ${esc(currentManager()?.name || '')} — toque para selecionar treinador" title="Selecionar treinador"><span class="manager-photo">${managerPhotoHTML(currentManager())}</span></button>
    </header>
    <div class="ficha-body" id="ficha-body">
      <nav class="ficha-tabs" role="tablist" aria-label="Seções da ficha">
        <button role="tab" data-ftab="geral" class="active" aria-selected="true">Visão geral</button>
        <button role="tab" data-ftab="habilidades" aria-selected="false">Habilidades</button>
        <button role="tab" data-ftab="builds" aria-selected="false">Builds</button>
      </nav>
      <section data-fpanel="geral">
        <div class="ficha-card-wrap" id="ficha-card-wrap" title="Toque para ampliar"><span class="hero-card ficha-card">${art}</span></div>
        <div class="ficha-specs">
          <p class="style-chips">
            <span class="ficha-pos">${pos}</span>
            <span class="style-off">⚔ ${esc(styleName(c.offensive_style_id))}</span>
            <span class="style-def">🛡 ${esc(styleName(c.defensive_style_id))}</span>
          </p>
          <div class="ovr-legend" title="Overall base no nível 1 e máximo confirmado">
            <span><small>Base</small><strong>${c.overall_base ?? '—'}</strong></span>
            <span class="ovr-arrow">→</span>
            <span><small>Máx · referência LABO</small><strong>${c.overall_max_confirmed ?? '—'}</strong></span><span id="game-ovr"></span>
          </div>
          <p class="ficha-status ${st.ok ? 'micro-ok' : 'micro-pending'}" title="${esc(st.detail)}">${esc(st.label)}</p>
          <div class="chip-row">${chips.map(x => `<span class="info-chip">${esc(x)}</span>`).join('')}</div>
          <div class="body-specs" aria-label="Medidas do corpo">
            <span><small>Altura</small><b>${c.height_cm?c.height_cm+' cm':'—'}</b></span>
            <span><small>Comprimento da coxa</small><b>${c.thigh_length_cm?c.thigh_length_cm+' cm':'—'}</b></span>
            <span><small>Comprimento do braço</small><b>${c.arm_length_cm?c.arm_length_cm+' cm':'—'}</b></span>
            <span><small>Ímpeto</small><b>${esc(c.fixed_booster||'—')}</b><small>${boosterGain(c)?esc(boosterGain(c).label):'efeito não somado · sem origem confirmada'}</small></span>
          </div>
        </div>
        <div id="simulator"></div>
        <div class="actions" id="squad-actions"></div>
        <div class="actions"><button class="btn" id="compare-toggle">Comparar carta</button><button class="btn" id="fav-toggle">☆ Favoritar</button></div>
        <div class="actions">
          <label class="btn" for="photo-input">${photo ? 'Trocar foto/print' : 'Adicionar foto/print'}</label>
          <input id="photo-input" type="file" accept="image/*" hidden>
          ${photo ? '<button class="btn" id="remove-photo">Remover foto</button>' : ''}
        </div>
      </section>
      <section data-fpanel="habilidades" hidden>${habilidadesHTML(c)}</section>
      <section data-fpanel="builds" hidden><div id="builds-panel"></div></section>
    </div>
    <div id="ficha-fixed"></div>
  </div>`;
}
// .129: habilidade com imagem propria (hexagono + icone da categoria,
// CSS puro, nenhuma arte externa/concorrente). Categoria fora do
// vocabulario local aparece como "a confirmar", nunca chutada.
function skillBadgeHTML(name, special = false) {
  const cat = skillCategory(name, SKILL_GROUPS);
  return `<span class="skill-chip${special ? ' special' : ''}"><span class="skill-hex" data-cat="${cat?.id || 'desconhecida'}" aria-hidden="true">${cat?.icon || '⬡'}</span><span class="skill-chip-main"><b>${special ? '★ ' : ''}${esc(name)}</b><small>${cat ? esc(cat.label) : 'categoria a confirmar'}</small></span></span>`;
}
function habilidadesHTML(c) {
  const factory = c.factory_skills?.length
    ? `<div class="skill-list">${c.factory_skills.map(s => skillBadgeHTML(s)).join('')}</div>`
    : Array.isArray(c.factory_skills) ? '<p class="hint">sem habilidades de fábrica (fonte LABO)</p>' : '<p class="hint">Habilidades de fábrica a confirmar.</p>';
  const special = c.special_skills?.length
    ? `<div class="skill-list">${c.special_skills.map(s => skillBadgeHTML(s, true)).join('')}</div>` : '';
  const SRC_PT = { print_usuario:'Print do Eric', pesquisa_comunitaria:'Pesquisa comunitária', fonte_comunitaria:'Fonte comunitária', fonte_publica:'Fonte pública', fonte_anterior_registrada:'Fonte registrada anteriormente', 'ID da carta e arte automática conferidos':'Arte da carta conferida' };
  const sources = (c.sources || []).map(s =>
    `${esc(SRC_PT[s.name] || SRC_PT[s.type] || s.name || s.type)}${s.checked_at ? ' · conferido em ' + esc(s.checked_at) : ''}`).join('<br>');
  const meta = [
    ['Ímpeto fixo', c.fixed_booster || (c.booster_code ? 'a confirmar' : c.booster_code === 0 ? 'sem ímpeto fixo' : 'a confirmar')],
    ['2º ímpeto fixo', c.second_fixed_booster || (c.booster2_code ? 'a confirmar' : c.booster2_code === 0 ? 'sem 2º fixo' : c.second_booster_slot == null ? 'a confirmar' : c.second_booster_slot ? 'tem slot' : 'sem slot')],
    ['Orçamento', c.progression_points_total != null ? c.progression_points_total + ' pontos' : 'a confirmar'],
    ['Box', c.box_origin || (c.card_type === 'standard' ? 'sem box — carta base' : 'a confirmar')],
    ...(c.version_label ? [['Versão', c.version_label]] : []),
    ...(c.release_date ? [['Lançamento', c.release_date]] : [])
  ];
  return `
    ${c.overall_note ? `<p class="sub">${esc(c.overall_note)}</p>` : ''}
    <div class="meta-grid">${meta.map(([k,v]) => `<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div>
    ${special ? `<h4>Especiais · ${c.special_skills.length}</h4>${special}` : ''}
    <h4>De fábrica · ${c.factory_skills?.length || 0}</h4>${factory}
    <h4>Slots ensinados (5)</h4>
    <div class="slots">${[1,2,3,4,5].map(n => `<div class="slot-empty"><span class="skill-hex" data-cat="desconhecida" aria-hidden="true">⬡</span>slot ${n}<br>livre</div>`).join('')}</div>
    ${c.unverified_fields?.length ? `<h4>A confirmar</h4><p class="unverified"><span class="dot"></span>${esc(c.unverified_fields.join(', '))}</p>` : ''}
    <h4>Fontes</h4><p class="sources">${sources || '—'}</p>`;
}
async function compressPhoto(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
function findCard(cardId) {
  const pilot = cards.find(x => x.card_id === cardId); if (pilot) return pilot;
  if (cardId.startsWith('cat_')) {
    const id = cardId.slice(4);
    const full = pilotByArtId().get(id); if (full) return full;
    const row = (catalogRows || []).find(r => r[0] === id) || squadRows.find(r => r[0] === id);
    if (row) { const c = rowToCard(row); if (detailCache[id]) applyDetail(c, detailCache[id]); return c; }
  }
  return null;
}

// Ficha completa sob demanda: fragmentos locais data/cards/{id%64}.json
// gerados dos fragmentos públicos da LABO (fatos de jogo, fonte atribuída).
const shardCache = {}, detailCache = {}, detailTried = new Set();
let nationsMap = null, nationsCards = null;
function applyDetail(c, d) {
  const [attrs, levelCap, height, styleOff, styleDef, skills, pack, slot1, slot2] = d;
  c.base_attributes = Object.fromEntries(DETAIL_ATTRS.map((k, i) => [k, attrs[i]]));
  c.max_level = levelCap;
  c.progression_points_total = Math.max(0, (levelCap - 1) * 2);
  c.height_cm = height;
  c.offensive_style_id = styleOff; c.defensive_style_id = styleDef;
  c.factory_skills = skills;
  if (pack && pack !== '[[NOT USE]]') c.box_origin = pack;
  if (!c.club_or_nation) c.club_or_nation = deriveClubNationPack(pack) || deriveClubNationSlug(c.slug, pack, c.player_name) || nationFor(nationsMap, c.player_name, height) || nationForCard(nationsCards, c.catalog_id || c.external_refs?.efhub_id);
  if (pack === '[[NOT USE]]') c.box_origin = 'registro sem uso na base — não é carta lançada';
  c.second_booster_slot = slot2 ? true : c.second_booster_slot;
  c.booster2_code = slot2 || 0;
  c.second_fixed_booster = slot2 ? decodeBooster(slot2) : null;
  c.booster_code = slot1 || 0;
  if (!c.fixed_booster) c.fixed_booster = decodeBooster(slot1);
  c.unverified_fields = (c.unverified_fields || []).filter(f =>
    !['base_attributes','progression_points_total','max_level'].includes(f) && !(f === 'fixed_booster' && c.fixed_booster) && !(f === 'club_or_nation' && c.club_or_nation));
  return c;
}
async function loadCardDetail(c) {
  const id = c.catalog_id || c.external_refs?.efhub_id;
  if (!id || !needsCardDetail(c, DETAIL_ATTRS)) return c;
  if (detailCache[id]) return applyDetail(c, detailCache[id]);
  const shard = Number(BigInt(id) % 64n);
  if (!shardCache[shard]) {
    try { shardCache[shard] = (await (await fetch(`data/cards/${shard}.json`)).json()).cards; }
    catch { delete shardCache[shard]; return c; }
  }
  if (!nationsMap) { try { const nj = await (await fetch('data/meta/nations.json')).json(); nationsMap = nj.players; nationsCards = nj.cards || {}; } catch { nationsMap = {}; nationsCards = {}; } }
  const d = shardCache[shard][id];
  if (!d) return c;
  detailCache[id] = d;
  applyDetail(c, d);
  c.sources = [...(c.sources || []), { type:'fonte_publica', name:'eFootball LABO (ficha da carta)',
    url:'https://ef-labo.com/', checked_at:'2026-12-22',
    note:'Atributos base, estilos, habilidades, nível máximo e orçamento derivado (nível-1)×2.' }];
  return c;
}

let pendingAlloc = null; // build vinda de link compartilhado (?card=..&CHU=..)
function openDetail(cardId) {
  const c = findCard(cardId); if (!c) return;
  const detailId = c.catalog_id || c.external_refs?.efhub_id;
  if (needsCardDetail(c, DETAIL_ATTRS) && detailId && detailCache[detailId]) applyDetail(c, detailCache[detailId]);
  else if (needsCardDetail(c, DETAIL_ATTRS) && detailId && !detailTried.has(cardId)) {
    detailTried.add(cardId);
    loadCardDetail(c).then(cc => { if (needsCardDetail(cc, DETAIL_ATTRS)) detailTried.delete(cardId); if ($('#sheet-host').innerHTML) openDetail(cardId); });
  }
  const host = $('#sheet-host');
  host.innerHTML = detailHTML(c);
  syncSpeedDial();
  if (needsCardDetail(c, DETAIL_ATTRS) && detailId && !detailCache[detailId]) {
    const panel = host.querySelector('[data-fpanel="geral"]');
    if (panel) panel.insertAdjacentHTML('afterbegin', skeletonHTML(3,'Carregando ficha','card'));
  }
  lockBodyScroll();
  const closeAll = () => { host.innerHTML = ''; syncSpeedDial(); unlockBodyScroll(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') closeAll(); };
  document.addEventListener('keydown', onKey);
  $('#close-sheet').addEventListener('click', closeAll);
  document.querySelectorAll('[data-ftab]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('[data-ftab]').forEach(x => {
      x.classList.toggle('active', x === b);
      x.setAttribute('aria-selected', String(x === b));
    });
    document.querySelectorAll('[data-fpanel]').forEach(p => { p.hidden = p.dataset.fpanel !== b.dataset.ftab; });
    $('#ficha-fixed').style.display = b.dataset.ftab === 'geral' ? '' : 'none';
    $('#ficha-body').scrollTop = 0;
    syncFichaClearance();
    const cc = $('#cat-close'); if (cc && b.dataset.ftab !== 'geral') cc.click();
  }));
  $('#photo-input').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    const dataUrl = await compressPhoto(file);
    await storage.put('photo:' + c.card_id, dataUrl);
    photos[c.card_id] = dataUrl; render(); openDetail(c.card_id);
  });
  renderSimulator(c);
  $('#ficha-mgr-face')?.addEventListener('click', () => openManagerLayer(() => openDetail(c.card_id)));
  storage.get('gameovr:' + c.card_id).then(v => { const el = $('#game-ovr'); if (el && v?.value) el.innerHTML = `<small>No seu jogo</small><strong>${Number(v.value)}</strong>`; }).catch(() => {});
  const sa = $('#squad-actions');
  const artIdC = c.external_refs?.efhub_id;
  if (artIdC) {
    const row = (catalogRows || []).find(r => r[0] === artIdC) || squadRows.find(r => r[0] === artIdC);
    const isPilot = cards.some(x => x.card_id === c.card_id);
    if (isPilot && !removedPilot.includes(c.card_id)) {
      sa.innerHTML = '<button class="btn danger" id="squad-toggle">Remover do meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => { await removeFromElenco(c); closeAll(); });
    } else if (isPilot && removedPilot.includes(c.card_id)) {
      sa.innerHTML = '<button class="btn" id="squad-toggle">Adicionar ao meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => {
        removedPilot = removedPilot.filter(id => id !== c.card_id);
        await storage.put('squad:removed', removedPilot);
        render(); renderLineup(); openDetail(c.card_id);
      });
    } else if (row && !isPilot) {
      const mine = inSquad(squadRows, artIdC);
      sa.innerHTML = mine
        ? '<button class="btn danger" id="squad-toggle">Remover do meu elenco</button>'
        : '<button class="btn" id="squad-toggle">Adicionar ao meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => {
        squadRows = mine ? removeFromSquad(squadRows, artIdC) : addToSquad(squadRows, row);
        await storage.put('squad:added', squadRows);
        render(); openDetail(c.card_id);
      });
    }
  }
  const cmpBtn = $('#compare-toggle');
  const syncCmp = () => { cmpBtn.textContent = compareIds.includes(c.card_id)
    ? 'Na comparação ✓ (toque para tirar)' : 'Comparar carta'; };
  syncCmp();
  cmpBtn.addEventListener('click', () => { toggleCompare(c.card_id); syncCmp(); });
  const favBtn = $('#fav-toggle');
  const syncFav = () => { favBtn.textContent = favorites.includes(c.card_id) ? '★ Favorita' : '☆ Favoritar'; };
  syncFav();
  favBtn.addEventListener('click', async () => {
    favorites = favorites.includes(c.card_id) ? favorites.filter(id => id !== c.card_id) : [...favorites, c.card_id];
    await storage.put('favorites:v1', favorites); syncFav(); render();
  });
  const rm = $('#remove-photo');
  if (rm) rm.addEventListener('click', async () => {
    await storage.remove('photo:' + c.card_id);
    delete photos[c.card_id]; render(); openDetail(c.card_id);
  });
  $('#close-sheet').focus();
}

const boosterById = id => BASIC_BOOSTERS.find(b => b.id === id) || null;
// .129 (prints Eric): respiro do fim da ficha = altura REAL da barra
// suspensa (capsulas+PTS+Salvar, que quebra em 2 linhas na fonte
// grande) + folga. Antes era 220/330px fixo e os ultimos atributos
// ficavam atras da barra, sem rolagem que alcancasse.
function syncFichaClearance() {
  const fb = $('#ficha-body'), fixed = $('#ficha-fixed');
  if (!fb) return;
  const apply = () => {
    const visible = fixed && fixed.style.display !== 'none' && fixed.innerHTML.trim();
    const clear = fichaClearance(visible ? fixed.offsetHeight : 0);
    fb.style.paddingBottom = clear + 'px';
    fb.style.scrollPaddingBottom = clear + 'px';
  };
  apply();
  requestAnimationFrame(apply);
}
window.addEventListener('resize', () => syncFichaClearance());

// ---- Ficha ajustável no padrão conhecido ----
function renderSimulator(c) {
  const host = $('#simulator'), fixed = $('#ficha-fixed'), buildsPanel = $('#builds-panel');
  if (!host) return;
  if (c.progression_points_total == null || !c.base_attributes) {
    host.innerHTML = `<h4>Atributos</h4><p class="hint">Ficha bloqueada: ${c.progression_points_total == null ? 'orçamento de pontos' : 'atributos base'} a confirmar nesta carta. Sem fonte, sem número inventado.</p>`;
    fixed.innerHTML = '';
    buildsPanel.innerHTML = '<p class="hint">Builds indisponíveis até os dados desta carta serem confirmados.</p>';
    return;
  }
  if (builds[c.card_id] && !builds[c.card_id].list)
    builds[c.card_id] = { list: [{ name: 'Minha build', ...builds[c.card_id] }] };
  const saved = builds[c.card_id]?.list?.[0] || {};
  // N5 (.136): proficiencia sempre derivada do tecnico+estilo ATUAIS;
  // a guardada na build (formato antigo) e ignorada na leitura.
  const state = { alloc: { ...(pendingAlloc || saved.alloc || {}) }, managerId: settings.managerId, proficiency: managerProficiency(currentManager(), settings.managerStyleId) ?? settings.managerProf ?? 0, secondBoosterAttr: saved.secondBoosterAttr || '', secondBoosterId: saved.secondBoosterId || '' };
  pendingAlloc = null;
  let openCat = null, msg = '', impetoOpen = false, impetoQuery = '';
  const fixedSecond = (c.booster_effects || []).some(b => b.slot === 2 && b.fixed);
  const draw = () => {
    const spent = allocationCost(state.alloc);
    const remaining = c.progression_points_total - spent;
    const eff = effectiveAttributes(c, state.alloc, { proficiency: state.proficiency, thresholds, secondBoosterAttr: state.secondBoosterId ? null : (state.secondBoosterAttr || null), secondBoosterAttrs: boosterById(state.secondBoosterId)?.attrs || [] });
    const ovr = estimateOverall(c, spent), lvl = estimateLevel(c, spent);
    const posCoach = esc(POS_PT[c.position_main] || c.position_main || '');
    const oneAway = Object.entries(eff).filter(([, e]) => e.oneAway);
    host.innerHTML = `
      <div class="booster-grid">
        <span class="impeto-chip">⬡ <b>${esc(c.fixed_booster ? c.fixed_booster.toUpperCase() + (boosterGain(c) ? ' · ' + boosterGain(c).label : '') : (c.booster_code ? 'ÍMPETO A CONFIRMAR' : 'SEM ÍMPETO FIXO'))}</b></span>
        ${c.second_booster_slot && !fixedSecond ? `<button type="button" class="impeto-chip impeto-select" id="sim-booster2-btn">⬡ <b>${state.secondBoosterId ? esc(boosterById(state.secondBoosterId).name.toUpperCase()) + ' +1' : 'SELECIONAR ÍMPETO'}</b></button>` : ''}
      </div>
      ${c.fixed_booster && !boosterGain(c) ? '<p class="hint" title="Definição a confirmar">efeito não somado ⓘ</p>' : ''}
      ${impetoOpen ? `<div class="impeto-sheet" role="dialog" aria-label="Selecionar ímpeto">
        <div class="sheet-handle" aria-hidden="true"><span></span></div>
        <h3>SELECIONAR ÍMPETO</h3>
        <input id="impeto-search" type="search" placeholder="Pesquisar" value="${esc(impetoQuery)}" aria-label="Pesquisar ímpeto">
        <div class="impeto-list">
          <button type="button" class="impeto-card${!state.secondBoosterId ? ' active' : ''}" data-impeto=""><span class="impeto-hex">⬡</span><span><b>NENHUM</b><small>Sem 2º ímpeto</small></span></button>
          ${BASIC_BOOSTERS.filter(b => norm(b.name).includes(norm(impetoQuery))).map(b => `<button type="button" class="impeto-card${state.secondBoosterId === b.id ? ' active' : ''}" data-impeto="${b.id}">
            <span class="impeto-hex">⬡</span><span class="impeto-info"><b>${esc(b.name.toUpperCase())} +1</b>
            <span class="impeto-attrs">${b.attrs.map(a => `<small>${esc(ATTR_PT[a] || a)} +1</small>`).join('')}</span></span></button>`).join('')}
        </div>
        <button type="button" class="btn" id="impeto-close">Fechar</button>
      </div>` : ''}
      ${c.booster_code && !c.fixed_booster ? '<p class="unverified" title="Efeito em decodificação, não somado"><span class="dot"></span>ímpeto a confirmar ⓘ</p>' : ''}
      <details class="coach-ficha" aria-label="Coach">
        <summary><span class="coach-line"><b>O que fazer com ele</b> · ${posCoach} · Overall estimado* <b>${ovr ?? '—'}</b></span><span class="coach-ver">Ver</span></summary>
        <ul>
          <li><b>${posCoach}</b> · ${esc(styleName(c.offensive_style_id))} · Overall estimado* <b>${ovr ?? '—'}</b> · Lv ${lvl ?? '—'}${c.max_level ? '/' + c.max_level : ''} <span class="coach-src">*proporcional, não oficial</span></li>
          ${remaining > 0 ? `<li>Faltam <b>${remaining} PTS</b> de ${c.progression_points_total}</li>` : `<li>Build fechada: <b>${spent}/${c.progression_points_total} PTS</b></li>`}
          ${oneAway.length ? `<li>A 1 ponto do +3: ${oneAway.slice(0,3).map(([k,e]) => `<b>${esc(ATTR_PT[k] || k)} ${e.effective - e.manager}→${e.effective - e.manager + 1}</b>`).join(' · ')}${oneAway.length > 3 ? ` +${oneAway.length - 3}` : ''} <span class="coach-src">estimativa comunidade · prof. ${state.proficiency}</span></li>` : ''}
          ${c.second_booster_slot && !fixedSecond && !state.secondBoosterId ? '<li>2º ímpeto livre: <b>+1 em 4 atributos</b> ao selecionar</li>' : ''}
        </ul>
      </details>
      <div class="prog-capsules" role="group" aria-label="Categorias de progressão">
        ${CATEGORIES.filter(x => x.id !== 'goalkeeping' || c.position_main === 'GK').map(x => `<button type="button" class="capsule${openCat === x.id ? ' active' : ''}" data-cat="${x.id}" aria-label="${x.name_pt}: ${state.alloc[x.id] || 0} níveis">
          <small>${CAT_SHORT[x.id]}</small><strong>${state.alloc[x.id] || 0}</strong></button>`).join('')}
      </div>
      <div class="attr-grid">
      ${GROUPS.filter(([g]) => g !== 'Goleiro' || c.position_main === 'GK').map(([g, keys]) => `<div class="attr-group"><h4>${g}</h4>${keys.filter(k => eff[k]).map(k => {
        const e = eff[k], t = tier(e.effective);
        return `<button type="button" class="attr-line" data-attr="${k}" aria-label="Ajustar ${ATTR_PT[k] || k}">
          <span class="attr-name t${t}">${ATTR_PT[k] || k}</span>
          <span class="attr-val-wrap">${e.sweetSpot ? '<span class="attr-dot sweet" title="Bônus +3 do técnico ativo">●</span>' : e.oneAway ? '<span class="attr-dot oneaway" title="A 1 ponto do bônus +3">○</span>' : ''}<b class="attr-val bg${t}">${e.effective}</b></span></button>`;
      }).join('')}</div>`).join('')}
      </div>
      <details class="check-panel"><summary>Bateu com o jogo?</summary>
        <div class="check-row">
          <label>Overall<input id="check-ovr" type="number" inputmode="numeric" min="40" max="120"></label>
          <label>Finalização<input id="check-fin" type="number" inputmode="numeric" min="40" max="110"></label>
          <label>Velocidade<input id="check-spd" type="number" inputmode="numeric" min="40" max="110"></label>
          <button class="btn primary" id="check-run" type="button">Conferir</button>
        </div><div class="check-row">
          <label>Overall base Lv1<input id="check-base" type="number" inputmode="numeric"></label>
          <label>Pé forte<select id="check-foot"><option value="">a confirmar</option><option>D</option><option>E</option></select></label>
          <label>Pior pé precisão 1-4<input id="check-wfa" type="number" min="1" max="4"></label>
          <label>Pior pé frequência 1-4<input id="check-wfu" type="number" min="1" max="4"></label>
          <label>Forma<input id="check-form" type="text" placeholder="a confirmar"></label>
          <label>Lesão<input id="check-injury" type="text" placeholder="a confirmar"></label>
          <label>Peso kg<input id="check-weight" type="number" inputmode="numeric"></label>
          <label>Idade<input id="check-age" type="number" inputmode="numeric"></label>
        </div><p class="check-result" id="check-result" role="status"></p></details>`;
    const cat = CATEGORIES.find(x => x.id === openCat);
    fixed.innerHTML = `
      ${cat ? `<div class="cat-pop" role="group" aria-label="Ajustar ${cat.name_pt}">
        <div class="cat-pop-info"><strong>${cat.name_pt}</strong><small>${cat.attrs.map(a => `${ATTR_PT[a] || a} ${eff[a]?.effective ?? '—'}`).join(' · ')}</small></div>
        <div class="stepper">
          <button data-dec="${cat.id}" ${(state.alloc[cat.id] || 0) === 0 ? 'disabled' : ''} aria-label="Diminuir ${cat.name_pt}">−</button>
          <b>${state.alloc[cat.id] || 0}</b>
          <button data-inc="${cat.id}" ${((state.alloc[cat.id] || 0) >= CATEGORY_MAX || levelCost((state.alloc[cat.id] || 0) + 1) > remaining) ? 'disabled' : ''} aria-label="Aumentar ${cat.name_pt}">+</button>
        </div>
        <button class="icon-btn" id="cat-close" aria-label="Fechar ajuste">✕</button>
      </div>` : ''}
      <div class="pts-bar">
        <span class="pts-count" title="Overall estimado ${ovr ?? '—'}">PTS <b class="${remaining < 0 ? 't60' : ''}">${spent}/${c.progression_points_total}</b></span>
        <button class="btn" id="sim-suggest" title="Sugestão por regra, não é a melhor build do jogo" aria-label="Sugerir build">Sugerir</button>
        <button class="btn pts-reset" id="sim-reset" aria-label="Zerar ficha">↺</button>
        <button class="btn primary tactile" id="sim-save" aria-label="Salvar ficha">Salvar</button>
      </div>
      ${msg ? `<p class="pts-msg">${esc(msg)}</p>` : ''}`;
    syncFichaClearance();
    const savedList = builds[c.card_id]?.list || [];
    buildsPanel.innerHTML = `
      <h4>Minhas builds (${savedList.length})</h4>
      <div class="actions">
        <input id="build-name" type="text" placeholder="Nome da build — ex.: Contra-ataque" maxlength="40" aria-label="Nome da build">
        <button class="btn primary" id="build-save-new">Salvar como nova</button>
      </div>
      ${savedList.length ? savedList.map((b, bi) => `<div class="build-card">
          <p><b>${esc(b.name || 'Build ' + (bi + 1))}</b> · salva neste aparelho${b.saved_at ? ' em ' + esc(b.saved_at.slice(0,10)) : ''}</p>
          <div class="chip-row">${CATEGORIES.map(x => `<span class="info-chip">${CAT_SHORT[x.id]} ${b.alloc?.[x.id] || 0}</span>`).join('')}</div>
          <div class="actions">
            <button class="btn primary" data-build-apply="${bi}">Aplicar</button>
            <button class="btn danger" data-build-del="${bi}">Excluir</button>
          </div>
        </div>`).join('')
      : emptyState('build','Nenhuma build salva','Ajuste a ficha e salve para comparar depois.')}
      <h4>Compartilhar</h4>
      <div class="actions">
        <button class="btn" id="build-share">Copiar link da build</button>
        <button class="btn" id="sim-export">Exportar backup</button>
        <label class="btn" for="sim-import">Importar backup</label>
        <input id="sim-import" type="file" accept="application/json" hidden>
      </div>
      <p class="hint" id="build-msg" style="font-size:12.5px"></p>
      <h4>Builds de referência</h4>
      <p class="hint" title="Só com fonte citada e função no time">Nenhuma build de referência ⓘ</p>`;
    host.querySelectorAll('[data-attr]').forEach(b => b.addEventListener('click', () => {
      openCat = ATTR_CAT[b.dataset.attr]; draw();
    }));
    host.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
      openCat = openCat === b.dataset.cat ? null : b.dataset.cat; draw();
    }));
    fixed.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => { state.alloc[b.dataset.inc] = (state.alloc[b.dataset.inc] || 0) + 1; msg = ''; draw(); }));
    fixed.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => { state.alloc[b.dataset.dec] = Math.max(0, (state.alloc[b.dataset.dec] || 0) - 1); msg = ''; draw(); }));
    const cc = $('#cat-close'); if (cc) cc.addEventListener('click', () => { openCat = null; draw(); });
    const b2 = $('#sim-booster2-btn'); if (b2) b2.addEventListener('click', () => { impetoOpen = true; draw(); $('#impeto-search')?.focus(); });
    const ic = $('#impeto-close'); if (ic) ic.addEventListener('click', () => { impetoOpen = false; draw(); });
    const is = $('#impeto-search'); if (is) is.addEventListener('input', () => { impetoQuery = is.value; const pos = is.selectionStart; draw(); const el = $('#impeto-search'); el.focus(); el.setSelectionRange(pos, pos); });
    host.querySelectorAll('[data-impeto]').forEach(b => b.addEventListener('click', () => { state.secondBoosterId = b.dataset.impeto; state.secondBoosterAttr = ''; impetoOpen = false; draw(); }));
    const persistBuilds = async () => storage.put('build:' + c.card_id, builds[c.card_id]);
    $('#sim-save').addEventListener('click', async () => {
      if (!builds[c.card_id]) builds[c.card_id] = { list: [] };
      const first = { name: builds[c.card_id].list[0]?.name || 'Minha build',
        ...state, saved_at: new Date().toISOString() };
      builds[c.card_id].list[0] = first;
      await persistBuilds();
      msg = 'Ficha salva neste aparelho ✓'; draw();
      const sv = $('#sim-save');
      if (sv) { sv.classList.add('morphing', 'done');
        sv.innerHTML = '<svg class="check-draw" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg> Salvo'; }
      showToast('Ficha salva neste aparelho');
    });
    const saveNew = $('#build-save-new');
    if (saveNew) saveNew.addEventListener('click', guardOnce(async () => {
      if (!builds[c.card_id]) builds[c.card_id] = { list: [] };
      const name = $('#build-name').value.trim() || 'Build ' + (builds[c.card_id].list.length + 1);
      builds[c.card_id].list.push({ name, ...state, saved_at: new Date().toISOString() });
      await persistBuilds();
      msg = `Build “${name}” salva ✓`; draw(); showToast(`Build “${name}” salva`);
    }));
    buildsPanel.querySelectorAll('[data-build-apply]').forEach(b => b.addEventListener('click', () => {
      const chosen = builds[c.card_id].list[Number(b.dataset.buildApply)];
      state.alloc = { ...(chosen?.alloc || {}) };
      document.querySelector('[data-ftab="geral"]').click();
      msg = `Build “${chosen?.name || ''}” aplicada ✓`; draw();
    }));
    buildsPanel.querySelectorAll('[data-build-del]').forEach(b => b.addEventListener('click', async () => {
      if (!armConfirm(b)) return;
      builds[c.card_id].list.splice(Number(b.dataset.buildDel), 1);
      await persistBuilds(); draw();
    }));
    const cw=$('#ficha-card-wrap'); if(cw) cw.addEventListener('click',()=>cw.classList.toggle('zoom')); bindCardTilt(cw);
    $('#sim-reset').addEventListener('click', () => { state.alloc = {}; msg = ''; draw(); });
    const sug = $('#sim-suggest');
    if (sug) sug.addEventListener('click', () => { state.alloc = suggestBuild(c); msg = 'Sugestão por regra aplicada ⓘ'; draw(); });
    storage.get('check:' + c.card_id).then(savedCheck => { if (!savedCheck) return;
      const set=(id,v)=>{const el=$(id); if(el&&v!=null) el.value=v;};
      set('#check-base',savedCheck.overallBase); set('#check-foot',savedCheck.strongFoot);
      set('#check-wfa',savedCheck.weakFootAccuracy); set('#check-wfu',savedCheck.weakFootUsage);
      set('#check-form',savedCheck.form); set('#check-injury',savedCheck.injuryResistance);
      set('#check-weight',savedCheck.weightKg); set('#check-age',savedCheck.age); }).catch(()=>{});
    const checkBtn = $('#check-run');
    if (checkBtn) checkBtn.addEventListener('click', async () => {
      const eff2 = effectiveAttributes(c, state.alloc, { proficiency: state.proficiency, thresholds, secondBoosterAttr: state.secondBoosterId ? null : (state.secondBoosterAttr || null), secondBoosterAttrs: boosterById(state.secondBoosterId)?.attrs || [] });
      const pairs = [['Overall', Number($('#check-ovr').value), estimateOverall(c, allocationCost(state.alloc))],
        ['Finalização', Number($('#check-fin').value), eff2.finishing?.effective],
        ['Velocidade', Number($('#check-spd').value), eff2.speed?.effective]].filter(([, v]) => v > 0);
      const out = $('#check-result');
      if (!pairs.length) { out.textContent = 'Digite pelo menos um valor do jogo.'; return; }
      const diffs = pairs.filter(([, v, mine]) => mine == null || v !== mine);
      out.textContent = diffs.length
        ? 'Divergência: ' + diffs.map(([n, v, mine]) => `${n} jogo ${v} × app ${mine ?? '—'}`).join(' · ') + '. Ímpeto/técnico podem explicar — sem número inventado.'
        : 'Bateu ✓ Carta conferida neste aparelho.';
      try { await storage.put('check:' + c.card_id, { at: new Date().toISOString(), pairs, ok: !diffs.length,
          source:'informado_pelo_usuario', overallBase:Number($('#check-base')?.value)||null,
          strongFoot:$('#check-foot')?.value||null, weakFootAccuracy:Number($('#check-wfa')?.value)||null,
          weakFootUsage:Number($('#check-wfu')?.value)||null, form:$('#check-form')?.value||null,
          injuryResistance:$('#check-injury')?.value||null, weightKg:Number($('#check-weight')?.value)||null,
          age:Number($('#check-age')?.value)||null });
        const ov = Number($('#check-ovr').value);
        if (ov > 0) { await storage.put('gameovr:' + c.card_id, { value: ov, managerStyle: settings.managerStyle, proficiency: state.proficiency, at: new Date().toISOString() });
          const el = $('#game-ovr'); if (el) el.innerHTML = `<small>No seu jogo</small><strong>${ov}</strong>`; } } catch {}
    });
    $('#build-share').addEventListener('click', async () => {
      const params = new URLSearchParams({ card: c.card_id });
      for (const x of CATEGORIES) if (state.alloc[x.id]) params.set(CAT_SHORT[x.id], state.alloc[x.id]);
      const url = location.origin + location.pathname + '?' + params.toString();
      try { await navigator.clipboard.writeText(url); $('#build-msg').textContent = 'Link copiado ✓'; }
      catch { $('#build-msg').textContent = url; }
    });
    $('#sim-export').addEventListener('click', async () => {
      const all = await storage.exportAll();
      const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'efootball-coach-backup.json'; a.click(); URL.revokeObjectURL(a.href);
    });
    $('#sim-import').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        const res = await storage.importAll(obj);
        for (const [k, v] of res.entries) {
          if (k.startsWith('photo:')) photos[k.slice(6)] = v;
          if (k.startsWith('build:')) builds[k.slice(6)] = sanitizeBuilds(v);
        }
        render(); openDetail(c.card_id);
      } catch { $('#build-msg').textContent = 'Arquivo inválido — nada foi importado.'; }
    });
  };
  draw();
}



// ---- Comparar cartas (fila Gemini 22/12): até 4, só dado confirmado ----
function toggleCompare(cardId) {
  compareIds = compareIds.includes(cardId)
    ? compareIds.filter(id => id !== cardId)
    : [...compareIds.slice(-3), cardId];
  renderCompareTray();
}
function renderCompareTray() {
  const host = $('#compare-host'); if (!host) return;
  const fichaBtn = $('#compare-toggle');
  if (fichaBtn && !compareIds.length) fichaBtn.textContent = 'Comparar carta';
  if (!compareIds.length) { host.innerHTML = ''; return; }
  const names = compareIds.map(id => findCard(id)?.player_name || id);
  host.innerHTML = `<div class="compare-tray" role="region" aria-label="Comparação">
    <span>${names.map(esc).join(' × ')}</span>
    <button class="btn primary" id="compare-open" ${compareIds.length < 2 ? 'disabled' : ''}>Comparar</button>
    <button class="btn" id="compare-clear">Limpar</button>
  </div>`;
  $('#compare-clear').addEventListener('click', () => { compareIds = []; renderCompareTray(); });
  const open = $('#compare-open');
  if (open) open.addEventListener('click', openCompare);
}
let compareDiff = true;
async function openCompare() {
  const list = compareIds.map(findCard).filter(Boolean);
  await Promise.all(list.map(c => loadCardDetail(c)));
  if (list.length < 2) return;
  const host = $('#compare-host');
  const allKeys = [...new Set(list.flatMap(c => Object.keys(c.base_attributes || {})))];
  const differs = k => { const vs = list.map(c => c.base_attributes?.[k]); return vs.some(v => v == null) || new Set(vs).size > 1; };
  const keys = compareDiff ? allKeys.filter(differs) : allKeys;
  const cell = (c, k, i) => {
    const v = c.base_attributes?.[k];
    if (v == null) return '<td class="cmp-na">a confirmar</td>';
    const best = Math.max(...list.map(x => x.base_attributes?.[k] ?? -1));
    const base = list[0].base_attributes?.[k];
    const delta = compareDiff && i > 0 && base != null && v !== base
      ? ` <small class="cmp-delta ${v > base ? 'up' : 'down'}">${v > base ? '+' : ''}${v - base}</small>` : '';
    return `<td class="${v === best ? 'cmp-best' : ''}"><b class="attr-val bg${tier(v)}">${v}</b>${delta}</td>`;
  };
  host.innerHTML = `<div class="compare-page" role="dialog" aria-modal="true" aria-label="Comparação de cartas">
    <header class="ficha-top">
      <button class="icon-btn" id="compare-close" aria-label="Voltar">←</button>
      <div class="ficha-title"><h2>Comparar cartas</h2>
      <p class="hint">Atributos base confirmados; maior valor de cada linha destacado.${compareDiff ? ' Diferença vs. 1ª carta ao lado do número.' : ''}</p></div>
      <button class="btn" id="compare-mode">${compareDiff ? 'Ver tudo' : 'Só diferenças'}</button>
    </header>
    <div class="compare-scroll"><table class="compare-table">
      <thead><tr><th></th>${list.map(c => `<th>${esc(c.player_name)}<small>${esc(POS_PT[c.position_main] || c.position_main || '')} · Máx ${c.overall_max_confirmed ?? '—'}</small>
        <small>${esc(styleName(c.offensive_style_id))}</small></th>`).join('')}</tr></thead>
      <tbody>${keys.map(k => `<tr><th>${esc(ATTR_PT[k] || k)}</th>${list.map((c, i) => cell(c, k, i)).join('')}</tr>`).join('')
        || '<tr><td colspan="5">Sem atributos confirmados para comparar — sem fonte, sem número inventado.</td></tr>'}</tbody>
    </table></div>
  </div>`;
  lockBodyScroll();
  $('#compare-mode').addEventListener('click', () => { compareDiff = !compareDiff; openCompare(); });
  $('#compare-close').addEventListener('click', () => {
    unlockBodyScroll(); renderCompareTray();
  });
}

// ---- Frente 4: escalação + coach explicável ----
const withBuild = c => { const b = builds[c.card_id]?.list?.[0] || builds[c.card_id];
  if (!hasRealBuild(b?.alloc, allocationCost) || !c.base_attributes) return c; // .151 build vazia = sem build
  const eff = effectiveAttributes(c, b.alloc, { proficiency: 0, thresholds });
  return { ...c, base_attributes: Object.fromEntries(Object.entries(eff).map(([k,v]) => [k, v.effective])), _withBuild: true }; };
const squadCards = () => {
  const seen = new Set();
  return [...visibleCards().map(withBuild), ...squadRows.map(row => { const c = catalogCard(row); const id = c.catalog_id; if (id && detailCache[id] && needsCardDetail(c, DETAIL_ATTRS)) applyDetail(c, detailCache[id]); return withBuild(c); })]
    .filter(c => !seen.has(c.card_id) && seen.add(c.card_id));
};
function lineupFromAssignment(a) {
  return { formation: a.formation,
    slots: a.slots.map(s => ({ pos: s.pos, x: s.x, y: s.y, cardId: s.card?.card_id || null })),
    prev: null };
}
function currentAssignment() {
  const pool = squadCards();
  lineup = normalizeLineup(lineup, FORMATIONS);
  if (!lineup) lineup = lineupFromAssignment(evaluateFormations(pool)[0].assignment);
  const byId = new Map(pool.map(c => [c.card_id, c]));
  const slots = lineup.slots.map((s, i) => {
    const card = byId.get(s.cardId) || null;
    return { i, pos: s.pos, x: s.x, y: s.y, card, fit: card ? fitScore(card, s.pos) : null };
  });
  const used = new Set(slots.map(s => s.card?.card_id).filter(Boolean));
  return { formation: lineup.formation, slots, bench: pool.filter(c => !used.has(c.card_id)) };
}
function stashCustom() { return lineup.formation === 'custom' ? structuredClone(lineup.slots) : (lineup.customSlots || null); }
async function saveLineup(prev) {
  if (prev) lineup.prev = prev;
  await storage.put('lineup:v1', lineup);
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
    justDragged = true; setTimeout(() => { justDragged = false; }, 350);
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
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    if (d.swapIdx != null && d.swapIdx !== d.idx) {
      const a = lineup.slots[d.idx], b = lineup.slots[d.swapIdx];
      lineup.slots[d.idx] = { ...a, x: b.x, y: b.y, pos: b.pos };
      lineup.slots[d.swapIdx] = { ...b, x: a.x, y: a.y, pos: a.pos };
      selectedSlot = d.swapIdx;
    } else {
      const snapped = snappedPre;
      lineup.slots[d.idx] = { ...lineup.slots[d.idx], x: snapped.x, y: snapped.y,
        pos: deriveZonePosition(snapped.x, snapped.y) };
      selectedSlot = d.idx;
    }
    lineup.formation = 'custom';
    lineup.customSlots = structuredClone(lineup.slots);
    lineup.prev = prev;
    await saveLineup(); renderLineup();
  };
  pitchEl.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.pointerId) finish(true); });
  pitchEl.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pointerId) finish(false); });
  pitchEl.addEventListener('keydown', e => { if (e.key === 'Escape' && drag?.active) finish(false); });
}
function applyTheme(theme) { document.body.dataset.theme = 'liquid'; // .150 identidade unica B Liquid Premium
  document.body.dataset.density = settings.density || 'confortavel'; document.body.dataset.text = settings.textSize || 'normal'; document.body.dataset.motion = settings.motion || 'normal'; document.body.dataset.logo = settings.logo || 'completa'; document.body.dataset.pitch = settings.pitchPattern || 'vertical'; document.body.dataset.pin = settings.pinStyle || 'overall'; }


// .143 Time <=3 toques: vaga vazia(1) -> buscar/escolher(2) -> entra.
function openSlotPicker(slotIdx){
 const host=$('#manager-host'); if(!host||!catalogRows)return;
 const slot=lineup.slots[slotIdx], pos=POS_PT[slot.pos]||slot.pos;
 const draw=q=>{
  const rows=q?searchCatalog(catalogRows,q,{limit:24}).page:catalogRows.filter(r=>catalogCard(r).position_main===slot.pos).slice(0,24);
  host.querySelector('.slot-picker-list').innerHTML=rows.map(r=>{const c=catalogCard(r);
   const art=photos[c.card_id]||artUrl(c);return `<button type="button" class="lineup-row slot-pick-row" data-slot-pick="${esc(c.card_id)}" data-art="${esc(r[0])}">${art?`<img class="row-art slot-pick-art" src="${esc(art)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span class="row-art slot-pick-art"></span>'}<span class="lineup-pos">${esc(POS_PT[c.position_main]||c.position_main)}</span><span class="lineup-name">${esc(c.player_name)}<small>${esc(c.club_or_nation||'')}</small></span><b class="fit-badge fit-mid">${c.overall_max_confirmed??'—'}</b></button>`;}).join('')||emptyState('busca','Nenhuma carta encontrada','Confira a grafia do nome.');
  host.querySelectorAll('[data-slot-pick]').forEach(b=>b.addEventListener('click',async()=>{
   const row=catalogRows.find(r=>String(r[0])===b.dataset.art);
   if(row&&!squadRows.some(r=>String(r[0])===String(row[0]))){squadRows=addToSquad(squadRows,row);await storage.put('squad:added',squadRows);}
   const prev=structuredClone({formation:lineup.formation,slots:lineup.slots});
   lineup.slots[slotIdx].cardId=b.dataset.slotPick; selectedSlot=null; host.innerHTML='';
   await saveLineup(prev); render(); renderLineup(); renderTools();
  }));
 };
 host.innerHTML=`<div class="manager-layer" role="dialog" aria-modal="true" aria-label="Inserir carta na vaga ${pos}">
  <div class="manager-layer-backdrop" data-slot-close></div><div class="manager-layer-sheet">
  <div class="sheet-handle" aria-hidden="true"><span></span></div><h3>INSERIR · ${esc(pos)}</h3>
  <input id="slot-picker-search" type="search" placeholder="Buscar pelo nome…" aria-label="Buscar carta">
  <div class="slot-picker-list lineup-list"></div>
  <button type="button" class="btn" data-slot-close>Fechar</button></div></div>`;
 draw('');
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
  const host = $('#lineup'); if (!host) return;
  const pool = squadCards();
  const assignment = currentAssignment();
  const score = formationScore(assignment);
  const ranked = evaluateFormations(pool);
  const best = ranked[0];
  const diag = squadDiagnosis(assignment, { styleId: settings.managerStyleId, managerId: settings.managerId, proficiency: settings.managerProf, thresholds, rules: tacticalRules });
  // Fonte única: fora de posição só no diagnóstico; lista antiga só itens que o diagnóstico não cobre.
  const extraAlerts = groupEmptySlotAlerts(coachAlerts(assignment, pool).filter(a => a.kind !== 'out_of_position'));
  const coachEmpty = !assignment.slots.some(x => x.card);
  const alerts = [...diag.alerts.map(a => ({ level: a.severity === 'red' ? 'alerta' : 'dica', text: a.trigger })), ...extraAlerts];
  const mgr = currentManager();
  const disp = displayPositions(assignment.slots, settings.ballPhase);
  const slotBtn = s => {
    const url = s.card ? (photos[s.card.card_id] || artUrl(s.card)) : null;
    const posPt = esc(POS_PT[s.pos] || s.pos);
    return `<button type="button" class="pitch-slot${selectedSlot === s.i ? ' selected' : ''}${s.fit && !s.fit.natural ? ' out-of-pos' : ''}"
      style="left:${disp[s.i].x.toFixed(1)}%;top:${disp[s.i].y.toFixed(1)}%" data-slot="${s.i}" data-x="${disp[s.i].x.toFixed(1)}" data-y="${disp[s.i].y.toFixed(1)}"
      aria-label="${posPt}: ${s.card ? esc(s.card.player_name) : 'vaga vazia'}">
      ${s.card ? `<span class="pitch-card">${url ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="pitch-card-ph">${esc(initials(s.card.player_name))}</span>`}
        <span class="pitch-card-ovr"><span class="pitch-card-pos">${posPt}</span><b>${s.card.overall_max_confirmed ?? '—'}</b></span>
        ${s.fit && !s.fit.natural ? '<span class="pitch-alert">!</span>' : ''}</span>
      <span class="slot-name">${esc(s.card.player_name.length <= 14 ? s.card.player_name : s.card.player_name.split(' ').slice(-1)[0])}</span>`
      : `<span class="pitch-empty"><span class="pitch-plus">+</span><span class="pitch-empty-pos">${posPt}</span></span>`}
    </button>`;
  };
  const teamOverall = assignment.slots.reduce((sum, x) => sum + (x.card?.overall_max_confirmed || 0), 0);
  const bestProf = mgr ? Math.max(...TEAM_STYLES.map(st => managerProficiency(mgr, st.id) ?? -1)) : -1;
  host.innerHTML = `
    <div class="team-head"><div><h2>Meu elenco</h2><p>${lineup.formation === 'custom' ? 'Personalizada' : lineup.formation} · ${esc(settings.managerStyle)} <span aria-hidden="true">⌄</span></p></div>
    <span class="team-score" title="Média de encaixe dos titulares">Encaixe ${coachEmpty ? '—' : score + '/100'}</span></div>
    <div class="view-head view-head-end"><button type="button" class="info-btn" data-info-sheet="time" aria-label="Como funciona a prancheta">ⓘ</button></div>
    <div class="formation-chips" role="group" aria-label="Formação">
      ${(lineup.formation === 'custom' || lineup.customSlots) ? `<button type="button" data-formation="custom" class="${lineup.formation === 'custom' ? 'active' : ''}">Personalizada</button>` : ''}
      ${Object.keys(FORMATIONS).map(f => `<button type="button" data-formation="${f}" class="${f === lineup.formation ? 'active' : ''}">${f}</button>`).join('')}
    </div>
    <div class="team-bar">
      <span class="team-bar-ovr" aria-label="Soma OVR máx ${teamOverall}"><span class="team-bar-ovr-label">SOMA OVR MÁX</span><b data-odometer="team" data-odo-cells="1" aria-hidden="true">${String(teamOverall).split('').map(d => `<span class="odo-digit">${d}</span>`).join('')}</b></span>
      <span class="phase-toggle segmented" role="group" aria-label="Fase">
        <button type="button" data-phase="com" aria-pressed="${settings.ballPhase!=='sem'}" class="${settings.ballPhase!=='sem'?'active':''}">ATAQUE</button>
        <button type="button" data-phase="sem" aria-pressed="${settings.ballPhase==='sem'}" class="${settings.ballPhase==='sem'?'active':''}">DEFESA</button>
      </span>
      <button type="button" class="team-bar-mgr" id="team-bar-mgr" aria-label="Técnico ${esc(mgr?.name || '')}">${managerPhotoHTML(mgr)}</button>
    </div>
    <div class="pitch" role="group" aria-label="Escalação ${lineup.formation}">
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
      ${coachEmpty ? '' : `<p><b>Formação recomendada: ${best.formation}</b> (encaixe ${best.score}/100${best.formation === lineup.formation ? ' — é a atual ✓' : `, contra ${score}/100 da atual`}).</p>`}
      ${(()=>{const cp=compatibility(assignment.slots);return cp.total==null?'':`<div class="compat" aria-label="Compatibilidade do time">
        <div class="compat-row"><span>Posição</span><div class="compat-bar"><i style="width:${cp.position}%"></i></div><b>${cp.position}%</b></div>
        <div class="compat-row"><span>Aproveitamento</span><div class="compat-bar"><i style="width:${cp.quality}%"></i></div><b>${cp.quality}%</b></div>
        <p class="hint">Estilo do time × carta: — sem tabela com fonte, fora da conta.</p></div>`;})()}
      <div class="manager-sheet" id="manager-sheet">
        <div class="manager-row"><span class="manager-photo manager-photo-lg" aria-hidden="true">${managerPhotoHTML(mgr)}</span>
          <span class="manager-info"><b>${esc(mgr?.name || 'Técnico')}</b><small>${esc(settings.managerStyle)} · prof. ${settings.managerProf}</small></span></div>
        ${mgr?.boosts ? `<h4>BOOSTERS DO TIME</h4><p class="hint">Cada um dá +1 a todos os jogadores do elenco.</p>
        <div class="mgr-boosts">${mgr.boosts.split('·').map(x => { const m = x.trim().match(/^(.*?)\s*\+(\d+)$/); return m ? `<span>${esc(m[1])}<b>+${m[2]}</b></span>` : `<span>${esc(x.trim())}</span>`; }).join('')}</div>` : ''}
        <h4>ESTILO DE JOGO DO TIME</h4>
        <p class="hint">Como seu time joga. Cada técnico tem um overall em cada estilo.</p>
        <div class="mgr-grade" role="group" aria-label="Estilo do time">${TEAM_STYLES.map(st => { const pr = managerProficiency(mgr, st.id);
          const ring = pr == null ? 0 : Math.round(pr * 3.6);
          const tone = pr != null && pr === bestProf ? 'best' : pr >= 75 ? 'good' : 'plain';
          return `<button type="button" data-mgr-style="${st.id}" class="${settings.managerStyleId === st.id ? 'active' : ''}" ${pr == null ? 'disabled' : ''}>
            <span class="mgr-ring ${tone}" style="--ring:${ring}deg"><b>${pr ?? '—'}</b>${pr != null && pr === bestProf ? '<small>MELHOR</small>' : ''}</span>
            <span class="mgr-style-name">${esc(st.name_pt)}</span></button>`; }).join('')}</div>
      </div>
      <div class="actions">
        ${!coachEmpty && best.formation !== lineup.formation ? '<button class="btn primary" id="apply-best">Aplicar recomendação</button>' : ''}
        ${lineup.prev ? '<button class="btn" id="lineup-undo">↺ Desfazer</button>' : ''}
        <button class="btn" id="lineup-share">Compartilhar escalação</button>
      </div>
      <h4>Minhas formações (${savedFormations.length})</h4>
      <div class="actions">
        <input id="formation-name" type="text" placeholder="Nome — ex.: Meu 4-2-2-2" maxlength="40" aria-label="Nome da formação">
        <button class="btn primary" id="formation-save">Salvar formação</button>
      </div>
      ${savedFormations.map((f, fi) => `<div class="build-card"><p><b>${esc(f.name)}</b> · ${esc(f.lineup.formation === 'custom' ? 'Personalizada' : f.lineup.formation)}</p>
        <div class="actions"><button class="btn primary" data-formation-apply="${fi}">Aplicar</button>
        <button class="btn danger" data-formation-del="${fi}">Excluir</button></div></div>`).join('')}
      <div class="actions">
        ${lineup.formation === 'custom' ? '<button class="btn" id="lineup-reopt">Reotimizar encaixe</button>' : ''}
      </div>
      ${(() => {
        const prio = prioritize(diag, { currentFormation: lineup.formation, bestFormation: best.formation, score, bestScore: best.score, memory: coachMemory });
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
      ${assignment.slots.map(s => `<div class="lineup-item"><button type="button" class="lineup-row${selectedSlot === s.i ? ' selected' : ''}" data-slot="${s.i}">
        <span class="lineup-pos">${esc(POS_PT[s.pos] || s.pos)}</span>
        <span class="lineup-name">${s.card ? esc(s.card.player_name) : 'vaga vazia'}</span>
        ${s.fit ? `<span class="fit-pill ${s.fit.natural ? 'fit-natural' : s.fit.position >= 38 ? 'fit-adapted' : 'fit-improv'}">${s.fit.natural ? 'Natural' : s.fit.position >= 38 ? 'Adaptado' : 'Improvisado'}</span><b class="fit-badge ${s.fit.total >= 85 ? 'fit-good' : s.fit.total >= 65 ? 'fit-mid' : 'fit-low'}">${s.fit.total}</b>` : '<b class="fit-badge fit-empty" aria-hidden="true">+</b>'}
      </button>${s.fit ? `<button type="button" class="fit-info-btn" data-fit-info="${s.i}" aria-expanded="false" aria-label="Ver fórmula do encaixe de ${esc(s.card.player_name)}">ⓘ</button><p class="fit-formula" id="fit-formula-${s.i}" hidden>${esc(s.fit.reason)} · posição ${s.fit.position} + função ${s.fit.quality} · estilo —${s.card._withBuild ? ' · com sua build' : ' · sem build'}</p>` : ''}</div>`).join('')}
    </div>
    <div class="bench-head"><h3>Reservas</h3><span>${assignment.bench.length}/12</span></div>
    <details class="bench-sheet" ${selectedSlot != null ? 'open' : ''}><summary>Banco (${assignment.bench.length}) — toque para abrir</summary>
    ${assignment.bench.length ? `<div class="lineup-list">
      ${assignment.bench.map(c => `<button type="button" class="lineup-row" data-bench="${esc(c.card_id)}">
        <span class="lineup-pos">${esc(POS_PT[c.position_main] || c.position_main || '')}</span>
        <span class="lineup-name">${esc(c.player_name)}<small>${selectedSlot != null ? 'toque para entrar no lugar do titular selecionado' : 'selecione um titular primeiro'}</small></span>
        <b class="fit-badge fit-mid">${c.overall_max_confirmed ?? '—'}</b>
      </button>`).join('')}
    </div>` : emptyState('banco','Banco vazio','Adicione cartas do catálogo ao elenco para ter opções de troca.')}</details>`;
  const fSave = $('#formation-save');
  if (fSave) fSave.addEventListener('click', guardOnce(async () => {
    const name = $('#formation-name').value.trim() || 'Formação ' + (savedFormations.length + 1);
    savedFormations.push({ name, lineup: JSON.parse(JSON.stringify({ formation: lineup.formation, slots: lineup.slots })) });
    await storage.put('formations:v1', savedFormations); renderLineup();
  }));
  host.querySelectorAll('[data-formation-apply]').forEach(b => b.addEventListener('click', async () => {
    const chosen = savedFormations[Number(b.dataset.formationApply)];
    if (!chosen) return;
    const prev = { formation: lineup.formation, slots: lineup.slots };
    lineup = { ...JSON.parse(JSON.stringify(chosen.lineup)), ...(stashCustom() ? { customSlots: stashCustom() } : {}), prev };
    await saveLineup(); renderLineup();
  }));
  host.querySelectorAll('[data-formation-del]').forEach(b => b.addEventListener('click', async () => {
    if (!armConfirm(b)) return;
    savedFormations.splice(Number(b.dataset.formationDel), 1);
    await storage.put('formations:v1', savedFormations); renderLineup();
  }));
  host.querySelectorAll('[data-mgr-style]').forEach(b=>b.addEventListener('click', async()=>{await applyManager(settings.managerId,b.dataset.mgrStyle);renderLineup();})); host.querySelectorAll('[data-phase]').forEach(b=>b.addEventListener('click', async()=>{settings.ballPhase=b.dataset.phase;await storage.put('settings:v1',settings);renderLineup();}));
  host.querySelectorAll('[data-formation]').forEach(b => b.addEventListener('click', async () => {
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    const customSlots = stashCustom();
    lineup = b.dataset.formation === 'custom' && customSlots
      ? { formation: 'custom', slots: structuredClone(customSlots), customSlots, prev }
      : { ...lineupFromAssignment(assignBest(pool, b.dataset.formation)), ...(customSlots ? { customSlots } : {}), prev };
    selectedSlot = null;
    await saveLineup(); renderLineup();
  }));
  host.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => {
    if (justDragged) return;
    const i = Number(b.dataset.slot);
    if(!lineup.slots[i].cardId){ openSlotPicker(i); return; }
    selectedSlot = selectedSlot === i ? null : i;
    renderLineup();
  }));
  host.querySelectorAll('[data-fit-info]').forEach(b => b.addEventListener('click', () => {
    const f = host.querySelector('#fit-formula-' + b.dataset.fitInfo);
    if (f) { f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden)); }
  }));
  host.querySelectorAll('[data-bench-swap]').forEach(b => b.addEventListener('click', async () => {
    const [slot, cardId] = b.dataset.benchSwap.split(':');
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    lineup.slots[Number(slot)].cardId = cardId;
    selectedSlot = null;
    await saveLineup(prev); renderLineup();
  }));
  host.querySelectorAll('[data-bench]').forEach(b => b.addEventListener('click', async () => {
    if (selectedSlot == null) return;
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    lineup.slots[selectedSlot].cardId = b.dataset.bench;
    selectedSlot = null;
    await saveLineup(prev); renderLineup();
  }));
  const apply = $('#apply-best');
  if (apply) apply.addEventListener('click', async () => {
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    lineup = { ...lineupFromAssignment(best.assignment), ...(stashCustom() ? { customSlots: stashCustom() } : {}), prev };
    selectedSlot = null;
    await saveLineup(); renderLineup();
  });
  const coachApply = $('#coach-apply');
  if (coachApply) coachApply.addEventListener('click', async () => {
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    lineup = { ...lineupFromAssignment(best.assignment), ...(stashCustom() ? { customSlots: stashCustom() } : {}), prev }; selectedSlot = null;
    await saveLineup(); renderLineup();
  });
  host.querySelectorAll('[data-coach-outcome]').forEach(b => b.addEventListener('click', async () => {
    coachMemory = recordOutcome(coachMemory, b.dataset.coachId, b.dataset.coachOutcome);
    await storage.put('coach-memory:v1', coachMemory); renderLineup();
  }));
  loadApt(); bindPitchDrag(host.querySelector('.pitch'), assignment, disp);
  animateOdometer(host.querySelector('[data-odometer="team"]'), prevTeamOverall, teamOverall);
  animateOdometer(host.querySelector('[data-odometer="score"]'), prevTeamScore, score);
  prevTeamOverall = teamOverall; prevTeamScore = score;
  const tbm = $('#team-bar-mgr'); if (tbm) tbm.addEventListener('click', () => openManagerLayer(() => renderLineup()));
  const share = $('#lineup-share');
  if (share) share.addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?lineup=' + encodeLineup(lineup);
    try { await navigator.share({ title: 'Minha escalação — eFootball Coach', url }); }
    catch { await navigator.clipboard.writeText(url); share.textContent = 'Link copiado ✓'; }
  });
  const reopt = $('#lineup-reopt');
  if (reopt) reopt.addEventListener('click', async () => {
    const prev = structuredClone({ formation: lineup.formation, slots: lineup.slots });
    const a = assignBest(pool, best.formation);
    lineup = { ...lineupFromAssignment(a), prev };
    selectedSlot = null;
    await saveLineup(); renderLineup();
  });
  const undo = $('#lineup-undo');
  if (undo) undo.addEventListener('click', async () => {
    if (!lineup.prev) return;
    lineup = { ...lineup.prev, prev: null };
    selectedSlot = null;
    await saveLineup(); renderLineup();
  });
}



// ---- Remover do elenco + importar print do time (.109, pedido Eric) ----
// Remover vale para carta adicionada e para o elenco piloto (fica oculto,
// persistido em squad:removed, com Desfazer). Importar print: OCR roda no
// aparelho (Tesseract baixado so ao usar; a imagem nao sai do celular),
// casa nome+overall+posicao com o catalogo e abre conferencia editavel
// (titular/reserva/trocar/excluir) antes de salvar qualquer coisa.
async function removeFromElenco(c) {
  const snapshot = { removedPilot: [...removedPilot], squadRows: [...squadRows],
    lineup: lineup ? structuredClone(lineup) : null };
  const artId = c.external_refs?.efhub_id;
  if (cards.some(x => x.card_id === c.card_id) && !removedPilot.includes(c.card_id))
    removedPilot = [...removedPilot, c.card_id];
  if (artId) squadRows = removeFromSquad(squadRows, artId);
  if (lineup) lineup = pruneLineup(lineup, [c.card_id, artId ? 'cat_' + artId : '']);
  await storage.put('squad:removed', removedPilot);
  await storage.put('squad:added', squadRows);
  if (lineup) await storage.put('lineup:v1', lineup);
  selectedSlot = null;
  render(); renderLineup(); renderTools();
  const msg = $('#elenco-msg');
  if (msg) {
    msg.innerHTML = `${esc(c.player_name)} saiu do elenco. <button type="button" class="btn" id="elenco-undo">Desfazer</button>`;
    $('#elenco-undo')?.addEventListener('click', async () => {
      removedPilot = snapshot.removedPilot; squadRows = snapshot.squadRows; lineup = snapshot.lineup;
      await storage.put('squad:removed', removedPilot);
      await storage.put('squad:added', squadRows);
      if (lineup) await storage.put('lineup:v1', lineup);
      msg.textContent = ''; render(); renderLineup(); renderTools();
    });
  }
}
document.addEventListener('click', e => {
  if (e.target.closest?.('[data-empty-search]')) { setView('catalogo'); $('#search-toggle')?.click(); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-remove-squad]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.armed) {
    const c = findCard(b.dataset.removeSquad);
    if (c) await removeFromElenco(c);
  } else {
    b.dataset.armed = '1'; b.textContent = 'Remover?'; b.classList.add('armed');
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '✕'; b.classList.remove('armed'); } }, 3000);
  }
}, true);


// .131 Etapa 1 Swipe Actions no elenco: deslizar revela Comparar (direita)
// ou Remover (esquerda); nada apaga no gesto — Remover arma o mesmo 2o
// toque do ✕. Etapa 2 Pull to Refresh no catalogo (so no topo).
let squadSwipe = null, suppressCardClickUntil = 0;
document.addEventListener('touchstart', e => {
  const cell = e.target.closest?.('[data-squad-cell]');
  if (cell && e.touches.length === 1) {
    const t = e.touches[0];
    squadSwipe = { cell, x: t.clientX, y: t.clientY, dx: 0 };
  } else squadSwipe = null;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!squadSwipe) return;
  const t = e.touches[0];
  squadSwipe.dx = t.clientX - squadSwipe.x;
  const dy = t.clientY - squadSwipe.y;
  if (Math.abs(squadSwipe.dx) > 12 && Math.abs(squadSwipe.dx) > Math.abs(dy) * 1.6) {
    const card = squadSwipe.cell.querySelector('.card');
    if (card) card.style.transform = `translateX(${Math.max(-96, Math.min(96, squadSwipe.dx))}px)`;
  }
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!squadSwipe) return;
  const { cell, dx } = squadSwipe;
  const t = e.changedTouches[0];
  const action = swipeAction(dx, t.clientY - squadSwipe.y);
  squadSwipe = null;
  const card = cell.querySelector('.card');
  if (card) card.style.transform = '';
  document.querySelectorAll('.squad-cell.swipe-open').forEach(x => { if (x !== cell) x.classList.remove('swipe-open', 'swipe-left', 'swipe-right'); });
  if (!action) { cell.classList.remove('swipe-open', 'swipe-left', 'swipe-right'); return; }
  suppressCardClickUntil = Date.now() + 400;
  cell.classList.add('swipe-open', action === 'remover' ? 'swipe-left' : 'swipe-right');
}, { passive: true });
document.addEventListener('click', e => {
  const cmp = e.target.closest?.('[data-swipe-compare]');
  if (cmp) { e.preventDefault(); e.stopPropagation(); toggleCompare(cmp.dataset.swipeCompare); showToast('Carta na comparação'); return; }
  const rem = e.target.closest?.('[data-swipe-remove]');
  if (rem) {
    e.preventDefault(); e.stopPropagation();
    // Mesmo contrato do ✕: 1o toque arma, 2o confirma. Nunca apaga direto.
    const x = rem.closest('[data-squad-cell]')?.querySelector('[data-remove-squad]');
    if (x) x.click();
    return;
  }
  if (Date.now() < suppressCardClickUntil && e.target.closest?.('[data-card]')) {
    e.preventDefault(); e.stopPropagation();
  }
}, true);
// .154 Pull to Refresh minimalista (Pacote 3A): slot proprio abaixo do
// header (height 0->48px), spinner fino girando com o dedo; sem bolinha
// nem pilula sobre o titulo. Limiar 72px e bloqueios iguais aos da .148.
let pullStart = null, pulling = false, pullArmed = false, pullRefreshing = false;
const pullBlocked = t => !t?.closest ||
  t.closest('input,select,textarea,.rail,#chips,.pitch,.ficha-page,.manager-layer,.impeto-sheet,.compare-page,#tabs,.aparencia-sheet') ||
  document.querySelector('.aparencia[open]') ||
  $('#sheet-host')?.innerHTML.trim() || $('#compare-host')?.innerHTML.trim();
function pullReset(slot) {
  if (!slot) return;
  slot.style.height = '0px'; slot.classList.remove('is-armed', 'is-refreshing');
  slot.style.setProperty('--ptr-p', '0'); slot.style.setProperty('--ptr-rot', '0deg');
  slot.setAttribute('aria-label', '');
}
document.addEventListener('touchstart', e => {
  pullStart = (!pullRefreshing && window.scrollY <= 0 && e.touches.length === 1 && !pullBlocked(e.target))
    ? e.touches[0].clientY : null;
  pulling = false; pullArmed = false;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (pullStart == null || pullRefreshing) return;
  const dy = e.touches[0].clientY - pullStart;
  const slot = $('#ptr-slot');
  if (!slot) return;
  if (dy <= 12) { if (pulling) { pulling = false; pullReset(slot); } return; }
  pulling = true;
  slot.style.height = Math.min(48, dy * 0.55).toFixed(1) + 'px';
  slot.style.setProperty('--ptr-p', String(pullProgress(dy)));
  slot.style.setProperty('--ptr-rot', `${Math.round(dy * 2.2)}deg`);
  const armed = pullRefresh(dy, window.scrollY);
  if (armed && !pullArmed) navigator.vibrate?.(10);
  pullArmed = armed;
  slot.classList.toggle('is-armed', armed);
  slot.setAttribute('aria-label', armed ? 'Solte para atualizar' : 'Puxe para atualizar');
}, { passive: true });
function pullFinish(dy, commit) {
  const slot = $('#ptr-slot');
  pullStart = null;
  if (commit && pulling && pullRefresh(dy, window.scrollY)) {
    pullRefreshing = true;
    if (slot) {
      slot.style.height = '48px'; slot.classList.add('is-refreshing');
      slot.style.setProperty('--ptr-p', '1');
      slot.setAttribute('aria-label', 'Atualizando');
    }
    setTimeout(() => location.reload(), 450);
  } else pullReset(slot);
  pulling = false; pullArmed = false;
}
document.addEventListener('touchend', e => {
  if (pullStart == null) return;
  pullFinish(e.changedTouches[0].clientY - pullStart, true);
}, { passive: true });
document.addEventListener('touchcancel', () => {
  if (pullStart == null) return;
  pullFinish(0, false);
}, { passive: true });
// .154 info sob demanda: explicacao longa fora da tela, no toque do (i).
const INFO_SHEETS = {
  elenco: ['Meu elenco', 'Deslize uma carta para comparar/remover, ou toque no \u2715 para tirar (dá para desfazer). Importe o print do time do jogo: titulares e reservas entram direto. Tudo fica só neste aparelho.'],
  time: ['Prancheta', 'Segure e arraste: verde forte = proficiente, verde fraco = adaptado, apagado = fora de posição. O número ao arrastar é overall calculado (build salva ou automática, sem técnico/ímpeto). Solte sobre outra carta para trocar.'],
  diagnostico: ['Diagnóstico do time', 'O que o Coach viu no seu time \u2014 e o que fazer em cada caso. A Próxima melhoria é a ação de maior impacto; o restante vem abaixo, sem repetir o mesmo alerta.'],
};
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-info-sheet]');
  const host = $('#manager-host');
  if (b && host && INFO_SHEETS[b.dataset.infoSheet]) {
    const [title, text] = INFO_SHEETS[b.dataset.infoSheet];
    host.innerHTML = `<div class="manager-layer info-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="manager-layer-backdrop" data-info-close></div><div class="manager-layer-sheet">
      <div class="sheet-handle" aria-hidden="true"><span></span></div><h3>${esc(title)}</h3>
      <p class="info-text">${esc(text)}</p>
      <button type="button" class="btn primary" data-info-close>Entendi</button></div></div>`;
    return;
  }
  if (e.target.closest?.('[data-info-close]') && host?.querySelector('.info-sheet')) host.innerHTML = '';
});
// .131 Etapa 6 Speed Dial do Elenco: + expande carta/print/backup.
// So aparece na aba Elenco (nao polui as outras); acoes reusam os
// controles que ja existem, sem duplicar fluxo.
function syncSpeedDial() {
  const dial = $('#speed-dial'); if (!dial) return;
  dial.hidden = !speedDialVisible(currentView, !!($('#sheet-host')?.innerHTML.trim() || $('#compare-host')?.querySelector('.compare-page'))) || !!printDraft;
  if (dial.hidden) dial.classList.remove('open');
}
document.addEventListener('click', e => {
  const dial = $('#speed-dial'); if (!dial) return;
  if (e.target.closest?.('#speed-dial-main')) {
    const open = dial.classList.toggle('open');
    $('#speed-dial-main').setAttribute('aria-expanded', String(open));
    return;
  }
  const act = e.target.closest?.('[data-dial]')?.dataset.dial;
  if (!act) { if (!e.target.closest?.('#speed-dial')) dial.classList.remove('open'); return; }
  dial.classList.remove('open');
  if (act === 'carta') setView('catalogo');
  else if (act === 'print') $('#print-import')?.click();
  else if (act === 'backup') $('#elenco-export')?.click();
});

let tesseractLoading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLoading) tesseractLoading = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    sc.onload = () => window.Tesseract ? res(window.Tesseract) : rej(new Error('ocr'));
    sc.onerror = () => { tesseractLoading = null; rej(new Error('ocr')); };
    document.head.appendChild(sc);
  });
  return tesseractLoading;
}
// Print real da tela do time: carta sem nome, so posicao+overall+rosto.
// Recorta campo e reservas, AMPLIA (antes reduzia p/ 1600 e sumia tudo) e
// le com OCR esparso (psm 11) + whitelist; o texto inteiro vai pro
// casamento por nome quando o print tem nome (tela de elenco).
// Carrega respeitando a orientacao EXIF (createImageBitmap no iOS pode
// entregar o print deitado de lado: OCR le texto girado e da zero).
async function loadPrintImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    if (img.decode) await img.decode().catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext('2d').drawImage(img, 0, 0);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
function cropCanvas(src, fx, fy, fw, fh, targetW, mode = 'mask') {
  const sx = Math.round(src.width * fx), sy = Math.round(src.height * fy);
  const sw = Math.max(1, Math.round(src.width * fw)), sh = Math.max(1, Math.round(src.height * fh));
  const scale = Math.min(5, Math.max(1, targetW / sw));
  const pad = mode === 'mask' ? 28 : 0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale) + pad * 2;
  canvas.height = Math.round(sh * scale) + pad * 2;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (mode === 'gray') ctx.filter = 'grayscale(1) contrast(1.5) brightness(1.1)';
  ctx.drawImage(src, sx, sy, sw, sh, pad, pad, canvas.width - pad * 2, canvas.height - pad * 2);
  if (mode === 'mask') badgeMaskCanvas(canvas);
  return canvas;
}
// Selo da carta: posicao branca + overall amarelo sobre fundo colorido.
// Mascara isola branco/amarelo e entrega texto preto em fundo branco,
// que e o que o Tesseract le bem; foto/rosto/gramado somem.
function badgeMaskCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const white = Math.min(r, g, b) > 190 && Math.max(r, g, b) - Math.min(r, g, b) < 55;
    const yellow = r > 175 && g > 150 && b < 120 && r - b > 70 && g - b > 45;
    const v = white || yellow ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
// Reservas: grade fixa 2x6 na direita da tela do time. Recorte por carta
// (so o selo, canto superior esquerdo) ampliado le muito melhor que a
// coluna inteira de uma vez.
function benchCellCrops(src) {
  const cells = [];
  for (let row = 0; row < 6; row++) for (let col = 0; col < 2; col++) {
    cells.push(cropCanvas(src, 0.786 + col * 0.064, 0.025 + row * 0.1615,
      0.046, 0.105, 560, 'mask'));
  }
  return cells;
}
function rotateCanvas(src, deg) {
  const canvas = document.createElement('canvas');
  canvas.width = src.height; canvas.height = src.width;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(deg * Math.PI / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return canvas;
}
async function ocrPrint(file, onProgress) {
  const emit = (stage, pct, detail = '') => { try { onProgress?.({ stage, pct, detail }); } catch {} };
  emit('Preparando a imagem do print', 4, 'abrindo a foto neste aparelho');
  const src = await loadPrintImage(file);
  emit('Carregando o leitor de print', 8, `imagem ${src.width}×${src.height} · primeira vez baixa o leitor, depois fica no aparelho`);
  const Tesseract = await loadTesseract();
  let worker = null, workerError = '';
  try {
    worker = await Tesseract.createWorker('eng');
  } catch (e) { worker = null; workerError = String(e?.message || e || 'worker'); }
  emit('Leitor pronto', 12, worker ? 'lendo selo por selo (posição + overall)' : 'leitor avançado falhou — usando o simples, pode ler menos');
  const passes = [];
  const read = async (label, canvas, psm = '11', whitelist = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') => {
    emit(`Lendo ${label}`, 55, 'passada extra de conferência');
    let data;
    if (worker) {
      await worker.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: whitelist });
      ({ data } = await worker.recognize(canvas));
    } else {
      ({ data } = await Tesseract.recognize(canvas, 'eng'));
    }
    const byWords = pairOcrWords(data.words || []);
    const byText = parsePosOverallPairs(data.text || '');
    const pairs = byWords.length >= byText.length ? byWords : byText;
    passes.push({ label, pairs: pairs.length, raw: data.text || '' });
    emit(`Lendo ${label}`, 60, `${pairs.length} vaga(s) nesta passada`);
    return { text: data.text || '', pairs };
  };
  const scanLandscape = async (img, tag) => {
    const pitchMask = await read(`campo ${tag} mascara`, cropCanvas(img, 0.20, 0, 0.60, 1, 2400, 'mask'));
    let pitch = pitchMask;
    if (pitch.pairs.length < 8) {
      const pitchColor = await read(`campo ${tag} cor`, cropCanvas(img, 0.20, 0, 0.60, 1, 2400, 'color'));
      if (pitchColor.pairs.length > pitch.pairs.length) pitch = pitchColor;
    }
    if (pitch.pairs.length < 8) {
      const halves = [];
      for (const fy of [0, 0.48]) {
        const h = await read(`campo ${tag} metade ${fy ? 'baixo' : 'cima'}`,
          cropCanvas(img, 0.20, fy, 0.60, 0.52, 2400, 'mask'));
        halves.push(...h.pairs);
      }
      if (halves.length > pitch.pairs.length) pitch = { text: pitch.text, pairs: halves };
    }
    const benchMask = await read(`reservas ${tag} mascara`, cropCanvas(img, 0.785, 0, 0.215, 1, 1500, 'mask'));
    let bench = benchMask;
    if (bench.pairs.length < 10) {
      const cells = [];
      const crops = benchCellCrops(img);
      for (let i = 0; i < crops.length; i++) {
        const c = await read(`reserva ${tag} carta ${i + 1}`, crops[i], '6');
        if (c.pairs.length) cells.push(c.pairs[0]);
      }
      if (cells.length > bench.pairs.length) bench = { text: bench.text, pairs: cells };
    }
    return {
      text: pitch.text + '\n' + bench.text,
      pairs: [...pitch.pairs.slice(0, 11).map(p2 => ({ ...p2, role: 'titular' })),
              ...bench.pairs.slice(0, 12).map(p2 => ({ ...p2, role: 'reserva' }))],
    };
  };
  // Leitor por selo (.112): acha cada selo pela mascara do amarelo
  // (votacao entre limiares) e le um recorte ampliado 3x por vez
  // (numero psm 7 so digitos, posicao psm 7 so letras). Mandar a tela
  // inteira pro OCR esparso achava 5/23 no print real; por selo, 21/23.
  const maskCrop = (mask, rect) => {
    const x0 = Math.max(0, rect.x0), y0 = Math.max(0, rect.y0);
    const x1 = Math.min(src.width, rect.x1), y1 = Math.min(src.height, rect.y1);
    const scale = 3, pad = 30;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, x1 - x0) * scale + pad * 2;
    canvas.height = Math.max(1, y1 - y0) * scale + pad * 2;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++)
      if (mask[y * src.width + x])
        ctx.fillRect(pad + (x - x0) * scale, pad + (y - y0) * scale, scale, scale);
    return canvas;
  };
  const readBadge = async (canvas, whitelist) => {
    if (worker) {
      await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: whitelist });
      const { data } = await worker.recognize(canvas);
      return data.text || '';
    }
    const { data } = await Tesseract.recognize(canvas, 'eng');
    return data.text || '';
  };
  const scanBadges = async () => {
    emit('Achando os selos das cartas', 16, 'procurando posição + overall amarelo de cada carta');
    const pixels = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    const vagas = voteBadgeGroups(findBadgeGroups(pixels, src.width, src.height), src.width, src.height);
    passes.push({ label: 'selos achados (votacao)', pairs: vagas.length, raw: vagas.map(v => v.role[0] + v.votes).join(' ') });
    emit('Achando os selos das cartas', 20, vagas.length >= 5
      ? `${vagas.length} selo(s) achado(s) — agora leio um por um`
      : `só ${vagas.length} selo(s) achado(s) — vou tentar o campo inteiro`);
    if (vagas.length < 5) return null;
    const whiteByThr = WHITE_THRESHOLDS.map(t => whiteMask(pixels, src.width, src.height, t));
    const yellowByThr = new Map();
    const yellow = thr => {
      if (!yellowByThr.has(thr)) yellowByThr.set(thr, yellowMask(pixels, src.width, src.height, YELLOW_THRESHOLDS[thr]));
      return yellowByThr.get(thr);
    };
    const pairs = [];
    for (let i = 0; i < vagas.length; i++) {
      const vaga = vagas[i], rects = badgeCropRects(vaga.box);
      emit(`Lendo vaga ${i + 1} de ${vagas.length}`, 20 + Math.round(65 * i / vagas.length),
        `${vaga.role === 'reserva' ? 'reserva' : 'titular'} — posição e overall do selo`);
      let posText = '';
      // Vota entre limiares sem estourar o tempo no aparelho: le de novo
      // com outro limiar se a 1a leitura falhar, se a vaga teve poucos
      // votos de deteccao ou se as leituras discordarem (desempate).
      const thrOrder = [...vaga.thresholds].sort((a, b) => Math.abs(a - 4) - Math.abs(b - 4));
      const readings = [];
      for (let vi = 0; vi < thrOrder.slice(0, 3).length; vi++) {
        const thr = thrOrder[vi];
        // E2: posicao relida a cada limiar do branco e votada junto
        // com o overall (antes: 1 leitura, 1 limiar, vaga descartada).
        posText = await readBadge(maskCrop(whiteByThr[vi % whiteByThr.length], rects.position), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
        const numText = await readBadge(maskCrop(yellow(thr), rects.number), '0123456789');
        const reading = parseBadgeOcr(numText, posText);
        if (reading) readings.push(reading);
        const resolved = resolveBadgeVotes(readings);
        if (resolved && !resolved.overallDoubt.length && !resolved.posDoubt.length && (readings.length >= 2 || vaga.votes >= 5)) break;
        if (readings.length >= 2 && resolved && !resolved.overallDoubt.length && !resolved.posDoubt.length) break;
      }
      const resolved = resolveBadgeVotes(readings);
      passes.push({ label: `selo ${i + 1} ${vaga.role}`, pairs: resolved ? 1 : 0,
        raw: resolved ? `${resolved.pos} ${resolved.overall ?? 'a confirmar'}` : `pos="${posText.trim()}" sem leitura valida` });
      emit(`Lendo vaga ${i + 1} de ${vagas.length}`, 20 + Math.round(65 * (i + 1) / vagas.length),
        resolved
          ? `li ${resolved.pos ? (POS_PT[resolved.pos] || resolved.pos) : 'posição a confirmar'} ${resolved.overall ?? 'overall a confirmar'}${resolved.posDoubt.length ? ' · posição em dúvida' : ''}${resolved.overallDoubt.length ? ' · overall em dúvida' : ''}`
          : 'não li esta vaga — ela vai para você escolher na conferência');
      if (!resolved) continue;
      pairs.push({ ...resolved, role: vaga.role, x: vaga.x, y: vaga.y,
        sig: signatureFromPixels(pixels, src.width, src.height, rects.face) });
    }
    return pairs.length >= 5 ? { text: '', pairs } : null;
  };
  let result = { text: '', pairs: [] };
  try {
    emit('Conferindo o formato do print', 14, src.width > src.height * 1.3 ? 'print deitado (tela do time)' : 'print em pé — lendo a imagem inteira');
    if (src.width > src.height * 1.3) {
      result = await scanBadges() || await scanLandscape(src, 'deitado');
    } else {
      const whole = await read('imagem inteira mascara', cropCanvas(src, 0, 0, 1, 1, 2200, 'mask'));
      result = { text: whole.text, pairs: whole.pairs.map(p2 => ({ ...p2, role: 'titular' })) };
      if (result.pairs.length < 5) {
        // Print deitado salvo em pe (EXIF): tenta os dois giros.
        for (const deg of [90, -90]) {
          const turned = await scanLandscape(rotateCanvas(src, deg), `girado ${deg}`);
          if (turned.pairs.length > result.pairs.length) result = turned;
          if (result.pairs.length >= 11) break;
        }
      }
    }
    if (result.pairs.length < 11) {
      emit('Procurando nomes das cartas', 90, `li ${result.pairs.length} vaga(s) — passada extra pelos nomes`);
      const names = await read('nomes imagem inteira', cropCanvas(src, 0, 0, 1, 1, 2400, 'color'), '11', '');
      result.text += '\n' + names.text;
    }
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
  emit('Leitura terminada', 100, `${result.pairs.length} vaga(s) lida(s) — casando com o catálogo`);
  const diagnostic = formatOcrDiagnostic({
    version: window.__efBaseVersion || '', width: src.width, height: src.height,
    passes, pairs: result.pairs.length,
    error: workerError ? 'leitor avancado falhou (' + workerError + '), usei o simples' : '',
  });
  return { ...result, diagnostic };
}
// .129: resumo em linguagem clara do que a leitura entregou/falhou.
function printSummaryText(sum) {
  if (!sum) return '';
  const parts = []; parts.push(`✓ ${sum.chosen}`); parts.push(`? ${sum.pending}`);
  if (sum.posDoubt || sum.overallDoubt) parts.push(`dúvida ${sum.posDoubt + sum.overallDoubt}`);
  if (sum.noCandidate) parts.push(`sem candidato ${sum.noCandidate}`);
  if (sum.missing) parts.push(`não lida ${sum.missing}`);
  return parts.join(' · ');
}
function renderPrintDraft() {
  const host = $('#print-host'); if (!host) return;
  if (!printDraft) { host.innerHTML = ''; syncSpeedDial(); return; }
  const d = printDraft;
  const plan = planPrintImport(d.items);
  const inDraft = new Set(d.items.filter(x => x.row).map(x => x.row[0]));
  const results = d.query.trim() && catalogRows
    ? searchCatalog(catalogRows, d.query, { limit: 24 }).page.filter(r => !inDraft.has(r[0])).slice(0, 8) : [];
  const step = printStep(d); syncSpeedDial();
  host.innerHTML = `<section class="print-import" aria-label="Conferir time do print">
    <h3>Conferir print</h3>
    <ol class="print-stepper" aria-label="Etapas da importação">${['Ler','Conferir','Salvar'].map((label, i) =>
      `<li class="${i < step ? 'done' : i === step ? 'current' : ''}" ${i === step ? 'aria-current="step"' : ''}><span>${i < step ? '✓' : i + 1}</span>${label}</li>`).join('')}</ol>
    ${d.previewUrl ? `<img class="print-preview" src="${d.previewUrl}" alt="Print do time enviado">` : ''}
    ${d.reading ? `<p class="hint" role="status">${esc(d.status)}</p>` : ''}
    ${d.reading && d.progress ? `<div class="print-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d.progress.pct}" aria-label="Progresso da leitura do print">
      <div class="print-progress-head"><b>${esc(d.progress.stage)}</b><span>${d.progress.pct}%</span></div>
      <div class="print-progress-track"><i style="--pct:${d.progress.pct}"></i></div>
      <div class="bar-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      ${d.progress.detail ? `<p class="hint">${esc(d.progress.detail)}</p>` : ''}
      ${d.progress.log?.length ? `<ol class="print-progress-log">${d.progress.log.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      <p class="hint">No aparelho · imagem não sai do celular</p>
    </div>` : ''}
    ${!d.reading && d.summary ? `<p class="print-summary" role="status">${esc(printSummaryText(d.summary))}</p>` : ''}
    ${d.diagnostic ? `<details class="print-diagnostic"><summary>Diagnóstico</summary><pre>${esc(d.diagnostic)}</pre></details>` : ''}
    <div class="print-list">
      ${d.items.map((x, i) => x.row ? `<div class="print-row">
        <img src="https://boooost.jp/img/p/${esc(x.row[0])}.webp" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">
        <span class="print-main"><b>${esc(x.row[1])}</b>
        <small>${esc(POS_PT[x.row[2]] || x.row[2])} · Máx ${x.row[4]}${x.printedOverall ? ' · no print ' + x.printedOverall : ''} · ${esc(TYPE_PT[x.row[3]] || x.row[3])}${x.fromMemory ? ' · reconhecida da sua confirmação anterior' : ''}</small></span>
        <span class="print-role" role="group" aria-label="Papel de ${esc(x.row[1])}">
          <button type="button" data-print-role="${i}:titular" class="${x.role !== 'reserva' ? 'active' : ''}">Titular</button>
          <button type="button" data-print-role="${i}:reserva" class="${x.role === 'reserva' ? 'active' : ''}">Reserva</button>
        </span>
        <button type="button" class="btn" data-print-swap="${i}">Trocar</button>
        <button type="button" class="btn danger" data-print-del="${i}" aria-label="Excluir ${esc(x.row[1])}">✕</button>
      </div>` : `<div class="print-row print-slot">
        <span class="print-main"><span class="print-slot-head"><b>${x.slot.pos ? esc(POS_PT[x.slot.pos] || x.slot.pos) : 'Vaga'}</b><strong>${x.slot.overall ?? '?'}</strong><span class="print-face-chip" title="Toque na carta com o mesmo rosto" aria-label="Toque na carta com o mesmo rosto">◉ rosto</span>${x.slot.missing ? '<span class="print-face-chip warn">não lida</span>' : ''}${x.slot.overallDoubt?.length ? `<span class="print-face-chip warn">${x.slot.overallDoubt.join('/') }?</span>` : ''}${x.slot.posDoubt?.length ? `<span class="print-face-chip warn">${x.slot.posDoubt.map(p => POS_PT[p] || p).join('/') }?</span>` : ''}</span>
        <label class="print-pos-label"><span class="sr-only">Posição lida</span>
          <select data-print-pos="${i}" aria-label="Trocar posição lida da vaga">
            ${x.slot.pos ? '' : '<option value="" selected>escolha a posição</option>'}
            ${Object.entries(POS_PT).map(([id, pt]) => `<option value="${id}" ${x.slot.pos === id ? 'selected' : ''}>${pt}</option>`).join('')}
          </select></label></span>
        <span class="print-role" role="group" aria-label="Papel da vaga">
          <button type="button" data-print-role="${i}:titular" class="${x.role !== 'reserva' ? 'active' : ''}">Titular</button>
          <button type="button" data-print-role="${i}:reserva" class="${x.role === 'reserva' ? 'active' : ''}">Reserva</button>
        </span>
        <button type="button" class="btn" data-print-swap="${i}">Buscar</button>
        <button type="button" class="btn danger" data-print-del="${i}" aria-label="Excluir vaga">✕</button>
        <span class="print-cands">${x.slot.candidates.filter(r => !inDraft.has(r[0])).map(r => `<button type="button" class="print-cand" data-print-pick="${i}:${esc(r[0])}">
          <img src="https://boooost.jp/img/p/${esc(r[0])}.webp" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">
          <span>${esc(r[1])}</span><small>${esc(POS_PT[r[2]] || r[2])} · Máx ${r[4]}</small></button>`).join('')
          || '<small>Sem candidato — busque abaixo.</small>'}</span>
      </div>`).join('') || '<p class="hint">Nenhuma carta — busque abaixo.</p>'}
    </div>
    <label class="print-search-label">${d.swapIndex != null ? 'Trocar por' : 'Buscar carta'}
      <input id="print-search" type="search" placeholder="Nome do jogador…" value="${esc(d.query)}" aria-label="Buscar carta para o time do print" ${d.reading ? 'disabled' : ''}></label>
    <div class="print-results">${results.map(r => `<button type="button" class="row-card" data-print-add="${esc(r[0])}">
      <img class="row-art" src="https://boooost.jp/img/p/${esc(r[0])}.webp" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">
      <span class="row-main"><strong>${esc(r[1])}</strong><small>${esc(POS_PT[r[2]] || r[2])} · ${esc(TYPE_PT[r[3]] || r[3])}</small></span>
      <span class="row-ovr-pill">${r[4]} OVR</span></button>`).join('')}</div>
    <div class="actions">
      <button type="button" class="btn primary liquid" id="print-confirm" ${d.items.some(x => x.row) ? '' : 'disabled'}>
        Adicionar ao elenco — ${plan.starters.length} titulares + ${plan.bench.length} reservas</button>
      <button type="button" class="btn" id="print-cancel">Cancelar</button>
    </div>
    <p class="hint">Nada salvo até confirmar.</p>
  </section>`;
  host.querySelectorAll('[data-print-pick]').forEach(b => b.addEventListener('click', () => {
    const [i, id] = b.dataset.printPick.split(':');
    const item = d.items[Number(i)];
    const row = item?.slot?.candidates.find(r => r[0] === id);
    if (item && row) { item.row = row; item.printedOverall = item.slot.overall; renderPrintDraft(); }
  }));
  host.querySelectorAll('[data-print-pos]').forEach(sel => sel.addEventListener('change', () => {
    const item = d.items[Number(sel.dataset.printPos)];
    if (!item?.slot) return;
    item.slot = matchPosOverallSlots(catalogRows || [], [{ ...item.slot, pos: sel.value }], { excludeIds: d.items.filter(x => x.row).map(x => x.row[0]) })[0];
    renderPrintDraft();
  }));
  host.querySelectorAll('[data-print-role]').forEach(b => b.addEventListener('click', () => {
    const [i, role] = b.dataset.printRole.split(':');
    d.items[Number(i)].role = role; renderPrintDraft();
  }));
  host.querySelectorAll('[data-print-del]').forEach(b => b.addEventListener('click', () => {
    d.items.splice(Number(b.dataset.printDel), 1); d.swapIndex = null; renderPrintDraft();
  }));
  host.querySelectorAll('[data-print-swap]').forEach(b => b.addEventListener('click', () => {
    d.swapIndex = Number(b.dataset.printSwap); d.query = ''; renderPrintDraft();
    $('#print-search')?.focus();
  }));
  host.querySelectorAll('[data-print-add]').forEach(b => b.addEventListener('click', () => {
    const row = (catalogRows || []).find(r => r[0] === b.dataset.printAdd);
    if (!row) return;
    if (d.swapIndex != null && d.items[d.swapIndex]) {
      d.items[d.swapIndex] = { ...d.items[d.swapIndex], row, printedOverall: null };
      d.swapIndex = null;
    } else {
      d.items.push({ row, role: d.items.filter(x => x.role !== 'reserva').length < 11 ? 'titular' : 'reserva', printedOverall: null });
    }
    d.query = ''; renderPrintDraft();
  }));
  const search = $('#print-search');
  if (search) search.addEventListener('input', () => {
    d.query = search.value;
    const pos = search.selectionStart;
    renderPrintDraft();
    const again = $('#print-search');
    if (again) { again.focus(); again.setSelectionRange(pos, pos); }
  });
  $('#print-cancel')?.addEventListener('click', () => {
    if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
    printDraft = null; renderPrintDraft();
  });
  $('#print-confirm')?.addEventListener('click', confirmPrintImport);
}
async function confirmPrintImport() {
  const d = printDraft; if (!d) return;
  const plan = planPrintImport(d.items);
  const pilotByArt = pilotByArtId();
  for (const item of [...plan.starters, ...plan.bench]) {
    const pilot = pilotByArt.get(item.row[0]);
    if (pilot) {
      // Carta do piloto: volta ao elenco em vez de duplicar.
      removedPilot = removedPilot.filter(id => id !== pilot.card_id);
      squadRows = removeFromSquad(squadRows, item.row[0]);
    } else {
      squadRows = addToSquad(squadRows, item.row);
    }
  }
  await storage.put('squad:added', squadRows);
  await storage.put('squad:removed', removedPilot);
  // Memoria das confirmacoes: assinatura rosto+fundo -> carta confirmada.
  const learned = d.items.filter(x => x.row && x.sig)
    .map(x => ({ sig: x.sig, cardId: x.row[0] }));
  if (learned.length) {
    const byId = new Map(printMemory.map(m => [m.cardId, m]));
    for (const m of learned) byId.set(m.cardId, m);
    printMemory = [...byId.values()].slice(-200);
    await storage.put('print-memory:v1', printMemory);
  }
  squadDetailsLoaded = false;
  let mounted = false;
  if (plan.starters.length === 11) {
    const starterCards = plan.starters.map(x => catalogCard(x.row));
    const formation = d.formation && FORMATIONS[d.formation]
      ? d.formation : evaluateFormations(starterCards)[0].formation;
    const prev = lineup ? structuredClone({ formation: lineup.formation, slots: lineup.slots }) : null;
    lineup = { ...lineupFromAssignment(assignBest(starterCards, formation)), prev };
    selectedSlot = null;
    await saveLineup();
    mounted = true;
  }
  if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
  printDraft = null; renderPrintDraft();
  render(); renderLineup(); renderTools();
  const msg = $('#elenco-msg');
  if (msg) msg.textContent = `Time importado ✓ ${plan.starters.length} titulares + ${plan.bench.length} reservas no elenco${mounted ? ' e escalação montada no Time' : ''}.`;
  showToast(`Time importado: ${plan.starters.length} titulares + ${plan.bench.length} reservas`);
  if (mounted) setView('time');
}
async function startPrintImport(file) {
  if (!file) return;
  printDraft = { items: [], previewUrl: URL.createObjectURL(file), query: '', swapIndex: null,
    formation: null, diagnostic: '', reading: true, summary: null,
    progress: { stage: 'Preparando a imagem do print', pct: 2, detail: '', log: ['Preparando a imagem do print'] },
    status: 'Lendo o print neste aparelho, etapa por etapa…' };
  const draft = printDraft;
  renderPrintDraft();
  $('#print-host')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    if (!catalogRows) throw new Error('catalogo');
    const { text, pairs, diagnostic } = await ocrPrint(file, prog => {
      if (printDraft !== draft) return;
      const log = draft.progress?.log || [];
      if (prog.stage && log[log.length - 1] !== prog.stage) log.push(prog.stage);
      draft.progress = { ...prog, log: log.slice(-8) };
      draft.status = prog.stage + (prog.detail ? ' — ' + prog.detail : '');
      renderPrintDraft();
    });
    if (printDraft !== draft) return; // cancelou durante a leitura
    draft.diagnostic = diagnostic;
    draft.progress = { stage: 'Casando com o catálogo', pct: 100,
      detail: 'posição + overall × cartas do catálogo', log: [...(draft.progress?.log || []), 'Casando com o catálogo'].slice(-8) };
    draft.status = 'Casando com o catálogo — posição + overall de cada vaga…';
    renderPrintDraft();
    const hits = matchPrintText(catalogRows, text);
    const formationMatch = text.match(/\b[3-5]-\d-\d(?:-\d)?\b/);
    draft.formation = formationMatch && FORMATIONS[formationMatch[0]] ? formationMatch[0] : null;
    if (hits.length >= 5) {
      draft.items = hits.map((h, i) => ({ row: h.row, printedOverall: h.printedOverall,
        role: i < 11 ? 'titular' : 'reserva' }));
      draft.status = `${hits.length} carta(s) reconhecida(s) pelo nome${draft.formation ? ' · formação ' + draft.formation : ''}. Confira nome, versão e papel — a leitura pode errar.`;
    } else if (pairs.length) {
      const missing = missingStarterSlot(pairs);
      const allPairs = missing ? [...pairs, missing] : pairs;
      const slots = matchPosOverallSlots(catalogRows, allPairs);
      draft.items = slots.map((slot, i) => {
        const sig = allPairs[i].sig || null;
        const remembered = sig ? matchPrintMemory(sig, printMemory) : null;
        const row = remembered ? (catalogRows || []).find(r => r[0] === remembered.cardId) : null;
        return { row: row || null, slot, sig, fromMemory: !!row,
          printedOverall: slot.overall, role: allPairs[i].role };
      });
      const tit = pairs.filter(p2 => p2.role !== 'reserva').length;
      draft.status = `Li ${pairs.length} vaga(s) do print (${tit} titulares + ${pairs.length - tit} reservas) pela posição e overall — nesse print a carta não tem nome, então toque na carta com o mesmo rosto em cada vaga.`;
    } else {
      draft.items = [];
      draft.status = 'Não reconheci nenhuma vaga neste print. O diagnóstico abaixo mostra o que cada passada leu — me mande print dele, ou monte pela busca manual.';
    }
    draft.summary = summarizePrintItems(draft.items);
  } catch (e) {
    if (printDraft !== draft) return;
    const stage = draft.progress?.stage || 'leitura do print';
    const reason = e?.message === 'catalogo'
      ? 'o catálogo ainda não carregou — espere a tela inicial terminar e tente de novo'
      : e?.message === 'ocr'
        ? 'não consegui baixar o leitor (sem internet na primeira leitura?) — conecte uma vez e tente de novo'
        : 'a imagem não abriu ou o leitor falhou neste aparelho';
    draft.diagnostic = formatOcrDiagnostic({ version: window.__efBaseVersion || '', pairs: 0,
      passes: [], error: `etapa "${stage}": ${String(e?.message || e || 'desconhecido')}` });
    draft.status = `Falhou na etapa “${stage}”: ${reason}. Nada foi salvo — a busca manual abaixo funciona igual.`;
    draft.summary = summarizePrintItems(draft.items);
  }
  draft.reading = false;
  renderPrintDraft();
}

// ---- Ferramentas + Registro de habilidades (foto Eric 23/12) ----
function renderTools() {
  const host = $('#tools'); if (!host) return;
  const buildsCount = Object.values(builds).reduce((n, b) => n + (b?.list?.length || (b?.alloc ? 1 : 0)), 0);
  const groups = skillCat === 'todos' ? SKILL_GROUPS : SKILL_GROUPS.filter(g => g[0] === skillCat);
  const totalOf = names => names.reduce((n, name) => n + (skillCounts[name] || 0), 0);
  const lineTotal = SKILL_GROUPS.filter(g => g[0] !== 'goleiro').reduce((n, g) => n + totalOf(g[3]), 0);
  const gkTotal = totalOf(SKILL_GROUPS.find(g => g[0] === 'goleiro')[3]);
  host.innerHTML = `
    <h2 class="tools-title">Ferramentas</h2>
    <p class="version-seal">Base ${esc(window.__efBaseVersion || 'a confirmar')} · se a cara parecer antiga, feche e reabra o app</p>
    <button type="button" class="tool-hero" data-tool="time">
      <span class="tool-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.4 2.5-1.3 4h-4.2l-1.3-4z"/></svg></span><span><b>Montador de elenco</b>
      <small>Monte seu time, veja as conexões e compartilhe.</small>
      <em>${lineup ? 'ELENCO MONTADO' : 'NENHUM ELENCO AINDA'}</em></span>
      <span class="tool-pitch" aria-hidden="true">${'<i></i>'.repeat(11)}</span>
    </button>
    <div class="tool-grid">
      <button type="button" class="tool-card" data-tool="comparar"><span class="tool-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5S13.9 16 14.5 19"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.2.2 3.6 1.6 4 4"/></svg></span><b>Comparar</b><small>${compareIds.length ? compareIds.length + ' carta(s) pronta(s)' : 'Escolha cartas na ficha'}</small></button>
      <button type="button" class="tool-card" data-tool="habilidades"><span class="tool-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5V8l6 3.5c2.4 1.4 5 2.3 8 2.8l4 .7v1.5z"/><path d="M6 19v-2.5M11 19v-2.5M16 19v-2.5M20.5 19V16.5"/></svg></span><b>Registro de habilidades</b><small>Habilidades pra treinar</small></button>
      <button type="button" class="tool-card" data-tool="pacotes"><span class="tool-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg></span><b>Pacotes recentes</b><small>Lotes mais novos do catálogo</small></button>
      <button type="button" class="tool-card" data-tool="elenco"><span class="tool-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.3-9-9C1.6 7.6 3.6 4.5 6.8 4.5c2 0 3.9 1.1 5.2 3 1.3-1.9 3.2-3 5.2-3 3.2 0 5.2 3.1 3.8 6.5-2 4.7-9 9-9 9z"/></svg></span><b>Meu elenco</b><small>${squadCards().length} cartas · ${favorites.length} favorita(s)</small></button>
    </div>
    <h3 class="tools-lib">Biblioteca</h3>
    <div class="tool-list">
      <button type="button" data-tool="elenco"><span class="tool-lib-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg> Minhas Builds</span><b>${buildsCount} ›</b></button>
      <button type="button" data-tool="elenco"><span class="tool-lib-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.3-9-9C1.6 7.6 3.6 4.5 6.8 4.5c2 0 3.9 1.1 5.2 3 1.3-1.9 3.2-3 5.2-3 3.2 0 5.2 3.1 3.8 6.5-2 4.7-9 9-9 9z"/></svg> Favoritas</span><b>${favorites.length} ›</b></button>
    </div>
    <section class="skill-registry" id="skill-registry">
      <h3>Registro de habilidades</h3>
      <div class="skill-account"><div><b>Conta 1</b><small>Salvo apenas neste dispositivo</small></div>
        <div class="skill-totals"><span class="active">Jogadores de linha<b>${lineTotal}</b></span><span>Goleiros<b>${gkTotal}</b></span></div>
      </div>
      ${groups.map(([id, name, ico, skills]) => `<div class="skill-group"><h4>${ico} ${name.toUpperCase()}</h4>
        ${skills.map(name2 => `<div class="skill-row">
          <span class="skill-name">${esc(name2)}</span>
          <span class="skill-stepper"><button type="button" data-skill-dec="${esc(name2)}" ${(skillCounts[name2] || 0) === 0 ? 'disabled' : ''} aria-label="Diminuir ${esc(name2)}">−</button>
          <b>${skillCounts[name2] || 0}</b>
          <button type="button" data-skill-inc="${esc(name2)}" aria-label="Aumentar ${esc(name2)}">+</button></span></div>`).join('')}
      </div>`).join('')}
      <nav class="skill-cats" aria-label="Categorias de habilidade">
        <button type="button" data-skill-cat="todos" class="${skillCat === 'todos' ? 'active' : ''}"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5V8l6 3.5c2.4 1.4 5 2.3 8 2.8l4 .7v1.5z"/><path d="M6 19v-2.5M11 19v-2.5M16 19v-2.5M20.5 19V16.5"/></svg> TODOS</button>
        ${SKILL_GROUPS.map(([id, name, ico]) => `<button type="button" data-skill-cat="${id}" class="${skillCat === id ? 'active' : ''}">${ico} ${name.toUpperCase()}</button>`).join('')}
      </nav>
    </section>`;
  host.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.tool;
    if (t === 'habilidades') { $('#skill-registry')?.scrollIntoView({ behavior: 'smooth' }); return; }
    if (t === 'comparar') { if (compareIds.length >= 2) openCompare(); else setView('catalogo'); return; }
    setView(t === 'pacotes' ? 'catalogo' : t);
  }));
  host.querySelectorAll('[data-skill-cat]').forEach(b => b.addEventListener('click', () => { skillCat = b.dataset.skillCat; renderTools(); }));
  const bump = async (name, d) => {
    skillCounts[name] = Math.max(0, (skillCounts[name] || 0) + d);
    if (!skillCounts[name]) delete skillCounts[name];
    await storage.put('skills:v1', skillCounts); renderTools();
  };
  host.querySelectorAll('[data-skill-inc]').forEach(b => b.addEventListener('click', () => bump(b.dataset.skillInc, 1)));
  host.querySelectorAll('[data-skill-dec]').forEach(b => b.addEventListener('click', () => bump(b.dataset.skillDec, -1)));
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-card]'); if (b) openDetail(b.dataset.card);
});
async function boot() {
  const index = await (await fetch('data/index.json')).json();
  window.__efBaseVersion = index.data_version;
  const styles = await (await fetch('data/meta/individual_styles.json')).json();
  for (const s of [...(styles.offensive_styles || []), ...(styles.defensive_styles || [])]) styleNames[s.id] = s.name_pt;
  try { thresholds = (await (await fetch('data/meta/manager_thresholds.json')).json()).thresholds || []; } catch {}
  for (const p of index.boxes) { const box = await (await fetch('data/' + p)).json(); cards.push(...box.cards); }
  try { managers = (await (await fetch('data/meta/managers.json')).json()).managers || []; preloadManagerPhotos(); } catch {}
  try { tacticalRules = await (await fetch('data/meta/tactical_rules.json')).json(); } catch {}
  try {
    const all = await storage.exportAll();
    for (const [k, v] of Object.entries(all || {})) { if (k.startsWith('photo:')) photos[k.slice(6)] = v; if (k.startsWith('build:')) builds[k.slice(6)] = v; if (k === 'squad:added' && Array.isArray(v)) squadRows = v; if (k === 'squad:removed' && Array.isArray(v)) removedPilot = v; if (k === 'lineup:v1') lineup = v; if (k === 'settings:v1' && v) settings = { ...settings, ...v }; if (k === 'favorites:v1') favorites = sanitizeFavorites(v); if (k === 'formations:v1') savedFormations = sanitizeSavedFormations(v, FORMATIONS); if (k === 'skills:v1' && v && typeof v === 'object') skillCounts = v; if (k === 'coach-memory:v1' && v && typeof v === 'object') coachMemory = v; if (k === 'print-memory:v1' && Array.isArray(v)) printMemory = v; }
  } catch { /* sem IndexedDB: app segue sem foto local */ }
  const types = ['all', 'epic', 'big_time', 'show_time', 'highlight', 'trending', 'featured', 'legendary', 'standard'];
  $('#chips').innerHTML = types.map(t => `<button data-t="${t}" class="${t === 'all' ? 'active' : ''}">${t === 'all' ? 'Todas' : TYPE_PT[t] || t}</button>`).join('');
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.t; catalogShown = 24; packView = null; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('active', x === b)); render(); });
  // .137 busca: botao liquid glass transparente expande suave no toque.
  const searchShell = $('#search-shell'), searchInput = $('#search');
  const setSearchOpen = open => {
    searchShell.classList.toggle('search-shell-open', open);
    $('#search-toggle').setAttribute('aria-expanded', String(open));
    searchInput.tabIndex = open ? 0 : -1;
    $('#search-clear').tabIndex = open ? 0 : -1;
    if (open) searchInput.focus();
  };
  $('#search-toggle').addEventListener('click', () => { if (currentView !== 'catalogo') setView('catalogo'); setSearchOpen(true); });
  $('#search-clear').addEventListener('click', () => {
    searchInput.value = ''; catalogShown = 24; packView = null; render();
    setSearchOpen(false); $('#search-toggle').focus();
  });
  searchInput.addEventListener('focus', () => searchInput.classList.add('search-open'));
  searchInput.addEventListener('blur', () => {
    searchInput.classList.remove('search-open');
    if (!searchInput.value) setTimeout(() => { if (document.activeElement !== searchInput) setSearchOpen(false); }, 150);
  });
  let timer; $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { catalogShown = 24; packView = null; render(); }, 150); });
  $('#load-more').addEventListener('click', () => { catalogShown += 24; render(); });
  if (!settings.managerStyleId) settings.managerStyleId = styleIdFromPt(settings.managerStyle) || 'long_ball_counter';
  if (currentManager()) { const pr = managerProficiency(currentManager(), settings.managerStyleId);
    if (pr != null) { settings.managerProf = pr; settings.managerStyle = styleNamePt(settings.managerStyleId); settings.managerId = currentManager().manager_id; } }
  // .150 temas mortos aposentados: salvo antigo migra p/ liquid sem
  // perder elenco/fichas/customSlots (so a chave theme muda).
  if (settings.theme !== 'liquid') { settings.theme = 'liquid'; await storage.put('settings:v1', settings); }
  applyTheme(settings.theme);
  for (const [id, key] of [['density-picker','density'],['text-picker','textSize'],['motion-picker','motion'],['logo-picker','logo'],['pitch-picker','pitchPattern'],['pin-picker','pinStyle']]) {
    const el = $('#'+id); if (!el) continue; el.value = settings[key] || el.value;
    el.addEventListener('change', async () => { settings[key] = el.value; applyTheme(settings.theme); await storage.put('settings:v1', settings); });
  }
  const doExport = async () => { const all = await storage.exportAll(); const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'efootball-coach-backup.json'; a.click(); URL.revokeObjectURL(a.href); };
  $('#elenco-export')?.addEventListener('click', doExport);
  $('#print-import')?.addEventListener('change', e => { startPrintImport(e.target.files[0]); e.target.value = ''; });
  $('#elenco-import')?.addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const res = await storage.importAll(JSON.parse(await f.text())); if (res.skipped) { $('#elenco-msg').textContent = res.imported + ' item(ns) importado(s); ' + res.skipped + ' recusado(s) por formato inválido. Recarregando…'; setTimeout(() => location.reload(), 1800); } else location.reload(); } catch (err) { $('#elenco-msg').textContent = err?.message || 'Arquivo inválido — nada foi importado.'; } });
  render(); renderLineup(); renderTools();
  try {
    const cat = await (await fetch('data/catalog_index.json')).json();
    catalogRows = cat.cards || [];
    window.__efBaseVersion = index.data_version;
  } catch { $('#catalog-status').textContent = 'Catálogo não carregou — mostrando o elenco piloto.'; }
  render(); renderLineup(); renderTools();
  const sharedLineup = new URLSearchParams(location.search).get('lineup');
  if (sharedLineup) { const decoded = decodeLineup(sharedLineup); if (decoded) { lineup = decoded; renderLineup(); } }
  // Link de build compartilhada: ?card=<id>&CHU=11&PAS=1... abre a ficha pronta.
  const params = new URLSearchParams(location.search);
  const sharedCard = params.get('card');
  if (sharedCard && findCard(sharedCard)) {
    const alloc = {};
    for (const cat of CATEGORIES) {
      const v = Number(params.get(CAT_SHORT[cat.id]));
      if (Number.isInteger(v) && v > 0) alloc[cat.id] = Math.min(CATEGORY_MAX, v);
    }
    pendingAlloc = alloc;
    openDetail(sharedCard);
  }
  bootDone = true;
}
// Frente 3: dock Liquid Glass com indicador deslizante + deslize lateral
// protegido entre páginas. O gesto só vale dentro de <main> (carta hero e
// folha da ficha vivem fora, então nunca brigam), fora de campos de texto,
// longe das bordas (gesto do sistema) e com intenção horizontal clara.
let currentView = 'catalogo';
// .154 fonte unica (item 2): causa da dessincronia era render velho —
// setView so re-renderizava Ferramentas e o seletor do Time salvava
// squadRows/lineup sem tocar no Elenco; outra janela idem (memoria).
// Agora trocar de aba/voltar rele o IndexedDB e so re-renderiza se mudou.
let stateRefreshBusy = false, bootDone = false;
async function refreshStateFromStorage() {
  if (stateRefreshBusy || !bootDone) return; // pageshow do boot nao atropela link compartilhado
  stateRefreshBusy = true;
  try {
    const all = await storage.exportAll();
    if (!all) return;
    const next = {
      squadRows: Array.isArray(all['squad:added']) ? all['squad:added'] : squadRows,
      removedPilot: Array.isArray(all['squad:removed']) ? all['squad:removed'] : removedPilot,
      lineup: all['lineup:v1'] ?? lineup,
      favorites: all['favorites:v1'] ? sanitizeFavorites(all['favorites:v1']) : favorites,
      savedFormations: all['formations:v1'] ? sanitizeSavedFormations(all['formations:v1'], FORMATIONS) : savedFormations,
    };
    const cur = { squadRows, removedPilot, lineup, favorites, savedFormations };
    if (sameSavedState(cur, next)) return;
    ({ squadRows, removedPilot, lineup, favorites, savedFormations } = next);
    render(); renderLineup(); renderTools();
  } catch { /* sem IndexedDB: segue com a memoria atual */ }
  finally { stateRefreshBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshStateFromStorage(); });
window.addEventListener('pageshow', () => refreshStateFromStorage());
function setView(view, dir = 0) {
  if (!VIEWS.includes(view)) return;
  currentView = view;
  window.scrollTo({ top: 0 });
  syncSpeedDial();
  refreshStateFromStorage();
  if (view === 'ferramentas') renderTools();
  document.querySelectorAll('#tabs button[data-view]').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $('#tabs').style.setProperty('--tab-i', VIEWS.indexOf(view));
  for (const v of VIEWS) {
    const sec = $('#view-' + v);
    if (!sec) continue;
    sec.hidden = v !== view;
    sec.classList.remove('view-enter-left', 'view-enter-right');
    if (v === view && dir !== 0) {
      void sec.offsetWidth; // reinicia a animação de entrada
      sec.classList.add(dir < 0 ? 'view-enter-left' : 'view-enter-right');
    }
  }
}
document.querySelectorAll('#tabs button[data-view]').forEach(b =>
  b.addEventListener('click', () => setView(b.dataset.view, VIEWS.indexOf(b.dataset.view) > VIEWS.indexOf(currentView) ? -1 : 1)));
let swipe = null, suppressClickUntil = 0;
const mainEl = document.querySelector('main');
mainEl.addEventListener('touchstart', e => {
  const t = e.touches[0];
  if (e.touches.length !== 1 || t.clientX < 24 || t.clientX > innerWidth - 24 ||
      e.target.closest('input,select,textarea,.rail,#chips,.formation-chips,.prog-capsules,.pitch,.compare-scroll,.skill-cats,.impeto-sheet')) { swipe = null; return; }
  swipe = { x: t.clientX, y: t.clientY, horizontal: false };
}, { passive: true });
mainEl.addEventListener('touchmove', e => {
  if (!swipe) return;
  const t = e.touches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
  if (!swipe.horizontal && Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) * 1.6) swipe.horizontal = true;
  if (swipe.horizontal) e.preventDefault(); // intenção lateral: não rola a página junto
}, { passive: false });
mainEl.addEventListener('touchend', e => {
  if (!swipe) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
  const wasHorizontal = swipe.horizontal;
  swipe = null;
  if (!wasHorizontal || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
  const next = VIEWS[VIEWS.indexOf(currentView) + (dx < 0 ? 1 : -1)];
  if (!next) return;
  suppressClickUntil = Date.now() + 350; // o deslize não vira toque na carta
  setView(next, dx < 0 ? -1 : 1);
}, { passive: true });
document.addEventListener('click', e => {
  if (Date.now() < suppressClickUntil && e.target.closest('[data-card]')) {
    e.preventDefault(); e.stopPropagation();
  }
}, true);
// Atualização confiável: nunca ficar preso em versão antiga nem apagar o IndexedDB.
// .142: 1 toque aplica. Causa dos 2 toques: reload cego em 600ms
// podia cair antes do SW novo ativar/assumir; a pagina voltava sob
// o controlador antigo, com o aviso de novo. Agora espera a troca
// (controllerchange, teto 3s) e so entao recarrega uma vez.
async function applyUpdateOnce(reg, btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true; btn.textContent = 'Atualizando…';
  sessionStorage.setItem('ef-update-accepted', '1');
  try {
    const fresh = (await navigator.serviceWorker.getRegistration()) || reg;
    let worker = fresh?.waiting;
    if (!worker && fresh) { await fresh.update().catch(() => {}); worker = fresh.waiting || fresh.installing; }
    if (worker) {
      const changed = new Promise(resolve => {
        const timer = setTimeout(resolve, 3000);
        navigator.serviceWorker.addEventListener('controllerchange',
          () => { clearTimeout(timer); resolve(); }, { once: true });
      });
      if (worker.state === 'installing') {
        await new Promise(resolve => {
          const timer = setTimeout(resolve, 3000);
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' || worker.state === 'activated') { clearTimeout(timer); resolve(); }
          });
        });
      }
      worker.postMessage({ type: 'SKIP_WAITING' });
      await changed;
    }
  } catch { /* sem SW esperando: reload network-first pega a base nova */ }
  location.reload();
}
function showUpdateBanner(reg) {
  const banner = $('#update-banner'); if (!banner) return;
  banner.hidden = false;
  const btn = $('#update-now');
  btn.onclick = () => applyUpdateOnce(reg, btn);
}
if ('serviceWorker' in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Só recarrega após o toque no aviso (flag no sessionStorage): nunca no meio do uso.
    if (reloading || !sessionStorage.getItem('ef-update-accepted')) return;
    reloading = true; sessionStorage.removeItem('ef-update-accepted'); location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing; if (!sw) return;
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(reg);
      });
    });
    // .154: checa ao abrir, ao voltar (foco/visibilidade/pageshow do
    // bfcache iOS) e a cada 5 min, com cooldown de 60s p/ nao virar loop
    // quando foco+visibilidade disparam juntos. Apos o update() resolver,
    // confere de novo o waiting (banner nao depende so do updatefound).
    let lastUpdateCheck = 0;
    const checkUpdate = () => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg);
      const now = Date.now();
      if (!updateCheckDue(lastUpdateCheck, now, 60 * 1000)) return;
      lastUpdateCheck = now;
      reg.update().then(() => {
        if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg);
      }).catch(() => {});
    };
    checkUpdate();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
    window.addEventListener('focus', checkUpdate);
    window.addEventListener('pageshow', checkUpdate);
    // Página aberta durante uma publicação: checa a cada 5 min e o banner
    // aparece sem precisar sair e voltar (updatefound -> installed -> banner).
    setInterval(checkUpdate, 5 * 60 * 1000);
  }).catch(() => {});
}
// E4 (.114): falha de rede/dado no boot mostra saída, nunca tela vazia muda.
boot().catch(() => {
  const host = $('#discovery') || document.querySelector('main');
  if (host) host.innerHTML = '<p class="hint" role="alert">Não carregou — pode ser a conexão. Seu elenco salvo neste aparelho não foi apagado.</p><button class="btn primary" type="button" onclick="location.reload()">Tentar de novo</button>';
});
