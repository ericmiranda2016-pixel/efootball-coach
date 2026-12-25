// .159 Pacote 5 fatia 2: aba Ferramentas (registro de habilidades,
// biblioteca builds/favoritas, cards de atalho e selo de versao)
// extraida de js/app.js sem mudar comportamento. Comparador
// (openCompare/tray) e backup export/import ficam no app.js: sao
// acionados pela ficha/elenco, nao so por esta aba — entram injetados.
// Interface minima: initFerramentas({ query, storage, getBuilds,
// getLineup, getCompareIds, getSquadCount, getFavorites,
// getSkillCounts, openCompare, setView }) -> renderTools.
// Getters porque o estado e reatribuido no boot/refresh do app.js.
// Nao importa app.js (sem ciclo).
import { esc } from '../util.js';
import { SKILL_GROUPS } from '../textos.js';

export function initFerramentas({ query = s => document.querySelector(s), storage, getBuilds, getLineup, getCompareIds, getSquadCount, getFavorites, getSkillCounts, openCompare, setView }) {
  const $ = query;
  let skillCat = 'todos';
  function renderTools() {
  const builds = getBuilds(), lineup = getLineup(), compareIds = getCompareIds(), favorites = getFavorites(), skillCounts = getSkillCounts();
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
      <button type="button" class="tool-card" data-tool="elenco"><span class="tool-ico"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.3-9-9C1.6 7.6 3.6 4.5 6.8 4.5c2 0 3.9 1.1 5.2 3 1.3-1.9 3.2-3 5.2-3 3.2 0 5.2 3.1 3.8 6.5-2 4.7-9 9-9 9z"/></svg></span><b>Meu elenco</b><small>${getSquadCount()} cartas · ${favorites.length} favorita(s)</small></button>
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
      ${groups.map(([id, name, ico, skills]) => `<div class="skill-group"><h4>${ico} ${esc(name.toUpperCase())}</h4>
        ${skills.map(name2 => `<div class="skill-row">
          <span class="skill-name">${esc(name2)}</span>
          <span class="skill-stepper"><button type="button" data-skill-dec="${esc(name2)}" ${(skillCounts[name2] || 0) === 0 ? 'disabled' : ''} aria-label="Diminuir ${esc(name2)}">−</button>
          <b>${skillCounts[name2] || 0}</b>
          <button type="button" data-skill-inc="${esc(name2)}" aria-label="Aumentar ${esc(name2)}">+</button></span></div>`).join('')}
      </div>`).join('')}
      <nav class="skill-cats" aria-label="Categorias de habilidade">
        <button type="button" data-skill-cat="todos" class="${skillCat === 'todos' ? 'active' : ''}"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5V8l6 3.5c2.4 1.4 5 2.3 8 2.8l4 .7v1.5z"/><path d="M6 19v-2.5M11 19v-2.5M16 19v-2.5M20.5 19V16.5"/></svg> TODOS</button>
        ${SKILL_GROUPS.map(([id, name, ico]) => `<button type="button" data-skill-cat="${esc(id)}" class="${skillCat === id ? 'active' : ''}">${ico} ${esc(name.toUpperCase())}</button>`).join('')}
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
  return renderTools;
}
