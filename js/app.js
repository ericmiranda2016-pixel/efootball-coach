import { frameClass } from '../engine/media.js';
import { storage } from '../engine/storage.js';
const $ = s => document.querySelector(s);
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let cards = [], filter = 'all', styleNames = {}, photos = {};
const TYPE_PT = { epic:'Epic', big_time:'Big Time', show_time:'Show Time', highlight:'Highlight', trending:'Trending', standard:'Standard', ballon_dor:'Bola de Ouro' };
const POS_PT = { GK:'GOL', RB:'LD', LB:'LE', CB:'ZAG', DMF:'VOL', CMF:'MLG', AMF:'MAT', SS:'SA', CF:'CA' };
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
function cardHTML(c, i) {
  const un = c.unverified_fields?.length;
  const photo = photos[c.card_id] ? `<img class="photo" src="${photos[c.card_id]}" alt="">` : '';
  return `<button type="button" class="card ${frameClass(c.card_type)}" style="--i:${i}" data-card="${esc(c.card_id)}" data-initials="${esc(initials(c.player_name))}" aria-label="Abrir detalhe de ${esc(c.player_name)}">
    ${photo}
    <div class="card-top"><div><div class="overall">${c.overall_max_confirmed ?? '—'}</div><div class="pos">${esc(POS_PT[c.position_main] || c.position_main || '')}</div></div>
    <span class="badge">${versionUnknown(c) ? 'Versão a confirmar' : esc(TYPE_PT[c.card_type] || c.card_type)}</span></div>
    <h3>${esc(c.player_name)}</h3>
    <p class="sub">${esc(c.club_or_nation || 'clube a confirmar')}</p>
    <div class="styles">⚔ ${esc(styleName(c.offensive_style_id))}<br>🛡 ${esc(styleName(c.defensive_style_id))}</div>
    ${miniHTML(c)}
    ${un ? `<p class="unverified"><span class="dot"></span>${un} campo(s) a confirmar</p>` : ''}
  </button>`;
}
function render() {
  const q = norm($('#search').value);
  const list = cards.filter(c => (filter === 'all' || c.card_type === filter) && norm(c.player_name).includes(q)).slice(0, 24);
  $('#cards').innerHTML = list.map(cardHTML).join('') || '<p>Nenhuma carta encontrada.</p>';
  $('#squad').innerHTML = cards.map(cardHTML).join('');
}
function attrRows(c, keys) {
  const a = c.base_attributes || {};
  const rows = keys.filter(k => a[k] != null).map(k =>
    `<div class="attr"><label>${ATTR_PT[k] || k}</label><b class="t${tier(a[k])}">${a[k]}</b><div class="bar"><i class="bg${tier(a[k])}" style="width:${Math.min(100, a[k])}%"></i></div></div>`).join('');
  return rows || '<p class="hint">Atributos a confirmar — sem fonte, sem número inventado.</p>';
}
function detailHTML(c) {
  const photo = photos[c.card_id];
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
  return `<div class="sheet" role="dialog" aria-label="Detalhe de ${esc(c.player_name)}">
    <div class="sheet-head"><span class="badge">${versionUnknown(c) ? 'Versão a confirmar' : esc(TYPE_PT[c.card_type] || c.card_type)}</span>
    <button class="icon-btn" id="close-sheet" aria-label="Fechar">✕</button></div>
    <div class="hero ${frameClass(c.card_type)}">
      ${photo ? `<img class="hero-photo" src="${photo}" alt="Foto local de ${esc(c.player_name)}">` : ''}
      <div class="overall">${c.overall_max_confirmed ?? '—'}</div>
      <div class="pos">${esc(POS_PT[c.position_main] || c.position_main || '')} · ${esc(c.club_or_nation || 'clube a confirmar')}</div>
      <h2>${esc(c.player_name)}</h2>
      <div class="styles">⚔ Ofensivo: ${esc(styleName(c.offensive_style_id))}<br>🛡 Defensivo: ${esc(styleName(c.defensive_style_id))}</div>
      ${c.overall_note ? `<p class="sub" style="color:var(--text-secondary);font-size:12.5px">${esc(c.overall_note)}</p>` : ''}
    </div>
    <div class="meta-grid">${meta.map(([k,v]) => `<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div>
    <p class="hint" style="font-size:12.5px">Atributos base no nível 1, sem ficha, ímpeto ou técnico.</p>
    ${GROUPS.map(([g, keys]) => `<h4>${g}</h4>${attrRows(c, keys)}`).join('')}
    ${special ? `<h4>Habilidades especiais</h4>${special}` : ''}
    <h4>Habilidades de fábrica</h4>${factory}
    <h4>Slots ensinados (5)</h4>
    <div class="slots">${[1,2,3,4,5].map(n => `<div>slot ${n}<br>livre</div>`).join('')}</div>
    <div class="actions">
      <label class="btn primary" for="photo-input">${photo ? 'Trocar foto/print' : 'Adicionar foto/print'}</label>
      <input id="photo-input" type="file" accept="image/*" hidden>
      ${photo ? '<button class="btn" id="remove-photo">Remover foto</button>' : ''}
    </div>
    <p class="hint" style="font-size:12.5px">A foto fica só neste aparelho (IndexedDB), nunca sobe para o repositório.</p>
    ${c.unverified_fields?.length ? `<h4>A confirmar</h4><p class="unverified"><span class="dot"></span>${esc(c.unverified_fields.join(', '))}</p>` : ''}
    <h4>Fontes</h4><p class="sources">${sources || '—'}</p>
  </div>`;
}
async function compressPhoto(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
function openDetail(cardId) {
  const c = cards.find(x => x.card_id === cardId); if (!c) return;
  const host = $('#sheet-host');
  host.innerHTML = `<div class="sheet-backdrop">${detailHTML(c)}</div>`;
  host.querySelector('.sheet-backdrop').addEventListener('click', e => { if (e.target.classList.contains('sheet-backdrop')) host.innerHTML = ''; });
  $('#close-sheet').addEventListener('click', () => host.innerHTML = '');
  $('#photo-input').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    const dataUrl = await compressPhoto(file);
    await storage.put('photo:' + c.card_id, dataUrl);
    photos[c.card_id] = dataUrl; render(); openDetail(c.card_id);
  });
  const rm = $('#remove-photo');
  if (rm) rm.addEventListener('click', async () => {
    await storage.remove('photo:' + c.card_id);
    delete photos[c.card_id]; render(); openDetail(c.card_id);
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-card]'); if (b) openDetail(b.dataset.card);
});
async function boot() {
  const index = await (await fetch('data/index.json')).json();
  $('#data-version').textContent = 'base ' + index.data_version;
  const styles = await (await fetch('data/meta/individual_styles.json')).json();
  for (const s of [...(styles.offensive_styles || []), ...(styles.defensive_styles || [])]) styleNames[s.id] = s.name_pt;
  for (const p of index.boxes) { const box = await (await fetch('data/' + p)).json(); cards.push(...box.cards); }
  try {
    const all = await storage.exportAll();
    for (const [k, v] of Object.entries(all || {})) if (k.startsWith('photo:')) photos[k.slice(6)] = v;
  } catch { /* sem IndexedDB: app segue sem foto local */ }
  const types = ['all', ...new Set(cards.map(c => c.card_type))];
  $('#chips').innerHTML = types.map(t => `<button data-t="${t}" class="${t === 'all' ? 'active' : ''}">${t === 'all' ? 'Todas' : TYPE_PT[t] || t}</button>`).join('');
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.t; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('active', x === b)); render(); });
  let timer; $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 150); });
  render();
}
document.querySelectorAll('#tabs button[data-view]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x === b));
  $('#view-catalogo').hidden = b.dataset.view !== 'catalogo';
  $('#view-elenco').hidden = b.dataset.view !== 'elenco';
}));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
