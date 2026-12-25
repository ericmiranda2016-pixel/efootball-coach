// .161 Pacote 5 fatia 4: aba Inicio/Home (hero Prontidao 7 pilares,
// Proxima melhoria, lista densa, descoberta e catalogo/busca/filtros)
// movida verbatim de js/app.js, sem mudar comportamento.
// Interface: initHome({ query, state, cardHTML, visibleCards,
// catalogCard, squadCards, currentAssignment, currentManager, styleName,
// loadCardDetail, setView, getRenderSquad, skeletonHTML, emptyState,
// reducedMotion }) -> { render, renderReadiness, bindCatalogControls }
// state com getters/setters: estado segue sendo do app.js (boot/refresh).
// Sem importar app.js: ficha/elenco/time entram injetados.
import { artUrl } from '../../engine/media.js';
import { searchCatalog } from '../../engine/catalog.js';
import { trending, recentPacks, formatPackDate } from '../../engine/discovery.js';
import { squadDiagnosis } from '../../engine/diagnosis.js';
import { computeReadiness, readinessTone } from '../../engine/readiness.js';
import { TEAM_STYLES, managerProficiency } from '../../engine/managers.js';
import { TYPE_PT, POS_PT, DETAIL_ATTRS } from '../textos.js';
import { esc, initials, needsCardDetail } from '../util.js';

export function initHome({ query = s => document.querySelector(s), state, cardHTML, visibleCards, catalogCard, squadCards, currentAssignment, currentManager, styleName, loadCardDetail, setView, getRenderSquad, skeletonHTML, emptyState, reducedMotion }) {
const $ = query;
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

function rowHTML(c, i = 0) {
  const pos = esc(POS_PT[c.position_main] || c.position_main || '');
  const url = state.photos[c.card_id] || artUrl(c);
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
  if (!state.catalogRows) { host.innerHTML = ''; return; }
  const mine = [...visibleCards(), ...state.squadRows.map(row => catalogCard(row))].sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0));
  const packs = recentPacks(state.catalogRows, 3, 12);
  host.innerHTML =
    `<section class="rail-section"><div class="rail-head"><h2>Maiores overalls</h2></div>
      <p class="rail-sub">Maiores overalls do catálogo — toque para abrir a ficha.</p>
      <div class="row-list">${trending(state.catalogRows, 16).map(row => catalogCard(row))
        .sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0))
        .slice(0, 8).map(rowHTML).join('')}</div></section>` +
    `<section class="rail-section"><div class="rail-head"><h2>Pacotes recentes</h2></div>
      <p class="rail-sub">Lotes mais recentes do índice, agrupados pela data da fonte.</p>
      ${packs.map((p, pi) => `<div class="pack-head"><h3>Lote de ${formatPackDate(p.date)}</h3><span>${p.total} cartas</span><button type="button" class="rail-link" data-pack="${pi}">Ver lote →</button></div>
        <div class="rail">${p.rows.map((row, i) => cardHTML(catalogCard(row), i)).join('')}</div>`).join('')}
    </section>`;
  host.querySelectorAll('[data-pack]').forEach(b => b.addEventListener('click', () => {
    const p = packs[Number(b.dataset.pack)];
    state.packView = { label: 'Lote de ' + formatPackDate(p.date), rows: p.allRows };
    state.catalogShown = 48; render(); window.scrollTo({ top: 0 });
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
        if (!$('#search').value.trim() && state.filter === 'all' && !state.packView && !host.hidden) renderReadiness();
      });
    }
  }
  const diag = squadDiagnosis(assignment, { styleId: state.settings.managerStyleId, managerId: state.settings.managerId, proficiency: state.settings.managerProf, thresholds: state.thresholds, rules: state.tacticalRules });
  const styleAlerts = diag.alerts.filter(a => ['defensive_line','fluid_formation','attack','stamina'].includes(a.category)).length;
  const mgr = currentManager();
  const bestProf = mgr ? Math.max(...TEAM_STYLES.map(st => managerProficiency(mgr, st.id) ?? -1)) : -1;
  const slots = assignment.slots.map(s => ({ ...s, hasBuild: Boolean(s.card?._withBuild) }));
  const r = computeReadiness({ slots, pending: readinessPending,
    manager: mgr ? { proficiency: managerProficiency(mgr, state.settings.managerStyleId), bestProficiency: bestProf > 0 ? bestProf : null, styleName: state.settings.managerStyle } : null,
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
  const discovering = !q.trim() && state.filter === 'all' && !state.packView;
  $('#discovery').hidden = !discovering;
  const readinessHost = $('#readiness'); if (readinessHost) { readinessHost.hidden = !discovering; if (discovering) renderReadiness(); }
  if (!state.catalogRows) {
    $('#catalog-status').textContent = 'Carregando catálogo de cartas…';
    $('#discovery').innerHTML = skeletonHTML(4,'Carregando catálogo','card');
    $('#cards').innerHTML = visibleCards().map(cardHTML).join('');
  } else {
    if (discovering) renderDiscovery();
    // Ordena pelo overall EXIBIDO (carta piloto pode diferir 1 ponto do índice).
    const byShown = rows => rows.map(row => catalogCard(row))
      .sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0));
    const found = state.packView && !q.trim() && state.filter === 'all'
      ? { total: state.packView.rows.length, page: byShown(state.packView.rows).slice(0, state.catalogShown) }
      : (() => { const r = searchCatalog(state.catalogRows, q, { type: state.filter, limit: state.catalogRows.length });
          return { total: r.total, page: q.trim() ? r.page.slice(0, state.catalogShown).map(row => catalogCard(row))
            : byShown(r.page).slice(0, state.catalogShown) }; })();
    const { total, page } = found;
    $('#catalog-status').textContent = discovering
      ? `Catálogo completo · ${state.catalogRows.length.toLocaleString('pt-BR')} cartas — maiores overalls primeiro`
      : state.packView && !q.trim() && state.filter === 'all'
        ? `${state.packView.label} · ${total} cartas — limpe a busca ou toque em Todas para voltar`
        : `${total} carta(s) encontrada(s) — mostrando ${page.length}`;
    const asList = Boolean(q.trim());
    $('#cards').className = asList ? 'row-list search-list' : 'grid';
    $('#cards').innerHTML = page.map((c, i) => asList ? rowHTML(c, i) : cardHTML(c, i)).join('') || emptyState('busca','Nenhuma carta encontrada','Confira a grafia do nome ou limpe a busca.');
    $('#load-more').hidden = page.length >= total;
  }
  getRenderSquad()();
}

function bindCatalogControls() {
  const types = ['all', 'epic', 'big_time', 'show_time', 'highlight', 'trending', 'featured', 'legendary', 'standard'];
  $('#chips').innerHTML = types.map(t => `<button data-t="${t}" class="${t === 'all' ? 'active' : ''}">${t === 'all' ? 'Todas' : TYPE_PT[t] || t}</button>`).join('');
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.filter = b.dataset.t; state.catalogShown = 24; state.packView = null; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('active', x === b)); render(); });
  // .137 busca: botao liquid glass transparente expande suave no toque.
  const searchShell = $('#search-shell'), searchInput = $('#search');
  const setSearchOpen = open => {
    searchShell.classList.toggle('search-shell-open', open);
    $('#search-toggle').setAttribute('aria-expanded', String(open));
    searchInput.tabIndex = open ? 0 : -1;
    $('#search-clear').tabIndex = open ? 0 : -1;
    if (open) searchInput.focus();
  };
  $('#search-toggle').addEventListener('click', () => { if (state.currentView !== 'catalogo') setView('catalogo'); setSearchOpen(true); });
  $('#search-clear').addEventListener('click', () => {
    searchInput.value = ''; state.catalogShown = 24; state.packView = null; render();
    setSearchOpen(false); $('#search-toggle').focus();
  });
  searchInput.addEventListener('focus', () => searchInput.classList.add('search-open'));
  searchInput.addEventListener('blur', () => {
    searchInput.classList.remove('search-open');
    if (!searchInput.value) setTimeout(() => { if (document.activeElement !== searchInput) setSearchOpen(false); }, 150);
  });
  let timer; $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.catalogShown = 24; state.packView = null; render(); }, 150); });
  $('#load-more').addEventListener('click', () => { state.catalogShown += 24; render(); });
  // .162: a linha de managerStyleId que vivia aqui era do boot do app.js
  // (settings/styleIdFromPt fora de escopo neste modulo): ReferenceError
  // abortava boot() antes do fetch do catalogo. O boot segue fazendo isso
  // logo apos bindCatalogControls(), no app.js.
}
return { render, renderReadiness, bindCatalogControls };
}
