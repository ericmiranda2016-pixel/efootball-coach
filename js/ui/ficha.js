// .164 Pacote 5 fatia 6 (ultima): Ficha (header 56, corpo rolavel,
// atributos 2 colunas, rodape PTS+Sugerir+Salvar, O que fazer,
// habilidades/impeto bottom sheet, foto, favoritar) movida verbatim
// de js/app.js, sem mudar comportamento. Nenhum dado de ficha se perde.
// Interface: initFicha({ query, queryAll, storage, state, findCard,
// detailCache, applyDetail, loadCardDetail, placeholderHTML,
// versionUnknown, styleName, currentManager, managerPhotoHTML,
// openManagerLayer, render, renderLineup, removeFromElenco,
// syncSpeedDial, toggleCompare, lockBodyScroll, unlockBodyScroll,
// skeletonHTML, emptyState, showToast, reducedMotion })
// -> { openDetail, setPendingAlloc }
// state com getters/setters: estado segue sendo do app.js (boot/refresh).
// Sem importar app.js: comparador/findCard/loadCardDetail/lock de
// scroll sao compartilhados e entram injetados.
import { frameClass, artUrl } from '../../engine/media.js';
import { CATEGORIES, CATEGORY_MAX, allocationCost, levelCost, effectiveAttributes, estimateOverall, estimateLevel } from '../../engine/progression.js';
import { addToSquad, removeFromSquad, inSquad } from '../../engine/catalog.js';
import { suggestBuild } from '../../engine/roles.js';
import { boosterGain } from '../../engine/diagnosis.js';
import { impetoView } from '../../engine/impeto-view.js'; // .168 impeto antes->depois
import { compatMeters, meterHTML } from '../../engine/meters.js'; // .169 barras
import { bodySpecs } from '../../engine/body-specs.js'; // .169 corpo honesto
import { fitScore } from '../../engine/coach.js'; // .169 encaixe p/ barras
import { managerProficiency } from '../../engine/managers.js';
import { TYPE_PT, POS_PT, ATTR_PT, GROUPS, CAT_SHORT, SKILL_GROUPS, BASIC_BOOSTERS, DETAIL_ATTRS } from '../textos.js';
import { norm, esc, tier, fichaStatus, attrCategoryMap, armConfirm, fichaClearance, skillCategory, guardOnce, sanitizeBuilds, needsCardDetail } from '../util.js';

export function initFicha({ query = s => document.querySelector(s), queryAll, storage, state, findCard, detailCache, applyDetail, loadCardDetail, placeholderHTML, versionUnknown, styleName, currentManager, managerPhotoHTML, openManagerLayer, render, renderLineup, removeFromElenco, syncSpeedDial, toggleCompare, lockBodyScroll, unlockBodyScroll, skeletonHTML, emptyState, showToast, reducedMotion }) {
const $ = query;
const doc = typeof document !== 'undefined' ? document
  : { addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [], createElement: () => ({}) };
const $$ = queryAll || (s => doc.querySelectorAll(s));
const detailTried = new Set(); // .164 estado interno da ficha (era do app.js)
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
  const photo = state.photos[c.card_id];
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
          ${(() => { const bs = bodySpecs(c); return `<div class="body-specs" aria-label="Medidas do corpo">
            ${bs.shown.map(s => `<span><small>${esc(s.label)}</small><b>${esc(s.value)}</b><small>${esc(s.origin)}</small></span>`).join('')}
            ${bs.missing.map(m => `<span class="body-missing"><small>${esc(m)}</small><b>a confirmar</b></span>`).join('')}
            <span><small>Ímpeto</small><b>${esc(c.fixed_booster||'—')}</b><small>${boosterGain(c)?esc(boosterGain(c).label):'efeito não somado · sem origem confirmada'}</small></span>
          </div>`; })()}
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
  const canvas = doc.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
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
  const closeAll = () => { host.innerHTML = ''; syncSpeedDial(); unlockBodyScroll(); doc.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') closeAll(); };
  doc.addEventListener('keydown', onKey);
  $('#close-sheet').addEventListener('click', closeAll);
  $$('[data-ftab]').forEach(b => b.addEventListener('click', () => {
    $$('[data-ftab]').forEach(x => {
      x.classList.toggle('active', x === b);
      x.setAttribute('aria-selected', String(x === b));
    });
    $$('[data-fpanel]').forEach(p => { p.hidden = p.dataset.fpanel !== b.dataset.ftab; });
    $('#ficha-fixed').style.display = b.dataset.ftab === 'geral' ? '' : 'none';
    $('#ficha-body').scrollTop = 0;
    syncFichaClearance();
    const cc = $('#cat-close'); if (cc && b.dataset.ftab !== 'geral') cc.click();
  }));
  $('#photo-input').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    const dataUrl = await compressPhoto(file);
    await storage.put('photo:' + c.card_id, dataUrl);
    state.photos[c.card_id] = dataUrl; render(); openDetail(c.card_id);
  });
  renderSimulator(c);
  $('#ficha-mgr-face')?.addEventListener('click', () => openManagerLayer(() => openDetail(c.card_id)));
  storage.get('gameovr:' + c.card_id).then(v => { const el = $('#game-ovr'); if (el && v?.value) el.innerHTML = `<small>No seu jogo</small><strong>${Number(v.value)}</strong>`; }).catch(() => {});
  const sa = $('#squad-actions');
  const artIdC = c.external_refs?.efhub_id;
  if (artIdC) {
    const row = (state.catalogRows || []).find(r => r[0] === artIdC) || state.squadRows.find(r => r[0] === artIdC);
    const isPilot = state.cards.some(x => x.card_id === c.card_id);
    if (isPilot && !state.removedPilot.includes(c.card_id)) {
      sa.innerHTML = '<button class="btn danger" id="squad-toggle">Remover do meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => { await removeFromElenco(c); closeAll(); });
    } else if (isPilot && state.removedPilot.includes(c.card_id)) {
      sa.innerHTML = '<button class="btn" id="squad-toggle">Adicionar ao meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => {
        state.removedPilot = state.removedPilot.filter(id => id !== c.card_id);
        await storage.put('squad:removed', state.removedPilot);
        render(); renderLineup(); openDetail(c.card_id);
      });
    } else if (row && !isPilot) {
      const mine = inSquad(state.squadRows, artIdC);
      sa.innerHTML = mine
        ? '<button class="btn danger" id="squad-toggle">Remover do meu elenco</button>'
        : '<button class="btn" id="squad-toggle">Adicionar ao meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => {
        state.squadRows = mine ? removeFromSquad(state.squadRows, artIdC) : addToSquad(state.squadRows, row);
        await storage.put('squad:added', state.squadRows);
        render(); openDetail(c.card_id);
      });
    }
  }
  const cmpBtn = $('#compare-toggle');
  const syncCmp = () => { cmpBtn.textContent = state.compareIds.includes(c.card_id)
    ? 'Na comparação ✓ (toque para tirar)' : 'Comparar carta'; };
  syncCmp();
  cmpBtn.addEventListener('click', () => { toggleCompare(c.card_id); syncCmp(); });
  const favBtn = $('#fav-toggle');
  const syncFav = () => { favBtn.textContent = state.favorites.includes(c.card_id) ? '★ Favorita' : '☆ Favoritar'; };
  syncFav();
  favBtn.addEventListener('click', async () => {
    state.favorites = state.favorites.includes(c.card_id) ? state.favorites.filter(id => id !== c.card_id) : [...state.favorites, c.card_id];
    await storage.put('favorites:v1', state.favorites); syncFav(); render();
  });
  const rm = $('#remove-photo');
  if (rm) rm.addEventListener('click', async () => {
    await storage.remove('photo:' + c.card_id);
    delete state.photos[c.card_id]; render(); openDetail(c.card_id);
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
  (typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : setTimeout)(apply);
}
if (typeof window !== 'undefined') window.addEventListener('resize', () => syncFichaClearance());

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
  if (state.builds[c.card_id] && !state.builds[c.card_id].list)
    state.builds[c.card_id] = { list: [{ name: 'Minha build', ...state.builds[c.card_id] }] };
  const saved = state.builds[c.card_id]?.list?.[0] || {};
  // N5 (.136): proficiencia sempre derivada do tecnico+estilo ATUAIS;
  // a guardada na build (formato antigo) e ignorada na leitura.
  const sim = { alloc: { ...(pendingAlloc || saved.alloc || {}) }, managerId: state.settings.managerId, proficiency: managerProficiency(currentManager(), state.settings.managerStyleId) ?? state.settings.managerProf ?? 0, secondBoosterAttr: saved.secondBoosterAttr || '', secondBoosterId: saved.secondBoosterId || '' };
  pendingAlloc = null;
  let openCat = null, msg = '', impetoOpen = false, impetoQuery = '';
  const fixedSecond = (c.booster_effects || []).some(b => b.slot === 2 && b.fixed);
  const draw = () => {
    const spent = allocationCost(sim.alloc);
    const remaining = c.progression_points_total - spent;
    const eff = effectiveAttributes(c, sim.alloc, { proficiency: sim.proficiency, thresholds: state.thresholds, secondBoosterAttr: sim.secondBoosterId ? null : (sim.secondBoosterAttr || null), secondBoosterAttrs: boosterById(sim.secondBoosterId)?.attrs || [] });
    const ovr = estimateOverall(c, spent), lvl = estimateLevel(c, spent);
    const posCoach = esc(POS_PT[c.position_main] || c.position_main || '');
    const oneAway = Object.entries(eff).filter(([, e]) => e.oneAway);
    host.innerHTML = `
      <div class="booster-grid">
        <span class="impeto-chip">⬡ <b>${esc(c.fixed_booster ? c.fixed_booster.toUpperCase() + (boosterGain(c) ? ' · ' + boosterGain(c).label : '') : (c.booster_code ? 'ÍMPETO A CONFIRMAR' : 'SEM ÍMPETO FIXO'))}</b></span>
        ${c.second_booster_slot && !fixedSecond ? `<button type="button" class="impeto-chip impeto-select" id="sim-booster2-btn">⬡ <b>${sim.secondBoosterId ? esc(boosterById(sim.secondBoosterId).name.toUpperCase()) + ' +1' : 'SELECIONAR ÍMPETO'}</b></button>` : ''}
      </div>
      ${(() => { const iv = impetoView(c, sim.alloc, effectiveAttributes, { proficiency: sim.proficiency, thresholds: state.thresholds, secondBoosterAttr: sim.secondBoosterId ? null : (sim.secondBoosterAttr || null), secondBoosterAttrs: boosterById(sim.secondBoosterId)?.attrs || [] });
        if (iv.state === 'com_efeito' && iv.rows.length) return `<div class="impacto" aria-label="Efeito do ímpeto, antes e depois">${iv.rows.map(r => `<div class="impacto-row"><span>${esc(ATTR_PT[r.attr] || r.attr)}</span><span>${r.before} → ${r.after}</span><b>+${r.delta}</b></div>`).join('')}</div>`;
        if (iv.state === 'sem_efeito') return `<div class="impacto is-unknown">Ímpeto ${esc(iv.name || '')}: efeito a confirmar — ganho não somado, sem origem confirmada.</div>`;
        return ''; })()}
      ${impetoOpen ? `<div class="impeto-sheet" role="dialog" aria-label="Selecionar ímpeto">
        <div class="sheet-handle" aria-hidden="true"><span></span></div>
        <h3>SELECIONAR ÍMPETO</h3>
        <input id="impeto-search" type="search" placeholder="Pesquisar" value="${esc(impetoQuery)}" aria-label="Pesquisar ímpeto">
        <div class="impeto-list">
          <button type="button" class="impeto-card${!sim.secondBoosterId ? ' active' : ''}" data-impeto=""><span class="impeto-hex">⬡</span><span><b>NENHUM</b><small>Sem 2º ímpeto</small></span></button>
          ${BASIC_BOOSTERS.filter(b => norm(b.name).includes(norm(impetoQuery))).map(b => `<button type="button" class="impeto-card${sim.secondBoosterId === b.id ? ' active' : ''}" data-impeto="${b.id}">
            <span class="impeto-hex">⬡</span><span class="impeto-info"><b>${esc(b.name.toUpperCase())} +1</b>
            <span class="impeto-attrs">${b.attrs.map(a => `<small>${esc(ATTR_PT[a] || a)} +1</small>`).join('')}</span></span></button>`).join('')}
        </div>
        <button type="button" class="btn" id="impeto-close">Fechar</button>
      </div>` : ''}
      ${c.booster_code && !c.fixed_booster ? '<p class="unverified" title="Efeito em decodificação, não somado"><span class="dot"></span>ímpeto a confirmar ⓘ</p>' : ''}
      <div class="meters" aria-label="Compatibilidade">${compatMeters({ fit: fitScore(c, c.position_main), spent, total: c.progression_points_total }).map(meterHTML).join('')}</div>
      <details class="coach-ficha" aria-label="Coach">
        <summary><span class="coach-line"><b>O que fazer com ele</b> · ${posCoach} · Overall estimado* <b>${ovr ?? '—'}</b></span><span class="coach-ver">Ver</span></summary>
        <ul>
          <li><b>${posCoach}</b> · ${esc(styleName(c.offensive_style_id))} · Overall estimado* <b>${ovr ?? '—'}</b> · Lv ${lvl ?? '—'}${c.max_level ? '/' + c.max_level : ''} <span class="coach-src">*proporcional, não oficial</span></li>
          ${remaining > 0 ? `<li>Faltam <b>${remaining} PTS</b> de ${c.progression_points_total}</li>` : `<li>Build fechada: <b>${spent}/${c.progression_points_total} PTS</b></li>`}
          ${oneAway.length ? `<li>A 1 ponto do +3: ${oneAway.slice(0,3).map(([k,e]) => `<b>${esc(ATTR_PT[k] || k)} ${e.effective - e.manager}→${e.effective - e.manager + 1}</b>`).join(' · ')}${oneAway.length > 3 ? ` +${oneAway.length - 3}` : ''} <span class="coach-src">estimativa comunidade · prof. ${sim.proficiency}</span></li>` : ''}
          ${c.second_booster_slot && !fixedSecond && !sim.secondBoosterId ? '<li>2º ímpeto livre: <b>+1 em 4 atributos</b> ao selecionar</li>' : ''}
        </ul>
      </details>
      <div class="prog-capsules" role="group" aria-label="Categorias de progressão">
        ${CATEGORIES.filter(x => x.id !== 'goalkeeping' || c.position_main === 'GK').map(x => `<button type="button" class="capsule${openCat === x.id ? ' active' : ''}" data-cat="${x.id}" aria-label="${x.name_pt}: ${sim.alloc[x.id] || 0} níveis">
          <small>${CAT_SHORT[x.id]}</small><strong>${sim.alloc[x.id] || 0}</strong></button>`).join('')}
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
          <button data-dec="${cat.id}" ${(sim.alloc[cat.id] || 0) === 0 ? 'disabled' : ''} aria-label="Diminuir ${cat.name_pt}">−</button>
          <b>${sim.alloc[cat.id] || 0}</b>
          <button data-inc="${cat.id}" ${((sim.alloc[cat.id] || 0) >= CATEGORY_MAX || levelCost((sim.alloc[cat.id] || 0) + 1) > remaining) ? 'disabled' : ''} aria-label="Aumentar ${cat.name_pt}">+</button>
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
    const savedList = state.builds[c.card_id]?.list || [];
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
    fixed.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => { sim.alloc[b.dataset.inc] = (sim.alloc[b.dataset.inc] || 0) + 1; msg = ''; draw(); }));
    fixed.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => { sim.alloc[b.dataset.dec] = Math.max(0, (sim.alloc[b.dataset.dec] || 0) - 1); msg = ''; draw(); }));
    const cc = $('#cat-close'); if (cc) cc.addEventListener('click', () => { openCat = null; draw(); });
    const b2 = $('#sim-booster2-btn'); if (b2) b2.addEventListener('click', () => { impetoOpen = true; draw(); $('#impeto-search')?.focus(); });
    const ic = $('#impeto-close'); if (ic) ic.addEventListener('click', () => { impetoOpen = false; draw(); });
    const is = $('#impeto-search'); if (is) is.addEventListener('input', () => { impetoQuery = is.value; const pos = is.selectionStart; draw(); const el = $('#impeto-search'); el.focus(); el.setSelectionRange(pos, pos); });
    host.querySelectorAll('[data-impeto]').forEach(b => b.addEventListener('click', () => { sim.secondBoosterId = b.dataset.impeto; sim.secondBoosterAttr = ''; impetoOpen = false; draw(); }));
    const persistBuilds = async () => storage.put('build:' + c.card_id, state.builds[c.card_id]);
    $('#sim-save').addEventListener('click', async () => {
      if (!state.builds[c.card_id]) state.builds[c.card_id] = { list: [] };
      const first = { name: state.builds[c.card_id].list[0]?.name || 'Minha build',
        ...sim, saved_at: new Date().toISOString() };
      state.builds[c.card_id].list[0] = first;
      await persistBuilds();
      msg = 'Ficha salva neste aparelho ✓'; draw();
      const sv = $('#sim-save');
      if (sv) { sv.classList.add('morphing', 'done');
        sv.innerHTML = '<svg class="check-draw" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg> Salvo'; }
      showToast('Ficha salva neste aparelho');
    });
    const saveNew = $('#build-save-new');
    if (saveNew) saveNew.addEventListener('click', guardOnce(async () => {
      if (!state.builds[c.card_id]) state.builds[c.card_id] = { list: [] };
      const name = $('#build-name').value.trim() || 'Build ' + (state.builds[c.card_id].list.length + 1);
      state.builds[c.card_id].list.push({ name, ...sim, saved_at: new Date().toISOString() });
      await persistBuilds();
      msg = `Build “${name}” salva ✓`; draw(); showToast(`Build “${name}” salva`);
    }));
    buildsPanel.querySelectorAll('[data-build-apply]').forEach(b => b.addEventListener('click', () => {
      const chosen = state.builds[c.card_id].list[Number(b.dataset.buildApply)];
      sim.alloc = { ...(chosen?.alloc || {}) };
      doc.querySelector('[data-ftab="geral"]').click();
      msg = `Build “${chosen?.name || ''}” aplicada ✓`; draw();
    }));
    buildsPanel.querySelectorAll('[data-build-del]').forEach(b => b.addEventListener('click', async () => {
      if (!armConfirm(b)) return;
      state.builds[c.card_id].list.splice(Number(b.dataset.buildDel), 1);
      await persistBuilds(); draw();
    }));
    const cw=$('#ficha-card-wrap'); if(cw) cw.addEventListener('click',()=>cw.classList.toggle('zoom')); bindCardTilt(cw);
    $('#sim-reset').addEventListener('click', () => { sim.alloc = {}; msg = ''; draw(); });
    const sug = $('#sim-suggest');
    if (sug) sug.addEventListener('click', () => { sim.alloc = suggestBuild(c); msg = 'Sugestão por regra aplicada ⓘ'; draw(); });
    storage.get('check:' + c.card_id).then(savedCheck => { if (!savedCheck) return;
      const set=(id,v)=>{const el=$(id); if(el&&v!=null) el.value=v;};
      set('#check-base',savedCheck.overallBase); set('#check-foot',savedCheck.strongFoot);
      set('#check-wfa',savedCheck.weakFootAccuracy); set('#check-wfu',savedCheck.weakFootUsage);
      set('#check-form',savedCheck.form); set('#check-injury',savedCheck.injuryResistance);
      set('#check-weight',savedCheck.weightKg); set('#check-age',savedCheck.age); }).catch(()=>{});
    const checkBtn = $('#check-run');
    if (checkBtn) checkBtn.addEventListener('click', async () => {
      const eff2 = effectiveAttributes(c, sim.alloc, { proficiency: sim.proficiency, thresholds: state.thresholds, secondBoosterAttr: sim.secondBoosterId ? null : (sim.secondBoosterAttr || null), secondBoosterAttrs: boosterById(sim.secondBoosterId)?.attrs || [] });
      const pairs = [['Overall', Number($('#check-ovr').value), estimateOverall(c, allocationCost(sim.alloc))],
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
        if (ov > 0) { await storage.put('gameovr:' + c.card_id, { value: ov, managerStyle: state.settings.managerStyle, proficiency: sim.proficiency, at: new Date().toISOString() });
          const el = $('#game-ovr'); if (el) el.innerHTML = `<small>No seu jogo</small><strong>${ov}</strong>`; } } catch {}
    });
    $('#build-share').addEventListener('click', async () => {
      const params = new URLSearchParams({ card: c.card_id });
      for (const x of CATEGORIES) if (sim.alloc[x.id]) params.set(CAT_SHORT[x.id], sim.alloc[x.id]);
      const url = location.origin + location.pathname + '?' + params.toString();
      try { await navigator.clipboard.writeText(url); $('#build-msg').textContent = 'Link copiado ✓'; }
      catch { $('#build-msg').textContent = url; }
    });
    $('#sim-export').addEventListener('click', async () => {
      const all = await storage.exportAll();
      const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
      const a = doc.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'efootball-coach-backup.json'; a.click(); URL.revokeObjectURL(a.href);
    });
    $('#sim-import').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        const res = await storage.importAll(obj);
        for (const [k, v] of res.entries) {
          if (k.startsWith('photo:')) state.photos[k.slice(6)] = v;
          if (k.startsWith('build:')) state.builds[k.slice(6)] = sanitizeBuilds(v);
        }
        render(); openDetail(c.card_id);
      } catch { $('#build-msg').textContent = 'Arquivo inválido — nada foi importado.'; }
    });
  };
  draw();
}

const setPendingAlloc = v => { pendingAlloc = v; };
return { openDetail, setPendingAlloc };
}
