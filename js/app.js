import { frameClass, artUrl } from '../engine/media.js';
import { CATEGORIES, CATEGORY_MAX } from '../engine/progression.js';
import { storage, setStorageErrorHandler } from '../engine/storage.js';
import { rowToCard } from '../engine/catalog.js';
import { FORMATIONS } from '../engine/coach.js';
import { decodeLineup, sanitizeSavedFormations } from '../engine/lineup.js';

import { decodeBooster } from '../engine/boosters.js';
import { deriveClubNationPack, deriveClubNationSlug, nationFor, nationForCard } from '../engine/club.js';

import { visiblePilotCards } from '../engine/squad-import.js';
import { styleNamePt, styleIdFromPt, findManager, managerProficiency, bestManagerStyle } from '../engine/managers.js';
import { TYPE_PT, POS_PT, ATTR_PT, MINI, CAT_SHORT, DETAIL_ATTRS, VIEWS } from './textos.js';
import { initPullRefresh } from './ui/refresh.js';
import { initFerramentas } from './ui/ferramentas.js';
import { initElenco } from './ui/elenco.js';
import { initHome } from './ui/home.js';
import { initTime } from './ui/time.js';
import { initFicha } from './ui/ficha.js';
import { esc, tier, initials, prettyVersion, defaultSettings, sanitizeFavorites, odometerPlan, odometerValue, needsCardDetail, sameSavedState, updateCheckDue } from './util.js';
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
let render = () => {}, renderLineup = () => {}, renderSquad = () => {}, removeFromElenco = async () => {}, syncSpeedDial = () => {}, startPrintImport = async () => {};
let cards = [], filter = 'all', styleNames = {}, photos = {}, thresholds = [], builds = {}, tacticalRules = null, skillCounts = {}, coachMemory = {}, printMemory = [];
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
const shardCache = {}, detailCache = {};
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

function applyTheme(theme) { document.body.dataset.theme = 'liquid'; // .150 identidade unica B Liquid Premium
  document.body.dataset.density = settings.density || 'confortavel'; document.body.dataset.text = settings.textSize || 'normal'; document.body.dataset.motion = settings.motion || 'normal'; document.body.dataset.logo = settings.logo || 'completa'; document.body.dataset.pitch = settings.pitchPattern || 'vertical'; document.body.dataset.pin = settings.pinStyle || 'overall'; }


// .163 fatia 5: aba Time/prancheta mora em js/ui/time.js. state com
// getters/setters: o estado segue sendo do app.js (boot/refresh).
const { squadCards, currentAssignment, saveLineup } = (() => {
  const time = initTime({
    query: $, storage, visibleCards, catalogCard, detailCache, applyDetail,
    loadCardDetail, currentManager, managerPhotoHTML, openManagerLayer, applyManager,
    render: (...a) => render(...a), getRenderTools: () => renderTools,
    emptyState, animateOdometer, styleName,
    state: {
      get builds() { return builds; }, get thresholds() { return thresholds; },
      get squadRows() { return squadRows; }, set squadRows(v) { squadRows = v; },
      get catalogRows() { return catalogRows; }, get photos() { return photos; },
      get settings() { return settings; }, get tacticalRules() { return tacticalRules; },
      get coachMemory() { return coachMemory; }, set coachMemory(v) { coachMemory = v; },
      get savedFormations() { return savedFormations; },
      get lineup() { return lineup; }, set lineup(v) { lineup = v; },
      get selectedSlot() { return selectedSlot; }, set selectedSlot(v) { selectedSlot = v; },
      get justDragged() { return justDragged; }, set justDragged(v) { justDragged = v; },
    },
  });
  renderLineup = time.renderLineup;
  return time;
})();

// .158 Pacote 5 fatia 1: PTR mora em js/ui/refresh.js (mesmo comportamento).
initPullRefresh({ query: $ });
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


// .159 fatia 2: aba Ferramentas mora em js/ui/ferramentas.js.
const renderTools = initFerramentas({ query: $, storage, getBuilds: () => builds, getLineup: () => lineup, getCompareIds: () => compareIds, getSquadCount: () => squadCards().length, getFavorites: () => favorites, getSkillCounts: () => skillCounts, openCompare, setView });
// .160 fatia 3: aba Elenco mora em js/ui/elenco.js. state com
// getters/setters: o estado segue sendo do app.js (boot/refresh).
({ renderSquad, removeFromElenco, syncSpeedDial, startPrintImport } = initElenco({
  query: $, storage, cardHTML, visibleCards, catalogCard, findCard, pilotByArtId,
  render: (...a) => render(...a), renderLineup, getRenderTools: () => renderTools, saveLineup, setView,
  showToast, toggleCompare, EMPTY_ICONS,
  state: {
    get cards() { return cards; }, get catalogRows() { return catalogRows; },
    get squadRows() { return squadRows; }, set squadRows(v) { squadRows = v; },
    get removedPilot() { return removedPilot; }, set removedPilot(v) { removedPilot = v; },
    get printDraft() { return printDraft; }, set printDraft(v) { printDraft = v; },
    get lineup() { return lineup; }, set lineup(v) { lineup = v; },
    set selectedSlot(v) { selectedSlot = v; },
    get favorites() { return favorites; },
    get printMemory() { return printMemory; }, set printMemory(v) { printMemory = v; },
    get currentView() { return currentView; },
  },
}));

// .161 fatia 4: aba Inicio/Home mora em js/ui/home.js.
const home = initHome({
  query: $, cardHTML, visibleCards, catalogCard, squadCards, currentAssignment,
  currentManager, styleName, loadCardDetail, setView,
  getRenderSquad: () => renderSquad, skeletonHTML, emptyState, reducedMotion,
  state: {
    get photos() { return photos; },
    get catalogRows() { return catalogRows; },
    get squadRows() { return squadRows; },
    get packView() { return packView; }, set packView(v) { packView = v; },
    get catalogShown() { return catalogShown; }, set catalogShown(v) { catalogShown = v; },
    get filter() { return filter; }, set filter(v) { filter = v; },
    get settings() { return settings; },
    get thresholds() { return thresholds; },
    get tacticalRules() { return tacticalRules; },
    get currentView() { return currentView; },
  },
});
render = home.render;

// .164 fatia 6: Ficha mora em js/ui/ficha.js.
const { openDetail, setPendingAlloc } = initFicha({
  query: $, storage, findCard, detailCache, applyDetail, loadCardDetail,
  placeholderHTML, versionUnknown, styleName, currentManager, managerPhotoHTML,
  openManagerLayer, render: (...a) => render(...a), renderLineup: (...a) => renderLineup(...a),
  removeFromElenco: (...a) => removeFromElenco(...a), syncSpeedDial: () => syncSpeedDial(),
  toggleCompare, lockBodyScroll, unlockBodyScroll, skeletonHTML, emptyState, showToast, reducedMotion,
  state: {
    get photos() { return photos; }, get builds() { return builds; },
    get thresholds() { return thresholds; }, get settings() { return settings; },
    get catalogRows() { return catalogRows; },
    get squadRows() { return squadRows; }, set squadRows(v) { squadRows = v; },
    get removedPilot() { return removedPilot; }, set removedPilot(v) { removedPilot = v; },
    get favorites() { return favorites; }, set favorites(v) { favorites = v; },
    get compareIds() { return compareIds; }, get cards() { return cards; },
  },
});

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
  home.bindCatalogControls(); // .161 chips/busca/load-more moram em js/ui/home.js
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
    setPendingAlloc(alloc);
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
