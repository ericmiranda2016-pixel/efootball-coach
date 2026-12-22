import { frameClass } from '../engine/media.js';
const $ = s => document.querySelector(s);
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
let cards = [], filter = 'all';
const TYPE_PT = { epic: 'Epic', big_time: 'Big Time', show_time: 'Show Time', highlight: 'Highlight', trending: 'Trending', standard: 'Standard', ballon_dor: 'Bola de Ouro' };
function cardHTML(c) {
  const un = c.unverified_fields?.length ? `<p class="unverified"><span class="dot"></span>a confirmar: ${c.unverified_fields.join(', ')}</p>` : '';
  return `<article class="card ${frameClass(c.card_type)}">
    <span class="badge">${TYPE_PT[c.card_type] || c.card_type}</span>
    <div class="overall">${c.overall_max_confirmed ?? '—'}</div>
    <h3>${c.player_name}</h3>
    <p>${c.position_main || ''} · ${c.club_or_nation || 'clube a confirmar'}</p>
    <p>${(c.special_skills || []).join(' · ')}</p>${un}</article>`;
}
function render() {
  const q = norm($('#search').value);
  const list = cards.filter(c => (filter === 'all' || c.card_type === filter) && norm(c.player_name).includes(q)).slice(0, 24);
  $('#cards').innerHTML = list.map(cardHTML).join('') || '<p>Nenhuma carta encontrada.</p>';
  $('#squad').innerHTML = cards.map(cardHTML).join('');
}
async function boot() {
  const index = await (await fetch('data/index.json')).json();
  $('#data-version').textContent = 'base ' + index.data_version;
  for (const p of index.boxes) { const box = await (await fetch('data/' + p)).json(); cards.push(...box.cards); }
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
