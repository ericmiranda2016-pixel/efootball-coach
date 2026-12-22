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
  assert.equal(withAttrs.length, 6); // 6 piloto identificadas; 5 do print sem versão seguem sem atributo
  for (const c of pilot.cards.slice(6)) {
    assert.equal(c.base_attributes, null);
    assert.ok(c.unverified_fields.includes('card_type'));
  }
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
  const semVersao = pilot.cards.find(c => c.player_name === 'Schmeichel');
  assert.equal(artId(semVersao), null);
  assert.equal(artUrl(semVersao), null); // fallback moldura, nunca chute de ID
  const resolvidas = pilot.cards.filter(c => artUrl(c));
  assert.equal(resolvidas.length, 6);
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
  assert.ok(card.unverified_fields.includes('base_attributes'));
});

import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('correção .7: placeholder sem nenhuma sobreposição', () => {
  const app = read('js/app.js'), css = read('css/app.css');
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
  assert.ok(sw.includes("ef-coach-v12"));
  assert.ok(app.includes('setInterval(checkUpdate')); // checa com a página aberta
  assert.ok(app.includes('reg?.waiting || reg?.installing'));
  assert.ok(sw.includes("cache: 'no-cache'")); // shell+dados network-first revalidando
  assert.ok(!sw.includes("return hit || net")); // sem stale-while-revalidate nos dados
  assert.ok(sw.includes('SKIP_WAITING') && sw.includes('clients.claim'));
  assert.ok(!sw.includes('indexedDB.deleteDatabase'));
  assert.ok(html.includes('Nova versão disponível') && html.includes('Toque para atualizar'));
  assert.ok(app.includes("updateViaCache: 'none'") && app.includes('updatefound'));
  assert.ok(app.includes("'base ' + index.data_version")); // data_version exibida
});

test('correção .6: nomes e versões longos legíveis em duas linhas', () => {
  const css = read('css/app.css'), app = read('js/app.js');
  assert.ok(css.includes('-webkit-line-clamp:2'));
  assert.ok(css.includes('.card.compact h3.long-name'));
  assert.ok(app.includes('long-name') && app.includes('long-version'));
});

test('Frente 1: carta hero domina, ficha recolhida em bottom sheet', () => {
  const app = read('js/app.js'), css = read('css/app.css');
  // Hero: arte completa + só 3 micro-sinais; ficha fora da vista inicial.
  assert.ok(app.includes('hero-view') && app.includes('micro-signals'));
  assert.ok(app.includes('id="ficha-layer" hidden')); // recolhida ao abrir
  assert.ok(app.includes('id="open-ficha"') && app.includes("$('#hero-stage').addEventListener('click', openFicha)"));
  // Sheet 50% -> 90%, arrastar só pela alça, conteúdo rola por dentro.
  assert.ok(css.includes('.ficha-sheet{') && css.includes('height:50dvh'));
  assert.ok(css.includes('.ficha-sheet[data-size="full"]{height:90dvh}'));
  assert.ok(css.includes('.ficha-scroll{overflow-y:auto') && css.includes('overscroll-behavior:contain'));
  assert.ok(app.includes("handle.addEventListener('pointerdown'"));
  // Sem 100vh (barra do Safari) e sem ficha duplicada fora do sheet.
  assert.ok(css.includes('height:100dvh') && !css.includes('height:100vh'));
  assert.equal((app.match(/\$\{fichaHTML\(c\)\}/g) || []).length, 1);
  // Proporção da carta preservada sem cortar as bordas da arte.
  assert.ok(css.includes('width:min(88vw,420px,43.9dvh)') && css.includes('aspect-ratio:240/339'));
  // Arte que falha revela o placeholder legível, nunca carta vazia.
  assert.ok(app.includes('placeholderHTML(c, pos, true) +'));
  assert.ok(css.includes('.hero-card-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:2}'));
  // Acessibilidade: diálogo rotulado, aria-expanded, Escape fecha ficha antes da carta.
  assert.ok(app.includes('aria-haspopup="dialog"') && app.includes("e.key !== 'Escape'"));
});

test('Frente 2: fundo editorial clássico, 3D só na ação principal, simetria', () => {
  const css = read('css/app.css');
  const frente2 = css.slice(css.indexOf('Frente 2 (22/12)'));
  // Paleta gramado/giz/latão, sem neon: acento não é mais o ciano brilhante.
  assert.ok(frente2.includes('--bg-app:#0C1210') && frente2.includes('--brass:#C9A86A'));
  assert.ok(frente2.includes('--accent-cyan:#C9A86A'));
  assert.ok(!frente2.includes('#00D4FF'));
  // Campo clássico discreto: faixas de grama + círculo central e linha de giz.
  assert.ok(frente2.includes('repeating-linear-gradient(90deg'));
  assert.ok(frente2.includes('body::before') && frente2.includes('border-radius:50%'));
  // Editorial: título serifado com kicker, respiros 16/24.
  assert.ok(frente2.includes("font-family:Georgia"));
  assert.ok(frente2.includes('main{padding:16px}') && frente2.includes('#load-more{margin-top:24px}'));
  // 3D físico só no botão principal, com afundamento real ao tocar.
  assert.ok(frente2.includes('.btn.primary{background:linear-gradient(180deg,#D8BC7E,#B8934F)'));
  assert.ok(frente2.includes('box-shadow:0 4px 0 var(--brass-dark)'));
  assert.ok(frente2.includes('.btn.primary:active{transform:translateY(3px)'));
  // Liquid Glass é a Frente 3: barra inferior segue sólida aqui.
  assert.ok(frente2.includes('#tabs{background:rgba(12,18,16,.97);backdrop-filter:none'));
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
  assert.ok(frente3.includes('backdrop-filter:blur(14px) saturate(1.4)'));
  assert.ok(frente3.includes('border-radius:999px') && frente3.includes('#tab-indicator'));
  assert.ok(frente3.includes('transform:translateX(calc(var(--tab-i,0)*100%))'));
  assert.ok(html.includes('id="tab-indicator"'));
  // Fallback opaco sem backdrop-filter e com transparência reduzida.
  assert.ok(frente3.includes('@supports not') && frente3.includes('prefers-reduced-transparency'));
  // Deslize: só em main, fora de campos, longe das bordas, intenção clara.
  assert.ok(app.includes("mainEl.addEventListener('touchstart'"));
  assert.ok(app.includes("e.target.closest('input,select,textarea')"));
  assert.ok(app.includes('t.clientX < 24') && app.includes('Math.abs(dx) < 64'));
  assert.ok(app.includes('Math.abs(dx) > Math.abs(dy) * 1.6'));
  assert.ok(app.includes('suppressClickUntil')); // deslize não abre carta sem querer
  assert.ok(app.includes("setView(next, dx < 0 ? -1 : 1)"));
});
