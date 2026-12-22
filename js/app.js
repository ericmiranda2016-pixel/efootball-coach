import { frameClass, artUrl } from '../engine/media.js';
import { CATEGORIES, CATEGORY_MAX, allocationCost, categoryCost, levelCost, effectiveAttributes, estimateOverall, estimateLevel } from '../engine/progression.js';
import { storage } from '../engine/storage.js';
import { searchCatalog, rowToCard, addToSquad, removeFromSquad, inSquad } from '../engine/catalog.js';
const $ = s => document.querySelector(s);
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let cards = [], filter = 'all', styleNames = {}, photos = {}, thresholds = [], builds = {};
let catalogRows = null, catalogShown = 24, squadRows = []; // catálogo pesquisável + elenco do usuário (IndexedDB)
const TYPE_PT = { epic:'Epic', big_time:'Big Time', show_time:'Show Time', highlight:'Highlight', trending:'Trending', standard:'Standard', ballon_dor:'Bola de Ouro', featured:'Featured', legendary:'Legendary' };
const POS_PT = { GK:'GOL', RB:'LD', LB:'LE', CB:'ZAG', DMF:'VOL', CMF:'MLG', AMF:'MAT', SS:'SA', CF:'CA', RWF:'PD', LWF:'PE', RMF:'MD', LMF:'ME' };
const ATTR_PT = { attacking_awareness:'Consciência Ofensiva', ball_control:'Controle de Bola', dribbling:'Drible', tight_possession:'Condução Firme', low_pass:'Passe Rasteiro', lofted_pass:'Passe Alto', finishing:'Finalização', heading:'Cabeçada', set_piece_taking:'Bola Parada', curl:'Efeito', speed:'Velocidade', acceleration:'Aceleração', kicking_power:'Força do Chute', jumping:'Impulsão', physical_contact:'Contato Físico', balance:'Equilíbrio', stamina:'Resistência', defensive_awareness:'Consciência Defensiva', tackling:'Desarme', aggression:'Agressividade', defensive_engagement:'Engajamento Defensivo' };
const GROUPS = [
  ['Ataque', ['attacking_awareness','ball_control','dribbling','tight_possession','low_pass','lofted_pass','finishing','heading','set_piece_taking','curl']],
  ['Defesa', ['defensive_awareness','tackling','aggression','defensive_engagement']],
  ['Físico', ['speed','acceleration','kicking_power','jumping','physical_contact','balance','stamina']]
];
const MINI = { CF:[['speed','VEL'],['finishing','FIN'],['acceleration','ACE']], SS:[['dribbling','DRB'],['finishing','FIN'],['ball_control','CTR']],
  AMF:[['low_pass','PAS'],['ball_control','CTR'],['dribbling','DRB']], DMF:[['tackling','DES'],['defensive_awareness','DEF'],['low_pass','PAS']],
  CMF:[['low_pass','PAS'],['stamina','RES'],['ball_control','CTR']], CB:[['defensive_awareness','DEF'],['physical_contact','FIS'],['speed','VEL']],
  RB:[['speed','VEL'],['stamina','RES'],['lofted_pass','CRU']], LB:[['speed','VEL'],['stamina','RES'],['lofted_pass','CRU']], GK:[] };
const tier = v => v >= 90 ? '90' : v >= 80 ? '80' : v >= 70 ? '70' : v >= 60 ? '60' : 'low';
const styleName = id => id ? (styleNames[id] || id) : 'a confirmar';
const initials = name => name.split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase();
const versionUnknown = c => (c.unverified_fields || []).includes('card_type');

function miniHTML(c) {
  const a = c.base_attributes; if (!a) return '';
  const items = (MINI[c.position_main] || []).filter(([k]) => a[k] != null);
  if (!items.length) return '';
  return `<div class="mini">${items.map(([k,label]) => `<span>${label} <b class="t${tier(a[k])}">${a[k]}</b></span>`).join('')}</div>`;
}
function cardArt(c) {
  if (photos[c.card_id]) return `<img class="card-art" src="${photos[c.card_id]}" alt="" loading="lazy">`;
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
      ${c.box_origin && c.catalog_id ? `<p class="card-version${c.box_origin.length > 26 ? ' long-version' : ''}" title="${esc(c.box_origin)}">${esc(c.box_origin)}</p>` : ''}
      ${miniHTML(c)}
      ${un ? `<p class="unverified"><span class="dot"></span>${un} a confirmar</p>` : ''}
    </div>
  </button>`;
}
const pilotByArtId = () => new Map(cards.map(c => [c.external_refs?.efhub_id, c]).filter(([k]) => k));
function catalogCard(row) { return pilotByArtId().get(row[0]) || rowToCard(row); }
function render() {
  const q = $('#search').value;
  if (!catalogRows) {
    $('#catalog-status').textContent = 'Carregando catálogo de cartas…';
    $('#cards').innerHTML = cards.map(cardHTML).join('');
  } else {
    const { total, page } = searchCatalog(catalogRows, q, { type: filter, limit: catalogShown });
    $('#catalog-status').textContent = q.trim() || filter !== 'all'
      ? `${total} carta(s) encontrada(s) — mostrando ${page.length}`
      : `${catalogRows.length.toLocaleString('pt-BR')} cartas no catálogo — pesquise o jogador e escolha a sua versão. Maiores overalls primeiro:`;
    $('#cards').innerHTML = page.map((row, i) => cardHTML(catalogCard(row), i)).join('') || '<p>Nenhuma carta encontrada. Confira a grafia do nome.</p>';
    $('#load-more').hidden = page.length >= total;
  }
  const added = squadRows.map(row => catalogCard(row));
  $('#squad').innerHTML = [...cards, ...added].map(cardHTML).join('');
}
function attrRows(c, keys) {
  const a = c.base_attributes || {};
  const rows = keys.filter(k => a[k] != null).map(k =>
    `<div class="attr"><label>${ATTR_PT[k] || k}</label><b class="t${tier(a[k])}">${a[k]}</b><div class="bar"><i class="bg${tier(a[k])}" style="width:${Math.min(100, a[k])}%"></i></div></div>`).join('');
  return rows || '<p class="hint">Atributos a confirmar — sem fonte, sem número inventado.</p>';
}
function fichaStatus(c) {
  const pending = (c.unverified_fields || []).length;
  const blocked = c.progression_points_total == null || !c.base_attributes;
  if (blocked) return { ok: false, label: '⚠ Ficha pendente', detail: 'atributos/orçamento a confirmar' };
  if (pending) return { ok: false, label: `⚠ Ficha com ${pending} a confirmar`, detail: 'dados parciais confirmados em fonte' };
  return { ok: true, label: '✓ Ficha confirmada', detail: 'dados conferidos em fonte' };
}
// Frente 1: Hero Card domina a tela; a ficha completa vive recolhida no
// bottom sheet (fichaHTML) e só aparece ao tocar na carta ou no botão Ficha.
function detailHTML(c) {
  const photo = photos[c.card_id];
  const pos = esc(POS_PT[c.position_main] || c.position_main || '');
  const st = fichaStatus(c);
  const art = placeholderHTML(c, pos, true) + (photo
    ? `<img class="hero-card-art" src="${photo}" alt="Foto local de ${esc(c.player_name)}">`
    : (artUrl(c)
      ? `<img class="hero-card-art" src="${artUrl(c)}" alt="Carta completa de ${esc(c.player_name)}" referrerpolicy="no-referrer" onerror="this.remove()">`
      : ''));
  return `<div class="hero-view ${frameClass(c.card_type)}" role="dialog" aria-modal="true" aria-label="Carta de ${esc(c.player_name)}">
    <div class="hero-topbar">
      <span class="badge">${versionUnknown(c) ? 'Versão a confirmar' : esc(TYPE_PT[c.card_type] || c.card_type)}</span>
      <button class="icon-btn" id="close-sheet" aria-label="Fechar carta">✕</button>
    </div>
    <button type="button" class="hero-stage" id="hero-stage" aria-label="Abrir ficha de ${esc(c.player_name)}" aria-haspopup="dialog" aria-expanded="false" aria-controls="ficha-sheet">
      <span class="hero-card">${art}</span>
    </button>
    <h2 class="hero-name">${esc(c.player_name)}</h2>
    <div class="micro-signals" aria-label="Resumo da carta">
      <span><small>Máx</small><strong>${c.overall_max_confirmed ?? '—'}</strong></span>
      <span><small>Posição</small><strong>${pos || '—'}</strong></span>
      <span class="${st.ok ? 'micro-ok' : 'micro-pending'}"><small>Status</small><strong>${esc(st.label)}</strong></span>
    </div>
    <div class="hero-actions">
      <button type="button" class="btn primary hero-ficha-btn" id="open-ficha" aria-haspopup="dialog" aria-expanded="false" aria-controls="ficha-sheet">Ficha</button>
      <div class="actions" id="squad-actions"></div>
      <label class="btn" for="photo-input">${photo ? 'Trocar foto/print' : 'Adicionar foto/print'}</label>
      <input id="photo-input" type="file" accept="image/*" hidden>
      ${photo ? '<button class="btn" id="remove-photo">Remover foto</button>' : ''}
    </div>
    <p class="hint hero-hint">Toque na carta para abrir a ficha. A foto fica só neste aparelho.</p>
    <div class="ficha-layer" id="ficha-layer" hidden>
      <div class="ficha-backdrop" id="ficha-backdrop"></div>
      <section class="ficha-sheet" id="ficha-sheet" role="dialog" aria-modal="true" aria-label="Ficha de ${esc(c.player_name)}" data-size="half">
        <div class="ficha-handle" id="ficha-handle" role="button" tabindex="0" aria-label="Arraste para expandir ou recolher a ficha"><span></span></div>
        <div class="ficha-head">
          <h3>Ficha · ${esc(c.player_name)}</h3>
          <div class="ficha-head-actions">
            <button type="button" class="btn ficha-expand" id="ficha-expand" aria-expanded="false">Expandir</button>
            <button type="button" class="icon-btn" id="close-ficha" aria-label="Fechar ficha">✕</button>
          </div>
        </div>
        <div class="ficha-scroll" id="ficha-scroll">${fichaHTML(c)}</div>
      </section>
    </div>
  </div>`;
}
function fichaHTML(c) {
  const meta = [
    ['Nível máximo', c.max_level ? 'Lv ' + c.max_level : 'a confirmar'],
    ['Orçamento', c.progression_points_total != null ? c.progression_points_total + ' pontos' : 'a confirmar'],
    ['Ímpeto fixo', c.fixed_booster || 'a confirmar'],
    ['Segundo ímpeto', c.second_booster_slot == null ? 'a confirmar' : c.second_booster_slot ? 'tem slot' : 'sem slot'],
    ['Box', c.box_origin || 'a confirmar'],
    ['Lançamento', c.release_date || 'a confirmar'],
    ['Pé dominante', c.strong_foot || 'a confirmar'],
    ['Altura', c.height_cm ? c.height_cm + ' cm' : 'a confirmar']
  ];
  const factory = c.factory_skills?.length
    ? `<div class="skill-list">${c.factory_skills.map(s => `<span>${esc(s)}</span>`).join('')}</div>`
    : '<p class="hint">Habilidades de fábrica a confirmar.</p>';
  const special = c.special_skills?.length
    ? `<div class="skill-list">${c.special_skills.map(s => `<span class="special">★ ${esc(s)}</span>`).join('')}</div>` : '';
  const sources = (c.sources || []).map(s =>
    `${esc(s.name || s.type)}${s.url ? ' — ' + esc(s.url) : ''} (conferido ${esc(s.checked_at || '')})${s.note ? ' · ' + esc(s.note) : ''}`).join('<br>');
  const st = fichaStatus(c);
  return `
    <div class="ficha-summary">
      <div><small>Overall na arte (Lv1)</small><strong>${c.overall_base ?? 'a confirmar'}</strong></div>
      <div><small>Overall máximo confirmado</small><strong>${c.overall_max_confirmed ?? '—'}</strong></div>
      <div><small>Posição · clube/seleção</small><strong>${esc(POS_PT[c.position_main] || c.position_main || '')} · ${esc(c.club_or_nation || 'clube a confirmar')}</strong></div>
      <div><small>Status da ficha</small><strong class="${st.ok ? 'micro-ok' : 'micro-pending'}">${esc(st.label)}</strong></div>
    </div>
    <div class="styles">⚔ Ofensivo: ${esc(styleName(c.offensive_style_id))}<br>🛡 Defensivo: ${esc(styleName(c.defensive_style_id))}</div>
    ${c.overall_note ? `<p class="sub">${esc(c.overall_note)}</p>` : ''}
    <div class="meta-grid">${meta.map(([k,v]) => `<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div>
    <p class="hint" style="font-size:12.5px">Atributos base no nível 1, sem ficha, ímpeto ou técnico.</p>
    ${GROUPS.map(([g, keys]) => `<h4>${g}</h4>${attrRows(c, keys)}`).join('')}
    ${special ? `<h4>Habilidades especiais</h4>${special}` : ''}
    <h4>Habilidades de fábrica</h4>${factory}
    <h4>Slots ensinados (5)</h4>
    <div class="slots">${[1,2,3,4,5].map(n => `<div>slot ${n}<br>livre</div>`).join('')}</div>
    <div id="simulator"></div>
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
    if (row) return rowToCard(row);
  }
  return null;
}
function openDetail(cardId) {
  const c = findCard(cardId); if (!c) return;
  const host = $('#sheet-host');
  host.innerHTML = detailHTML(c);
  document.body.classList.add('hero-open');
  const closeAll = () => { host.innerHTML = ''; document.body.classList.remove('hero-open'); document.removeEventListener('keydown', onKey); };
  const layer = $('#ficha-layer'), sheet = $('#ficha-sheet');
  const setExpanded = full => {
    sheet.dataset.size = full ? 'full' : 'half';
    $('#ficha-expand').textContent = full ? 'Recolher' : 'Expandir';
    $('#ficha-expand').setAttribute('aria-expanded', String(full));
  };
  const openFicha = () => {
    layer.hidden = false;
    $('#hero-stage').setAttribute('aria-expanded', 'true');
    $('#open-ficha').setAttribute('aria-expanded', 'true');
    $('#close-ficha').focus();
  };
  const closeFicha = () => {
    layer.hidden = true; setExpanded(false);
    $('#hero-stage').setAttribute('aria-expanded', 'false');
    $('#open-ficha').setAttribute('aria-expanded', 'false');
    $('#open-ficha').focus();
  };
  const onKey = e => {
    if (e.key !== 'Escape') return;
    if (!layer.hidden) closeFicha(); else closeAll();
  };
  document.addEventListener('keydown', onKey);
  $('#close-sheet').addEventListener('click', closeAll);
  $('#hero-stage').addEventListener('click', openFicha);
  $('#open-ficha').addEventListener('click', openFicha);
  $('#close-ficha').addEventListener('click', closeFicha);
  $('#ficha-backdrop').addEventListener('click', closeFicha);
  $('#ficha-expand').addEventListener('click', () => setExpanded(sheet.dataset.size !== 'full'));
  // Arrastar só pela alça: o conteúdo rola por dentro sem fechar o sheet.
  const handle = $('#ficha-handle');
  let dragY = null;
  handle.addEventListener('pointerdown', e => { dragY = e.clientY; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener('pointerup', e => {
    if (dragY == null) return;
    const dy = e.clientY - dragY; dragY = null;
    if (dy < -48) setExpanded(true);
    else if (dy > 48) { if (sheet.dataset.size === 'full') setExpanded(false); else closeFicha(); }
  });
  handle.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpanded(sheet.dataset.size !== 'full'); }
  });
  $('#photo-input').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    const dataUrl = await compressPhoto(file);
    await storage.put('photo:' + c.card_id, dataUrl);
    photos[c.card_id] = dataUrl; render(); openDetail(c.card_id);
  });
  renderSimulator(c);
  const sa = $('#squad-actions');
  const artIdC = c.external_refs?.efhub_id;
  if (artIdC) {
    const row = (catalogRows || []).find(r => r[0] === artIdC) || squadRows.find(r => r[0] === artIdC);
    const isPilot = cards.some(x => x.card_id === c.card_id);
    if (row && !isPilot) {
      const mine = inSquad(squadRows, artIdC);
      sa.innerHTML = mine
        ? '<button class="btn danger" id="squad-toggle">Remover do meu elenco</button>'
        : '<button class="btn" id="squad-toggle">＋ Adicionar ao meu elenco</button>';
      $('#squad-toggle').addEventListener('click', async () => {
        squadRows = mine ? removeFromSquad(squadRows, artIdC) : addToSquad(squadRows, row);
        await storage.put('squad:added', squadRows);
        render(); openDetail(c.card_id);
      });
    } else if (isPilot) {
      sa.innerHTML = '<p class="hint hero-pilot">Carta do elenco piloto do Eric.</p>';
    }
  }
  const rm = $('#remove-photo');
  if (rm) rm.addEventListener('click', async () => {
    await storage.remove('photo:' + c.card_id);
    delete photos[c.card_id]; render(); openDetail(c.card_id);
  });
  $('#close-sheet').focus();
}

// ---- Simulador de ficha ajustável ----
function renderSimulator(c) {
  const host = $('#simulator'); if (!host) return;
  if (c.progression_points_total == null || !c.base_attributes) {
    host.innerHTML = `<h4>Ficha ajustável</h4><p class="hint">Simulador bloqueado: ${c.progression_points_total == null ? 'orçamento de pontos' : 'atributos base'} a confirmar nesta carta. Sem fonte, sem número inventado.</p>`;
    return;
  }
  const saved = builds[c.card_id] || {};
  const state = { alloc: { ...(saved.alloc || {}) }, proficiency: saved.proficiency ?? 90, secondBoosterAttr: saved.secondBoosterAttr || '' };
  const fixedSecond = (c.booster_effects || []).some(b => b.slot === 2 && b.fixed);
  const draw = () => {
    const spent = allocationCost(state.alloc);
    const remaining = c.progression_points_total - spent;
    const eff = effectiveAttributes(c, state.alloc, { proficiency: state.proficiency, thresholds, secondBoosterAttr: state.secondBoosterAttr || null });
    const ovr = estimateOverall(c, spent), lvl = estimateLevel(c, spent);
    host.innerHTML = `<h4>Ficha ajustável</h4>
      <div class="sim-head">
        <div><small>Overall estimado*</small><strong class="sim-ovr">${ovr ?? '—'}</strong></div>
        <div><small>Nível estimado</small><strong>Lv ${lvl ?? '—'}${c.max_level ? ' / ' + c.max_level : ''}</strong></div>
        <div><small>Pontos</small><strong class="${remaining < 0 ? 't60' : ''}">${spent} / ${c.progression_points_total}</strong></div>
      </div>
      <div class="bar sim-bar"><i class="${remaining < 0 ? 'bg60' : 'bg90'}" style="width:${Math.min(100, spent / c.progression_points_total * 100)}%"></i></div>
      <p class="hint" style="font-size:12px">*Estimativa proporcional aos pontos gastos entre o overall base Lv1 (${c.overall_base ?? 'a confirmar'}) e o máximo confirmado (${c.overall_max_confirmed ?? '—'}). Atributos efetivos = base + progressão + ímpeto + técnico (teto +3).</p>
      ${c.unverified_fields?.includes('booster_effects') ? '<p class="unverified"><span class="dot"></span>efeito do ímpeto fixo a confirmar — não somado</p>' : ''}
      <label class="sim-row"><span>Proficiência do técnico</span>
        <select id="sim-prof">${[0,85,88,89,90].map(p => `<option value="${p}" ${state.proficiency === p ? 'selected' : ''}>${p === 0 ? 'sem técnico' : p}</option>`).join('')}</select></label>
      ${c.second_booster_slot && !fixedSecond ? `<label class="sim-row"><span>Segundo ímpeto (+1)</span>
        <select id="sim-booster2"><option value="">nenhum</option>${Object.keys(c.base_attributes).map(a => `<option value="${a}" ${state.secondBoosterAttr === a ? 'selected' : ''}>${ATTR_PT[a] || a}</option>`).join('')}</select></label>` : ''}
      ${CATEGORIES.map(cat => {
        const lv = state.alloc[cat.id] || 0;
        const next = lv < CATEGORY_MAX ? levelCost(lv + 1) : null;
        return `<div class="sim-cat"><div class="sim-cat-info"><strong>${cat.name_pt}</strong><small>${cat.attrs.map(a => ATTR_PT[a] || a).join(' · ')}</small></div>
          <div class="stepper"><button data-dec="${cat.id}" ${lv === 0 ? 'disabled' : ''} aria-label="Diminuir ${cat.name_pt}">−</button>
          <b>${lv}</b>
          <button data-inc="${cat.id}" ${next == null || next > remaining ? 'disabled' : ''} aria-label="Aumentar ${cat.name_pt}">+</button></div>
          <small class="sim-cost">${categoryCost(lv)} pts${next != null ? ' · próx. ' + next : ''}</small></div>`;
      }).join('')}
      <div class="actions">
        <button class="btn primary" id="sim-save">Salvar ficha</button>
        <button class="btn" id="sim-reset">Zerar</button>
        <button class="btn" id="sim-export">Exportar backup</button>
        <label class="btn" for="sim-import">Importar backup</label>
        <input id="sim-import" type="file" accept="application/json" hidden>
      </div>
      <p class="hint" id="sim-msg" style="font-size:12.5px"></p>
      <h4>Atributos efetivos</h4>
      ${GROUPS.map(([g, keys]) => `<h5>${g}</h5>` + keys.filter(k => eff[k]).map(k => {
        const e = eff[k];
        return `<div class="attr"><label>${ATTR_PT[k] || k}${e.sweetSpot ? ' <span class="sweet" title="Ponto doce do técnico: bônus +3">●+3</span>' : ''}${e.oneAway ? ' <span class="oneaway" title="A 1 ponto do bônus +3 do técnico">○ a 1 do +3</span>' : ''}</label>
        <b class="t${tier(e.effective)}">${e.effective}</b>
        <div class="bar"><i class="bg${tier(e.effective)}" style="width:${Math.min(100, e.effective)}%"></i></div>
        <small class="attr-break">${e.base}${e.progression ? ' +' + e.progression + ' prog.' : ''}${e.booster ? ' +' + e.booster + ' ímpeto' : ''}${e.manager ? ' +' + e.manager + ' técnico' : ''}</small></div>`;
      }).join('')).join('')}`;
    host.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => { state.alloc[b.dataset.inc] = (state.alloc[b.dataset.inc] || 0) + 1; draw(); }));
    host.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => { state.alloc[b.dataset.dec] = Math.max(0, (state.alloc[b.dataset.dec] || 0) - 1); draw(); }));
    $('#sim-prof').addEventListener('change', e => { state.proficiency = Number(e.target.value); draw(); });
    const b2 = $('#sim-booster2'); if (b2) b2.addEventListener('change', e => { state.secondBoosterAttr = e.target.value; draw(); });
    $('#sim-save').addEventListener('click', async () => {
      builds[c.card_id] = { ...state, saved_at: new Date().toISOString() };
      await storage.put('build:' + c.card_id, builds[c.card_id]);
      $('#sim-msg').textContent = 'Ficha salva neste aparelho ✓';
    });
    $('#sim-reset').addEventListener('click', () => { state.alloc = {}; draw(); });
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
        await storage.importAll(obj);
        for (const [k, v] of Object.entries(obj)) {
          if (k.startsWith('photo:')) photos[k.slice(6)] = v;
          if (k.startsWith('build:')) builds[k.slice(6)] = v;
        }
        render(); openDetail(c.card_id);
      } catch { $('#sim-msg').textContent = 'Arquivo inválido — nada foi importado.'; }
    });
  };
  draw();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-card]'); if (b) openDetail(b.dataset.card);
});
async function boot() {
  const index = await (await fetch('data/index.json')).json();
  $('#data-version').textContent = 'base ' + index.data_version;
  const styles = await (await fetch('data/meta/individual_styles.json')).json();
  for (const s of [...(styles.offensive_styles || []), ...(styles.defensive_styles || [])]) styleNames[s.id] = s.name_pt;
  try { thresholds = (await (await fetch('data/meta/manager_thresholds.json')).json()).thresholds || []; } catch {}
  for (const p of index.boxes) { const box = await (await fetch('data/' + p)).json(); cards.push(...box.cards); }
  try {
    const all = await storage.exportAll();
    for (const [k, v] of Object.entries(all || {})) { if (k.startsWith('photo:')) photos[k.slice(6)] = v; if (k.startsWith('build:')) builds[k.slice(6)] = v; if (k === 'squad:added' && Array.isArray(v)) squadRows = v; }
  } catch { /* sem IndexedDB: app segue sem foto local */ }
  const types = ['all', 'epic', 'big_time', 'show_time', 'highlight', 'trending', 'featured', 'legendary', 'standard'];
  $('#chips').innerHTML = types.map(t => `<button data-t="${t}" class="${t === 'all' ? 'active' : ''}">${t === 'all' ? 'Todas' : TYPE_PT[t] || t}</button>`).join('');
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.t; catalogShown = 24; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('active', x === b)); render(); });
  let timer; $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { catalogShown = 24; render(); }, 150); });
  $('#load-more').addEventListener('click', () => { catalogShown += 24; render(); });
  render();
  try {
    const cat = await (await fetch('data/catalog_index.json')).json();
    catalogRows = cat.cards || [];
    $('#data-version').textContent = 'base ' + index.data_version + ' · catálogo ' + catalogRows.length.toLocaleString('pt-BR') + ' cartas (' + (cat.generated_at || '') + ')';
  } catch { $('#catalog-status').textContent = 'Catálogo não carregou — mostrando o elenco piloto.'; }
  render();
}
// Frente 3: dock Liquid Glass com indicador deslizante + deslize lateral
// protegido entre páginas. O gesto só vale dentro de <main> (carta hero e
// folha da ficha vivem fora, então nunca brigam), fora de campos de texto,
// longe das bordas (gesto do sistema) e com intenção horizontal clara.
const VIEWS = ['catalogo', 'elenco'];
let currentView = 'catalogo';
function setView(view, dir = 0) {
  if (!VIEWS.includes(view)) return;
  currentView = view;
  document.querySelectorAll('#tabs button[data-view]').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $('#tabs').style.setProperty('--tab-i', VIEWS.indexOf(view));
  for (const v of VIEWS) {
    const sec = $('#view-' + v);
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
      e.target.closest('input,select,textarea')) { swipe = null; return; }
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
function showUpdateBanner(reg) {
  const banner = $('#update-banner'); if (!banner || !banner.hidden) return;
  banner.hidden = false;
  $('#update-now').onclick = () => {
    sessionStorage.setItem('ef-update-accepted', '1');
    const waiting = reg?.waiting || reg?.installing;
    if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
    // controllerchange recarrega; se não houver troca, recarrega direto.
    setTimeout(() => location.reload(), 600);
  };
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
    const checkUpdate = () => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg);
      reg.update().catch(() => {});
    };
    checkUpdate();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
    window.addEventListener('focus', checkUpdate);
    // Página aberta durante uma publicação: checa a cada 5 min e o banner
    // aparece sem precisar sair e voltar (updatefound -> installed -> banner).
    setInterval(checkUpdate, 5 * 60 * 1000);
  }).catch(() => {});
}
boot();
