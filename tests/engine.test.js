import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBudget, managerBonus } from '../engine/budget.js';
import { validateAll } from '../scripts/validate-data.js';
import thresholds from '../data/meta/manager_thresholds.json' with { type: 'json' };

test('trava de orçamento: Rodri 58 pontos', () => {
  const rodri = { progression_points_total: 58 };
  assert.equal(checkBudget(rodri, { passing: 7, defending: 11, lower: 9, dribbling: 2, aerial: 4 }).ok, true);
  assert.equal(checkBudget(rodri, { passing: 60 }).ok, false);
  assert.equal(checkBudget({ progression_points_total: null }, {}).reason, 'orcamento_a_confirmar');
});
test('thresholds do técnico: teto +3', () => {
  const t = thresholds.thresholds;
  assert.equal(managerBonus(93, 85, t), 3);
  assert.equal(managerBonus(85, 88, t), 3);
  assert.equal(managerBonus(84, 89, t), 3);
  assert.equal(managerBonus(83, 90, t), 3);
  assert.equal(managerBonus(82, 90, t), 2);
});
test('dados do repo válidos contra schema/regras', () => {
  assert.deepEqual(validateAll(), []);
});

import { validateAttributes } from '../scripts/validate-data.js';
import pilot from '../data/boxes/pilot_eric_2026_12_22.json' with { type: 'json' };

test('Pacote 1: elenco real com 11 cartas e atributo só com fonte', () => {
  assert.equal(pilot.cards.length, 11);
  for (const c of pilot.cards) assert.deepEqual(validateAttributes(c), [], c.card_id);
  const withAttrs = pilot.cards.filter(c => c.base_attributes);
  assert.equal(withAttrs.length, 11); // .108: 11/11 com atributo confirmado no fragmento LABO local
  for (const c of pilot.cards) assert.ok(c.external_refs.efhub_id, c.player_name); // 11/11 versões confirmadas 22/12
});
test('Pacote 1: atributo sem fonte é barrado', () => {
  const fake = { card_id: 'x_01', base_attributes: { speed: 99 }, sources: [] };
  assert.ok(validateAttributes(fake).length > 0);
});

import { artUrl, artId } from '../engine/media.js';
import { allocationCost, categoryCost, effectiveAttributes, estimateOverall } from '../engine/progression.js';

test('arte automática: URL montada só com ID verificado', () => {
  const rooney = pilot.cards.find(c => c.player_name === 'Rooney');
  assert.equal(artUrl(rooney), 'https://boooost.jp/img/p/88047634878520.webp');
  const rui = pilot.cards.find(c => c.player_name === 'Rui Costa');
  assert.equal(artUrl(rui), 'https://boooost.jp/img/p/88045755964125.webp'); // MAT Epic 2026 confirmado pelo Eric 22/12
  const schmeichel = pilot.cards.find(c => c.player_name === 'Schmeichel');
  assert.equal(artUrl(schmeichel), 'https://boooost.jp/img/p/88040387255015.webp'); // Epic 2026 confirmado pelo Eric 22/12
  const resolvidas = pilot.cards.filter(c => artUrl(c));
  assert.equal(resolvidas.length, 11); // elenco piloto inteiro com arte 22/12
});
test('progressão: custo crescente bate com fichas reais conhecidas', () => {
  assert.equal(categoryCost(4), 4);
  assert.equal(categoryCost(8), 12);
  assert.equal(allocationCost({ shooting:7, passing:3, dribbling:8, dexterity:11, lower_body:10 }), 64); // Rooney
  assert.equal(allocationCost({ passing:7, dribbling:2, dexterity:5, lower_body:9, aerial:4, defending:11 }), 58); // Rodri
});
test('atributo efetivo: base + progressão + ímpeto + técnico teto +3 e sweet spot', () => {
  const mbappe = pilot.cards.find(c => c.player_name === 'Mbappé');
  const eff = effectiveAttributes(mbappe, { shooting: 7 }, { proficiency: 90, thresholds: thresholds.thresholds });
  // Finishing 81 + 7 prog + 6 ímpeto = 94 pré-técnico; piso +3 (90) é 83 -> +3
  assert.equal(eff.finishing.effective, 97);
  assert.equal(eff.finishing.sweetSpot, true);
  // Speed 81 + 0 + 4 Agility = 85 -> +3 = 88
  assert.equal(eff.speed.effective, 88);
  const rodri = pilot.cards.find(c => c.player_name === 'Rodri');
  const effR = effectiveAttributes(rodri, { defending: 4 }, { proficiency: 90, thresholds: thresholds.thresholds });
  assert.equal(effR.tackling.effective, 76 + 4 + 2); // 80 pré-técnico: faixa +2
  assert.equal(estimateOverall(mbappe, 0), 87);
  assert.equal(estimateOverall(mbappe, 62), 107);
});

import { searchCatalog, rowToCard, addToSquad, removeFromSquad, inSquad } from '../engine/catalog.js';
import catalog from '../data/catalog_index.json' with { type: 'json' };

test('catálogo: índice amplo, íntegro e com arte por ID', () => {
  assert.ok(catalog.cards.length > 15000, 'catálogo deve ter mais de 15 mil cartas');
  assert.equal(catalog.count, catalog.cards.length);
  const rooney = catalog.cards.find(r => r[0] === '88047634878520');
  assert.ok(rooney && rooney[1] === 'Wayne Rooney');
  assert.equal(artUrl(rowToCard(rooney)), 'https://boooost.jp/img/p/88047634878520.webp');
});

test('catálogo: busca traz todas as versões do jogador', () => {
  const messi = searchCatalog(catalog.cards, 'messi', { limit: 100 });
  assert.ok(messi.total >= 20, `Messi deve ter muitas versões, veio ${messi.total}`);
  assert.ok(messi.page.every(r => r[1].toLowerCase().includes('messi')));
  const schmeichel = searchCatalog(catalog.cards, 'schmeichel', { limit: 50 });
  assert.ok(schmeichel.total >= 10);
  assert.ok(schmeichel.page.some(r => r[1] === 'Peter Schmeichel' && r[4] >= 107));
  const epics = searchCatalog(catalog.cards, 'lahm', { type: 'epic', limit: 50 });
  assert.ok(epics.total >= 4 && epics.page.every(r => r[3] === 'epic'));
  assert.equal(searchCatalog(catalog.cards, 'zzzznaoexiste').total, 0);
  const page1 = searchCatalog(catalog.cards, '', { limit: 24 });
  assert.equal(page1.page.length, 24);
  assert.ok(page1.page[0][4] >= page1.page[23][4]); // maiores overalls primeiro
});

test('elenco do usuário: adicionar, não duplicar e remover', () => {
  const row = catalog.cards.find(r => r[1] === 'Peter Schmeichel' && r[4] === 108) || catalog.cards[0];
  let squad = addToSquad([], row);
  assert.equal(squad.length, 1);
  squad = addToSquad(squad, row);
  assert.equal(squad.length, 1); // sem duplicar
  assert.ok(inSquad(squad, row[0]));
  squad = removeFromSquad(squad, row[0]);
  assert.equal(squad.length, 0);
  const card = rowToCard(row);
  assert.equal(card.base_attributes, null); // sem atributo inventado
  assert.equal(card.progression_points_total, null); // ficha bloqueada com aviso
  assert.ok(!card.unverified_fields.includes('base_attributes')); // ficha vem do fragmento local
});

import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
// .152: consistencia de versao sem trava hardcoded — numero da base
// igual em sw.js (ef-coach-vNNN) e data/index.json (AAAA-MM-DD.NNN).
const versionConsistent = () => {
  const sw = read('sw.js').match(/ef-coach-v(\d+)/);
  const dv = read('data/index.json').match(/"data_version":\s*"\d{4}-\d{2}-\d{2}\.(\d+)"/);
  return !!sw && !!dv && sw[1] === dv[1];
};

test('correção .7: placeholder sem nenhuma sobreposição', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, css = read('css/app.css');
  assert.ok(app.includes('placeholderHTML'));
  assert.ok(app.includes('ph-top') && app.includes('ph-badge'));
  assert.ok(!app.includes('ph-head') && !app.includes('ph-ovr')); // layout antigo fora
  // Causa do defeito: regra legada posicionava o selo absoluto sobre o overall.
  assert.ok(css.includes('.card.compact .badge:not(.ph-badge)'));
  assert.ok(css.includes('.placeholder .ph-badge{position:static')); // selo em linha própria
  assert.ok(css.includes('white-space:nowrap')); // selo horizontal, nunca pílula vertical
  assert.ok(css.includes('grid-template-rows:auto auto minmax(0,1fr) auto')); // linhas separadas
  assert.ok(!css.includes('radial-gradient(120%')); // sem arco ciano sobre as iniciais
  assert.ok(css.includes('.placeholder-hero')); // mesmo padrão no detalhe
  assert.ok(!css.includes('.art-wrap.no-art::before')); // sem textura cruzando texto
});

test('correção .7: atualização sem cache preso, banner sem sair da página', () => {
  const sw = read('sw.js'), app = read('js/app.js'), html = read('index.html');
  assert.ok(versionConsistent());
  assert.ok(app.includes('setInterval(checkUpdate')); // checa com a página aberta
  assert.ok(app.includes('fresh.waiting || fresh.installing')); // .142 registro fresco, 1 toque
  assert.ok(sw.includes("cache: 'no-cache'")); // shell+dados network-first revalidando
  assert.ok(!sw.includes("return hit || net")); // sem stale-while-revalidate nos dados
  assert.ok(sw.includes('SKIP_WAITING') && sw.includes('clients.claim'));
  assert.ok(!sw.includes('indexedDB.deleteDatabase'));
  assert.ok(html.includes('Nova versão disponível') && html.includes('Toque para atualizar'));
  assert.ok(app.includes("updateViaCache: 'none'") && app.includes('updatefound'));
  assert.ok(app.includes('window.__efBaseVersion = index.data_version'), 'versao interna sem texto no topo (.137)'); // data_version exibida
});

test('correção .6: nomes e versões longos legíveis em duas linhas', () => {
  const css = read('css/app.css'), app = read('js/app.js');
  assert.ok(css.includes('-webkit-line-clamp:2'));
  assert.ok(css.includes('.card.compact h3.long-name'));
  assert.ok(app.includes('long-name') && app.includes('long-version'));
});

test('Ficha no padrão conhecido: página cheia, abas, PTS fixo, link de build', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, css = read('css/app.css');
  // Página cheia com cabeçalho nome/estilos e overall com legenda única.
  assert.ok(app.includes('ficha-page') && app.includes('ovr-legend'));
  assert.ok(app.includes('<small>Base</small>') && app.includes('Máx · referência LABO'));
  assert.ok(app.includes('style-off') && app.includes('style-def'));
  // Abas Visão geral / Habilidades / Builds.
  assert.ok(app.includes('data-ftab="geral"') && app.includes('data-ftab="habilidades"') && app.includes('data-ftab="builds"'));
  // Atributos em 2 colunas, nome e caixa coloridos pela faixa.
  assert.ok(css.includes('.attr-grid{display:grid;grid-template-columns:1fr 1fr'));
  assert.ok(app.includes('attr-name t${t}') && app.includes('attr-val bg${t}'));
  // Cápsulas de progressão + barra PTS fixa; ajuste tocando no atributo.
  assert.ok(app.includes('prog-capsules') && app.includes('pts-bar') && app.includes('PTS <b'));
  assert.ok(app.includes("openCat = ATTR_CAT[b.dataset.attr]"));
  assert.ok(css.includes('#ficha-fixed{position:absolute'));
  // Build compartilhável por link e Aplicar em um toque.
  assert.ok(app.includes("params.get('card')") && app.includes('setPendingAlloc(alloc)'));
  assert.ok(app.includes('data-build-apply') && app.includes('Copiar link da build'));
  // Arte que falha revela placeholder legível; Escape fecha.
  assert.ok(app.includes('placeholderHTML(c, pos, true) +'));
  assert.ok(app.includes("e.key === 'Escape'"));
  assert.ok(!css.includes('height:100vh'));
});

test('Frente 2: fundo editorial clássico, 3D só na ação principal, simetria', () => {
  const css = read('css/app.css');
  const frente2 = css.slice(css.indexOf('Frente 2 (22/12)'));
  // Paleta gramado/giz/latão, sem neon: acento não é mais o ciano brilhante.
  assert.ok(frente2.includes('--bg-deep:#0B110E') && frente2.includes('--brass:var(--accent)')); // .153 Obsidian
  assert.ok(frente2.includes('--accent-cyan:var(--accent)')); // .153 alias ponte
  assert.ok(!frente2.includes('#00D4FF'));
  // Campo clássico discreto: faixas de grama + círculo central e linha de giz.
  assert.ok(frente2.includes('repeating-linear-gradient(90deg'));
  assert.ok(!frente2.includes('body::before')); // fantasma removido na revisão Gemini 22/12
  // Editorial: título serifado com kicker, respiros 16/24.
  assert.ok(frente2.includes("font-family:Georgia"));
  assert.ok(frente2.includes('main{padding:16px}') && frente2.includes('#load-more{margin-top:24px}'));
  // 3D físico só no botão principal, com afundamento real ao tocar.
  assert.ok(frente2.includes('.btn.primary{background:var(--accent)')); // .153 primario plano, sem 3D
  assert.ok(!frente2.includes('box-shadow:0 4px 0 var(--brass-dark)')); // .153 sem relevo
  assert.ok(frente2.includes('.btn.primary:active{transform:scale(.97)')); // .153 feedback plano
  // Liquid Glass é a Frente 3: barra inferior segue sólida aqui.
  assert.ok(frente2.includes('#tabs{background:rgba(12,18,16,.97);')); // .166 declaracao removida, dock e 1 dos 3 usos
});

test('Frente 2 correção .11: barra sólida, grama inteira, sem neon residual', () => {
  const css = read('css/app.css');
  const fix = css.slice(css.indexOf('correção da verificação visual (.11)'));
  assert.ok(fix.includes('#tabs{background:#0C1210}')); // sólida, sem fantasma atrás
  assert.ok(fix.includes('body{min-height:100dvh}')); // faixas até o fim da tela
  assert.ok(fix.includes('.micro-ok{color:#8FC97F}')); // status sem verde-água neon
  assert.ok(fix.includes('.frame-epic{--rarity:#4E9A6B'));
  assert.ok(!fix.includes('#2EE58B') && !fix.includes('#00D4FF'));
});

test('Frente 3: dock Liquid Glass contido e deslize lateral protegido', () => {
  const css = read('css/app.css'), app = read('js/app.js'), html = read('index.html');
  const frente3 = css.slice(css.indexOf('Frente 3 (22/12)'));
  // Vidro só na barra fixa: blur leve, cápsula flutuante, indicador que desliza.
  assert.ok(css.includes('blur(16px) saturate(1.3)')); // .166 dock segue vidro, blur consolidado
  assert.ok(frente3.includes('border-radius:999px') && frente3.includes('#tab-indicator'));
  assert.ok(frente3.includes('transform:translateX(calc(var(--tab-i,0)*100%))'));
  assert.ok(html.includes('id="tab-indicator"'));
  // Fallback opaco sem backdrop-filter e com transparência reduzida.
  assert.ok(css.includes('prefers-reduced-transparency')); // .166 fallback @supports removido, transparencia reduzida mantida
  // Deslize: só em main, fora de campos, longe das bordas, intenção clara.
  assert.ok(app.includes("mainEl.addEventListener('touchstart'"));
  assert.ok(app.includes("e.target.closest('input,select,textarea,.rail,#chips"));
  assert.ok(app.includes('t.clientX < 24') && app.includes('Math.abs(dx) < 64'));
  assert.ok(app.includes('Math.abs(dx) > Math.abs(dy) * 1.6'));
  assert.ok(app.includes('suppressClickUntil')); // deslize não abre carta sem querer
  assert.ok(app.includes("setView(next, dx < 0 ? -1 : 1)"));
});

test('Home por descoberta: Em alta, Pacotes recentes e Meu elenco honestos', async () => {
  const { trending, recentPacks, parseSlugDate, formatPackDate } = await import('../engine/discovery.js');
  const rows = [
    ['1', 'Messi', 'SS', 'big_time', 111, 'lionel-messi-living-legends-2026'],
    ['2', 'Messi', 'SS', 'epic', 109, 'lionel-messi-epic-17-dec-26'],
    ['3', 'Rooney', 'SS', 'epic', 109, 'wayne-rooney-epic-manchester-united-17-dec-26'],
    ['4', 'Zlatan', 'CF', 'epic', 109, 'zlatan-epic-21-dec-26'],
    ['5', 'Best', 'RWF', 'big_time', 109, 'george-best-big-time-29-may-68']
  ];
  // Em alta: maior overall, sem repetir jogador.
  assert.deepEqual(trending(rows, 3).map(r => r[1]), ['Messi', 'Rooney', 'Zlatan']);
  // Pacotes: só datas 25/26 do slug, lote mais recente primeiro.
  assert.equal(parseSlugDate('george-best-big-time-29-may-68'), null);
  const packs = recentPacks(rows, 3, 12);
  assert.equal(packs.length, 2);
  assert.equal(formatPackDate(packs[0].date), '21 de dez de 2026');
  assert.equal(packs[1].total, 2);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */, html = read('index.html'), css = read('css/app.css');
  assert.ok(app.includes('Maiores overalls') && app.includes('Pacotes recentes'));
  assert.ok(app.includes("$('#discovery').hidden = !discovering"));
  assert.ok(html.includes('id="discovery"') && html.includes('>Início</button>'));
  assert.ok(css.includes('.rail{display:flex') && css.includes('scroll-snap-type:x proximity'));
  // Deslize de página não briga com a rolagem horizontal das fileiras.
  assert.ok(app.includes("closest('input,select,textarea,.rail,#chips"));
});

test('Correções da home: ordem, lote completo e versão legível', async () => {
  const { searchCatalog } = await import('../engine/catalog.js');
  const rows = [
    ['1', 'A', 'CF', 'epic', 107, 'a-epic-17-dec-26'],
    ['2', 'B', 'CF', 'epic', 109, 'b-epic-17-dec-26'],
    ['3', 'C', 'CF', 'epic', 108, 'c-epic-17-dec-26']
  ];
  assert.deepEqual(searchCatalog(rows, '', {}).page.map(r => r[4]), [109, 108, 107]);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */;
  assert.ok(app.includes('prettyVersion(c)'));
  assert.ok(app.includes('data-pack=') && app.includes('packView = { label:'));
  assert.ok(app.includes('sort((a, b) => (b.overall_max_confirmed || 0)'));
});

test('Catálogo ordena pelo overall exibido, não só pelo índice', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */;
  assert.ok(app.includes('Ordena pelo overall EXIBIDO'));
  assert.ok(app.includes('byShown(state.packView.rows)') /* .161 state injetado */);
});

test('Frente 4: coach explicável com atribuição ótima e alertas', async () => {
  const { FORMATIONS, fitScore, assignBest, evaluateFormations, coachAlerts } = await import('../engine/coach.js');
  for (const slots of Object.values(FORMATIONS)) assert.equal(slots.length, 11);
  const mk = (name, pos, ovr, styles = true) => ({ player_name: name, position_main: pos,
    overall_max_confirmed: ovr, offensive_style_id: styles ? 'x' : null,
    defensive_style_id: styles ? 'y' : null, unverified_fields: [] });
  // Encaixe transparente: natural > adaptado > improvisado; goleiro só no gol.
  assert.ok(fitScore(mk('A','CF',107), 'CF').total > fitScore(mk('A','CF',107), 'SS').total);
  assert.equal(fitScore(mk('G','GK',107), 'CF').position, 0);
  assert.ok(fitScore(mk('A','CF',107), 'CF').reason.includes('natural'));
  // Elenco piloto: 4-2-2-2 vence e ninguém joga improvisado de zagueiro.
  const box = JSON.parse(read('data/boxes/pilot_eric_2026_12_22.json'));
  const ranked = evaluateFormations(box.cards);
  assert.equal(ranked[0].formation, '4-2-2-2');
  const xi = ranked[0].assignment.slots;
  assert.equal(xi.find(s => s.pos === 'GK').card.player_name, 'Schmeichel');
  assert.ok(xi.filter(s => s.pos === 'CB').every(s => s.card.position_main === 'CB'));
  const alerts = coachAlerts(ranked[0].assignment, box.cards);
  assert.ok(alerts.some(a => a.text.includes('Rui Costa')));
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, html = read('index.html');
  assert.ok(html.includes('data-view="time"') && html.includes('id="view-time"'));
  assert.ok(app.includes('Formação recomendada') && app.includes('Aplicar recomendação'));
  assert.ok(app.includes("storage.put('lineup:v1'"));
});

test('Correções da Frente 4: topo ao trocar aba, siglas PT e desempate', async () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(app.includes("currentView = view;\n  window.scrollTo({ top: 0 });"));
  assert.ok(app.includes('posição ${s.fit.position} + função ${s.fit.quality} · estilo —'));
  const { evaluateFormations, coachAlerts } = await import('../engine/coach.js');
  const box = JSON.parse(read('data/boxes/pilot_eric_2026_12_22.json'));
  const ranked = evaluateFormations(box.cards);
  const alerts = coachAlerts(ranked[0].assignment, box.cards).map(a => a.text).join(' ');
  assert.ok(alerts.includes('adaptado de MAT em SA') && !alerts.includes('AMF'));
});

test('Revisão Gemini: barra do coach, escalação livre e CSS sem duplicata', async () => {
  const { deriveZonePosition, encodeLineup, decodeLineup, normalizeLineup } = await import('../engine/lineup.js');
  const { FORMATIONS } = await import('../engine/coach.js');
  assert.equal(deriveZonePosition(50, 92), 'GK');
  assert.equal(deriveZonePosition(14, 76), 'LB');
  assert.equal(deriveZonePosition(50, 10), 'CF');
  const l = { formation: 'custom', slots: Array.from({ length: 11 },
    (_, i) => ({ pos: 'CF', x: 10 + i * 5, y: 20, cardId: 'id' + i })) };
  assert.equal(decodeLineup(encodeLineup(l)).slots[3].cardId, 'id3');
  assert.equal(decodeLineup('lixo'), null);
  const migrated = normalizeLineup({ formation: '4-2-2-2', slots: Array(11).fill('x') }, FORMATIONS);
  assert.equal(migrated.slots[0].pos, 'CF');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css');
  assert.ok(app.includes('coach-meter') && app.includes('bindPitchDrag'));
  assert.ok(app.includes("lineup.formation = 'custom'") && app.includes('Compartilhar escalação'));
  assert.equal((css.match(/^:root/gm) || []).length, 1);
  assert.ok(!css.includes('body::before'));
});

test('Grade do elenco mantém display:grid e barra boa é verde', () => {
  const css = read('css/app.css');
  assert.ok(css.includes('.grid{display:grid'));
  assert.ok(css.includes('.coach-meter[data-band="good"] .coach-meter-fill{background:#57C46A}'));
});

test('Comparar cartas e builds salvas múltiplas', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, html = read('index.html'), css = read('css/app.css');
  assert.ok(app.includes('toggleCompare') && app.includes('compare-table'));
  assert.ok(app.includes('Minhas builds') && app.includes('build-save-new'));
  assert.ok(app.includes('data-build-apply') && app.includes('data-build-del'));
  assert.ok(html.includes('id="compare-host"'));
  assert.ok(css.includes('.compare-tray') && css.includes('.cmp-best'));
});

test('Bandeja de comparação acima da ficha e botão desabilitado legível', () => {
  const css = read('css/app.css');
  assert.ok(css.includes('.compare-tray{position:fixed') && css.includes('z-index:60'));
  assert.ok(css.includes('.compare-tray .btn:disabled{opacity:.45'));
});

test('Seletor de técnico/estilo e temas em tokens', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, html = read('index.html'), css = read('css/app.css');
  assert.ok(app.includes('mgr-style') && app.includes('settings:v1') && app.includes('applyTheme'));
  assert.ok(!html.includes('theme-picker'), '.150 identidade unica, sem seletor de tema');
  assert.ok(css.includes('body[data-theme="liquid"]'));
});

test('Formações salvas nomeadas e favoritos', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, html = read('index.html');
  assert.ok(app.includes('formation-save') && app.includes('formations:v1'));
  assert.ok(app.includes('fav-toggle') && app.includes('favorites:v1'));
  assert.ok(html.includes('id="favorites"'));
});

test('Fichas completas: 64 fragmentos locais com 15.658 cartas', () => {
  let total = 0;
  for (let i = 0; i < 64; i++) {
    const shard = JSON.parse(read(`data/cards/${i}.json`));
    total += Object.keys(shard.cards).length;
    for (const [id, d] of Object.entries(shard.cards)) {
      assert.equal(Number(BigInt(id) % 64n), i);
      assert.equal(d[0].length, 26);
    }
  }
  assert.equal(total, 15658);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('loadCardDetail') && app.includes('data/cards/'));
});

test('Ficha do catálogo não entra em loop e sem selo indevido', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('detailTried') && app.includes('detailCache'));
  assert.ok(!app.includes("'ficha a confirmar'"));
});

import { decodeBooster } from '../engine/boosters.js';
test('ímpeto fixo: blocos regulares decodificados pelas âncoras conferidas', () => {
  assert.equal(decodeBooster(1012), 'Shooting +2');
  assert.equal(decodeBooster(1034), 'Shooting +4');
  assert.equal(decodeBooster(1045), 'Shooting +5');
  assert.equal(decodeBooster(1037), 'Passing +4'); // Rui Costa do Eric
  assert.equal(decodeBooster(1018), 'Defending +2'); // Costacurta
  assert.equal(decodeBooster(1029), 'Defending +3'); // Cannavaro
  assert.equal(decodeBooster(1030), 'Duelling +3'); // Lahm
  assert.equal(decodeBooster(1079), 'Saving +3'); // Schmeichel
  assert.equal(decodeBooster(1084), 'Hard Worker +4'); // Vieira
  assert.equal(decodeBooster(0), null);
});

test('ímpeto fixo: bloco C (1104–1120, 17 regulares +3) e temáticos confirmados 23/12', () => {
  assert.equal(decodeBooster(1104), 'Shooting +3');
  assert.equal(decodeBooster(1105), 'Free-kick Taking +3');
  assert.equal(decodeBooster(1115), "Striker's Instinct +3");
  assert.equal(decodeBooster(1120), 'Fantasista +3');
  assert.equal(decodeBooster(1096), 'Total Package +3');
  assert.equal(decodeBooster(1133), 'Total Package +3');
  assert.equal(decodeBooster(1151), 'Strength +4'); // Gullit
  assert.equal(decodeBooster(1154), 'Accuracy +3');
  assert.equal(decodeBooster(1161), 'Strength +3');
  assert.equal(decodeBooster(1181), 'Offence Creator +3');
  assert.equal(decodeBooster(1193), 'Offence Creator +4'); // Sócrates
  assert.equal(decodeBooster(1200), 'Stealing +4');
  assert.equal(decodeBooster(1186), 'Breakthrough +3');
  assert.equal(decodeBooster(1178), 'Regista +3');
  assert.equal(decodeBooster(1163), 'Stealing +3');
  assert.equal(decodeBooster(1192), 'Accuracy +4');
  assert.equal(decodeBooster(1194), 'Ball Protection +4');
  assert.equal(decodeBooster(1132), 'Total Package +3');
  assert.equal(decodeBooster(1141), 'Accuracy +2');
  assert.equal(decodeBooster(1196), 'Counter +4');
  assert.equal(decodeBooster(1191), 'Rebuilding +4');
  assert.equal(decodeBooster(1199), 'Off the Ball +4');
  assert.equal(decodeBooster(1147), 'Breakthrough +2');
  assert.equal(decodeBooster(1185), 'Aerial Block +3');
  assert.equal(decodeBooster(1143), 'Ball Protection +2');
  assert.equal(decodeBooster(1190), 'Regista +4');
  assert.equal(decodeBooster(1197), 'Aerial Block +4');
  assert.equal(decodeBooster(990004), 'Off the Ball +4');
  assert.equal(decodeBooster(990008), 'Stealing +4');
  assert.equal(decodeBooster(1258), 'Shooting +3');
  assert.equal(decodeBooster(1148), 'Strength +2');
  assert.equal(decodeBooster(1224), 'Goalkeeping +3'); // sem confirmação: a confirmar, sem chute
});

test('P1 integridade: ímpeto parcial avisado, sem número inventado', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('efeito não somado'));
  assert.ok(app.includes('sem ímpeto fixo'));
  assert.ok(app.includes('c.booster_code = slot1'));
});

test('P2 comparador diff: modo só diferenças com delta vs 1ª carta', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('Só diferenças'));
  assert.ok(app.includes('cmp-delta'));
  assert.ok(app.includes("compareIds = []; renderCompareTray();"));
});

test('Claude A/B/C: comparar catalogo, impeto honesto, offline completo', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(app.includes('await Promise.all(list.map(c => loadCardDetail(c)))'));
  assert.ok(app.includes('efeito não somado'));
  for (const m of ['coach','lineup','discovery','boosters']) assert.ok(sw.includes(`engine/${m}.js`));
});

test('P0 Claude: link de escalacao adulterado nao injeta posicao nem carta', async () => {
  const { decodeLineup } = await import('../engine/lineup.js');
  const evil = encodeURIComponent('custom|' + Array(11).fill('<img src=x onerror=alert(1)>.50.50.cat_1').join(';'));
  assert.equal(decodeLineup(evil), null);
  const good = encodeURIComponent('4-2-2-2|' + Array(11).fill('CB.50.50.cat_123').join(';'));
  assert.equal(decodeLineup(good).slots.length, 11);
  const badCard = encodeURIComponent('custom|' + Array(11).fill('CB.50.50.<script>').join(';'));
  assert.equal(decodeLineup(badCard).slots[0].cardId, null);
});

test('P5 Claude: Inicio em lista, sem Meu elenco duplicado', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js'); /* .161 home fora do app */
  assert.ok(app.includes('function rowHTML'));
  assert.ok(app.includes('class="row-list"'));
  assert.ok(!app.includes("railHTML('Meu elenco'"));
});

test('P6 Claude: ficha densa, capsulas em grade', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.prog-capsules{display:grid;grid-template-columns:repeat(7,1fr)'));
  assert.ok(css.includes('.attr-line{min-height:36px}'));
});

test('P7 Claude: campo proporcional e fora de posicao sinalizado', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(css.includes('.pitch{aspect-ratio:3/3.8}'));
  assert.ok(css.includes('.pitch-slot.out-of-pos .slot-dot{border-color:var(--warn)}'));
  assert.ok(!app.includes('🧠 Coach'));
});

test('Tema1: Bateu com o jogo confere 3 valores', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('Bateu com o jogo?'));
  assert.ok(app.includes('id="check-run"'));
  assert.ok(app.includes('conferida neste aparelho'));
});

test('Tarefa1: indicador dock 3 abas e topo uma linha', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('width:calc((100% - 12px)/3)'));
  assert.ok(css.includes('header{padding:10px 16px 8px'));
});

test('Tarefa2: carta da ficha compacta p/ atributos sem rolar', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.ficha-card{width:118px'));
});

test('Tarefa3: nome da ficha em ate 2 linhas sem cortar', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('-webkit-line-clamp:2'));
});

test('Tarefa4: banco recolhivel e campo cabe na tela', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(app.includes('class="bench-sheet"'));
  assert.ok(css.includes('max-height:62dvh'));
});

test('T1: max referencia LABO e overall do jogo salvo', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('referência LABO'));
  assert.ok(app.includes('gameovr:'));
  assert.ok(app.includes('No seu jogo'));
});

test('T2: faixa do tecnico com foto automatica na ficha', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('manager-face'));
  assert.ok(app.includes('managerPhotoHTML'));
  assert.ok(app.includes('ficha-mgr-face') && app.includes('openManagerLayer'));
});

test('C1: mesmo overall, atributos da funcao decidem', async () => {
  const { fitScore } = await import('../engine/coach.js');
  const base = { position_main:'CB', overall_max_confirmed:100, offensive_style_id:'x', defensive_style_id:'y' };
  const forte = fitScore({ ...base, base_attributes:{ defensive_awareness:95, tackling:94, physical_contact:93, speed:90 } }, 'CB');
  const fraco = fitScore({ ...base, base_attributes:{ defensive_awareness:70, tackling:68, physical_contact:65, speed:60 } }, 'CB');
  assert.ok(forte.total > fraco.total);
  assert.ok(forte.roleAvg > fraco.roleAvg);
});

test('C2: coach usa build salva sem bonus tecnico', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(app.includes('com sua build'));
  assert.ok(app.includes('proficiency: 0'));
});

test('C3: elo fraco com opcoes do banco', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(app.includes('Elo fraco'));
  assert.ok(app.includes('weak-link'));
});

test('C4: sugestao por regra nunca estoura orcamento', async () => {
  const { suggestBuild } = await import('../engine/roles.js');
  const card = { position_main:'CF', progression_points_total:62, base_attributes:{ attacking_awareness:80, finishing:85, speed:88, physical_contact:70 } };
  const alloc = suggestBuild(card);
  const { allocationCost } = await import('../engine/progression.js');
  assert.ok(allocationCost(alloc) <= 62);
  assert.ok((alloc.shooting||0) > 0);
});

test('V0: topo ficha sem sobreposicao nome longo', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.ficha-title{flex:1;min-width:0}'));
  assert.ok(css.includes('.ovr-legend{flex:none'));
});

test('V1: carta 150 toque amplia topo compacto', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(css.includes('.ficha-card{width:150px'));
  assert.ok(app.includes('ficha-card-wrap'));
  assert.ok(css.includes('.ficha-card-wrap.zoom .ficha-card{width:min(280px,80vw)}'));
});

test('V2: fatos e impetos compactos', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.booster-grid{display:grid;grid-template-columns:1fr 1fr'));
});

test('V3: atributos 34 zebra', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.attr-row{min-height:34px'));
  assert.ok(css.includes('nth-child(even)'));
});

test('V4: barra fixa compacta', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#ficha-fixed{padding-top:8px'));
});

test('V6: formulario conferir no jogo', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('check-foot'));
  assert.ok(app.includes('informado_pelo_usuario'));
});

test('V5: dock icone texto', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('dock-ico'));
});

test('P1 Gemini: tokens prancheta', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('--board-deep:#0E1B16'));
  assert.ok(css.includes('tabular-nums'));
});

test('P2 Gemini: inicio blocos', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('border-left:3px solid var(--brass)'));
});

test('P3 Gemini: ficha prancheta', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.ficha-tabs button.active{border-bottom:2px solid var(--brass)}'));
});

test('dock simetrico centrado', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#tabs button{display:flex;align-items:center;justify-content:center;gap:6px}'));
});

test('P4 Gemini: treino alvo 44', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.prog-capsules button{min-height:44px'));
});

test('P5 Gemini: campinho giz', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.pitch{background:repeating-linear-gradient'));
});

test('P6 Gemini: comparador latão', () => {
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.compare-table td.win{color:var(--brass)'));
});

test('bug arraste: sem zoom toque duplo e sem rolagem', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  // .130: zoom global liberado (acessibilidade/fonte grande); o campinho
  // continua sem zoom de toque duplo pelo touch-action abaixo.
  assert.ok(!html.includes('maximum-scale'));
  assert.ok(css.includes('.pitch{touch-action:none}'));
});

test('coach selo acima recomendacao', () => {
  const js = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(js.includes('acima da recomendação'));
});

test('backup importa check gameovr', () => {
  const js = readFileSync(new URL('../engine/storage.js', import.meta.url), 'utf8');
  assert.ok(js.includes('check:|gameovr:'));
});

test('ímpeto fixo: rodada 3 âncoras LABO 23/12', () => {
  assert.equal(decodeBooster(1139), 'Regista +2');
  assert.equal(decodeBooster(1140), 'Rebuilding +2');
  assert.equal(decodeBooster(1142), 'Offence Creator +2');
  assert.equal(decodeBooster(1144), 'Balancer +2');
  assert.equal(decodeBooster(1195), 'Balancer +4');
  assert.equal(decodeBooster(1198), 'Off the Ball +4');
  assert.equal(decodeBooster(1201), 'Total Package +3');
});

test('ímpeto fixo: rodada 6 âncoras LABO 23/12', () => {
  assert.equal(decodeBooster(1268), 'Off the Ball +3');
  assert.equal(decodeBooster(1389), 'Defending +3');
  assert.equal(decodeBooster(1282), "Striker's Instinct +3");
  assert.equal(decodeBooster(1246), 'Shooting +3');
  assert.equal(decodeBooster(1371), 'Off the Ball +3');
  assert.equal(decodeBooster(1354), 'Aerial +3');
  assert.equal(decodeBooster(1388), 'Offence Creator +3');
  assert.equal(decodeBooster(1336), 'Technique +3');
  assert.equal(decodeBooster(1361), 'Shooting +3');
  assert.equal(decodeBooster(1257), 'Accuracy +3');
  assert.equal(decodeBooster(1306), 'Shooting +3');
  assert.equal(decodeBooster(1385), 'Goalkeeping +3');
  assert.equal(decodeBooster(1137), 'Striking +4');
  assert.equal(decodeBooster(990006), 'Aerial Block +4');
  assert.equal(decodeBooster(1202), 'Accuracy +6');
  assert.equal(decodeBooster(1135), 'Le Petit Prince +3');
  assert.equal(decodeBooster(1335), 'Crossing +3');
  assert.equal(decodeBooster(1333), 'Physicality +3');
  assert.equal(decodeBooster(1313), 'Fantasista +3');
  assert.equal(decodeBooster(1165), 'Total Package +3');
  assert.equal(decodeBooster(1224), 'Goalkeeping +3');
});

test('ímpeto fixo: rodada 7 âncoras ID exato 23/12', () => {
  assert.equal(decodeBooster(1056), "Bearer of Fate +4");
  assert.equal(decodeBooster(1057), "Son of God +4");
  assert.equal(decodeBooster(1058), "King of Football +4");
  assert.equal(decodeBooster(1123), "Aerial +3");
  assert.equal(decodeBooster(1125), "BLUE LOCK Ball-carrying +3");
  assert.equal(decodeBooster(1126), "Technique +3");
  assert.equal(decodeBooster(1128), "BLUE LOCK Physicality +3");
  assert.equal(decodeBooster(1129), "Striker's Instinct +3");
  assert.equal(decodeBooster(1130), "BLUE LOCK Hard Worker +3");
  assert.equal(decodeBooster(1131), "Fantasista +3");
  assert.equal(decodeBooster(1134), "The Undisputed +3");
  assert.equal(decodeBooster(1136), "Magical +4");
  assert.equal(decodeBooster(1138), "Natural Born +4");
  assert.equal(decodeBooster(1145), "Counter +2");
  assert.equal(decodeBooster(1146), "Aerial Block +2");
  assert.equal(decodeBooster(1149), "Off the Ball +2");
  assert.equal(decodeBooster(1150), "Stealing +2");
  assert.equal(decodeBooster(1152), "Regista +3");
  assert.equal(decodeBooster(1158), "Counter +3");
  assert.equal(decodeBooster(1165), "Total Package +3");
  assert.equal(decodeBooster(1127), 'BLUE LOCK Agility +3');
  assert.equal(decodeBooster(1225), 'Physicality +3');
  assert.equal(decodeBooster(1251), 'BLUE LOCK Hard Worker +3');
  assert.equal(decodeBooster(1274), 'Crossing +3');
  assert.equal(decodeBooster(1288), 'BLUE LOCK Hard Worker +3');
  assert.equal(decodeBooster(1124), 'BLUE LOCK Passing +3');
});

import managersData from '../data/meta/managers.json' with { type: 'json' };
import { bestManagerStyle, managerProficiency, findManager } from '../engine/managers.js';
test('técnicos: catálogo com foto automática e proficiência por estilo', () => {
  assert.ok(managersData.managers.length >= 24);
  for (const m of managersData.managers) {
    assert.match(m.photo_url, /^https:\/\//, m.name);
    assert.equal(Object.keys(m.proficiency).length, 6, m.name);
  }
  const arteta = findManager(managersData.managers, 'mikel-arteta-2026-11-12');
  assert.equal(bestManagerStyle(arteta).proficiency, 90);
  assert.equal(managerProficiency(arteta, 'long_ball_counter'), 90);
  assert.equal(managerProficiency(arteta, 'possession'), 75);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(app.includes('id="team-bar-mgr"') && app.includes('id="ficha-mgr-face"') && !app.includes('<select id="mgr'));
  assert.ok(app.includes('settings.managerId'));
});

test('ficha completa sem ímpeto e 2º fixo da LABO', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes("'sem ímpeto fixo'"));
  assert.ok(app.includes('second_fixed_booster'));
  assert.ok(app.includes("'sem 2º fixo'"));
});

test('ímpetos 100%: slot1 e slot2 âncoras carta exata 23/12', () => {
  const expected = {1124:'BLUE LOCK Passing +3',1127:'BLUE LOCK Agility +3',1251:'BLUE LOCK Hard Worker +3',1274:'Crossing +3',1288:'BLUE LOCK Hard Worker +3',
  1204:'Offensive Awareness +6',1205:'Ball Control +6',1206:'Tight Possession +6',1207:'Low Pass +6',1208:'Lofted Pass +6',1211:'Heading +6',1212:'Tackling +6',1213:'Aggression +6',1214:'Kicking Power +6',1215:'Speed +6',1216:'Physical Contact +6',1217:'Balance +6',1218:'Jump +6',1220:'GK Catching +6',1221:'Defensive Engagement +6',1223:'Curl +8',
  1315:'Ball-carrying +3',1316:'Strength +3',1317:'Physicality +3',1319:'Accuracy +3',1362:'Aerial Block +3',1363:'Passing +3',1365:'Offence Creator +3',
  1404:'Stealing +3',1406:'Passing +3',1407:'Off the Ball +3',1408:'Breakthrough +3',1409:'Strength +3',1410:'Ball-carrying +3',1411:'Hard Worker +3',1413:'Passing +3',1415:'Shooting +3',1416:'Offence Creator +3',1417:'Agility +3',1418:'Ball Protection +3',1419:'Ball Protection +3',1420:'Defending +3',1424:'Physicality +3',1425:"Striker's Instinct +3",
  990001:'Offensive Awareness +6',990002:'Curl +6',990003:'Finishing +6',990005:'Tight Possession +6',990007:'Tackling +6',990010:'Finishing +8',990011:'Ball Control +6',990012:'Physical Contact +6',990014:'Kicking Power +6',990015:'Stamina +6',990016:'Balance +6',990017:'Defensive Engagement +6',990018:'Aggression +6'};
  for (const [code,name] of Object.entries(expected)) assert.equal(decodeBooster(Number(code)), name, code);
});
test('a confirmar honesto: skills vazias, standard sem box, slug versão', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, cat = read('engine/catalog.js');
  assert.ok(app.includes('sem habilidades de fábrica'));
  assert.ok(app.includes('sem box — carta base'));
  assert.ok(cat.includes('version_label'));
  assert.ok(app.includes('[[NOT USE]]'));
});

import { deriveClubNation, deriveClubNationPack, deriveClubNationSlug } from '../engine/club.js';
test('clube/nacao do pack da carta exata, sem chute', () => {
  assert.equal(deriveClubNation("Club Pack AC Milan Aug '22"), 'AC Milan');
  assert.equal(deriveClubNation("National Team Selection Italy 11 Jul '24"), 'Italy');
  assert.equal(deriveClubNation('FC Barcelona 05-06'), 'FC Barcelona');
  assert.equal(deriveClubNation('Brazil 1970'), 'Brazil');
  assert.equal(deriveClubNation("POTW 9 Nov '23"), null);
  assert.equal(deriveClubNation("Manager Pack 8 Jan '26"), null);
  assert.equal(deriveClubNation("English League Selection 14 Dec '23"), null);
  assert.equal(deriveClubNation(''), null);
  let n = 0;
  for (let i = 0; i < 64; i++) {
    const d = JSON.parse(read(`data/cards/${i}.json`));
    for (const v of Object.values(d.cards)) if (deriveClubNation(v[6])) n++;
  }
  assert.equal(n, 2953);
  assert.equal(deriveClubNationPack('Epic Japan 2010-2018'),'Japan');
  assert.equal(deriveClubNationSlug('eden-hazard-chelsea-b','','Eden Hazard'),'Chelsea B');
  assert.equal(deriveClubNationSlug('david-raya-manchester-united-quiz-1','','David Raya'),null);
});

import { TEAM_STYLES } from '../engine/managers.js';
test('ficha tecnico unico, impeto inteiro, estilos oficiais pt-BR', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, css = read('css/app.css');
  assert.ok(!app.includes('id="sim-manager"'), 'sem segundo tecnico na ficha');
  assert.equal((app.match(/ficha-mgr-face/g) || []).length >= 1, true);
  assert.ok(css.includes('.booster-grid{grid-template-columns:1fr}'));
  assert.deepEqual(TEAM_STYLES.map(s => s.name_pt),
    ['Posse de Bola','Contra-ataque Rápido','Contra-ataque','Por Fora','Passe Longo','Sobreposição']);
});

test('foto tecnico eager com retry e fallback iniciais', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('loading="eager"'));
  assert.ok(app.includes('data-retry'));
  assert.ok(app.includes('mgr-initials'));
});

import { nationFor, nationForCard } from '../engine/club.js';
test('nacao PlayersDB fallback, uniao clube/nacao 15658 (100%)', () => {
  const nat = JSON.parse(read('data/meta/nations.json'));
  assert.equal(nat.matched_cards, 15288);
  assert.equal(Object.keys(nat.cards).length, 152);
  assert.equal(nationForCard(nat.cards, '105782091875153'), 'Espanha'); // Isaac, PesLig id exato
  assert.equal(nationForCard(nat.cards, '53975390998101'), 'Turquia'); // Bilal Bayazit, PlayersDB codigo 190
  assert.equal(nationFor(nat.players, 'Lionel Messi', 170), 'Argentina');
  assert.equal(nationFor(nat.players, 'Neymar Jr', 175), 'Brasil');
  assert.equal(nationFor(nat.players, 'Jogador Inexistente', 180), null);
  const idx = JSON.parse(read('data/catalog_index.json'));
  const shards = Array.from({length:64},(_,i)=>JSON.parse(read(`data/cards/${i}.json`)).cards);
  let filled = 0;
  for (const r of idx.cards) {
    const d = shards[Number(BigInt(r[0]) % 64n)][r[0]];
    if (d && (deriveClubNationPack(d[6]) || deriveClubNationSlug(r[5], d[6], r[1]) || nationFor(nat.players, r[1], d[2]) || nationForCard(nat.cards, r[0]))) filled++;
  }
  assert.equal(filled, 15658);
});

test('gemini .94 campinho semaforo backup inicio', () => {
  const coach = read('engine/coach.js'), app = read('js/app.js') + read('js/ui/time.js') /* .163 time fora do app */, idx = read('index.html');
  assert.ok(!coach.includes("'GK',50,92"));
  assert.ok(app.includes("alerts.some(a => a.level === 'alerta')"));
  assert.ok(idx.includes('elenco-export') && idx.includes('Carregando maiores overalls'));
});

test('kit gemini logo temas personalizacao', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
  assert.ok(html.includes('eFutCoach') && html.includes('efutcoach-crest'));
  assert.ok(!html.includes('Ardósia') && html.includes('density-picker') && html.includes('motion-picker'), '.150 temas mortos fora, ajustes ficam');
  assert.ok(css.includes('data-density') && css.includes('data-motion="reduzido"'));
});

import { displayPositions } from '../engine/lineup.js';
test('.98 aparencia acima da busca e pinos sem sobreposicao com/sem bola', () => {
  const css = read('css/app.css');
  // header cria stacking context acima do main: sheet nao fica atras da busca
  assert.ok(css.includes('header{position:relative;z-index:35;overflow:visible}'));
  assert.ok(css.includes('.aparencia-sheet{position:absolute;z-index:36;background:#152A21'));
  // Rodri/Vieira colados (custom) afastam no render, nas duas fases, sem mutar salvo
  const slots = [{pos:'DMF',x:46,y:56},{pos:'DMF',x:54,y:56},{pos:'GK',x:50,y:87}];
  for (const phase of ['com','sem']) {
    const d = displayPositions(slots, phase);
    assert.ok(Math.abs(d[0].x - d[1].x) >= 17.5 || Math.abs(d[0].y - d[1].y) >= 13.5, phase);
    assert.equal(d[2].y, 87);
  }
  assert.deepEqual(slots[0], {pos:'DMF',x:46,y:56});
});

import { squadDiagnosis, boosterGain } from '../engine/diagnosis.js';
test('.99 P7 squad_diagnosis deterministico + ganho impeto + AA/alvos/PNG', () => {
  const slot = (pos, card, fit) => ({ pos, card, fit: fit || { natural: true, total: 90, reason: 'posição natural' } });
  const base = { overall_max_confirmed: 100, base_attributes: { speed: 80, stamina: 80, finishing: 82 }, factory_skills: ['One-touch Pass'] };
  const assignment = { formation: '4-3-3', bench: [], slots: [
    slot('CB', { ...base, card_id: 'a', player_name: 'A', position_main: 'CB', defensive_style_id: 'destroyer' }),
    slot('CB', { ...base, card_id: 'b', player_name: 'B', position_main: 'CB', defensive_style_id: 'Destruidor' }),
    slot('CMF', { ...base, card_id: 'c', player_name: 'C', position_main: 'DMF', defensive_style_id: 'anchor_man' }),
    slot('CF', { ...base, card_id: 'd', player_name: 'D', position_main: 'CB' }, { natural: false, total: 40, reason: 'improvisado de ZAG' }),
    slot('LB', { ...base, card_id: 'e', player_name: 'E', position_main: 'LB', offensive_style_id: 'attacking_fullback' }),
    slot('RB', { ...base, card_id: 'f', player_name: 'F', position_main: 'RB', offensive_style_id: 'Lateral Ofensivo' }),
  ]};
  const d = squadDiagnosis(assignment, { styleId: 'overload', managerId: 'm1', proficiency: 90, thresholds: thresholds.thresholds });
  const ids = d.alerts.map(a => a.id);
  for (const id of ['double_destroyer','inactive_playstyle_in_slot','out_of_position_drop','overload_weak_side_exposed']) assert.ok(ids.includes(id), id);
  assert.ok(d.build_opportunities.some(o => o.stat_id === 'finishing' && o.current_base === 82 && o.needed_for_plus3 === 83 && o.source_status === 'community_estimate'));
  assert.ok(!JSON.stringify(d).includes('Ofensiva') && !JSON.stringify(d).includes('Defesa recuada'));
  assert.equal(d.schema_version, '1.0.0'); assert.equal(d.active_style_id, 'overload');
  // ganho do impeto: so com efeito confirmado; sem efeito = null (sem chute)
  assert.deepEqual(boosterGain({ booster_effects: [{ name: 'Shooting', value: 4, attributes: ['finishing','kicking_power'] }] }),
    { attributes: 2, value: 4, label: '+4 em 2 atributos' });
  assert.equal(boosterGain({ booster_effects: [] }), null);
  const css = read('css/app.css'), man = JSON.parse(read('manifest.json')), html = read('index.html');
  assert.ok(css.includes('--sem-err:#F07E6F') && css.includes(':focus-visible'));
  assert.ok(css.includes('input,select{font-size:16px}'));
  assert.ok(man.icons.some(i => i.sizes === '192x192') && man.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));
  assert.ok(html.includes('apple-touch-icon'));
});

test('.100 fonte unica diagnostico: fora de posicao sem duplicar lista antiga', async () => {
  const { coachAlerts } = await import('../engine/coach.js');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(app.includes("filter(a => a.kind !== 'out_of_position')"));
  assert.ok(app.includes('extraAlerts.length'));
  const assignment = { slots: [{ pos: 'SS', card: { player_name: 'Rui Costa', unverified_fields: [] }, fit: { natural: false, total: 67, reason: 'improvisado de MAT', styleKnown: true } }], bench: [] };
  const old = coachAlerts(assignment, []);
  assert.equal(old.filter(a => a.kind === 'out_of_position').length, 1);
  const d = squadDiagnosis(assignment, {});
  assert.equal(d.alerts.filter(a => a.id === 'out_of_position_drop').length, 1);
  assert.equal(d.alerts[0].severity, 'yellow'); // 67 >= 65: ATENCAO, nao ERRO
});

test('.101 Time rola: campinho pan-y, arraste so apos segurar', () => {
  const css = read('css/app.css');
  assert.ok(css.includes('.pitch{touch-action:pan-y}'));
  assert.ok(css.includes('.pitch-slot{touch-action:pan-y!important}'));
});

test('.102 tactical_rules Gemini validado e ligado ao diagnostico', () => {
  const tr = JSON.parse(read('data/meta/tactical_rules.json'));
  assert.equal(tr.team_playstyles.length, 6);
  assert.equal(tr.tactical_rules.length, 10);
  assert.equal(new Set(tr.tactical_rules.map(r => r.id)).size, 10);
  assert.deepEqual(tr.manager_proficiency_thresholds.tiers.map(t => [t.proficiency, t.plus_3_min_base]),
    [[85,93],[88,85],[89,84],[90,83]]);
  assert.ok(tr.retired_mechanics_guard.items.length >= 4);
  const slot = (pos, card) => ({ pos, card, fit: { natural: true, total: 90, reason: 'posição natural' } });
  const base = { overall_max_confirmed: 100, factory_skills: ['One-touch Pass'] };
  const assignment = { formation: '4-3-3', bench: [], slots: [
    slot('CB', { ...base, card_id: 'a', player_name: 'A', position_main: 'CB', defensive_style_id: 'destroyer', base_attributes: { speed: 78, stamina: 80 } }),
    slot('CB', { ...base, card_id: 'b', player_name: 'B', position_main: 'CB', defensive_style_id: 'destroyer', base_attributes: { speed: 90, stamina: 80 } }),
    slot('CF', { ...base, card_id: 'c', player_name: 'C', position_main: 'CF', defensive_style_id: 'front_line_pressure', base_attributes: { speed: 90, stamina: 75 } }),
  ]};
  const d = squadDiagnosis(assignment, { styleId: 'quick_counter', opponentStyleId: 'possession_game', rules: tr });
  const byId = Object.fromEntries(d.alerts.map(a => [a.id, a]));
  assert.equal(byId.double_destroyer.severity, 'red'); // escalacao da regra em quick_counter
  assert.ok(byId.high_line_slow_cb, 'speed 78 < 80 da regra');
  assert.ok(byId.stamina_press_mismatch, 'stamina 75 < 80 da regra');
  assert.ok(byId.matchup_tip && /Contra-ataque/.test(byId.matchup_tip.adjustment));
  const txt = JSON.stringify(d.alerts);
  for (const item of tr.retired_mechanics_guard.items)
    for (const term of item.forbidden_terms) assert.ok(!txt.toLowerCase().includes(term), term);
  assert.ok(read('js/app.js').includes('tactical_rules.json'));
});

test('.103 visual padrao conhecido: sheets, campinho cartas, tecnico circulos, ferramentas, registro habilidades', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/home.js') /* .161 home fora do app */, css = read('css/app.css'), html = read('index.html');
  // Ferramentas + registro de habilidades
  assert.ok(html.includes('data-view="ferramentas"') && html.includes('id="view-ferramentas"'));
  assert.ok(read('js/ui/ferramentas.js').includes('Registro de habilidades') && read('js/ui/ferramentas.js').includes('skill-registry'), 'registro em ferramentas.js desde .159');
  assert.ok(read('js/ui/ferramentas.js').includes("storage.put('skills:v1'"), 'registro persiste no aparelho (ferramentas.js .159)');
  // Campinho com cartas + barra overall/ATAQUE/tecnico
  assert.ok(app.includes('pitch-card') && app.includes('SOMA OVR') && app.includes('MÁX') && app.includes('data-phase="com"'));
  assert.ok(css.includes('.pitch-card{'));
  // Tecnico grade circulos com MELHOR
  assert.ok(app.includes('mgr-ring') && app.includes('MELHOR'));
  assert.ok(css.includes('.mgr-ring{'));
  // Ficha bottom sheet + impeto selecionavel em sheet
  assert.ok(css.includes('.ficha-page{') && css.includes('border-radius:var(--radius-sheet) var(--radius-sheet) 0 0') && css.includes('--radius-sheet:var(--r-sheet)') && css.includes('--r-sheet:24px')); // E6 .116: mesmo raio, via token
  assert.ok(app.includes('Selecionar ímpeto') && app.includes('impeto-sheet'));
  // Busca lista com OVR
  assert.ok(app.includes('row-ovr-pill'));
  // Sem marca do concorrente
  assert.ok(!/efootbase/i.test(html));
});

import { styleIdFromPt, styleNamePt } from '../engine/managers.js';
test('.104 nomes do jogo (prints Eric) + barra/dock/nomes sem salto', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, css = read('css/app.css');
  // Estilos de time = nome da tela do jogo
  assert.deepEqual(TEAM_STYLES.map(s => s.name_pt),
    ['Posse de Bola','Contra-ataque Rápido','Contra-ataque','Por Fora','Passe Longo','Sobreposição']);
  assert.equal(styleNamePt('long_ball_counter'), 'Contra-ataque');
  // Migracao: nome antigo salvo resolve pro mesmo estilo
  assert.equal(styleIdFromPt('Contra-ataque com Bola Longa'), 'long_ball_counter');
  assert.equal(styleIdFromPt('Sobrecarga'), 'overload');
  assert.equal(styleIdFromPt('Abertura pelas Laterais'), 'out_wide');
  assert.equal(styleIdFromPt('Bola Longa'), 'long_ball');
  assert.equal(styleIdFromPt('Jogo de Posse de Bola'), 'possession');
  assert.equal(styleIdFromPt('Contra-ataque'), 'long_ball_counter');
  // Atributos = nome da tela do jogo
  const textos = read('js/textos.js'); // E5 .115: glossario saiu do app.js
  for (const n of ['Talento Ofensivo','Cabeceio','Cobrança de Bola Parada','Curva','Salto','Talento Defensivo','Dedicação Defensiva','Talento do GO','Firmeza do GO','Defesa do GO','Reflexos do GO','Alcance do GO'])
    assert.ok(textos.includes(n), n);
  assert.ok(!app.includes('Consciência Ofensiva') && !app.includes('Engajamento Defensivo'));
  const mgrs = read('data/meta/managers.json');
  assert.ok(!mgrs.includes('Consciência') && !mgrs.includes('Engajamento') && !mgrs.includes('Impulsão'));
  // Estilos individuais dos prints
  const ind = read('data/meta/individual_styles.json');
  for (const n of ['O Destruidor','Cobertura','Mestre da Linha Alta','Defensor Recuado','Ladrão no Ataque'])
    assert.ok(ind.includes(n), n);
  // Barra overall nao corta rotulo; dock opaco com respiro; nome campinho contido
  assert.ok(css.includes('.team-bar{') && css.includes('grid-template-columns:auto 1fr auto'));
  assert.ok(css.includes('body{padding-bottom:calc(124px'));
  assert.ok(css.includes('#tabs{background:#1C1C1E'));
  assert.ok(css.includes('.slot-name{max-width:60px'));
});

test('.105 coach linguagem clara: nome do jogador, agrupado, sem ID tecnico na tela', () => {
  const slot = (pos, card) => ({ pos, card, fit: { natural: true, total: 90, reason: 'posição natural' } });
  const assignment = { formation: '4-2-2-2', bench: [], slots: [
    slot('CF', { card_id: 'tevez_epic_manutd_2026_01', player_name: 'Tevez', position_main: 'CF',
      defensive_style_id: 'front_line_pressure', base_attributes: { stamina: 76, ball_control: 82, dribbling: 82 } }),
    slot('SS', { card_id: 'rooney_epic_manutd_2026_01', player_name: 'Rooney', position_main: 'SS',
      defensive_style_id: 'front_line_pressure', base_attributes: { stamina: 75, attacking_awareness: 82 } }),
  ]};
  const d = squadDiagnosis(assignment, { proficiency: 90, thresholds: thresholds.thresholds });
  // oportunidade carrega nome legivel (ID fica so interno)
  assert.ok(d.build_opportunities.length >= 3);
  assert.ok(d.build_opportunities.every(o => o.player_name && !o.player_name.includes('_epic_')));
  assert.ok(d.build_opportunities.some(o => o.player_name === 'Tevez'));
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(!app.includes('esc(o.player_id)'), 'ID tecnico nao aparece na tela');
  assert.ok(app.includes('A 1 ponto do bônus máximo do técnico'));
  assert.ok(app.includes('groupDiagAlerts') && app.includes('groupOpportunities'));
  const coach = read('engine/coach.js');
  assert.ok(coach.includes('estilo individual ainda não confirmado'));
});

import { prioritize, recordOutcome } from '../engine/coach-ai.js';
test('.106 coach-ai: pasta contexto + prioridade gatilho aplicar memoria', () => {
  for (const f of ['README.md','fontes.json','estilos-time.json','formacoes.json','funcoes.json','habilidades.json','impetos.json','regras.json'])
    assert.ok(read('coach-ai/' + f).length > 100, f);
  const fontes = JSON.parse(read('coach-ai/fontes.json'));
  assert.ok(fontes.fontes.every(s => s.nome && s.data && s.uso));
  const diag = { alerts: [
    { id:'stamina_press_mismatch', severity:'yellow', trigger:'Tevez pressiona alto.', consequence:'Cansa.', adjustment:'Reserve a troca.', source_status:'app_criterion' },
    { id:'out_of_position_drop', severity:'red', trigger:'Rodri adaptado em ZC.', consequence:'Perde encaixe.', adjustment:'Mova para VOL.', source_status:'confirmed_v6' }],
    build_opportunities: [{ player_name:'Tevez', stat_id:'dribbling', current_base:82, needed_for_plus3:83 }],
    token_recommendations: [] };
  const p = prioritize(diag, { currentFormation:'4-3-3', bestFormation:'4-2-2-2', score:81, bestScore:85 });
  assert.equal(p[0].id, 'out_of_position_drop');
  assert.ok(!p[0].trigger.startsWith('Se ') && p[0].trigger.endsWith('.') && p[0].then); // .144 frase completa, sem condicional pendurado
  const form = p.find(x => x.id === 'apply_best_formation');
  assert.equal(form.action.type, 'apply_formation'); assert.equal(form.action.params.formation, '4-2-2-2');
  const mem = recordOutcome({}, 'out_of_position_drop', 'failed');
  assert.equal(mem.out_of_position_drop.failed, 1);
  const p2 = prioritize(diag, { memory: mem });
  assert.ok(p2.find(x=>x.id==='out_of_position_drop').score < p[0].score);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('Próxima melhoria') && app.includes('coach-memory:v1')); // .154 card unico
});

test('.107 prioridade: nome proprio, sem Depois duplicado, elo fraco no topo', () => {
  const diag = { alerts: [
    { id:'out_of_position_drop', severity:'red', fit_total:62, trigger:'Vieira está adaptado de VOL em ZC (encaixe 62/100).', consequence:'Perde encaixe.', adjustment:'Mova para VOL ou troque por carta natural de ZC.', source_status:'confirmed_v6' },
    { id:'out_of_position_drop', severity:'red', fit_total:60, trigger:'Rodri está adaptado de VOL em ZC (encaixe 60/100).', consequence:'Perde encaixe.', adjustment:'Mova para VOL ou troque por carta natural de ZC.', source_status:'confirmed_v6' },
    { id:'high_line_slow_cb', severity:'red', trigger:'Vieira (Velocidade 77) em linha alta no estilo atual.', consequence:'Bola nas costas.', adjustment:'Troque por ZC mais rápido.', source_status:'app_criterion' },
    { id:'high_line_slow_cb', severity:'red', trigger:'Rodri (Velocidade 73) em linha alta no estilo atual.', consequence:'Bola nas costas.', adjustment:'Troque por ZC mais rápido.', source_status:'app_criterion' }],
    build_opportunities: [], token_recommendations: [] };
  const p = prioritize(diag, {});
  assert.ok(p[0].trigger.includes('Rodri'), p[0].trigger); // elo fraco (60) antes do Vieira (62)
  assert.ok(!p.some(x => x.trigger.includes('Se vieira') || x.trigger.includes('Se rodri')), 'nome proprio minusculo');
  const depois = p.slice(1, 3).map(x => x.title + '|' + x.then);
  assert.equal(new Set(depois).size, depois.length, 'Depois duplicado: ' + depois.join(' // '));
  assert.equal(p.filter(x => x.id === 'out_of_position_drop').length, 1);
  assert.equal(p.filter(x => x.id === 'high_line_slow_cb').length, 1);
});

test('.108 prints 20h: cartas piloto confirmadas, ficha travada, arraste sem rolar', () => {
  const pilot = JSON.parse(read('data/boxes/pilot_eric_2026_12_22.json'));
  for (const id of ['schmeichel_a_confirmar_01','lahm_a_confirmar_01','cannavaro_a_confirmar_01','costacurta_a_confirmar_01','rui_costa_a_confirmar_01']) {
    const c = pilot.cards.find(x => x.card_id === id);
    assert.ok(c.base_attributes && Object.keys(c.base_attributes).length >= 21, id + ' atributos');
    assert.ok(c.progression_points_total > 0 && c.max_level > 0, id + ' orcamento');
    assert.ok(c.fixed_booster, id + ' impeto');
    assert.ok(c.factory_skills?.length, id + ' habilidades');
    assert.ok(c.club_or_nation, id + ' clube/nacao');
    assert.deepEqual(c.unverified_fields, [], id + ' sem a confirmar');
  }
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css');
  // ficha: fundo travado (body fixo com scrollY salvo) + sem encadear rolagem
  assert.ok(app.includes('lockBodyScroll') && app.includes('unlockBodyScroll'));
  assert.ok(css.includes('.ficha-body{overscroll-behavior:contain') || css.includes('overscroll-behavior:contain'));
  // barra PTS cabe: quebra em linhas, nada fora da tela
  assert.ok(css.includes('.pts-bar{flex-wrap:wrap'));
  // arraste: carta nao rola a pagina (touch-action none na carta), campo vazio rola (pan-y)
  assert.ok(css.includes('.pitch-slot{touch-action:none!important}'));
  assert.ok(css.includes('.pitch{touch-action:pan-y}'));
  assert.ok(app.includes('activateDrag'), 'mover a carta arma o arraste sem esperar');
});

import { matchPrintText, planPrintImport, pruneLineup, visiblePilotCards } from '../engine/squad-import.js';
test('.109 remover do elenco + importar print do time (titulares e reservas)', () => {
  const rows = [
    ['1','Kylian Mbappé','CF','ballon_dor',107,'mbappe-ballon-dor'],
    ['2','Kylian Mbappé','CF','featured',99,'mbappe-featured'],
    ['3','Peter Schmeichel','GK','epic',107,'schmeichel-epic'],
    ['4','Patrick Vieira','DMF','epic',105,'vieira-epic'],
    ['5','Rui Costa','AMF','epic',104,'rui-costa-epic'],
    ['6','Rodri','DMF','highlight',101,'rodri-highlight'],
    ['7','Lamine Yamal','RWF','show_time',106,'yamal-show-time'],
    ['8','Diego Costa','CF','epic',108,'diego-costa-epic'],
  ];
  // OCR imperfeito: acento some, 1 letra errada, overall e posicao junto
  const ocr = 'CA 107 Mbappe  GOL 107 Schmeichel  VOL 105 Viera  MAT 104 Rui Costa  VOL 101 Rodri  PTD 106 Yamal';
  const hits = matchPrintText(rows, ocr);
  const names = hits.map(h => h.row[1]);
  assert.ok(names.includes('Kylian Mbappé'), names.join(','));
  assert.ok(names.includes('Peter Schmeichel') && names.includes('Patrick Vieira'));
  assert.ok(names.includes('Rui Costa') && names.includes('Rodri') && names.includes('Lamine Yamal'));
  // versao escolhida pelo overall do print (107, nao a 99)
  assert.equal(hits.find(h => h.row[1] === 'Kylian Mbappé').row[0], '1');
  assert.equal(hits.find(h => h.row[1] === 'Kylian Mbappé').printedOverall, 107);
  assert.ok(!names.includes('Diego Costa'), 'mesmo sobrenome nao entra junto');
  // plano: 11 titulares max, resto reserva, sem duplicar carta nem jogador
  const many = Array.from({ length: 15 }, (_, i) => ({ row: [String(100 + i), 'Jogador ' + i, 'CMF', 'epic', 100, 'j' + i], role: i < 12 ? 'titular' : 'reserva', score: 100 - i }));
  const plan = planPrintImport([...many, many[0]]);
  assert.equal(plan.starters.length, 11);
  assert.equal(plan.bench.length, 4); // 12o titular vira reserva + 3 reservas
  assert.equal(new Set([...plan.starters, ...plan.bench].map(x => x.row[0])).size, 15);
  // remocao: piloto oculto persiste, escalacao nao aponta pra carta removida
  const pilotCards = [{ card_id: 'a' }, { card_id: 'b' }];
  assert.deepEqual(visiblePilotCards(pilotCards, ['a']).map(c => c.card_id), ['b']);
  const lineup = { formation: '4-3-3', slots: [{ pos: 'CF', x: 50, y: 10, cardId: 'a' }, { pos: 'GK', x: 50, y: 87, cardId: 'b' }], prev: null };
  const pruned = pruneLineup(lineup, ['a']);
  assert.equal(pruned.slots[0].cardId, null);
  assert.equal(pruned.slots[1].cardId, 'b');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, html = read('index.html'), sw = read('sw.js'), storage = read('engine/storage.js');
  assert.ok(html.includes('print-import') && html.includes('Importar print do time'));
  assert.ok(app.includes('squad:removed') && app.includes('data-remove-squad'));
  assert.ok(app.includes('matchPrintText') && app.includes('planPrintImport'));
  assert.ok(storage.includes('squad:removed'), 'backup aceita removidos');
  assert.ok(versionConsistent() && sw.includes('engine/squad-import.js'));
});

import { parsePosOverallPairs, matchPosOverallSlots } from '../engine/squad-import.js';
test('.110 print real sem nomes: recorte posicao+overall vira vagas com candidatos', () => {
  // Transcricao do print real do Eric (23/12 20:17): cartas so tem
  // posicao+overall+rosto, nenhum nome. OCR ainda erra: 1O7, 2C, GO.
  const pitch = 'CA 1O7 CA 107 SA 108 MLG 101 MAT 104 VOL 105 LE 103 2C 107 ZC 107 LD 107 GO 107';
  const bench = 'GO 105 ZC 101 LE 102 LE 101 MLG 102 MLG 102 MLG 103 MAT 103 MLG 102 SA 105 CA 105 CA 102';
  const pairs = parsePosOverallPairs(pitch);
  assert.equal(pairs.length, 11, JSON.stringify(pairs));
  assert.deepEqual(pairs[0], { pos: 'CF', overall: 107 });
  assert.deepEqual(pairs[10], { pos: 'GK', overall: 107 }); // GO do jogo = GOL
  assert.equal(parsePosOverallPairs(bench).length, 12);
  const rows = [
    ['1','Carlos Tevez','CF','epic',107,'tevez'],['2','Kylian Mbappé','CF','ballon_dor',107,'mbappe'],
    ['3','Wayne Rooney','SS','epic',108,'rooney'],['4','Rodri','DMF','highlight',101,'rodri'],
    ['5','Rui Costa','AMF','epic',104,'rui'],['6','Patrick Vieira','DMF','epic',105,'vieira'],
    ['7','A. Costacurta','LB','epic',103,'costa'],['8','Fabio Cannavaro','CB','epic',107,'canna'],
    ['9','Rio Ferdinand','CB','epic',107,'rio'],['10','Philipp Lahm','RB','epic',107,'lahm'],
    ['11','Peter Schmeichel','GK','epic',107,'schmeichel'],['12','Fraco','CF','standard',80,'fraco'],
  ];
  const slots = matchPosOverallSlots(rows, pairs);
  assert.equal(slots.length, 11);
  // Rodri joga de MLG no print mas a carta natural e VOL: entra como candidato
  assert.ok(slots[3].candidates.some(r => r[1] === 'Rodri'), 'Rodri candidato da vaga MLG 101');
  assert.ok(slots[0].candidates.some(r => r[1] === 'Carlos Tevez'));
  assert.ok(slots[0].candidates.some(r => r[1] === 'Kylian Mbappé'));
  assert.ok(!slots[0].candidates.some(r => r[1] === 'Fraco'), 'overall longe nao entra');
  assert.ok(slots[10].candidates.every(r => r[2] === 'GK'), 'vaga de goleiro so goleiro');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, sw = read('sw.js');
  assert.ok(app.includes('parsePosOverallPairs') && app.includes('matchPosOverallSlots'));
  assert.ok(app.includes('tessedit_pageseg_mode'), 'OCR esparso nos recortes');
  assert.ok(!app.includes('1600 / bmp.width'), 'nao reduz mais o print');
  assert.ok(versionConsistent());
});

import { pairOcrWords, formatOcrDiagnostic } from '../engine/squad-import.js';
test('.111 OCR aparelho zero: parser tolera colado/invertido e diagnostico visivel', () => {
  // Formas reais que o OCR devolve em selo pequeno: colado, overall antes,
  // letras espacadas e trocas 0/O, 6/G. A .110 exigia "CA 107" separado.
  assert.deepEqual(parsePosOverallPairs('CA107 107SA C A 108 6O105 ML6 102 V0L105'),
    [{pos:'CF',overall:107},{pos:'SS',overall:107},{pos:'CF',overall:108},
     {pos:'GK',overall:105},{pos:'CMF',overall:102},{pos:'DMF',overall:105}]);
  // Palavras com caixa: pareia pelo selo (posicao acima do overall), nao
  // pela ordem do texto, que no psm 11 vem embaralhada.
  const words = [
    {text:'107',bbox:{x0:410,y0:90,x1:470,y1:125},confidence:80},
    {text:'CA',bbox:{x0:415,y0:45,x1:460,y1:80},confidence:85},
    {text:'SA',bbox:{x0:615,y0:45,x1:660,y1:80},confidence:85},
    {text:'108',bbox:{x0:610,y0:90,x1:670,y1:125},confidence:80},
    {text:'3253',bbox:{x0:100,y0:500,x1:220,y1:560},confidence:90},
  ];
  assert.deepEqual(pairOcrWords(words), [{pos:'CF',overall:107},{pos:'SS',overall:108}]);
  const diag = formatOcrDiagnostic({version:'2026-12-23.111',width:2532,height:1170,
    passes:[{label:'campo mascara',pairs:11,raw:'CA107 SA108'}],pairs:23,error:''});
  assert.ok(diag.includes('.111') && diag.includes('2532×1170') && diag.includes('CA107'));
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, sw = read('sw.js');
  assert.ok(app.includes('pairOcrWords') && app.includes('formatOcrDiagnostic'));
  assert.ok(app.includes('badgeMaskCanvas'), 'mascara branco/amarelo do selo');
  assert.ok(app.includes('benchCellCrops'), 'recorte por carta das reservas');
  assert.ok(app.includes('print-diagnostic'), 'diagnostico visivel na tela');
  assert.ok(versionConsistent());
});

import { findBadgeGroups, voteBadgeGroups, parseBadgeOcr, resolveBadgeVotes,
  missingStarterSlot, signatureFromPixels, signatureDistance, matchPrintMemory }
  from '../engine/print-reader.js';
test('.112 leitor por selo: deteccao, votacao, duvida, memoria de confirmacoes', () => {
  // Imagem sintetica 1000x500: 3 selos (digitos amarelos 15px = 3% da altura)
  const W = 1000, H = 500, data = new Uint8ClampedArray(W * H * 4);
  const paint = (x0, y0, w, h, r, g, b) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const i = (y * W + x) * 4; data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  };
  paint(0, 0, W, H, 20, 60, 30); // gramado
  const badge = (x, y) => { for (let d = 0; d < 3; d++) paint(x + d * 12, y, 8, 15, 240, 210, 40); };
  badge(400, 60); badge(600, 60); badge(820, 60); // 2 titulares + 1 reserva (x>75%)
  paint(80, 400, 120, 60, 240, 210, 40); // bloco amarelo grande: nao e selo
  const perThr = findBadgeGroups(data, W, H);
  const vagas = voteBadgeGroups(perThr, W, H);
  assert.equal(vagas.length, 3, JSON.stringify(vagas));
  assert.equal(vagas.filter(v => v.role === 'reserva').length, 1);
  assert.ok(vagas.every(v => v.votes >= 2), 'votacao entre limiares');
  // OCR do selo: so posicao valida + overall 60-199
  assert.deepEqual(parseBadgeOcr('107', 'CA'), { pos: 'CF', overall: 107 });
  assert.deepEqual(parseBadgeOcr('1O7', 'GO'), { pos: 'GK', overall: 107 });
  assert.equal(parseBadgeOcr('3253', 'CA'), null);
  assert.deepEqual(parseBadgeOcr('107', 'XX'), { pos: null, overall: 107 }); // E2 .115: vaga mantida
  // votos divergentes no overall: duvida explicita, nunca chute (103 x 105)
  const doubt = resolveBadgeVotes([
    { pos: 'CMF', overall: 103 }, { pos: 'CMF', overall: 105 }, { pos: 'AMF', overall: 103 }]);
  assert.equal(doubt.pos, 'CMF');
  assert.equal(doubt.overall, 103);
  assert.deepEqual(doubt.overallDoubt, [103, 105]);
  const tie = resolveBadgeVotes([{ pos: 'CMF', overall: 103 }, { pos: 'CMF', overall: 105 }]);
  assert.equal(tie.overall, null, 'empate nao inventa overall');
  // vaga que faltar: sem goleiro entre 10 titulares -> vaga GOL sem overall
  const ten = Array.from({ length: 10 }, (_, i) => ({ pos: i ? 'CB' : 'CF', role: 'titular', x: .5, y: .2 + i * .05 }));
  const missing = missingStarterSlot(ten);
  assert.equal(missing.pos, 'GK'); assert.equal(missing.overall, null);
  assert.equal(missingStarterSlot([...ten, { pos: 'GK', role: 'titular', x: .5, y: .9 }]), null);
  // memoria: assinatura parecida reconhece, diferente nao
  paint(400, 80, 60, 80, 200, 40, 40);
  const sigA = signatureFromPixels(data, W, H, { x0: 400, y0: 80, x1: 460, y1: 160 });
  const sigB = signatureFromPixels(data, W, H, { x0: 402, y0: 81, x1: 462, y1: 161 });
  paint(600, 80, 60, 80, 40, 40, 220);
  const sigC = signatureFromPixels(data, W, H, { x0: 600, y0: 80, x1: 660, y1: 160 });
  assert.ok(signatureDistance(sigA, sigB) < signatureDistance(sigA, sigC));
  const mem = [{ sig: sigA, cardId: 'card-1' }];
  assert.equal(matchPrintMemory(sigB, mem)?.cardId, 'card-1');
  assert.equal(matchPrintMemory(sigC, mem), null);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, sw = read('sw.js'), storage = read('engine/storage.js');
  assert.ok(app.includes('findBadgeGroups') && app.includes('print-memory:v1'));
  assert.ok(app.includes('data-print-pos'), 'trocar posicao lida com um toque');
  assert.ok(storage.includes('print-memory:v1'), 'backup aceita memoria do print');
  assert.ok(versionConsistent() && sw.includes('engine/print-reader.js'));
});

import { validBackupEntry } from '../engine/storage.js';
test('.113 E1: backup malicioso nao grava nem executa', () => {
  const payload = 'x" onerror="alert(1)';
  assert.equal(validBackupEntry('photo:abc', payload), false);
  assert.equal(validBackupEntry('photo:abc', 'javascript:alert(1)'), false);
  assert.equal(validBackupEntry('photo:abc', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(validBackupEntry('photo:abc', 'data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(validBackupEntry('build:abc', { list: [{ name: payload }] }), true);
  assert.equal(validBackupEntry('build:abc', payload), false);
  assert.equal(validBackupEntry('settings:v1', payload), false);
  assert.equal(validBackupEntry('lineup:v1', payload), false);
  assert.equal(validBackupEntry('squad:added', payload), false);
  assert.equal(validBackupEntry('favorites:v1', ['a']), true);
  assert.equal(validBackupEntry('evil', {}), false);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('src="${esc(photos[c.card_id])}"'), 'cardArt escapa src');
  assert.ok(app.includes('src="${esc(photo)}"'), 'detailHTML escapa src');
  assert.ok(versionConsistent());
});

import { planImport } from '../engine/storage.js';
test('.114 E4: importacao tudo-ou-nada e boot com saida', () => {
  // arquivo ruim: nada entra (nem as chaves boas junto de lixo total)
  assert.throws(() => planImport(null));
  assert.throws(() => planImport(['settings:v1']));
  assert.throws(() => planImport({ evil: {} }), /nenhuma|inválido/i);
  assert.throws(() => planImport({}));
  // misto: boas entram juntas, recusadas contadas (nunca silencioso)
  const plan = planImport({ 'settings:v1': { theme: 'prancheta' }, 'photo:x': 'x" onerror="alert(1)', 'favorites:v1': ['a'] });
  assert.deepEqual(plan.entries.map(([k]) => k).sort(), ['favorites:v1', 'settings:v1']);
  assert.equal(plan.skipped, 1);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, storage = read('engine/storage.js');
  assert.ok(storage.includes('planImport') && !storage.includes('await storage.put(k, v)'), 'uma transacao so, sem gravar chave a chave');
  assert.ok(app.includes('boot().catch') && app.includes('Tentar de novo'), 'boot falhando mostra saida, nao tela vazia');
  assert.ok(app.includes('recusad'), 'importacao avisa o que recusou');
  assert.ok(versionConsistent());
});

test('.115 E2/E3/E5/E6/E7: posicao votada, vaga mantida, textos, banco 1 toque, offline', () => {
  // E2: overall certo sem posicao valida NAO descarta a vaga
  assert.deepEqual(parseBadgeOcr('107', 'XX'), { pos: null, overall: 107 });
  assert.deepEqual(parseBadgeOcr('107', ''), { pos: null, overall: 107 });
  const v = resolveBadgeVotes([{ pos: null, overall: 107 }, { pos: 'CF', overall: 107 }, { pos: 'CF', overall: 105 }]);
  assert.equal(v.pos, 'CF'); assert.equal(v.overall, 107);
  const v2 = resolveBadgeVotes([{ pos: null, overall: 101 }]);
  assert.equal(v2.pos, null); assert.equal(v2.overall, 101);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */;
  assert.ok(app.includes('escolha a posição'), 'vaga sem posicao pede escolha, nao some');
  assert.ok(app.includes('WHITE_THRESHOLDS'), 'posicao votada entre limiares do branco');
  // E5/E6: glossario fora do app.js, importado como modulo
  const textos = read('js/textos.js');
  assert.ok(textos.includes('export const POS_PT') && textos.includes('export const ATTR_PT'));
  assert.ok(app.includes("from './textos.js'") && !app.includes('const POS_PT ='));
  assert.ok(read('css/app.css').includes('--tap-min:44px'), 'token de alvo de toque');
  // E3: roteiro 390px executavel sem ferramenta nova
  const screen = read('scripts/screen-check.mjs');
  assert.ok(screen.includes('390') && screen.includes('overflow-x'));
  // E7: banco 1 toque no elo fraco + Tesseract em cache offline
  assert.ok(app.includes('data-bench-swap'), 'troca do banco em 1 toque');
  assert.ok(read('sw.js').includes('cdn.jsdelivr.net'), 'OCR cacheado apos 1o uso');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.116 E5/E6/E7: util modulo, tokens em uso, candidato ja escolhido fora', async () => {
  // E5: helpers puros fora do app.js, testados direto (nao texto-fonte)
  const util = await import('../js/util.js');
  assert.equal(util.esc('x" onerror="alert(1)'), 'x&quot; onerror=&quot;alert(1)');
  assert.equal(util.norm('Kylian Mbappé'), 'kylian mbappe');
  assert.equal(util.tier(93), '90'); assert.equal(util.tier(85), '80');
  assert.equal(util.tier(59), 'low');
  assert.equal(util.initials('Rui Costa'), 'RC');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */;
  assert.ok(app.includes("from './util.js'") && !app.includes('const esc ='), 'app importa util, sem duplicar');
  assert.ok(read('sw.js').includes('js/util.js'), 'util no shell offline');
  // E6: tokens definidos E usados, sem mudar o visual (44px / 28px)
  const css = read('css/app.css');
  assert.ok(css.includes('--tap-min:44px') && css.includes('--radius-sheet:var(--r-sheet)') && css.includes('--r-sheet:24px'));
  assert.ok(css.includes('min-height:var(--tap-min)'), 'alvo de toque pelo token');
  assert.ok(css.includes('border-radius:var(--radius-sheet)'), 'raio de sheet pelo token');
  // E7: carta ja escolhida em outra vaga nao volta como candidata
  const rows = [['1','Carlos Tevez','CF','epic',107,'tevez'],
    ['2','Kylian Mbappé','CF','ballon_dor',107,'mbappe']];
  const slots = matchPosOverallSlots(rows, [{ pos: 'CF', overall: 107 }], { excludeIds: ['1'] });
  assert.deepEqual(slots[0].candidates.map(r => r[0]), ['2']);
  assert.ok(app.includes('excludeIds'), 'conferencia passa as ja escolhidas');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.117 E5/E6/E7: ficha/versao/coach agrupado no util, token carta, sem duplicata', async () => {
  const util = await import('../js/util.js');
  assert.equal(util.prettyVersion({ player_name: 'Rui Costa', version_label: 'Rui Costa Epic 14 dec 26' }), 'Epic');
  assert.equal(util.prettyVersion({ player_name: 'X', version_label: '' }), 'Versão do catálogo');
  assert.equal(util.fichaStatus({ unverified_fields: [], progression_points_total: 10, base_attributes: {} }).ok, true);
  assert.equal(util.fichaStatus({ unverified_fields: ['a'], progression_points_total: 10, base_attributes: {} }).ok, false);
  assert.equal(util.fichaStatus({ unverified_fields: [], progression_points_total: null, base_attributes: null }).label, '⚠ Ficha pendente');
  const g = util.groupDiagAlerts([{ id: 'a', severity: 'erro', trigger: 'Rodri' }, { id: 'a', severity: 'erro', trigger: 'Vieira' }, { id: 'a', severity: 'atencao', trigger: 'Rui' }]);
  assert.equal(g.length, 2); assert.deepEqual(g[0].triggers, ['Rodri', 'Vieira']);
  // E7: oportunidade repetida do mesmo jogador/atributo nao duplica na tela
  const o = util.groupOpportunities([
    { player_name: 'Tevez', attribute: 'dribbling', from: 82, to: 83 },
    { player_name: 'Tevez', attribute: 'dribbling', from: 82, to: 83 },
    { player_name: 'Tevez', attribute: 'ball_control', from: 82, to: 83 }]);
  assert.equal(o.length, 1); assert.equal(o[0].items.length, 2);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(!app.includes('function prettyVersion') && !app.includes('function fichaStatus') && !app.includes('function groupDiagAlerts'), 'sem duplicar no app');
  const css = read('css/app.css');
  assert.ok(css.includes('--radius-card:var(--r-card)') && css.includes('border-radius:var(--radius-card)'), 'token raio carta em uso');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.118 E5: GROUPS/MINI/CAT_SHORT no textos.js, sem duplicar no app', async () => {
  const t = await import('../js/textos.js');
  assert.deepEqual(t.GROUPS.map(g => g[0]), ['Ataque', 'Defesa', 'Força', 'Goleiro']);
  // todo atributo agrupado tem nome da tela (sem vazar chave tecnica)
  for (const [, keys] of t.GROUPS) for (const k of keys) assert.ok(t.ATTR_PT[k], k);
  assert.equal(t.GROUPS.flatMap(g => g[1]).length, 26);
  assert.deepEqual(t.MINI.CF, [['speed','VEL'],['finishing','FIN'],['acceleration','ACE']]);
  assert.deepEqual(t.MINI.GK, []);
  for (const pos of Object.keys(t.MINI)) assert.ok(t.POS_PT[pos], pos);
  assert.equal(t.CAT_SHORT.shooting, 'CHU'); assert.equal(t.CAT_SHORT.goalkeeping, 'GOL');
  assert.equal(Object.keys(t.CAT_SHORT).length, 8);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('GROUPS, MINI, CAT_SHORT') || app.includes('CAT_SHORT'), 'app importa do textos');
  assert.ok(!app.includes('const GROUPS =') && !app.includes('const MINI =') && !app.includes('const CAT_SHORT ='), 'sem duplicar no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.119 E5: SKILL_GROUPS no textos.js, sem duplicar no app', async () => {
  const t = await import('../js/textos.js');
  assert.deepEqual(t.SKILL_GROUPS.map(g => g[0]),
    ['drible', 'finalizacao', 'passe', 'defesa', 'outros', 'goleiro']);
  // renderTools faz find('goleiro')[3] sem guarda: grupo tem que existir
  assert.ok(t.SKILL_GROUPS.find(g => g[0] === 'goleiro')[3].includes('Pegador de Pênalti'));
  const names = t.SKILL_GROUPS.flatMap(g => g[3]);
  assert.equal(names.length, 66);
  assert.equal(new Set(names).size, names.length, 'sem habilidade repetida entre grupos');
  for (const [id, name, ico, skills] of t.SKILL_GROUPS) {
    assert.ok(id && name && ico && skills.length, id);
  }
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('SKILL_GROUPS') && app.includes("from './textos.js'"), 'app importa do textos');
  assert.ok(!app.includes('const SKILL_GROUPS ='), 'sem duplicar no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.120 E5: BASIC_BOOSTERS no textos.js, sem duplicar no app', async () => {
  const t = await import('../js/textos.js');
  assert.deepEqual(t.BASIC_BOOSTERS.map(b => b.id),
    ['accuracy', 'aerial_duel', 'aerial_block', 'agility', 'shooting', 'hard_worker', 'defending']);
  assert.deepEqual(t.BASIC_BOOSTERS.map(b => b.name),
    ['Precisão', 'Disputa Aérea', 'Bloqueio Aéreo', 'Agilidade', 'Chute', 'Motor do Time', 'Defesa']);
  // cada impeto soma +1 em 4 atributos, todos com nome da tela
  for (const b of t.BASIC_BOOSTERS) {
    assert.equal(b.attrs.length, 4, b.id);
    assert.equal(new Set(b.attrs).size, 4, b.id);
    for (const k of b.attrs) assert.ok(t.ATTR_PT[k], k);
  }
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('BASIC_BOOSTERS') && app.includes("from './textos.js'"), 'app importa do textos');
  assert.ok(!app.includes('const BASIC_BOOSTERS ='), 'sem duplicar no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.121 E5: DETAIL_ATTRS no textos.js, ordem do fragmento intacta', async () => {
  const t = await import('../js/textos.js');
  // A ordem mapeia indice do fragmento LABO -> atributo; trocar dois
  // indices troca atributos em silencio em todas as fichas.
  assert.deepEqual(t.DETAIL_ATTRS, ['attacking_awareness','ball_control','dribbling','tight_possession','low_pass','lofted_pass','finishing','heading','set_piece_taking','curl','speed','acceleration','kicking_power','jumping','physical_contact','balance','stamina','defensive_awareness','tackling','defensive_engagement','aggression','gk_awareness','gk_catching','gk_clearing','gk_reflexes','gk_reach']);
  assert.equal(new Set(t.DETAIL_ATTRS).size, 26);
  for (const k of t.DETAIL_ATTRS) assert.ok(t.ATTR_PT[k], k);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('DETAIL_ATTRS') && app.includes("from './textos.js'"), 'app importa do textos');
  assert.ok(!app.includes('const DETAIL_ATTRS ='), 'sem duplicar no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.122 E5: VIEWS no textos.js, ordem do dock intacta', async () => {
  const t = await import('../js/textos.js');
  // A ordem e o contrato: indice = posicao no dock, direcao do
  // deslize lateral e --tab-i do indicador. Reordenar quebra os tres.
  assert.deepEqual(t.VIEWS, ['catalogo', 'elenco', 'time', 'ferramentas']);
  assert.equal(new Set(t.VIEWS).size, 4);
  // toda view tem secao e aba no index.html, na mesma ordem do dock
  const html = read('index.html');
  for (const v of t.VIEWS) {
    assert.ok(html.includes(`id="view-${v}"`), v);
    assert.ok(html.includes(`data-view="${v}"`), v);
  }
  assert.deepEqual([...html.matchAll(/data-view="(\w+)"/g)].map(m => m[1]), t.VIEWS,
    'ordem das abas no HTML = ordem de VIEWS');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('VIEWS') && app.includes("from './textos.js'"), 'app importa do textos');
  assert.ok(!app.includes('const VIEWS ='), 'sem duplicar no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.123 E5: attrCategoryMap puro no util.js, ATTR_CAT derivado', async () => {
  const u = await import('../js/util.js');
  const { CATEGORIES } = await import('../engine/progression.js');
  const map = u.attrCategoryMap(CATEGORIES);
  // todo atributo de toda categoria aponta para a sua categoria
  for (const cat of CATEGORIES) for (const a of cat.attrs) assert.equal(map[a], cat.id, a);
  assert.equal(Object.keys(map).length, CATEGORIES.reduce((s, c) => s + c.attrs.length, 0));
  assert.equal(map.finishing, 'shooting');
  assert.equal(map.gk_reflexes, 'goalkeeping');
  // entrada vazia nao quebra (ficha sem categorias = mapa vazio)
  assert.deepEqual(u.attrCategoryMap([]), {});
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('attrCategoryMap(CATEGORIES)'), 'app deriva do util');
  assert.ok(!app.includes('for (const cat of CATEGORIES) for (const a of cat.attrs)'), 'sem derivacao duplicada no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.124 E5: defaultSettings puro no util.js, copia nova a cada chamada', async () => {
  const u = await import('../js/util.js');
  assert.deepEqual(u.defaultSettings(), {
    theme: 'liquid', density: 'confortavel', textSize: 'normal', motion: 'normal',
    logo: 'completa', pitchPattern: 'vertical', pinStyle: 'overall', ballPhase: 'com',
    managerId: 'mikel-arteta-2026-11-12', managerStyleId: 'long_ball_counter',
    managerStyle: 'Contra-ataque', managerProf: 90
  });
  // settings e mutado no app (tema, tecnico, fase): a copia nao pode
  // poluir o padrao da proxima chamada/boot
  const a = u.defaultSettings(); a.theme = 'ardosia'; a.managerProf = 1;
  assert.equal(u.defaultSettings().theme, 'liquid');
  assert.equal(u.defaultSettings().managerProf, 90);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('settings = defaultSettings()'), 'app nasce do util');
  assert.ok(!app.includes("managerId: 'mikel-arteta"), 'sem padrao duplicado no app');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.125 E6: barra do time antes do campinho, tokens de componente em uso', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  const lineup = app.slice(app.indexOf('function renderLineup()'), app.indexOf('// ---- Remover do elenco'));
  // Acao principal da tela Time sem rolar: overall/fase/tecnico vem
  // antes do campinho alto; formacao continua acima dos dois.
  assert.ok(lineup.indexOf('class="formation-chips"') < lineup.indexOf('class="team-bar"'), 'formacao antes da barra');
  assert.ok(lineup.indexOf('class="team-bar"') < lineup.indexOf('class="pitch"'), 'barra antes do campinho');
  assert.ok(lineup.includes('id="team-bar-mgr"') && lineup.includes('data-phase="com"'), 'fase e tecnico na barra');
  const css = read('css/app.css');
  // Tokens de componente com os MESMOS valores visuais atuais:
  // painel 24, superficie 20, controle 16, pilula 999.
  for (const token of ['--radius-panel:var(--r-card)', '--radius-surface:var(--r-card)', '--radius-control:var(--r-card)', '--radius-pill:999px']) { // .153 raios 6/12/24
    assert.ok(css.includes(token), token);
  }
  for (const use of ['border-radius:var(--radius-panel)!important', 'border-radius:var(--radius-surface)!important',
    'border-radius:var(--radius-control)!important', 'border-radius:var(--radius-pill)!important']) {
    assert.ok(css.includes(use), use);
  }
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.126 E7: empate de posicao no selo nao escolhe em silencio', async () => {
  const { resolveBadgeVotes } = await import('../engine/print-reader.js');
  // CA x SA 1x1: empate nao inventa posicao (mesma regra do overall);
  // a duvida fica registrada para a conferencia mostrar.
  const tie = resolveBadgeVotes([{ pos: 'CF', overall: 107 }, { pos: 'SS', overall: 107 }]);
  assert.equal(tie.pos, null, 'empate de posicao = escolha a posicao');
  assert.deepEqual([...tie.posDoubt].sort(), ['CF', 'SS']);
  assert.equal(tie.overall, 107);
  // maioria continua decidindo, com a divergencia registrada
  const maj = resolveBadgeVotes([
    { pos: 'CF', overall: 107 }, { pos: 'SS', overall: 107 }, { pos: 'CF', overall: 107 }]);
  assert.equal(maj.pos, 'CF');
  assert.deepEqual([...maj.posDoubt].sort(), ['CF', 'SS']);
  // a duvida atravessa o slot ate a conferencia (antes era descartada)
  const rows = [['1', 'Atacante Um', 'CF', 'epic', 107], ['2', 'Segundo Um', 'SS', 'epic', 107]];
  const [slot] = matchPosOverallSlots(rows, [{ pos: null, overall: 107, posDoubt: ['CF', 'SS'] }]);
  assert.deepEqual(slot.posDoubt, ['CF', 'SS']);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */;
  assert.ok(app.includes('posDoubt'), 'conferencia mostra a duvida de posicao');
  // leitura nao para na 2a com posicao empatada: 3o limiar desempata
  assert.ok(app.includes('!resolved.posDoubt.length'), 'sem parada com posicao em duvida');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.127 E7: falha ao salvar avisa, nunca some em silencio', async () => {
  const s = await import('../engine/storage.js');
  // armazenamento cheio tem mensagem propria e acionavel
  const quota = new Error('quota'); quota.name = 'QuotaExceededError';
  assert.match(s.storageErrorMessage(quota), /cheio/i);
  assert.match(s.storageErrorMessage(quota), /não salvou/i);
  assert.match(s.storageErrorMessage(new Error('x')), /não salvou/i);
  // o aviso e ligado na causa: toda escrita (put/remove/import) passa
  // pelo mesmo gancho, inclusive onde o chamador engole o erro (catch {})
  assert.equal(typeof s.setStorageErrorHandler, 'function');
  // escrita que falha dispara o aviso E continua rejeitando (quem
  // chamou nao pode afirmar "salva" depois disso)
  let warned = '';
  s.setStorageErrorHandler(t => { warned = t; });
  await assert.rejects(s.storage.put('settings:v1', {}));
  assert.match(warned, /não salvou/i);
  s.setStorageErrorHandler(null);
  const src = read('engine/storage.js');
  assert.ok(src.includes('notifyWriteError'), 'gancho na escrita');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('setStorageErrorHandler'), 'app registra o aviso');
  assert.ok(app.includes('storage-alert'), 'app mostra o aviso');
  const html = read('index.html');
  assert.ok(html.includes('id="storage-alert"') && html.includes('role="alert"'), 'aviso acessivel no HTML');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.128 E7: excluir build/formacao pede 2o toque, nunca apaga no 1o', async () => {
  const u = await import('../js/util.js');
  assert.equal(typeof u.armConfirm, 'function');
  // 1o toque arma e NAO confirma; 2o toque confirma
  const btn = { dataset: {}, textContent: 'Excluir', classList: { add(){}, remove(){} }, isConnected: true };
  assert.equal(u.armConfirm(btn), false);
  assert.equal(btn.textContent, 'Excluir?');
  assert.equal(u.armConfirm(btn), true);
  // os dois chamadores usam a trava (build na ficha, formacao no Time)
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  assert.ok(app.includes("armConfirm(b)"), 'trava ligada nos botoes de excluir');
  assert.equal((app.match(/armConfirm\(b\)/g) || []).length, 2, 'build + formacao');
  assert.ok(read('css/app.css').includes('.btn.danger.armed'), 'botao armado visivel');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.129 pacote Eric: ficha sem esconder, habilidade com icone, print por etapa', async () => {
  const u = await import('../js/util.js');
  // 1) Barra suspensa (capsulas+PTS+Salvar) cresce com fonte grande:
  // respiro do fim da tabela vem da altura REAL da barra, nao de 220px
  // fixo (prints Messi/Tevez: ultimos atributos atras da barra).
  assert.equal(typeof u.fichaClearance, 'function');
  assert.ok(u.fichaClearance(280) >= 304, 'barra alta => respiro maior que a barra');
  assert.ok(u.fichaClearance(140) >= 164);
  assert.equal(u.fichaClearance(0), 32, 'sem barra (aba Habilidades) respiro curto');
  assert.equal(u.fichaClearance(null), 32);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */;
  assert.ok(app.includes('syncFichaClearance'), 'app mede e aplica o respiro');
  assert.ok(app.includes('offsetHeight'), 'mede a barra real, nao chute fixo');
  assert.ok(!app.includes("fb.style.paddingBottom = cat ? '330px' : '220px'"), 'sem respiro fixo que a fonte grande estoura');
  // 2) Habilidade com representacao visual: hexagono + icone da
  // categoria (sem arte externa nova, sem copiar concorrente).
  assert.equal(typeof u.skillCategory, 'function');
  const { SKILL_GROUPS } = await import('../js/textos.js');
  assert.equal(u.skillCategory('Chute de Primeira', SKILL_GROUPS)?.id, 'finalizacao');
  assert.equal(u.skillCategory('Interceptação', SKILL_GROUPS)?.id, 'defesa');
  assert.equal(u.skillCategory('Habilidade Inventada XYZ', SKILL_GROUPS), null, 'desconhecida nao inventa categoria');
  assert.ok(app.includes('skill-hex'), 'ficha/registro desenham o hexagono');
  const css = read('css/app.css');
  assert.ok(css.includes('.skill-hex') && css.includes('clip-path'), 'hexagono em CSS puro');
  for (const cat of ['drible','finalizacao','passe','defesa','outros','goleiro'])
    assert.ok(css.includes(`data-cat="${cat}"`), 'cor da categoria ' + cat);
  // 3) Print: progresso por etapa/vaga (nada de % generico sozinho) e
  // resumo claro do que falhou/ficou em duvida.
  const si = await import('../engine/squad-import.js');
  assert.equal(typeof si.summarizePrintItems, 'function');
  const sum = si.summarizePrintItems([
    { row: ['1','Um','CF','epic',107], role: 'titular' },
    { row: null, role: 'titular', slot: { pos: 'SS', overall: 104, posDoubt: ['SS','AMF'], overallDoubt: [], candidates: [['2','Dois','SS','epic',104]] } },
    { row: null, role: 'reserva', slot: { pos: null, overall: null, posDoubt: [], overallDoubt: [103,105], candidates: [], missing: true } },
  ]);
  assert.deepEqual(sum, { total: 3, chosen: 1, pending: 2, posDoubt: 1, overallDoubt: 1, noCandidate: 1, missing: 1 });
  assert.ok(app.includes('print-progress'), 'barra de progresso do print na tela');
  assert.ok(app.includes('Lendo vaga'), 'progresso nomeia a vaga');
  assert.ok(app.includes('Achando os selos'), 'progresso nomeia a etapa de deteccao');
  assert.ok(app.includes('summarizePrintItems'), 'resumo de falhas ligado na conferencia');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.130 varredura Eric: zoom livre, POS_PT fonte unica, toque duplo, salvo adulterado', async () => {
  const html = read('index.html');
  assert.ok(!html.includes('user-scalable=no'), 'pinch zoom livre (fonte grande do Eric)');
  assert.ok(!html.includes('maximum-scale'), 'sem teto de zoom');
  // POS_PT definido num lugar so (glossario); coach reexporta o mesmo objeto
  const textos = await import('../js/textos.js');
  const coach = await import('../engine/coach.js');
  assert.equal(coach.POS_PT, textos.POS_PT, 'mesmo objeto, sem duplicar');
  assert.equal(textos.POS_PT.CB, 'ZC');
  assert.ok(!read('engine/coach.js').includes("CB:'ZC'"), 'coach nao redefine POS_PT');
  // toque duplo em Salvar nao duplica: guarda ignora chamada concorrente
  const u = await import('../js/util.js');
  assert.equal(typeof u.guardOnce, 'function');
  let calls = 0; const slow = u.guardOnce(async () => { calls++; await new Promise(r => setTimeout(r, 20)); });
  await Promise.all([slow(), slow(), slow()]);
  assert.equal(calls, 1, '3 toques rapidos = 1 salvamento');
  await slow(); assert.equal(calls, 2, 'depois de terminar, salva de novo');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */;
  assert.ok(app.includes('guardOnce'), 'guarda ligada nos salvamentos');
  // salvo/backup adulterado nao quebra a tela Time nem Favoritas
  const lu = await import('../engine/lineup.js');
  assert.equal(typeof lu.sanitizeSavedFormations, 'function');
  const good = { name: 'Minha', lineup: { formation: '4-3-3', slots: coach.FORMATIONS['4-3-3'].map(([pos,x,y]) => ({ pos, x, y, cardId: null })) } };
  const clean = lu.sanitizeSavedFormations([good, {}, null, { name: 9, lineup: null }, { name: 'X', lineup: { formation: 'x', slots: [] } }], coach.FORMATIONS);
  assert.equal(clean.length, 1); assert.equal(clean[0].name, 'Minha');
  assert.equal(clean[0].lineup.slots.length, 11);
  assert.deepEqual(u.sanitizeFavorites(['a','a', 7, null, 'b', '']), ['a','b']);
  assert.deepEqual(u.sanitizeBuilds({ list: 'lixo' }), { list: [] });
  assert.equal(u.sanitizeBuilds({ list: [{ name: 'B' }, null, 5] }).list.length, 1);
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.131 padroes uteis Eric: swipe, pull, skeleton, toast, stepper, speed dial, botoes, microanimacoes', async () => {
  const u = await import('../js/util.js');
  // Etapa 1 Swipe Actions: esquerda revela remover (nunca apaga sozinho),
  // direita revela comparar; gesto vertical/curto nao dispara.
  assert.equal(typeof u.swipeAction, 'function');
  assert.equal(u.swipeAction(-90, 8), 'remover');
  assert.equal(u.swipeAction(90, 8), 'comparar');
  assert.equal(u.swipeAction(-30, 4), null, 'curto nao dispara');
  assert.equal(u.swipeAction(-90, 90), null, 'vertical e rolagem, nao swipe');
  // Etapa 2 Pull to Refresh: so no topo, puxando p/ baixo alem do limiar.
  assert.equal(typeof u.pullRefresh, 'function');
  assert.equal(u.pullRefresh(90, 0), true);
  assert.equal(u.pullRefresh(90, 120), false, 'fora do topo nao recarrega');
  assert.equal(u.pullRefresh(30, 0), false, 'puxada curta nao recarrega');
  assert.equal(u.pullRefresh(-90, 0), false);
  // Etapa 5 Stepper do print: ler -> conferir -> salvar, por estado real.
  assert.equal(typeof u.printStep, 'function');
  assert.equal(u.printStep({ reading: true, items: [] }), 0);
  assert.equal(u.printStep({ reading: false, items: [{ row: null }] }), 1);
  assert.equal(u.printStep({ reading: false, items: [{ row: ['1'] }] }), 1, 'conferir antes de salvar');
  assert.equal(u.printStep(null), 0);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, css = read('css/app.css'), html = read('index.html');
  // Etapa 1 ligada sem apagar sem confirmacao (2o toque continua valendo)
  assert.ok(app.includes('data-swipe-remove') && app.includes('data-swipe-compare'), 'acoes do swipe no elenco');
  assert.ok(app.includes('swipeAction('), 'gesto usa a regra pura');
  // Etapa 2/3/4: pull, skeleton, toast nao bloqueante
  assert.ok(read('js/ui/refresh.js').includes('pullRefresh(') && read('js/ui/refresh.js').includes('ptr-slot'), 'pull to refresh minimalista .154 (mora em refresh.js desde .158)');
  assert.ok(app.includes('skeleton') && css.includes('.skeleton'), 'skeleton catalogo/ficha');
  assert.ok(html.includes('id="toast"') && html.includes('role="status"'), 'toast acessivel');
  assert.ok(app.includes('showToast('), 'toast ligado (ficha salva)');
  // Etapa 5/6: stepper visual + speed dial elenco
  assert.ok(app.includes('print-stepper') && app.includes('printStep('), 'stepper ler/conferir/salvar');
  assert.ok(html.includes('id="speed-dial"') && app.includes('speed-dial'), 'speed dial no elenco');
  // Etapa 7 botoes: tactile salvar, morphing sucesso, glass so sobreposicao
  assert.ok(css.includes('.btn.tactile') && css.includes('.btn.morphing') && css.includes('.glass-overlay') && css.includes('.btn.liquid'), '07/08/01/02 no CSS');
  assert.ok(app.includes('btn primary liquid') || read('index.html').includes('btn primary liquid'), '02 Liquid em CTA principal');
  assert.ok(app.includes('tactile') && app.includes('morphing'), 'salvar tactile + sucesso morphing');
  // Etapa 8 microanimacoes leves + reduced motion respeitado
  for (const cls of ['bar-wave','pulse-dot','segmented','toast','skeleton','speed-dial','coach-sparkle'])
    assert.ok(css.includes('.' + cls), 'microanimacao ' + cls);
  assert.ok(css.includes('prefers-reduced-motion'), 'reduced motion respeitado');
  assert.ok(app.includes('coach-sparkle'), 'sparkles parcimonioso no Coach');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.132 motion mensuravel + FAB some com ficha aberta', async () => {
  const u = await import('../js/util.js');
  assert.equal(typeof u.speedDialVisible, 'function');
  assert.equal(u.speedDialVisible('elenco', false), true);
  assert.equal(u.speedDialVisible('elenco', true), false, 'ficha/sheet aberta esconde FAB');
  assert.equal(u.speedDialVisible('catalogo', false), false);
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, css = read('css/app.css');
  assert.ok(app.includes('speedDialVisible('), 'sync usa regra pura');
  assert.ok(app.includes("syncSpeedDial()"), 'sincroniza ao abrir/fechar sheet');
  // Timing UI <300ms nas microanimacoes publicadas; loops de loading fora.
  assert.ok(!css.includes('transition:transform .45s'), 'liquid nao passa de 300ms');
  assert.ok(css.includes('--motion-ui:var(--ui)') && css.includes('--motion-fast:var(--fast)') && css.includes('--ui:220ms') && css.includes('--fast:90ms'), 'tokens de timing');
  assert.ok(css.includes('transform-origin:bottom right'), 'origin awareness do dial');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.133 orcamento 60/30/10: um dono de destaque por cor', () => {
  const css = read('css/app.css'), app = read('js/app.js');
  // Tokens com dono declarado: latao acao/ativo, rosa so OVR,
  // lima selecionado/sucesso, teal/liquid so importar print.
  // .153: rosa fora; lima/teal viram alias semantico/acento
  assert.ok(!css.includes('--ovr-pink') && css.includes('--lime:var(--good)') && css.includes('--import-teal:var(--accent)'));
  const rules = css.split('}').map(r => r.trim()).filter(Boolean);
  const withColor = hex => rules.filter(r => r.toLowerCase().includes(hex.toLowerCase()));
  // Rosa so na pilula OVR (nem icone de ferramentas, nem campinho decorativo).
  for (const r of withColor('#E86AA8'))
    assert.ok(r.startsWith('.row-ovr-pill') || r.includes('--ovr-pink'), 'rosa fora do OVR: ' + r.slice(0, 60));
  assert.ok(!css.includes('#FF8FB2') && !app.includes('tool-ico pink'), 'rosa decorativo fora');
  // Teal aproximado do lima e reservado ao importar print (liquid/progresso).
  assert.ok(!css.toLowerCase().includes('#2fd4c4'), 'teal antigo fragmentado fora');
  for (const r of withColor('#35D6A8'))
    assert.ok(/liquid|print-|--import-teal/.test(r), 'teal fora do importar print: ' + r.slice(0, 60));
  // Ferramentas: um dono (latao), sem arco-iris de icones.
  assert.ok(!/tool-ico\.(blue|amber|orange|pink)/.test(css), 'icones ferramentas sem familias extras');
  assert.ok(!/tool-ico (blue|amber|orange|pink)/.test(app), 'app sem icone colorido extra');
  // Ficha sem cor nova: overall da barra PTS e dono latao, hex de drible e lima.
  assert.ok(css.includes('.pts-ovr{border:2px solid var(--brass)'), 'pts-ovr latao');
  assert.ok(css.includes('.skill-hex[data-cat="drible"]{background:var(--lime)}'), 'drible lima');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.134 animacoes nomeadas: drag lift, odometer, checkmark draw, swipe conferido', async () => {
  const u = await import('../js/util.js');
  // Number odometer: plano puro, <=300ms, sem atrasar leitura.
  assert.equal(typeof u.odometerPlan, 'function');
  assert.deepEqual(u.odometerPlan(1163, 1163), { duration: 0, from: 1163, to: 1163 });
  assert.deepEqual(u.odometerPlan(null, 739), { duration: 0, from: 739, to: 739 }, 'sem valor anterior nao inventa contagem do zero');
  assert.deepEqual(u.odometerPlan(739, 746, true), { duration: 0, from: 746, to: 746 }, 'reduced-motion = valor final direto');
  const plan = u.odometerPlan(739, 746);
  assert.ok(plan.duration > 0 && plan.duration <= 300, 'odometer fecha em <300ms');
  assert.equal(u.odometerValue(739, 746, 0), 739);
  assert.equal(u.odometerValue(739, 746, 1), 746);
  assert.equal(u.odometerValue(739, 746, 2), 746, 'progresso alem do fim trava no final');
  assert.ok(u.odometerValue(746, 739, .5) < 746 && u.odometerValue(746, 739, .5) > 739, 'desce monotono');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, css = read('css/app.css');
  // Drag lift: levanta o card interno, posicao segue o dedo sem transicao.
  assert.ok(css.includes('.pitch-slot.is-dragging .pitch-card'), 'drag lift no card da escalacao');
  assert.ok(/\.pitch-card\{[^}]*transition:transform/.test(css), 'lift interruptivel via transition');
  // Checkmark draw ao salvar (SVG desenhado, nao so o caractere).
  assert.ok(app.includes('check-draw') && css.includes('@keyframes check-draw'), 'checkmark draw no Salvar');
  assert.ok(css.includes('stroke-dashoffset'), 'traco do check desenhando');
  // Odometer ligado nos numeros do time com valor final acessivel.
  assert.ok(app.includes('animateOdometer(') && app.includes('data-odometer'), 'odometer ligado');
  assert.ok(app.includes('aria-label="Soma OVR máx'), 'valor final legivel sem esperar animacao');
  // Swipe actions ja existe: conferido, regra pura + acoes reveladas.
  assert.equal(u.swipeAction(-90, 8), 'remover');
  assert.ok(app.includes('data-swipe-remove') && css.includes('.swipe-actions'), 'swipe actions presente');
  // Reduced motion cobre as novas.
  assert.ok(css.includes('prefers-reduced-motion') && app.includes('prefers-reduced-motion: reduce'), 'reduced-motion nas novas');
  // .152: catalogo nomeado morava em skill fora do repo (quebrava CI/
  // ambiente limpo). O que o teste protege e o app: as 4 animacoes
  // nomeadas existem no codigo (assertivas acima); nomes em comentario
  // do CSS/app documentam o catalogo sem depender de arquivo externo.
  for (const token of ['is-dragging', 'data-odometer', 'check-draw', 'swipe-actions'])
    assert.ok(app.includes(token) || css.includes(token), 'animacao nomeada no app: ' + token);
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.135 ficha primeiro: capsulas faixa acima, nome inteiro, tecnico uma vez, coach com numero', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, css = read('css/app.css');
  // Capsulas na faixa acima da tabela (host), nao na barra fixa que cobria.
  const hostPart = app.slice(app.indexOf('host.innerHTML = `'), app.indexOf('const cat = CATEGORIES'));
  const fixedPart = app.slice(app.indexOf('fixed.innerHTML = `'), app.indexOf('syncFichaClearance();', app.indexOf('fixed.innerHTML')));
  assert.ok(hostPart.includes('prog-capsules') && hostPart.indexOf('prog-capsules') < hostPart.indexOf('attr-grid'), 'capsulas acima da tabela');
  assert.ok(!fixedPart.includes('prog-capsules'), 'capsulas fora da barra fixa');
  assert.ok(fixedPart.includes('pts-bar') && fixedPart.includes('Salvar ficha'), 'PTS/Salvar seguem alcancaveis');
  // Nome nunca corta: sem clamp/ellipsis no titulo da ficha (regra .135 vence).
  assert.ok(css.includes('.ficha-title h2{white-space:normal;overflow:visible;text-overflow:clip;display:block;-webkit-line-clamp:none'), 'nome sem corte');
  // Tecnico uma vez: sem bloco manager-info repetindo nome/estilo/prof.
  assert.ok(!app.slice(app.indexOf('function detailHTML'), app.indexOf('function skillBadgeHTML')).includes('manager-info'), 'tecnico sem repeticao na ficha');
  assert.ok(app.includes('id="ficha-mgr-face"') && app.includes('manager-boosts'), 'tecnico rostinho+camada+boosts');
  // Coach secao com numero e origem, sem inventar.
  assert.ok(app.includes('O que fazer com ele') && app.includes('coach-ficha'), 'secao coach na ficha');
  assert.ok(app.includes('A 1 ponto do +3') && app.includes('estimativa'), 'coach com numero/origem');
  // Corte de texto da ficha.
  for (const gone of ['Arte da carta no Lv1', 'Toque num atributo ou numa cápsula', 'Digite 3 valores que aparecem', 'role até aqui para conferir', 'Escolha um ímpeto básico +1 para melhorar'])
    assert.ok(!app.includes(gone), 'texto cortado: ' + gone);
  assert.ok(!app.includes('— fim da tabela —'), 'fim decorativo fora (.137)');
  // Checklist anti-perda: campos da ficha presentes no codigo da tela.
  for (const field of ['overall_base', 'overall_max_confirmed', 'game-ovr', 'fixed_booster', 'second_booster_slot', 'factory_skills', 'special_skills', 'unverified_fields', 'sources', 'club_or_nation', 'height_cm', 'strong_foot', 'max_level', 'progression_points_total', 'Bateu com o jogo?', 'Minhas builds', 'Comparar carta', 'Favoritar', 'Adicionar foto/print'])
    assert.ok(app.includes(field), 'campo ficha presente: ' + field);
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.136 N5/N7/N8/N11: proficiencia derivada, impeto 1x, sugerir gasta maximo, rotulo soma OVR', async () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  // N5: proficiencia sempre do tecnico+estilo atuais; saved.proficiency ignorado.
  assert.ok(!app.includes('saved.proficiency'), 'N5 saved.proficiency nao vence');
  assert.ok(app.includes('managerProficiency(currentManager(), settings.managerStyleId)'), 'N5 derivada tecnico+estilo atuais');
  // N7: carta com build ja traz impeto nos atributos; coach nao soma de novo.
  const slot = (pos, card) => ({ pos, card, fit: { natural: true, total: 90, reason: 'posição natural' } });
  const withBuildCard = { card_id: 'n7', player_name: 'N7', position_main: 'CF', _withBuild: true,
    base_attributes: { finishing: 82 }, booster_effects: [{ value: 4, attributes: ['finishing'] }] };
  const d7 = squadDiagnosis({ formation: '4-3-3', slots: [slot('CF', withBuildCard)] },
    { proficiency: 90, thresholds: thresholds.thresholds });
  assert.ok(d7.build_opportunities.some(o => o.stat_id === 'finishing' && o.current_base === 82 && o.needed_for_plus3 === 83),
    'N7 impeto contado uma vez (82, nao 86)');
  // Sem build, impeto continua entrando uma vez (78+4=82).
  const rawCard = { ...withBuildCard, _withBuild: false, base_attributes: { finishing: 78 } };
  const d7b = squadDiagnosis({ formation: '4-3-3', slots: [slot('CF', rawCard)] },
    { proficiency: 90, thresholds: thresholds.thresholds });
  assert.ok(d7b.build_opportunities.some(o => o.current_base === 82), 'N7 sem build soma impeto uma vez');
  // N8: sugerir gasta o maximo possivel sem estourar (GK 56, CF/SS 62).
  const { suggestBuild } = await import('../engine/roles.js');
  for (const [pos, budget] of [['GK', 56], ['CF', 62], ['SS', 62], ['CB', 52], ['CMF', 58]]) {
    const alloc = suggestBuild({ position_main: pos, progression_points_total: budget });
    assert.equal(allocationCost(alloc), budget, `N8 ${pos} gasta ${budget}`);
    if (pos !== 'GK') assert.ok(!alloc.goalkeeping, 'N8 sem categoria Goleiro p/ linha');
  }
  // N11: rotulo honesto da soma dos maximos.
  assert.ok(app.includes('SOMA OVR') && app.includes('MÁX'), 'N11 rotulo Soma OVR max');
  assert.ok(!app.includes('OVERALL<br>DO TIME') && !app.includes('aria-label="Overall do time'), 'N11 rotulo antigo fora');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.137 redesign Eric: topo enxuto, busca glass expansivel, ficha so dado/tecnico rosto, sem sticky inutil, previa 2 temas', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */, css = read('css/app.css'), html = read('index.html');
  const layer = css.slice(css.indexOf('/* .137'));
  // Topo: sem texto de atualizacao/base; menu enxuto so icone (ajustes seguem acessiveis).
  assert.ok(!html.includes('id="data-version"') && !app.includes("$('#data-version')"), 'topo sem texto base/atualizacao');
  assert.ok(html.includes('class="aparencia-btn"') && html.includes('aria-label="Aparência"'), 'menu enxuto icone');
  for (const id of ['density-picker','text-picker','motion-picker','logo-picker','pitch-picker','pin-picker']) // .150 theme-picker aposentado
    assert.ok(html.includes(id), 'ajuste nao perdido: ' + id);
  // Busca: botao liquid glass transparente que expande suave; input segue o mesmo #search.
  assert.ok(html.includes('id="search-toggle"') && html.includes('class="search-shell"') && html.includes('id="search"'), 'busca botao+input');
  assert.ok(layer.includes('.search-shell{') && layer.includes('backdrop-filter') && layer.includes('transition:width'), 'glass transparente expande');
  assert.ok(app.includes("$('#search-toggle')") && app.includes('search-shell-open'), 'busca expande no toque');
  // Ficha: tecnico so rostinho; toque abre camada selecionar treinador; sem select de tecnico.
  assert.ok(app.includes('id="ficha-mgr-face"') && app.includes('openManagerLayer'), 'rostinho abre camada');
  assert.ok(app.includes('SELECIONAR TREINADOR') && app.includes('data-manager-pick'), 'camada selecionar treinador');
  assert.ok(!app.includes('ficha-mgr-select') && !app.includes('id="mgr-select"') && !app.includes('managerOptions'), 'sem select/lista suspensa de tecnico');
  const detail = app.slice(app.indexOf('function detailHTML'), app.indexOf('function skillBadgeHTML'));
  assert.ok(!detail.includes('manager-strip'), 'linha do tecnico fora da ficha');
  // Nada congelado desnecessario: abas rolam com o corpo; skill-cats sem sticky.
  assert.ok(detail.indexOf('ficha-tabs') > detail.indexOf('ficha-body'), 'abas dentro da rolagem');
  assert.ok(layer.includes('.skill-cats{position:static'), 'skill-cats sem sticky');
  // Salvar alcancavel sem cobrir: barra compacta + clearance medido segue.
  assert.ok(app.includes('syncFichaClearance') && app.includes('Salvar ficha') && layer.includes('.pts-bar{'), 'Salvar alcancavel c/ clearance');
  // Carta centro, specs embaixo, zoom menor que 280.
  assert.ok(detail.indexOf('ficha-card-wrap') < detail.indexOf('ficha-specs'), 'specs embaixo da carta');
  assert.ok(layer.includes('.ficha-card-wrap.zoom .ficha-card{width:min(220px,64vw)}'), 'zoom menor');
  assert.ok(layer.includes('.ficha-card-wrap{display:flex;justify-content:center}'), 'carta centro');
  // Textos enxutos sem perder dado: checklist anti-perda da ficha.
  for (const field of ['overall_base','overall_max_confirmed','game-ovr','fixed_booster','second_booster_slot','factory_skills','special_skills','unverified_fields','sources','club_or_nation','height_cm','strong_foot','max_level','progression_points_total','Bateu com o jogo?','Minhas builds','Comparar carta','Favoritar','Adicionar foto/print','manager-boosts','boosts'])
    assert.ok(app.includes(field), 'anti-perda ficha: ' + field);
  assert.ok(!app.includes('— fim da tabela —') && !app.includes('— fim —'), 'texto decorativo fora');
  // Previa comparavel 2 temas viaveis, mesmo conteudo, p/ escolher antes do CSS inteiro.
  const prev = read('preview/temas-ficha.html');
  assert.ok(prev.includes('Prancheta refinada') && prev.includes('Liquid escuro'), '2 temas na previa');
  assert.ok(prev.includes('data-theme-choice') && prev.includes('390'), 'previa comparavel 390');
  // Reduced motion + fonte grande: expansao/zoom param; alvos >=44.
  assert.ok(layer.includes('prefers-reduced-motion') && layer.includes('data-motion="reduzido"'), 'reduced motion .137');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.139 sem botao Trocar tecnico no Coach abaixo do campo (so rostinho)', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */;
  // Unicos pontos de trocar tecnico: rostinho da barra do Time e da ficha.
  assert.ok(app.includes('id="team-bar-mgr"') && app.includes("$('#team-bar-mgr')"), 'rostinho barra Time abre camada');
  assert.ok(app.includes('id="ficha-mgr-face"'), 'rostinho ficha mantido');
  // Secao Coach abaixo do campo: foto/nome/estilo sem botao de trocar.
  assert.ok(!app.includes('coach-mgr-face'), 'sem botao tecnico redundante no Coach');
  assert.ok(!app.includes('id="mgr-change"') && !app.includes('Trocar técnico') && !app.includes('Trocar tecnico'), 'sem botao Trocar tecnico');
  assert.ok(app.includes('manager-sheet') && app.includes('BOOSTERS DO TIME') && app.includes('ESTILO DE JOGO DO TIME'), 'dados do tecnico no Coach mantidos');
  // Outros Trocar nao sao tecnico e ficam: banco, print, foto.
  assert.ok(app.includes('Trocar em 1 toque') && app.includes('data-print-swap') && app.includes('Trocar foto/print'), 'outros Trocar intactos');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.140 confirmacao print enxuta profissional + previa 2 direcoes', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */; const css = read('css/app.css');
  assert.ok(app.includes("parts.push(`✓ ${sum.chosen}`)") && !app.includes('Resumo da leitura:'), 'resumo 1 linha chips');
  assert.ok(app.includes('<details class="print-diagnostic"><summary>Diagnóstico</summary>'), 'diagnostico fechado padrao');
  assert.ok(!app.includes('no print não tem nome'), 'sem texto repetido');
  assert.ok(app.includes('print-face-chip') && app.includes('print-slot-head'), 'chip rosto + vaga compacta');
  assert.ok(css.includes('.print-cands{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr))'), 'candidatos grade sem corte');
  assert.ok(app.includes('printDraft) dial.hidden = true') || app.includes('!!state.printDraft') /* .160 state injetado */, 'sem + cobrindo confirmacao');
  const prev = read('preview/direcoes-drasticas.html');
  assert.ok(prev.includes('Arena Broadcast') && prev.includes('Liquid Premium'), '2 direcoes');
  assert.ok(prev.includes('data-screen="ficha"') && prev.includes('data-screen="confirmacao"'), 'ficha+confirmacao');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});

test('.141 direcao B Liquid Premium tema principal (ficha+confirmacao)', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */; const css = read('css/app.css'); const html = read('index.html'); const util = read('js/util.js');
  assert.ok(util.includes("theme: 'liquid'"), 'default liquid');
  assert.ok(app.includes("settings.theme = 'liquid'"), '.150 salvo antigo migra p/ B');
  assert.ok(!html.includes('theme-picker'), '.150 sem picker, identidade unica');
  assert.ok(css.includes('body[data-theme="liquid"]{--bg-app:#0b0d10') && css.includes('--liquid-glass:rgba(255,255,255,.07)'), 'tokens B');
  assert.ok(css.includes('body[data-theme="liquid"] .ficha-sheet') && css.includes('body[data-theme="liquid"] .print-row'), 'B ficha+confirmacao');
  assert.ok(css.includes('radial-gradient(520px 300px at 50% -5%,rgba(201,168,106,.28)'), 'halo latao B');
  for (const field of ['overall_base','factory_skills','sources','Bateu com o jogo?']) assert.ok(app.includes(field), 'anti-perda '+field);
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.142 busca+engrenagem capsula vidro B no topo, aviso 1 toque', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */; const css = read('css/app.css'); const html = read('index.html');
  const header = html.slice(html.indexOf('<header>'), html.indexOf('</header>'));
  assert.ok(header.includes('id="search-shell"') && header.includes('class="aparencia-btn"'), 'busca e engrenagem dentro do topo');
  assert.ok(!html.slice(html.indexOf('id="view-catalogo"')).includes('id="search-shell"'), 'busca fora da secao catalogo');
  const layer = css.slice(css.indexOf('/* .142'));
  assert.ok(layer.includes('header .search-shell{') && layer.includes('border-radius:999px!important'), 'capsula busca vence * 4px'); // .166 vidro fora, solida nos tokens
  assert.ok(layer.includes('.aparencia-btn{') && layer.includes('border-radius:50%!important'), 'engrenagem redonda vidro');
  assert.ok(layer.includes('.search-shell.search-shell-open{') && layer.includes('flex:1 1 auto'), 'expandida pilula vidro no topo');
  assert.ok(layer.includes('.search-shell #search{') && layer.includes('background:transparent!important'), 'input sem retangulo verde opaco');
  assert.ok(app.includes('applyUpdateOnce') && app.includes('getRegistration()'), 'aviso busca registro fresco');
  assert.ok(!app.includes('setTimeout(() => location.reload(), 600)'), 'sem reload cego 600ms antes da troca SW');
  assert.ok(app.includes("btn.disabled = true") && app.includes('Atualizando'), '1 toque trava e aplica');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.143 Gemini conferido: skeleton geometria, tecnicos preload, inserir vaga, compat honesta, ficha corpo', () => {
  const app=read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/home.js') /* .161 home fora do app */ + read('engine/body-specs.js') /* .169 rotulos do corpo no modulo */, css=read('css/app.css'), coach=read('engine/coach.js');
  assert.ok(app.includes("skeletonHTML(4,'Carregando catálogo','card')") && css.includes('.skeleton-card{aspect-ratio:3/4'), 'skeleton geometria carta');
  assert.ok(app.includes('preloadManagerPhotos') && app.includes('requestIdleCallback'), 'tecnicos preload idle');
  assert.ok(app.includes('openSlotPicker') && app.includes('slot-picker-search'), 'sheet inserir vaga busca');
  assert.ok(coach.includes('export function compatibility') && coach.includes("style: null"), 'compat estilo desconhecido sem 5 inventado');
  assert.ok(app.includes('compat-bar') && app.includes('Aproveitamento'), 'barra compatibilidade');
  assert.ok(app.includes('Comprimento da coxa') && app.includes('Comprimento do braço') && app.includes("'—'"), 'corpo ficha ausente honesto');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.144 navegador: rotulo compat sem sobrepor, elo fraco sem estilo null, prioridade frase completa', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css');
  const layer = css.slice(css.indexOf('/* .144'));
  assert.ok(layer.includes('.compat-row{') && layer.includes('minmax(0,auto)') && !layer.includes('112px'), 'rotulo Aproveitamento nao sobrepoe a barra');
  assert.ok(!app.includes('estilo ${weak.fit.style}'), 'elo fraco sem estilo null');
  assert.ok(app.includes("estilo ${weak.fit.style ?? '—'}"), 'estilo desconhecido vira travessao honesto');
  const p = prioritize(
    { alerts: [{ id:'stamina_press_mismatch', severity:'yellow', trigger:'Tevez pressiona alto com Resistência 76.', consequence:'Cansa.', adjustment:'Reserve a troca.', source_status:'app_criterion' }], build_opportunities: [{ player_name: 'Tevez', current_base: 82, needed_for_plus3: 83 }],
      token_recommendations: [{ reason: 'Motivo de teste.' }] },
    { currentFormation: '4-3-3', bestFormation: '4-2-2-2', score: 81, bestScore: 85 });
  assert.ok(p.length >= 3);
  for (const x of p) assert.ok(x.trigger.endsWith('.') && !x.trigger.endsWith(',') && !x.trigger.startsWith('Se '), 'frase completa: ' + x.trigger);
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.145 responsivo fluido: sheet vidro, ERRO agrupado, coach vazio honesto, specs sem estourar', async () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css'), screen = read('scripts/screen-check.mjs');
  const layer = css.slice(css.indexOf('/* .145'));
  assert.ok(layer.includes('@container') && layer.includes('clamp(') && layer.includes('@media (min-width:768px)') && layer.includes('@media (min-width:1024px)'), 'fluido container+clamp+breakpoints');
  assert.ok(layer.includes('max-width:min(1120px') && layer.includes('.body-specs{grid-template-columns:repeat(2,minmax(0,1fr))'), 'desktop contido, specs 2 colunas sem estourar');
  assert.ok(layer.includes('#slot-picker-search{width:100%') && layer.includes('backdrop-filter'), 'busca inserir largura total vidro, nao branca estreita');
  assert.ok(layer.includes('.row-main strong{white-space:normal') && layer.includes('.impeto-card>span:last-child{display:grid'), 'nome Maiores inteiro, NENHUM com respiro');
  assert.ok(app.includes('groupEmptySlotAlerts') && app.includes('coachEmpty'), 'ERRO agrupado + coach vazio no app');
  const util = await import('../js/util.js');
  const grouped = util.groupEmptySlotAlerts([
    {kind:'empty_slot',level:'alerta',text:'Vaga de CA vazia — elenco sem carta suficiente.'},
    {kind:'empty_slot',level:'alerta',text:'Vaga de VOL vazia — elenco sem carta suficiente.'},
    {kind:'out_of_position',level:'dica',text:'Fora de posicao.'}]);
  assert.equal(grouped.length, 2);
  assert.ok(grouped[0].text.includes('2 vagas vazias') && grouped[0].text.includes('CA') && grouped[0].text.includes('VOL'));
  for (const w of ['320','390','768','1280']) assert.ok(screen.includes(w), 'screen-check largura ' + w);
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.146 staggering+carousel depth+tilt+liquid fill (Eric aprovou)', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */ + read('js/ui/elenco.js') /* .160 elenco fora do app */, css = read('css/app.css');
  const layer = css.slice(css.indexOf('/* .146'));
  assert.ok(layer.includes('animation-delay:calc(min(var(--i,0),12)*28ms)'), 'staggering entrada listas teto 12');
  assert.ok(layer.includes('.rail{perspective:') && app.includes('bindRailDepth'), 'carousel depth destaques');
  assert.ok(app.includes('bindCardTilt') && layer.includes('rotateX(var(--rx'), 'tilt toque ficha');
  assert.ok(layer.includes('@keyframes liquid-fill') && layer.includes('.skeleton::before'), 'liquid fill skeleton');
  assert.ok(app.includes('--pct:') && layer.includes('.print-progress-track i{'), 'liquid fill import print');
  assert.ok(layer.includes('prefers-reduced-motion:reduce') && layer.includes('data-motion="reduzido"'), 'reduced-motion desliga');
  assert.ok(!/transition:[^}]*\b(width|height|top|left)\b/.test(layer), 'so transform/opacity');
  assert.ok(layer.includes('.aparencia-btn{width:48px;height:48px;background:none!important;border:0!important;box-shadow:none!important'), 'config sem fundo/formato, so botao simetrico');
  assert.ok(layer.includes('.aparencia-sheet{') && layer.includes('clip-path:polygon'), 'menu config futuristico angular metodo jogo');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.147 Pinos sem corte, Personalizada nao some, angular simetrico, aviso acima do dock', async () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css');
  const layer = css.slice(css.indexOf('/* .147'));
  assert.ok(layer.includes('.aparencia-sheet{width:min(320px') && layer.includes('.aparencia-sheet select{flex:1 1 auto;max-width:none;min-width:0'), 'Pinos select flexivel sem cortar Overall + posicao');
  assert.ok(app.includes('customSlots') && app.includes('data-formation="custom"'), 'Personalizada persiste na fileira apos trocar formacao');
  const { normalizeLineup } = await import('../engine/lineup.js');
  const slots = Array.from({length:11},(_,i)=>({pos:'CMF',x:20+i*5,y:50,cardId:null}));
  const kept = normalizeLineup({formation:'4-3-3',slots,customSlots:slots},{});
  assert.ok(kept && Array.isArray(kept.customSlots) && kept.customSlots.length===11, 'normalize preserva customSlots salvo');
  assert.ok(layer.includes('--chamfer:') && layer.includes('.formation-chips button') && layer.includes('#tabs{') && layer.includes('.team-bar') && layer.includes('.coach-panel'), 'angular simetrico telas principais');
  assert.ok(layer.includes('#update-banner{bottom:calc(var(--dock-clear)'), 'aviso atualizacao acima do dock, nao cobre');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.148 reload vivo: bolinha+anel, todas as abas, centralizacao sobrevive', async () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */, css = read('css/app.css'), html = read('index.html');
  const layer = css.slice(css.indexOf('/* .148'));
  const util = await import('../js/util.js');
  assert.equal(typeof util.pullProgress, 'function', 'progresso puro da puxada');
  assert.equal(util.pullProgress(0), 0);
  assert.equal(util.pullProgress(36), 0.5);
  assert.equal(util.pullProgress(72), 1);
  assert.equal(util.pullProgress(240), 1, 'teto 1 alem do limiar');
  assert.equal(util.pullProgress(-30), 0, 'puxada pra cima nao progride');
  assert.equal(util.pullProgress(NaN), 0, 'entrada invalida nao quebra');
  assert.ok(html.includes('ptr-slot') && html.includes('ptr-spinner'), 'slot+spinner .154 (bolinha aposentada)');
  assert.ok(read('js/ui/refresh.js').includes('pullProgress(') && read('js/ui/refresh.js').includes("addEventListener('touchcancel'"), 'progresso no gesto + cancelamento tratado (refresh.js .158)');
  assert.ok(read('js/ui/refresh.js').includes("slot.style.height"), 'slot abre com a puxada .154 (refresh.js .158)');
  assert.ok(!app.includes("currentView === 'catalogo' && window.scrollY"), 'pull nao e so do catalogo');
  assert.ok(read('js/ui/refresh.js').includes('.pitch,.ficha-page') && read('js/ui/refresh.js').includes('#sheet-host') && read('js/ui/refresh.js').includes('#compare-host'), 'fora de campinho/ficha/sheet/modal (refresh.js .158)');
  assert.ok(read('js/ui/refresh.js').includes('navigator.vibrate?.(10)') && read('js/ui/refresh.js').includes('is-refreshing'), 'vibra no limiar + estado girando (refresh.js .158)');
  assert.ok(css.includes('.ptr-slot') && css.includes('@keyframes ptr-spin'), 'PTR minimalista .154');
  assert.ok(css.includes('prefers-reduced-motion:reduce') && css.includes('data-motion="reduzido"'), 'movimento reduzido sem giro');
  assert.ok(!/transition:[^}]*\b(width|height|top|left)\b/.test(layer), 'so transform/opacity');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.149 prancheta: proficiencia real, overall calculado ancorado, troca e ima', async () => {
  const pr = await import('../engine/position-rating.js');
  const { ZONE_RECTS, snapToZoneCenter, nearestSwapTarget, deriveZonePosition } = await import('../engine/lineup.js');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css');
  const layer = css.slice(css.indexOf('/* .149'));
  // apt LABO (codigos PES) -> codigo compacto 13 posicoes, faixa real
  const code = pr.aptCodeFromLabo({ ST:'fit', CF:'fit', OMF:'sub', LWG:'sub', RWG:'sub' });
  assert.equal(pr.aptTier(code, 'SS'), 'fit');
  assert.equal(pr.aptTier(code, 'AMF'), 'sub');
  assert.equal(pr.aptTier(code, 'CMF'), 'none');
  assert.equal(pr.aptTier(null, 'SS'), null, 'sem apt nao inventa faixa');
  // Ancoras Rooney Epic 17dec (LABO: Lv1 88, booster only 103)
  const epic = [82,77,80,81,79,77,76,75,76,76,78,80,80,75,76,79,75,54,53,55,56,40,40,40,40,40];
  assert.equal(pr.overallAtPosition({ attrs: epic, height: 176, apt: code, target: 'SS' }).overall, 88, 'Rooney Epic Lv1 SA');
  const epicTrained = pr.trainedAttrs(epic, pr.autoAlloc(epic, 64, 'SS'));
  assert.equal(pr.overallAtPosition({ attrs: epicTrained, height: 176, apt: code, target: 'SS', booster: { ball_control:4, finishing:4, kicking_power:4, physical_contact:4 } }).overall, 103, 'Rooney Epic treinado+booster SA');
  // Foto do Eric: Rooney 108 (MU 11-12) treinado, MLG sem cor = 69
  const r1112 = [81,78,80,81,74,74,76,78,76,76,77,79,82,77,75,75,74,54,55,56,57,40,40,40,40,40];
  const r1112Trained = pr.trainedAttrs(r1112, pr.autoAlloc(r1112, 62, 'SS'));
  assert.equal(pr.overallAtPosition({ attrs: r1112Trained, height: 176, apt: code, target: 'CMF' }).overall, 69, 'Rooney MLG 69 da foto');
  // Ancora GK: Schmeichel Epic (LABO Lv1 87, booster only 103) com calibracao GK
  const schm = [42,49,48,46,53,56,40,49,41,43,50,49,77,69,60,52,51,45,44,46,46,81,79,83,80,85];
  const gkCode = pr.aptCodeFromLabo({ GK:'fit' });
  assert.equal(pr.overallAtPosition({ attrs: schm, height: 193, apt: gkCode, target: 'GK' }).overall, 87, 'Schmeichel Lv1 GOL');
  const schmTrained = pr.trainedAttrs(schm, pr.autoAlloc(schm, 56, 'GK'));
  assert.equal(pr.overallAtPosition({ attrs: schmTrained, height: 193, apt: gkCode, target: 'GK', booster: { gk_awareness:4, gk_catching:4, gk_clearing:4, gk_reflexes:4 } }).overall, 103, 'Schmeichel treinado+booster GOL');
  // Ancora CB: Cannavaro (LABO Lv1 88)
  const canna = [55,63,62,63,70,68,58,70,53,55,77,81,72,86,83,83,75,82,83,84,83,40,40,40,40,40];
  const cbCode = pr.aptCodeFromLabo({ CB:'fit', RSB:'sub' });
  assert.equal(pr.overallAtPosition({ attrs: canna, height: 176, apt: cbCode, target: 'CB' }).overall, 88, 'Cannavaro Lv1 ZC');
  assert.equal(pr.overallAtPosition({ attrs: canna, height: 176, apt: null, target: 'CB' }), null, 'sem apt sem numero');
  // Zonas cobrem o campo e batem com deriveZonePosition no centro de cada retangulo
  assert.ok(ZONE_RECTS.length >= 13);
  for (const z of ZONE_RECTS) assert.equal(deriveZonePosition(z.cx, z.cy), z.pos, 'centro da zona ' + z.pos);
  const snapped = snapToZoneCenter(48, 36);
  assert.equal(deriveZonePosition(snapped.x, snapped.y), 'AMF', 'ima suave p/ centro da zona');
  assert.deepEqual(snapToZoneCenter(10, 50), { x: 10, y: 50 }, 'longe do centro nao prende');
  // Troca: alvo mais proximo dentro do raio, fora do raio ninguem
  const pts = [{x:50,y:50},{x:56,y:52},{x:20,y:20}];
  assert.equal(nearestSwapTarget(pts, 0, 55, 51), 1);
  assert.equal(nearestSwapTarget(pts, 0, 38, 38), null);
  // App: offset de pegada, fantasma, zonas, tooltip, troca, cancelar restaura
  assert.ok(app.includes('grabDX') && app.includes('pitch-ghost') && app.includes('pitch-zones') && app.includes('drag-tip'), 'arraste sem salto+fantasma+zonas+tooltip');
  assert.ok(app.includes('nearestSwapTarget(') && app.includes('snapToZoneCenter(') && app.includes("addEventListener('pointercancel'"), 'troca+ima+cancelar');
  assert.ok(app.includes('overall calculado'), 'rotulo honesto do numero');
  assert.ok(layer.includes('.pitch-zones') && layer.includes('.drag-tip') && layer.includes('.pitch-slot.swap-target'), 'camada .149 zonas/tooltip/alvo');
  assert.ok(layer.includes('prefers-reduced-motion:reduce') && layer.includes('data-motion="reduzido"'), 'movimento reduzido');
  assert.ok(!/transition:[^}]*\b(width|height|top|left)\b/.test(layer), 'so transform/opacity');
  assert.ok(versionConsistent() && read('sw.js').includes('engine/position-rating.js'));
  assert.ok(versionConsistent());
});
test('.150 identidade + tooltip: detalhe incompleto carrega, soltar na origem e no-op', async () => {
  const util = await import('../js/util.js');
  const { DETAIL_ATTRS } = await import('../js/textos.js');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css'), html = read('index.html');
  const layer = css.slice(css.indexOf('/* .150'));
  // A: carta piloto com 21 atributos (sem GK) precisa do detalhe p/ tooltip numerico
  const parcial = { base_attributes: Object.fromEntries(DETAIL_ATTRS.slice(0, 21).map(k => [k, 70])) };
  assert.equal(util.needsCardDetail(parcial, DETAIL_ATTRS), true, '21/26 atributos: carregar detalhe');
  const completa = { base_attributes: Object.fromEntries(DETAIL_ATTRS.map(k => [k, 70])) };
  assert.equal(util.needsCardDetail(completa, DETAIL_ATTRS), false, '26/26: nao recarrega');
  assert.equal(util.needsCardDetail({}, DETAIL_ATTRS), true, 'sem atributos: carregar');
  assert.equal(util.needsCardDetail(null, DETAIL_ATTRS), false, 'sem carta: nada');
  assert.ok(app.includes('needsCardDetail('), 'app usa a regra pura no caminho do detalhe');
  // B: soltar na origem nao vira Personalizada; mover/trocar vira
  assert.equal(util.dropIsNoOp({ x: 50, y: 40 }, { x: 50.4, y: 40.3 }, null), true, 'origem = no-op');
  assert.equal(util.dropIsNoOp({ x: 50, y: 40 }, { x: 60, y: 40 }, null), false, 'moveu = commit');
  assert.equal(util.dropIsNoOp({ x: 50, y: 40 }, { x: 50, y: 40 }, 3), false, 'troca = commit');
  assert.ok(app.includes('dropIsNoOp('), 'finish usa a regra pura');
  // Identidade: sem Georgia/emoji no chrome, icones SVG, tema unico, defeitos
  assert.ok(layer.includes('font-family:system-ui'), 'tipografia unica na camada .150');
  assert.ok(!html.includes('⚙') && !html.includes('📷') && !html.includes('⌂'), 'chrome sem glifo/emoji');
  assert.ok((html.match(/<svg/g) || []).length >= 6, 'icones SVG inline no chrome');
  assert.ok(!html.includes('value="prancheta"') && !html.includes('value="noturno"') && !html.includes('value="ardosia"'), 'temas mortos aposentados');
  assert.ok(app.includes("settings.theme = 'liquid'"), 'migracao de tema salvo antigo p/ liquid');
  assert.ok(layer.includes('.rail-link') && layer.includes('white-space:nowrap'), 'Ver lote sem quebra');
  assert.ok(layer.includes('.team-bar') && layer.includes('.empty-state'), 'team-bar + estados vazios desenhados');
  assert.ok(layer.includes(':focus-visible'), 'foco visivel');
  assert.ok(layer.includes('prefers-reduced-motion:reduce') && layer.includes('data-motion="reduzido"'), 'movimento reduzido');
  assert.ok(!/transition:[^}]*\b(width|height|top|left)\b/.test(layer), 'so transform/opacity na camada .150');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.151 build vazia nao conta: tooltip na escala treinada, Ferramentas sem emoji', async () => {
  const util = await import('../js/util.js');
  const { allocationCost } = await import('../engine/progression.js');
  const { overallAtPosition, autoAlloc, trainedAttrs, RATING_ATTRS } = await import('../engine/position-rating.js');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */;
  // Regra pura: 0 pontos gastos = sem build; qualquer gasto = build real
  assert.equal(util.hasRealBuild({}, allocationCost), false, 'alloc vazio nao e build');
  assert.equal(util.hasRealBuild({ shooting: 0, passing: 0 }, allocationCost), false, 'zeros nao sao build');
  assert.equal(util.hasRealBuild(null, allocationCost), false, 'sem alloc nao e build');
  assert.equal(util.hasRealBuild({ shooting: 1 }, allocationCost), true, '1 ponto gasto e build');
  assert.ok(app.includes('hasRealBuild('), 'withBuild usa a regra pura');
  // Ancora: sem build real o caminho e autoAlloc — Rooney MAT 90 / MLG 70 (nao 79/62 Lv1)
  const rooney = pilot.cards.find(c => c.player_name === 'Rooney');
  const apt = JSON.parse(read('data/apt.json')).cards[rooney.external_refs.efhub_id];
  const base = RATING_ATTRS.map(k => rooney.base_attributes[k] ?? 40);
  const trained = trainedAttrs(base, autoAlloc(base, rooney.progression_points_total, rooney.position_main));
  assert.equal(overallAtPosition({ attrs: trained, height: rooney.height_cm, apt, target: 'AMF' }).overall, 90, 'Rooney MAT treinado 90');
  assert.equal(overallAtPosition({ attrs: trained, height: rooney.height_cm, apt, target: 'CMF' }).overall, 70, 'Rooney MLG treinado 70');
  // Ferramentas: cards sem emoji/glifo, icones SVG
  assert.ok(!app.includes('👥') && !app.includes('👟'), 'Ferramentas sem emoji');
  assert.ok(versionConsistent());
  assert.ok(versionConsistent());
});
test('.153 Obsidian Brass: tokens oficiais, pill sem rosa, primario plano', () => {
  const css = read('css/app.css');
  const layer = css.slice(css.indexOf('/* .153'), css.indexOf('/* .166')); // .166 camada final fora da fatia
  assert.ok(layer.length > 100, 'camada .153 existe');
  for (const tok of ['--bg-deep:#0B110E','--bg-surface:#121915','--bg-elevated:#1A231E','--bg-hover:#212D26',
    '--text-primary:#F2EFE6','--text-secondary:#98A49B','--text-muted:#6E7A71',
    '--line-subtle:rgba(242,239,230,.085)','--line-strong:rgba(242,239,230,.16)',
    '--accent:#C9A86A','--accent-ink:#0B110E','--accent-wash:rgba(201,168,106,.14)','--accent-border:rgba(201,168,106,.42)',
    '--good:#6EC287','--warn:#DFBE5F','--bad:#DF786D','--info:#6FA8DC',
    '--r-chip:6px','--r-card:12px','--r-sheet:24px','--tap-min:44px','--fast:90ms','--ui:220ms'])
    assert.ok(layer.replace(/\s/g,'').includes(tok), 'token oficial ' + tok);
  assert.ok(layer.includes('--brass:var(--accent)'), 'alias ponte --brass');
  assert.ok(!/--chalk:[^;]*;[^}]*--chalk:/.test(layer), 'sem --chalk duplicado na camada');
  assert.ok(!css.includes('--ovr-pink') && !css.includes('#E86AA8'), 'rosa choque fora');
  assert.ok(layer.includes('.row-ovr-pill') && layer.includes('background:var(--accent-wash)'), 'pill OVR em accent-wash');
  assert.ok(!/\.btn\.primary[^{]*\{[^}]*linear-gradient/.test(css), 'primario sem gradiente em nenhuma camada');
  assert.ok(layer.includes('min-height:48px') && layer.includes('border-radius:var(--r-card)'), 'primario 48px raio 12');
  assert.ok(layer.includes('.btn.ghost'), 'ghost definido');
  assert.ok(layer.includes('tabular-nums'), 'numeros tabulares');
  assert.ok(layer.includes('width:20px;height:20px') && layer.includes('width:22px;height:22px'), 'icones 20 / dock 22');
  assert.ok((css.match(/!important/g) || []).length <= 156, '!important nao cresce');
  assert.ok(!layer.includes('!important'), 'camada .153 sem !important');
  assert.ok(!layer.includes('backdrop-filter'), 'camada .153 sem backdrop-filter novo');
  assert.ok(versionConsistent());
});
test('.154 Pacote 3A: PTR minimalista, fonte unica, drag limpo, diag sem duplicar', async () => {
  const util = await import('../js/util.js');
  const { ZONE_RECTS } = await import('../engine/lineup.js');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */ + read('js/ui/home.js') /* .161 home fora do app */, css = read('css/app.css'), html = read('index.html');
  const layer = css.slice(css.indexOf('/* .154'), css.indexOf('/* .166')); // .166 camada final fora da fatia
  assert.ok(layer.length > 100, 'camada .154 existe');
  // 1 PTR: slot proprio, sem bolinha/pilula sobre o titulo
  assert.ok(html.includes('class="ptr-slot"') && html.includes('ptr-spinner'), 'slot + spinner no markup');
  assert.ok(!html.includes('pull-ball') && !html.includes('pull-label'), 'bolinha e pilula removidas');
  assert.ok(layer.includes('.ptr-slot') && layer.includes('height:0') && layer.includes('48px'), 'slot 0->48px');
  assert.ok(layer.includes('width:22px;height:22px') && layer.includes('border-top-color:var(--accent)'), 'spinner fino 22px');
  assert.ok(read('js/ui/refresh.js').includes('ptr-slot') && read('js/ui/refresh.js').includes('pullRefresh('), 'gesto mantem limiar (refresh.js .158)');
  assert.ok(app.includes('pageshow') && app.includes('updateCheckDue'), 'descoberta de atualizacao ao voltar');
  // 2 fonte unica: reler IndexedDB ao trocar de aba / voltar foco
  assert.ok(app.includes('refreshStateFromStorage'), 'releitura da fonte unica');
  assert.equal(util.sameSavedState({ a: [1] }, { a: [1] }), true, 'estado igual nao re-renderiza');
  assert.equal(util.sameSavedState({ a: [1] }, { a: [2] }), false, 'estado mudou re-renderiza');
  assert.equal(util.updateCheckDue(0, 100000, 60000), true, 'check vencido');
  assert.equal(util.updateCheckDue(90000, 100000, 60000), false, 'cooldown segura loop');
  // 3 estado vazio largura total com 2 acoes
  assert.ok(layer.includes('grid-column:1/-1'), 'empty state 100%');
  assert.ok(app.includes('empty-elenco') && app.includes('Buscar carta'), 'acoes do elenco vazio');
  // 4 drag: 1 rotulo por zona, pin sem posicao duplicada, vaga com +
  const labeled = util.zoneLabelsOnce(ZONE_RECTS);
  const counts = {};
  for (const z of labeled) if (z.showLabel) counts[z.pos] = (counts[z.pos] || 0) + 1;
  assert.ok(Object.values(counts).every(n => n === 1), 'um rotulo por posicao: ' + JSON.stringify(counts));
  assert.ok(app.includes('zoneLabelsOnce(ZONE_RECTS)'), 'grade usa rotulo unico');
  assert.ok(app.includes('pitch-card-pos') && layer.includes('body.dragging .pitch-card-pos'), 'posicao do pino some no drag');
  assert.ok(app.includes('fit-badge fit-empty') && app.includes("'>+'</b>") || app.includes('>+</b>'), 'vaga vazia com + neutro');
  // 5 diagnostico: alerta da prioridade nao repete nos cards
  const alerts = [
    { id: 'out_of_position_drop', severity: 'yellow', trigger: 'Rooney fora', adjustment: 'Mova' },
    { id: 'no_depth_runner', severity: 'yellow', trigger: 'Sem corredor', adjustment: 'Contrate' },
  ];
  const rest = util.alertsAfterPriority(alerts, { id: 'out_of_position_drop', then: 'Mova' });
  assert.deepEqual(rest.map(a => a.id), ['no_depth_runner'], 'prioridade sai dos cards');
  assert.equal(util.alertsAfterPriority(alerts, { id: 'apply_best_formation', then: 'x' }).length, 2, 'prioridade de formacao nao apaga alerta');
  assert.ok(app.includes('Próxima melhoria') && !app.includes('Prioridade nº 1'), 'card unico renomeado');
  // 6 sem paragrafo de manual; info sob demanda
  assert.ok(!html.includes('deslize uma carta para comparar/remover'), 'hint longo do Elenco fora');
  assert.ok(!app.includes('rail-sub">Segure e arraste'), 'hint longo do Time fora da tela');
  assert.ok(!app.includes('<p class="hint">O que o Coach viu'), 'hint do Diagnostico fora da tela (vive no info sheet)');
  assert.ok(html.includes('data-info-sheet') && app.includes('info-sheet'), 'icone info abre bottom sheet');
  // disciplina
  assert.ok((css.match(/!important/g) || []).length <= 153, '!important nao cresce');
  assert.ok(!layer.includes('!important'), 'camada .154 sem !important');
  assert.ok(!layer.includes('backdrop-filter'), 'camada .154 sem backdrop-filter novo');
  assert.ok(versionConsistent());
});
test('.155 Pacote 3B: ficha respirando, registro seco, ranking pill, boosters simetricos', () => {
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/time.js') /* .163 time fora do app */, css = read('css/app.css');
  const layer = css.slice(css.indexOf('/* .155'), css.indexOf('/* .166')); // .166 camada final fora da fatia
  assert.ok(layer.length > 100, 'camada .155 existe');
  // 7 header 56 compacto: voltar+nome+badge OVR+tecnico; estilos/legenda rolam no corpo
  assert.ok(app.includes('ficha-ovr-badge'), 'badge OVR no header');
  assert.ok(layer.includes('.ficha-top') && layer.includes('min-height:56px'), 'header 56px');
  const header = app.slice(app.indexOf('<header class="ficha-top">'), app.indexOf('<div class="ficha-body"'));
  assert.ok(!header.includes('style-chips') && !header.includes('ovr-legend'), 'pills/legenda fora do header fixo');
  assert.ok(app.includes('style-chips') && app.includes('ovr-legend'), 'dado da ficha nao se perde: rola no corpo');
  // rodape unico 64 + safe-area, PTS+Sugerir+Salvar mesma linha
  assert.ok(layer.includes('.pts-bar') && layer.includes('height:64px'), 'rodape 64px');
  assert.ok(layer.includes('env(safe-area-inset-bottom)'), 'safe-area no rodape');
  assert.ok(layer.includes('flex-wrap:nowrap'), 'mesma linha sem quebrar');
  assert.ok(app.includes('PTS <b') && app.includes('>Sugerir<') && app.includes('>Salvar<'), 'PTS+Sugerir+Salvar');
  assert.ok(layer.includes('.ficha-body') && layer.includes('padding-bottom:calc(80px'), 'corpo com respiro p/ nao cobrir atributo');
  // atributos 2 colunas, bolinha antes do numero, nunca ao lado do nome
  assert.ok(layer.includes('.attr-grid') && layer.includes('columns:2'), 'atributos 2 colunas');
  const fichaSrc = read('js/ui/ficha.js'); assert.ok(fichaSrc.includes('attr-dot') && fichaSrc.indexOf('attr-dot') < fichaSrc.indexOf('attr-val bg'), 'bolinha antes do numero'); // .164 ordem dentro da ficha
  assert.ok(!app.includes('${ATTR_PT[k] || k}${e.sweetSpot'), 'bolinha fora do nome');
  // coach 1 linha + Ver
  assert.ok(app.includes('coach-ver') && app.includes('>Ver<'), 'coach compacto com Ver');
  // 8 registro seco sem hexagono gigante
  const toolsSrc = read('js/ui/ferramentas.js'); const registry = toolsSrc.slice(toolsSrc.indexOf('skill-registry'), toolsSrc.indexOf('skill-cats')); // .159
  assert.ok(!registry.includes('skill-hex'), 'registro sem hexagono');
  assert.ok(layer.includes('.skill-row') && layer.includes('border-bottom:1px solid var(--line-subtle)'), 'lista seca');
  assert.ok(layer.includes('.skill-name') && layer.includes('text-overflow:ellipsis'), 'nome 1 linha ellipsis');
  assert.ok(layer.includes('.skill-stepper button') && layer.includes('width:44px;height:44px'), 'stepper alvo 44');
  // 9 ranking pill + score direita, formula recolhida abre ao tocar
  assert.ok(app.includes('fit-pill') && app.includes("'Natural'") && app.includes("'Adaptado'") && app.includes("'Improvisado'"), 'pill Natural/Adaptado/Improvisado');
  assert.ok(app.includes('fit-formula') && app.includes('data-fit-info'), 'formula recolhida, abre ao tocar');
  assert.ok(app.includes('posição ${s.fit.position} + função ${s.fit.quality}'), 'formula nao se perde');
  // 10 boosters tecnico 52 simetricos
  assert.ok(layer.includes('.mgr-boosts span') && layer.includes('min-height:52px'), 'booster 52px');
  // disciplina
  assert.ok((css.match(/!important/g) || []).length <= 147, '!important nao cresce');
  assert.ok(!layer.includes('!important'), 'camada .155 sem !important');
  assert.ok(!layer.includes('backdrop-filter'), 'camada .155 sem backdrop-filter novo');
  assert.ok(versionConsistent());
});

// .156 Pacote 4: Home Prontidão 7 pilares (regra de cor, média, sem dado)
test('.156 prontidão: cor 38/68/89, média só com dado, elenco vazio não quebra', async () => {
  const { readinessTone, computeReadiness } = await import('../engine/readiness.js');
  assert.equal(readinessTone(38).key, 'bad'); assert.equal(readinessTone(38).label, 'Crítico');
  assert.equal(readinessTone(68).key, 'accent'); assert.equal(readinessTone(68).label, 'Ajuste pendente');
  assert.equal(readinessTone(89).key, 'good'); assert.equal(readinessTone(89).label, 'Time otimizado');
  assert.equal(readinessTone(49).key, 'bad'); assert.equal(readinessTone(50).key, 'accent');
  assert.equal(readinessTone(79).key, 'accent'); assert.equal(readinessTone(80).key, 'good');
  const empty = computeReadiness({ slots: [], manager: null, styleAlerts: null });
  assert.equal(empty.score, null, 'sem dado, sem número inventado');
  assert.ok(empty.pillars.every(p => p.value === null), 'pilares a confirmar');
  const slot = (total, position, quality, extra = {}) => ({ card: { player_name: 'X' }, fit: { total, position, quality, styleKnown: true }, hasBuild: true, ...extra });
  const full = computeReadiness({ slots: Array.from({ length: 11 }, () => slot(95, 60, 35)),
    manager: { proficiency: 88, bestProficiency: 88, styleName: 'Posse de Bola' }, styleAlerts: 0 });
  assert.equal(full.pillars.length, 7);
  assert.ok(full.score >= 80, 'time perfeito otimizado: ' + full.score);
  const noMgr = computeReadiness({ slots: [slot(95, 60, 35)], manager: null, styleAlerts: null });
  assert.equal(noMgr.pillars.find(p => p.id === 'tecnico').value, null, 'sem técnico = a confirmar');
  assert.ok(noMgr.score !== null, 'média dos pilares com dado');
  const css = read('css/app.css'), layer = css.slice(css.indexOf('/* .156'), css.indexOf('/* .166')); // .166 fora da fatia
  assert.ok(layer.includes('.readiness-hero') && layer.includes('font-size:40px'), 'hero score 40 tabular');
  assert.ok(layer.includes('min-height:44px'), 'micro-barra alvo 44');
  assert.ok(layer.includes('.starter-row') && layer.includes('height:67px'), 'lista densa 67');
  assert.ok(!layer.includes('!important') && !layer.includes('backdrop-filter'), 'disciplina .156');
  assert.ok((css.match(/!important/g) || []).length <= 147, '!important não cresce');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */;
  assert.ok(app.includes('Prontidão do Elenco') && app.includes('Próxima melhoria'), 'hero + próxima melhoria');
  assert.ok(app.includes('a confirmar'), 'pilar sem dado rotulado');
  assert.ok(read('index.html').includes('id="readiness"'), 'host na Home');
  assert.ok(read('js/ui/ferramentas.js').includes('version-seal'), 'selo de versão nas Ferramentas (ferramentas.js .159)');
  assert.ok(read('sw.js').includes('engine/readiness.js'), 'readiness no SHELL');
  assert.ok(versionConsistent());
});

// .157 score estável: ficha de titular ainda carregando = nenhum número
// (a confirmar), nunca um score parcial que muda quando o fragmento pousa.
test('.157 prontidão estável: pending não publica número, loaded entra uma vez', async () => {
  const { computeReadiness } = await import('../engine/readiness.js');
  const slot = () => ({ card: { player_name: 'X' }, fit: { total: 80, position: 60, quality: 20, styleKnown: true }, hasBuild: false });
  const input = { slots: Array.from({ length: 11 }, slot),
    manager: { proficiency: 90, bestProficiency: 90, styleName: 'Contra-ataque' }, styleAlerts: 1 };
  const pending = computeReadiness({ ...input, pending: true });
  assert.equal(pending.score, null, 'carregando ficha: sem score parcial');
  assert.ok(pending.pillars.every(p => p.value === null), 'carregando ficha: pilares a confirmar');
  assert.equal(pending.weakest, null, 'sem próxima melhoria sobre dado parcial');
  const loaded = computeReadiness(input);
  assert.ok(loaded.score !== null && loaded.knownCount === 7, 'ficha completa: score entra');
  assert.deepEqual(computeReadiness(input), loaded, 'mesma entrada, mesmo score');
  const app = read('js/app.js') + read('js/ui/ficha.js') /* .164 ficha fora do app */ + read('js/ui/home.js') /* .161 home fora do app */;
  assert.ok(app.includes('readinessPending'), 'Home trava prontidão até ficha dos titulares carregar');
  assert.ok(versionConsistent());
});

// .158 Pacote 5 fatia 1: PTR mora em js/ui/refresh.js, sem ciclo com app.js
test('.158 modularização: refresh.js existe, app importa, PTR fora do app', async () => {
  const mod = await import('../js/ui/refresh.js');
  assert.equal(typeof mod.initPullRefresh, 'function', 'interface minima initPullRefresh');
  const app = read('js/app.js');
  assert.ok(app.includes("from './ui/refresh.js'"), 'app.js importa refresh');
  assert.ok(app.includes('initPullRefresh('), 'app.js inicializa');
  assert.ok(!app.includes('pullBlocked') && !app.includes('ptr-slot'), 'PTR saiu do app.js');
  const refresh = read('js/ui/refresh.js');
  assert.ok(!refresh.includes("from '../app.js'") && !refresh.includes('from "./app.js"'), 'sem ciclo refresh->app');
  assert.ok(refresh.includes('ptr-slot') && refresh.includes('pullRefresh'), 'comportamento preservado no modulo');
  assert.ok(read('sw.js').includes('js/ui/refresh.js'), 'refresh no SHELL do sw');
  assert.ok(versionConsistent());
});

// .159 Pacote 5 fatia 2: aba Ferramentas mora em js/ui/ferramentas.js
test('.159 modularização: ferramentas.js existe, app importa, aba fora do app', async () => {
  const mod = await import('../js/ui/ferramentas.js');
  assert.equal(typeof mod.initFerramentas, 'function', 'interface minima initFerramentas');
  const app = read('js/app.js');
  assert.ok(app.includes("from './ui/ferramentas.js'"), 'app.js importa ferramentas');
  assert.ok(app.includes('initFerramentas('), 'app.js inicializa');
  assert.ok(!app.includes('skill-registry') && !app.includes('version-seal'), 'aba Ferramentas saiu do app.js');
  const tools = read('js/ui/ferramentas.js');
  assert.ok(!tools.includes("from '../app.js'") && !tools.includes('from "./app.js"'), 'sem ciclo ferramentas->app');
  assert.ok(tools.includes('skill-registry') && tools.includes('version-seal') && tools.includes('tool-hero'), 'comportamento preservado no modulo');
  assert.ok(tools.includes("from '../util.js'") && tools.includes('esc('), 'esc() nas interpolacoes movidas');
  assert.ok(read('sw.js').includes('js/ui/ferramentas.js'), 'ferramentas no SHELL do sw');
  assert.ok(versionConsistent());
});

// .160 Pacote 5 fatia 3: aba Elenco mora em js/ui/elenco.js
test('.160 modularização: elenco.js existe, app importa, aba fora do app', async () => {
  const mod = await import('../js/ui/elenco.js');
  assert.equal(typeof mod.initElenco, 'function', 'interface minima initElenco');
  const app = read('js/app.js');
  assert.ok(app.includes("from './ui/elenco.js'"), 'app.js importa elenco');
  assert.ok(app.includes('initElenco('), 'app.js inicializa');
  assert.ok(!app.includes('data-squad-cell') && !app.includes('speed-dial-main') && !app.includes('ocrPrint'), 'aba Elenco saiu do app.js');
  const elenco = read('js/ui/elenco.js');
  assert.ok(!elenco.includes("from '../app.js'") && !elenco.includes('from "./app.js"'), 'sem ciclo elenco->app');
  assert.ok(elenco.includes('data-squad-cell') && elenco.includes('empty-elenco') && elenco.includes('swipeAction') && elenco.includes('speedDialVisible') && elenco.includes('ocrPrint'), 'comportamento preservado no modulo');
  assert.ok(elenco.includes("from '../util.js'") && elenco.includes('esc('), 'esc() nas interpolacoes movidas');
  assert.ok(read('sw.js').includes('js/ui/elenco.js'), 'elenco no SHELL do sw');
  assert.ok(versionConsistent());
});

// .161 Pacote 5 fatia 4: aba Inicio/Home mora em js/ui/home.js
test('.161 modularização: home.js existe, app importa, Home fora do app', async () => {
  const mod = await import('../js/ui/home.js');
  assert.equal(typeof mod.initHome, 'function', 'interface minima initHome');
  const app = read('js/app.js');
  assert.ok(app.includes("from './ui/home.js'"), 'app.js importa home');
  assert.ok(app.includes('initHome('), 'app.js inicializa');
  assert.ok(!app.includes('readiness-hero') && !app.includes('renderDiscovery') && !app.includes('Maiores overalls'), 'Home saiu do app.js');
  const home = read('js/ui/home.js');
  assert.ok(!home.includes("from '../app.js'") && !home.includes('from "./app.js"'), 'sem ciclo home->app');
  assert.ok(home.includes('readiness-hero') && home.includes('Próxima melhoria') && home.includes('starter-list') && home.includes('Maiores overalls') && home.includes('searchCatalog'), 'comportamento preservado no modulo');
  assert.ok(home.includes('readinessPending'), '.157 score estavel preservado na Home');
  assert.ok(home.includes("from '../util.js'") && home.includes('esc('), 'esc() nas interpolacoes movidas');
  assert.ok(read('sw.js').includes('js/ui/home.js'), 'home no SHELL do sw');
  assert.ok(versionConsistent());
});

// .162 correção: catalogo travado da .161. bindCatalogControls carregava
// linha orfa do boot (settings/styleIdFromPt fora de escopo no modulo):
// ReferenceError abortava boot() antes do fetch do catalogo. Teste EXECUTA
// bind + render de busca com stubs de DOM, nao so le o fonte.
test('.162 boot da Home executa: bind nao aborta e busca retorna carta', async () => {
  const { initHome } = await import('../js/ui/home.js');
  const el = () => ({ innerHTML: '', textContent: '', hidden: false, value: '', className: '',
    classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, addEventListener() {},
    querySelectorAll: () => [], querySelector: () => null, focus() {} });
  const els = {}; const $ = s => els[s] ??= el();
  const state = { photos: {}, catalogRows: null, squadRows: [], packView: null,
    catalogShown: 24, filter: 'all', settings: {}, thresholds: [], tacticalRules: null, currentView: 'catalogo' };
  const home = initHome({ query: $, state,
    cardHTML: c => `<div>${c.player_name}</div>`, visibleCards: () => [],
    catalogCard: r => ({ card_id: r[0], player_name: r[1], position_main: 'SA', card_type: 'epic', overall_max_confirmed: 111 }),
    squadCards: () => [], currentAssignment: () => ({ slots: [] }), currentManager: () => null,
    styleName: () => '', loadCardDetail: async () => {}, setView() {},
    getRenderSquad: () => () => {}, skeletonHTML: () => '', emptyState: () => '', reducedMotion: () => false });
  home.bindCatalogControls(); // nao pode lancar: boot segue p/ fetch do catalogo
  state.catalogRows = [['1', 'Lionel Messi'], ['2', 'Wayne Rooney']];
  $('#search').value = 'Messi';
  home.render();
  assert.ok($('#cards').innerHTML.includes('Lionel Messi'), 'busca retorna a carta');
  assert.ok(!$('#catalog-status').textContent.includes('Carregando'), 'catalogo pronto, sem trava');
  assert.ok(versionConsistent());
});

// .163 Pacote 5 fatia 5: aba Time/prancheta mora em js/ui/time.js.
// Licao .162: alem de ler o fonte, EXECUTA bind/render da aba com
// stubs de DOM — linha orfa de escopo quebra aqui, nao no aparelho.
test('.163 modularização: time.js existe, app importa, prancheta fora do app', async () => {
  const mod = await import('../js/ui/time.js');
  assert.equal(typeof mod.initTime, 'function', 'interface minima initTime');
  const app = read('js/app.js');
  assert.ok(app.includes("from './ui/time.js'"), 'app.js importa time');
  assert.ok(app.includes('initTime('), 'app.js inicializa');
  assert.ok(!app.includes('bindPitchDrag') && !app.includes('pitch-zones') && !app.includes('openSlotPicker'), 'prancheta saiu do app.js');
  const time = read('js/ui/time.js');
  assert.ok(!time.includes("from '../app.js'") && !time.includes('from "./app.js"'), 'sem ciclo time->app');
  assert.ok(time.includes('bindPitchDrag') && time.includes('pitch-zones') && time.includes('drag-tip')
    && time.includes('openSlotPicker') && time.includes('Próxima melhoria') && time.includes('fit-pill'),
    'comportamento preservado no modulo');
  assert.ok(time.includes("from '../util.js'") && time.includes('esc('), 'esc() nas interpolacoes movidas');
  assert.ok(read('sw.js').includes('js/ui/time.js'), 'time no SHELL do sw');
  assert.ok(versionConsistent());
});

test('.163 render da prancheta executa: campinho, coach e titulares sem lancar', async () => {
  const { initTime } = await import('../js/ui/time.js');
  const el = () => ({ innerHTML: '', textContent: '', hidden: false, value: '', className: '', style: {},
    dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, addEventListener() {},
    querySelectorAll: () => [], querySelector: () => null, focus() {} });
  const els = {}; const $ = s => els[s] ??= el();
  const card = { card_id: 'rooney', player_name: 'Wayne Rooney', position_main: 'SS',
    overall_max_confirmed: 108, height_cm: 176, base_attributes: null, catalog_id: null };
  const state = { builds: {}, thresholds: [], squadRows: [], catalogRows: [], photos: {},
    settings: { managerStyle: 'Contra-ataque', managerStyleId: 'long_ball_counter', managerId: null, managerProf: 80, ballPhase: 'com' },
    tacticalRules: null, coachMemory: {}, savedFormations: [], lineup: null, selectedSlot: null, justDragged: false };
  const time = initTime({ query: $, storage: { put: async () => {} }, state,
    visibleCards: () => [card], catalogCard: r => card,
    loadCardDetail: async c => c, currentManager: () => null,
    managerPhotoHTML: () => '', openManagerLayer() {}, applyManager: async () => null,
    render() {}, getRenderTools: () => () => {}, emptyState: () => '', animateOdometer() {} });
  time.renderLineup(); // nao pode lancar: bind/render da aba executando
  const html = $('#lineup').innerHTML;
  assert.ok(html.includes('pitch') && html.includes('Wayne Rooney'), 'campinho com titular renderiza');
  assert.ok(html.includes('SOMA OVR MÁX') && html.includes('ATAQUE') && html.includes('DEFESA'), 'odometro e fase presentes');
  assert.ok(html.includes('Coach') && html.includes('Titulares'), 'coach e ranking presentes');
  const assignment = time.currentAssignment();
  assert.equal(assignment.slots.length, 11, 'escalacao com 11 vagas');
  assert.ok(versionConsistent());
});

// .164 Pacote 5 fatia 6 (ultima): Ficha mora em js/ui/ficha.js.
// Licao .162: EXECUTA abertura/render da ficha com stubs de DOM e
// checklist anti-perda (nenhum dado de ficha some na extracao).
test('.164 modularização: ficha.js existe, app importa, ficha fora do app', async () => {
  const mod = await import('../js/ui/ficha.js');
  assert.equal(typeof mod.initFicha, 'function', 'interface minima initFicha');
  const app = read('js/app.js');
  assert.ok(app.includes("from './ui/ficha.js'"), 'app.js importa ficha');
  assert.ok(app.includes('initFicha('), 'app.js inicializa');
  assert.ok(!app.includes('function detailHTML') && !app.includes('function renderSimulator')
    && !app.includes('function openDetail') && !app.includes('function habilidadesHTML'),
    'ficha saiu do app.js');
  const ficha = read('js/ui/ficha.js');
  assert.ok(!ficha.includes("from '../app.js'") && !ficha.includes('from "./app.js"'), 'sem ciclo ficha->app');
  assert.ok(ficha.includes('ficha-page') && ficha.includes('pts-bar') && ficha.includes('impeto-sheet')
    && ficha.includes('O que fazer com ele') && ficha.includes('skill-hex'),
    'comportamento preservado no modulo');
  assert.ok(ficha.includes("from '../util.js'") && ficha.includes('esc('), 'esc() nas interpolacoes movidas');
  assert.ok(read('sw.js').includes('js/ui/ficha.js'), 'ficha no SHELL do sw');
  assert.ok(versionConsistent());
});

test('.164 abertura da ficha executa: header, atributos, PTS e anti-perda', async () => {
  const { initFicha } = await import('../js/ui/ficha.js');
  const el = () => ({ innerHTML: '', textContent: '', hidden: false, value: '', className: '', style: {},
    dataset: {}, offsetHeight: 64, scrollTop: 0, selectionStart: 0,
    classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, addEventListener() {},
    querySelectorAll: () => [], querySelector: () => null, insertAdjacentHTML() {}, focus() {} });
  const els = {}; const $ = s => els[s] ??= el();
  const rooney = structuredClone(pilot.cards.find(c => c.player_name === 'Rooney'));
  const state = { photos: {}, builds: {}, thresholds: thresholds.thresholds || thresholds,
    settings: { managerId: null, managerStyle: 'Contra-ataque', managerStyleId: 'long_ball_counter', managerProf: 80 },
    catalogRows: [], squadRows: [], removedPilot: [], favorites: [], compareIds: [], cards: pilot.cards };
  const ficha = initFicha({ query: $, queryAll: () => [],
    storage: { get: async () => null, put: async () => {}, remove: async () => {}, exportAll: async () => ({}), importAll: async () => ({ entries: [] }) },
    state, findCard: id => id === rooney.card_id ? rooney : null,
    detailCache: {}, applyDetail: c => c,
    loadCardDetail: async c => { for (const k of ['gk_awareness','gk_catching','gk_clearing','gk_reflexes','gk_reach']) c.base_attributes[k] ??= 40; return c; },
    placeholderHTML: (c, pos) => `<span>${c.overall_max_confirmed} ${pos}</span>`,
    versionUnknown: () => false, styleName: id => id || 'a confirmar',
    currentManager: () => null, managerPhotoHTML: () => '', openManagerLayer() {},
    render() {}, renderLineup() {}, removeFromElenco: async () => {}, syncSpeedDial() {},
    toggleCompare() {}, lockBodyScroll() {}, unlockBodyScroll() {},
    skeletonHTML: () => '', emptyState: () => '', showToast() {}, reducedMotion: () => true });
  ficha.openDetail(rooney.card_id); // nao pode lancar: abertura executando
  const html = $('#sheet-host').innerHTML;
  assert.ok(html.includes('ficha-page') && html.includes('Rooney'), 'ficha abre com a carta');
  assert.ok(html.includes('ficha-ovr-badge') && html.includes('108'), 'badge OVR no header');
  assert.ok(html.includes('Visão geral') && html.includes('Habilidades') && html.includes('Builds'), 'abas presentes');
  // anti-perda: altura, estilos, impeto, fontes e a confirmar seguem na ficha
  assert.ok(html.includes('176') && html.includes('body-specs'), 'medidas do corpo presentes');
  assert.ok($('#simulator').innerHTML.includes('attr-grid'), 'atributos em grade renderizam');
  assert.ok($('#simulator').innerHTML.includes('O que fazer com ele'), 'coach da ficha presente');
  assert.ok($('#ficha-fixed').innerHTML.includes('pts-bar') && $('#ficha-fixed').innerHTML.includes('Salvar'),
    'rodape PTS+Sugerir+Salvar presente');
  assert.ok($('#builds-panel').innerHTML.includes('Minhas builds'), 'builds presentes');
  assert.ok(versionConsistent());
});

// .166 backdrop-filter: no maximo 3 usos (dock, overlay do sheet, toast).
// Vidro fora da grade; demais superficies solidas nos tokens Obsidian.
test('.166 backdrop-filter <=3 usos: dock, overlay do sheet e toast', () => {
  const css = read('css/app.css');
  const linhas = css.split('\n').filter(l => l.includes('backdrop-filter'));
  assert.ok(linhas.length <= 3, 'linhas com backdrop-filter: ' + linhas.length);
  const usos = [...css.matchAll(/([^{}]+)\{[^{}]*backdrop-filter\s*:\s*blur/g)].map(m => m[1].trim());
  assert.ok(usos.length <= 3, 'usos de blur: ' + usos.join(' | '));
  assert.ok(usos.some(s => s.includes('#tabs')), 'dock mantem vidro');
  assert.ok(usos.some(s => s.includes('.sheet-backdrop')), 'overlay do sheet mantem vidro');
  assert.ok(usos.some(s => s.includes('.toast')), 'toast mantem vidro');
  const layer = css.slice(css.indexOf('/* .166'));
  assert.ok(layer.includes('var(--bg-surface)') && layer.includes('var(--bg-elevated)'),
    'superficies solidas nos tokens Obsidian');
  assert.ok(!layer.includes('!important'), 'sem !important novo');
  assert.ok(versionConsistent());
});

// .167 Fatia A do patch externo: motion de entrada/transicao <=280ms,
// stagger do card limitado e OVR do campinho legivel (11px).
test('.167 motion <=280ms, stagger 2x20ms e OVR campinho 11px', () => {
  const css = read('css/app.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [];
  for (const [, , value] of css.matchAll(/(transition|animation)\s*:\s*([^;}]+)/g)) {
    if (/infinite/.test(value)) continue;
    for (const part of value.split(/,(?![^(]*\))/)) {
      const t = part.match(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/);
      if (t && Number(t[1]) * (t[2] === 's' ? 1000 : 1) > 280) bad.push(part.trim());
    }
  }
  assert.deepEqual(bad, [], 'motion acima de 280ms: ' + bad.join(' | '));
  assert.ok(css.includes('animation-delay:calc(min(var(--i,0),2)*20ms)'), 'stagger card 2x20ms');
  assert.ok(/\.pitch-card-ovr\{[^}]*font-size:11px/.test(css), 'OVR campinho 11px');
  const sw = read('sw.js');
  assert.ok(sw.includes("url.hostname === 'supabase.efootball.cz'"), 'cache foto tecnico no SW');
  assert.ok(sw.includes("mode: 'cors'"), 'CORS da foto do tecnico'); // .171 Fatia C entrou
  assert.ok(versionConsistent());
});

// .168 Fatia B1 do patch externo: selo por vaga (slot-flag) ligado ao
// campinho e impeto antes->depois (impeto-view) ligado a ficha.
test('.168 slotFlag: um sinal por vaga, o mais grave', async () => {
  const { slotFlag } = await import('../engine/slot-flag.js');
  assert.equal(slotFlag({ natural: true }, 'fit'), null);
  assert.equal(slotFlag({ natural: false }, 'fit'), null, 'aptidao cheia nao alarma');
  assert.equal(slotFlag({ natural: false }, 'sub').level, 'warn');
  assert.equal(slotFlag({ natural: false }, 'none').level, 'bad');
  assert.equal(slotFlag({ natural: false }, null).level, 'warn');
  assert.equal(slotFlag(null, 'none'), null, 'vaga vazia sem selo');
  const time = read('js/ui/time.js');
  assert.ok(time.includes("from '../../engine/slot-flag.js'") && time.includes('slotFlag(s.fit'), 'selo ligado ao campinho');
  assert.ok(time.includes('pitch-flag') && time.includes('esc(flag.label)'), 'selo com texto escapado p/ leitor de tela');
  assert.ok(!time.includes('pitch-alert'), 'sinal generico antigo fora');
});
test('.168 impetoView: sem booster_effects nao inventa ganho', async () => {
  const { impetoView } = await import('../engine/impeto-view.js');
  const base = { base_attributes: { finishing: 80, curl: 70 }, fixed_booster: 'Accuracy +4' };
  const sem = impetoView(base, {}, effectiveAttributes);
  assert.equal(sem.state, 'sem_efeito'); assert.deepEqual(sem.rows, []);
  const com = impetoView({ ...base, booster_effects: [{ attributes: ['finishing'], value: 2 }] }, {}, effectiveAttributes);
  assert.deepEqual(com.rows, [{ attr: 'finishing', before: 80, after: 82, delta: 2 }]);
  assert.equal(com.origin, 'calculo');
  assert.equal(impetoView({ base_attributes: {} }, {}, effectiveAttributes).state, 'sem_impeto');
  const ficha = read('js/ui/ficha.js');
  assert.ok(ficha.includes("from '../../engine/impeto-view.js'") && ficha.includes('impetoView(c,'), 'antes->depois ligado a ficha');
  assert.ok(ficha.includes('impacto-row') && ficha.includes('esc(ATTR_PT[r.attr]'), 'linha antes/depois escapada');
});
test('.168 patch.css linkado, no SHELL, sem !important nem blur novo', () => {
  const patch = read('css/patch.css');
  assert.ok(!patch.includes('!important'), 'sem !important novo');
  assert.ok(!patch.includes('backdrop-filter'), 'blur segue nos 3 usos da .166');
  assert.ok(patch.includes('.pitch-flag') && patch.includes('.impacto'), 'classes usadas presentes');
  assert.ok(!patch.includes('.sk-') && !patch.includes('.picker-'),
    'classes de fatias futuras fora (.169: .meter entrou ligada)');
  const html = read('index.html');
  assert.ok(html.indexOf('css/patch.css') > html.indexOf('css/app.css'), 'patch.css depois do app.css');
  const sw = read('sw.js');
  for (const f of ['css/patch.css', 'engine/slot-flag.js', 'engine/impeto-view.js'])
    assert.ok(sw.includes(f), f + ' no SHELL');
  assert.ok(sw.includes('engine/style-registry.js'), 'Fatia C no SHELL (.171)');
  assert.ok(versionConsistent());
});
test('.169 meters: sem dado vira a confirmar, nunca zero; escape completo', async () => {
  const { compatMeters, meterHTML } = await import('../engine/meters.js');
  const m = compatMeters({ fit: { position: 38, quality: 21 }, tier: 'sub', spent: 10, total: 62 });
  assert.deepEqual(m.map(x => x.value), [63, 60, 16, null]);
  assert.ok(m.every(x => x.origin), 'toda barra declara origem');
  assert.equal(m[0].note, 'Aptidão LABO: parcial');
  const none = meterHTML(m[3]);
  assert.match(none, /a confirmar/); assert.doesNotMatch(none, /role="meter"|scaleX/);
  assert.equal(compatMeters({})[2].value, null, 'sem build nao vira 0%');
  assert.match(meterHTML(m[0]), /role="meter"[^>]*aria-valuenow="63"/);
  const evil = meterHTML({ id: 'x" onmouseover="alert(1)', label: '<b>L</b>', value: 50, text: '50%', origin: '<i>o</i>' });
  assert.doesNotMatch(evil, /onmouseover="alert|<b>L<\/b>|<i>o<\/i>/, 'data-meter/aria-label/label escapados');
  const ficha = read('js/ui/ficha.js');
  assert.ok(ficha.includes("from '../../engine/meters.js'") && ficha.includes('compatMeters(') && ficha.includes('meterHTML'), 'barras ligadas a ficha');
});
test('.169 bodySpecs: so mostra o que existe, origem so onde o dado prova', async () => {
  const { bodySpecs } = await import('../engine/body-specs.js');
  const r = bodySpecs({ height_cm: 170, thigh_length_cm: 40 }, { weightKg: 72 });
  assert.deepEqual(r.shown.map(x => [x.label, x.value, x.origin]),
    [['Altura', '170 cm', 'referência LABO'], ['Peso', '72 kg', 'digitado por você'],
     ['Comprimento da coxa', '40 cm', 'origem a confirmar']]);
  assert.deepEqual(r.missing, ['Comprimento do braço']);
  assert.deepEqual(bodySpecs({}).shown, []);
  assert.equal(bodySpecs({}).missing.length, 4, 'sem dado lista o que falta, sem numero');
  const ficha = read('js/ui/ficha.js');
  assert.ok(ficha.includes("from '../../engine/body-specs.js'") && ficha.includes('bodySpecs(c'), 'corpo ligado a ficha');
  assert.ok(ficha.includes('a confirmar'), 'medida que falta aparece como a confirmar');
});
test('.169 patch.css so classes usadas, modulos no SHELL, sem blur/important novo', () => {
  const patch = read('css/patch.css');
  assert.ok(!patch.includes('!important') && !patch.includes('backdrop-filter'));
  assert.ok(patch.includes('.meter') && patch.includes('.body-missing'), 'classes da fatia presentes');
  assert.ok(!patch.includes('.sk-') && !patch.includes('.picker-'), 'skeleton/picker fora (skeletonHTML existente ja cobre a espera)');
  const sw = read('sw.js');
  for (const f of ['engine/meters.js', 'engine/body-specs.js']) assert.ok(sw.includes(f), f + ' no SHELL');
  assert.ok(sw.includes('engine/style-registry.js'), 'Fatia C no SHELL (.171)');
  assert.ok(versionConsistent());
});
// .170 Fatia B3 do patch externo: insercao em vaga sem duplicar +
// fatos do coach com origem por fato (overall_base sem supor print).
test('.170 insertIntoSlot: nunca duplica, troca deslocado, prev so em memoria', async () => {
  const { insertIntoSlot, candidatesFor, lineupForStorage } = await import('../engine/squad-insert.js');
  const lineup = { formation: '4-3-3', customSlots: [{ pos: 'CF', x: 50, y: 10, cardId: 'a' }],
    slots: [{ pos: 'CF', x: 50, y: 10, cardId: 'a' }, { pos: 'CB', x: 50, y: 80, cardId: 'b' }, { pos: 'GK', x: 50, y: 95, cardId: null }] };
  const moved = insertIntoSlot(lineup, 1, 'a'); // ja titular: troca, nao duplica
  assert.deepEqual(moved.lineup.slots.map(s => s.cardId), ['b', 'a', null]);
  assert.equal(moved.movedFrom, 0);
  const fresh = insertIntoSlot(lineup, 2, 'c');
  assert.deepEqual(fresh.lineup.slots.map(s => s.cardId), ['a', 'b', 'c']);
  assert.equal(fresh.displaced, null);
  assert.deepEqual(lineup.slots.map(s => s.cardId), ['a', 'b', null], 'original intacto');
  assert.ok(fresh.lineup.prev, 'prev existe p/ desfazer na sessao');
  const saved = lineupForStorage(fresh.lineup);
  assert.ok(!('prev' in saved), '.prev nao vaza pro dado salvo');
  assert.deepEqual(Object.keys(saved).sort(), ['customSlots', 'formation', 'slots'], 'schema salvo intacto');
  assert.deepEqual(saved.slots.map(s => s.cardId), ['a', 'b', 'c']);
  const rows = [[1, 'Ana', 'CF', 'Epic', 100], [2, 'Bia', 'CB', 'Epic', 110], [3, 'Cida', 'GK', 'Epic', 120]];
  const apt = { 1: '0000000000020', 2: '0000000000010', 3: '0000000000000' };
  // posicao CF = indice 11 da string apt (APT_POSITIONS)
  const cand = candidatesFor(rows, 'CF', apt, '', 24);
  assert.deepEqual(cand.map(c => c.row[1]), ['Ana', 'Bia'], 'fit antes de sub, none fora sem busca');
  assert.equal(candidatesFor(rows, 'CF', apt, 'cida')[0].tier, 'none', 'busca por nome acha mesmo fora de posicao');
  const time = read('js/ui/time.js');
  assert.ok(time.includes("from '../../engine/squad-insert.js'") && time.includes('insertIntoSlot(state.lineup'), 'insercao ligada ao seletor/banco');
  assert.ok(time.includes('candidatesFor(state.catalogRows'), 'candidatos por aptidao no seletor');
  assert.ok(time.includes('lineupForStorage(state.lineup)'), 'salvar sem prev');
});
test('.170 cardFacts: origem por fato, overall_base sem supor print', async () => {
  const { cardFacts, ORIGIN_PT } = await import('../engine/coach-facts.js');
  const card = { position_main: 'CF', overall_base: 85, overall_max_confirmed: 108, height_cm: 178,
    offensive_style_id: 'goal_poacher', defensive_style_id: null, factory_skills: ['Chute de primeira'], fixed_booster: 'Chute +4' };
  const facts = Object.fromEntries(cardFacts(card, id => ({ goal_poacher: 'Artilheiro' })[id] || id).map(f => [f.id, f]));
  assert.equal(facts.overall_base.value, 85);
  assert.equal(facts.overall_base.origin, 'nao_confirmado', 'origem do overall base nao e print por suposicao');
  assert.equal(facts.style_off.value, 'Artilheiro');
  assert.equal(facts.style_def.value, null); assert.equal(facts.style_def.origin, 'nao_confirmado');
  assert.equal(facts.position.origin, 'labo'); assert.equal(facts.height.origin, 'labo');
  assert.ok(Object.values(facts).every(f => ORIGIN_PT[f.origin]), 'toda origem tem rotulo pt-BR');
  const sem = Object.fromEntries(cardFacts({}).map(f => [f.id, f]));
  assert.ok(Object.values(sem).every(f => f.value == null && f.origin === 'nao_confirmado'), 'sem dado = a confirmar');
  const time = read('js/ui/time.js');
  assert.ok(time.includes("from '../../engine/coach-facts.js'") && time.includes('cardFacts('), 'fatos ligados ao coach/diagnostico');
  assert.ok(time.includes('esc(ORIGIN_PT[f.origin]'), 'origem escapada na tela');
  assert.ok(!read('engine/coach-facts.js').includes("from './style-registry.js'"), 'Fatia C fora');
});
test('.170 modulos no SHELL, sem blur/important novo', () => {
  const sw = read('sw.js');
  for (const f of ['engine/squad-insert.js', 'engine/coach-facts.js']) assert.ok(sw.includes(f), f + ' no SHELL');
  assert.ok(sw.includes('engine/style-registry.js'), 'Fatia C no SHELL (.171)');
  const patch = read('css/patch.css');
  assert.ok(!patch.includes('!important') && !patch.includes('backdrop-filter'));
  assert.ok(patch.includes('.coach-facts'), 'classe da fatia presente e usada');
  assert.ok(versionConsistent());
});
// .171 Fatia C do patch externo: registro de estilos no diagnostico.
// B1: todo estilo das 15.658 fichas resolve no registro; sem confirmacao
// exibe o texto do dado, nunca afirma nome do jogo; alerta pode mudar
// (nome do catalogo passa a resolver), formula nenhuma muda.
test('.171 B1 todo estilo das 15.658 fichas esta no registro', async () => {
  const { resolveStyle } = await import('../engine/style-registry.js');
  const missing = new Set(); let cards = 0;
  for (let i = 0; i < 64; i++) for (const v of Object.values(JSON.parse(read(`data/cards/${i}.json`)).cards)) {
    cards++;
    for (const s of [v[3], v[4]]) if (!resolveStyle(s)) missing.add(s);
  }
  assert.equal(cards, 15658);
  assert.deepEqual([...missing], []);
});
test('.171 styleView: sem confirmacao mostra o texto do dado', async () => {
  const { styleView, resolveStyle } = await import('../engine/style-registry.js');
  assert.equal(styleView('Criador de Jogadas').label, 'Criador de Jogadas', 'a_confirmar nao afirma Armador Criativo');
  assert.equal(styleView('Criador de Jogadas').status, 'a_confirmar');
  assert.equal(styleView('Artilheiro').label, 'Artilheiro');
  assert.equal(styleView('Armador').label, 'Orquestrador', 'cruzado pode exibir o nome conferido');
  assert.deepEqual(styleView('Estilo Inventado'), { label: 'Estilo Inventado', raw: 'Estilo Inventado', status: 'a_confirmar' });
  assert.equal(styleView(null).label, 'a confirmar');
  assert.equal(resolveStyle('goal_poacher').id, 'goal_poacher', 'id resolve pelo registro');
});
test('.171 diagnostico resolve nome do catalogo (alerta de resistencia)', () => {
  for (const d of ['Trabalhador', 'Primeiro Defensor', 'Cobertura Sombra']) {
    const card = { card_id: d, player_name: d, position_main: 'CMF', defensive_style_id: d, base_attributes: { stamina: 60 } };
    const diag = squadDiagnosis({ formation: '4-3-3', slots: [{ pos: 'CMF', card, fit: null }] }, {});
    assert.ok(diag.alerts.some(a => a.id === 'stamina_press_mismatch'), d + ' resolve e alerta');
  }
  const volante = { card_id: 'v', player_name: 'V', position_main: 'DMF', defensive_style_id: 'Primeiro Volante', base_attributes: {} };
  const diag2 = squadDiagnosis({ formation: '4-3-3', slots: [{ pos: 'CMF', card: volante, fit: null }] }, {});
  assert.ok(diag2.alerts.some(a => a.id === 'inactive_playstyle_in_slot'), 'Primeiro Volante fora de VOL alerta');
  const diag3 = squadDiagnosis({ formation: '4-3-3', slots: [{ pos: 'DMF', card: volante, fit: null }] }, {});
  assert.ok(!diag3.alerts.some(a => a.id === 'inactive_playstyle_in_slot'), 'em VOL nao alerta');
});
test('.171 modulo no SHELL, sem blur/important novo', () => {
  const sw = read('sw.js');
  assert.ok(sw.includes('engine/style-registry.js'), 'style-registry no SHELL');
  assert.ok(read('engine/diagnosis.js').includes("from './style-registry.js'"), 'diagnostico resolve pelo registro');
  const patch = read('css/patch.css');
  assert.ok(!patch.includes('!important') && !patch.includes('backdrop-filter'));
  assert.equal(read('css/app.css').split('\n').filter(l => l.includes('backdrop-filter')).length, 3, 'backdrop segue 3 usos (3 linhas, com -webkit-)');
  assert.ok(versionConsistent());
});
