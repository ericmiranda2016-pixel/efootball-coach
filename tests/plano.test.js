import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { squadDiagnosis } from '../engine/diagnosis.js';
import { effectiveAttributes } from '../engine/progression.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const load = p => import('../' + p);

// B1 estilos
test('B1a todo estilo das 15.658 fichas está no registro', async () => {
  const { resolveStyle } = await load('engine/style-registry.js');
  const missing = new Set();
  for (let i = 0; i < 64; i++) for (const v of Object.values(JSON.parse(read(`data/cards/${i}.json`)).cards))
    for (const s of [v[3], v[4]]) if (!resolveStyle(s)) missing.add(s);
  assert.deepEqual([...missing], []);
});
test('B1b regra de resistência vale para o nome vindo do catálogo', () => {
  for (const d of ['Trabalhador', 'Primeiro Defensor', 'Cobertura Sombra']) {
    const card = { card_id: d, player_name: d, position_main: 'CMF', defensive_style_id: d, base_attributes: { stamina: 60 } };
    const ids = squadDiagnosis({ slots: [{ pos: 'CMF', card, fit: { natural: true, total: 90 } }] }, {}).alerts.map(a => a.id);
    assert.ok(ids.includes('stamina_press_mismatch'), d);
  }
});
test('B1c nome exibido nunca altera o dado da carta', async () => {
  const { styleView } = await load('engine/style-registry.js');
  const card = Object.freeze({ offensive_style_id: 'Armador' });
  assert.deepEqual(styleView(card.offensive_style_id), { label: 'Orquestrador', raw: 'Armador', status: 'cruzado' });
  assert.equal(styleView('Criador de Jogadas').status, 'a_confirmar');
  assert.equal(styleView(null).label, 'a confirmar');
});
// B2 inserção
const lu = () => ({ formation: '4-3-3', slots: [{ pos: 'CF', cardId: 'a' }, { pos: 'CB', cardId: 'b' }, { pos: 'GK', cardId: null }] });
test('B2a carta já escalada troca de vaga, nunca duplica', async () => {
  const { insertIntoSlot } = await load('engine/squad-insert.js');
  const before = lu(), r = insertIntoSlot(before, 2, 'a');
  assert.deepEqual(r.lineup.slots.map(s => s.cardId), [null, 'b', 'a']);
  assert.deepEqual(before, lu());
  assert.deepEqual(r.lineup.prev.slots, lu().slots);
});
test('B2b vaga ocupada aceita carta nova e informa quem saiu', async () => {
  const { insertIntoSlot } = await load('engine/squad-insert.js');
  const r = insertIntoSlot(lu(), 0, 'z');
  assert.equal(r.displaced, 'a');
  assert.deepEqual(r.lineup.slots.map(s => s.cardId), ['z', 'b', null]);
});
test('B2c candidatos: aptidão da posição antes do overall', async () => {
  const { candidatesFor } = await load('engine/squad-insert.js');
  const rows = [['1', 'Alto', 'CMF', 'epic', 110], ['2', 'Natural', 'CB', 'epic', 100], ['3', 'Sub', 'DMF', 'epic', 105]];
  const apt = { '1': '0000000000000', '2': '0020000000000', '3': '0010200000000' };
  assert.deepEqual(candidatesFor(rows, 'CB', apt).map(c => c.row[0]), ['2', '3']);
  assert.equal(candidatesFor(rows, 'CB', apt, 'alto')[0].tier, 'none');
  assert.deepEqual(candidatesFor(rows, 'CB', null).map(c => c.row[0]), ['2']);
});
// B3 técnicos
async function swFetch(url, fetchImpl) {
  const on = {}, stored = [];
  const cache = { match: async () => undefined, put: async r => stored.push(r.url), keys: async () => [], delete: async () => {} };
  vm.runInNewContext(read('sw.js'), { URL, AbortController, setTimeout, clearTimeout, fetch: fetchImpl,
    self: { addEventListener: (k, f) => on[k] = f, location: { origin: 'https://app.test' }, clients: {} },
    caches: { open: async () => cache, keys: async () => [], match: async () => undefined } });
  let answer; on.fetch({ request: { method: 'GET', url }, respondWith: p => answer = p });
  if (answer) await answer;
  return { handled: Boolean(answer), stored };
}
const PHOTO = 'https://supabase.efootball.cz/storage/v1/object/public/images/managers/x.png';
test('B3a foto de técnico fica no cache do aparelho (CORS, não opaca)', async () => {
  let mode;
  const r = await swFetch(PHOTO, async (_, o) => { mode = o?.mode; return { ok: true, clone() { return this; } }; });
  assert.ok(r.handled); assert.equal(mode, 'cors'); assert.deepEqual(r.stored, [PHOTO]);
});
test('B3b sem CORS a foto ainda carrega e não ocupa cota', async () => {
  const r = await swFetch(PHOTO, async (_, o) => { if (o?.mode === 'cors') throw new TypeError('cors'); return { ok: false, type: 'opaque' }; });
  assert.ok(r.handled); assert.deepEqual(r.stored, []);
});
// B4 ímpeto
const base = { base_attributes: { finishing: 80, curl: 70 }, fixed_booster: 'Accuracy +4' };
test('B4a ímpeto sem atributos conhecidos não inventa ganho', async () => {
  const { impetoView } = await load('engine/impeto-view.js');
  const v = impetoView(base, {}, effectiveAttributes);
  assert.equal(v.state, 'sem_efeito'); assert.deepEqual(v.rows, []);
});
test('B4b ímpeto com efeito mostra antes, depois e origem', async () => {
  const { impetoView } = await load('engine/impeto-view.js');
  const card = { ...base, booster_effects: [{ attributes: ['finishing'], value: 2 }] };
  const v = impetoView(card, {}, effectiveAttributes);
  assert.deepEqual(v.rows, [{ attr: 'finishing', before: 80, after: 82, delta: 2 }]);
  assert.equal(v.origin, 'calculo');
});
// B5 barras
test('B5 barras: cada número tem origem; sem dado não vira zero', async () => {
  const { compatMeters, meterHTML } = await load('engine/meters.js');
  const m = compatMeters({ fit: { position: 38, quality: 21 }, tier: 'sub', spent: 10, total: 62 });
  assert.deepEqual(m.map(x => x.value), [63, 60, 16, null]);
  assert.ok(m.every(x => x.origin));
  const none = meterHTML(m[3]);
  assert.match(none, /a confirmar/); assert.doesNotMatch(none, /role="meter"|scaleX/);
  assert.match(meterHTML(m[0]), /role="meter"[^>]*aria-valuenow="63"/);
  assert.equal(compatMeters({})[2].value, null);
  assert.equal(m[0].note, 'Aptidão LABO: parcial');
});
// B6 motion e leitura
test('B6a nenhuma entrada ou transição passa de 280ms', () => {
  const bad = [];
  for (const [, , value] of read('css/app.css').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(transition|animation)\s*:\s*([^;}]+)/g)) {
    if (/infinite/.test(value)) continue;
    for (const part of value.split(/,(?![^(]*\))/)) {
      const t = part.match(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/);
      if (t && Number(t[1]) * (t[2] === 's' ? 1000 : 1) > 280) bad.push(part.trim());
    }
  }
  assert.deepEqual(bad, []);
});
test('B6b skeleton tem a forma da vaga, da linha e da ficha', async () => {
  const { skeleton } = await load('engine/skeleton.js');
  assert.equal((skeleton('pitch').match(/sk-slot/g) || []).length, 11);
  assert.equal((skeleton('row', 3).match(/sk-row/g) || []).length, 3);
  assert.match(skeleton('ficha'), /sk-art[\s\S]*sk-attr/);
  assert.match(skeleton('row'), /role="status"/);
});
// B7 campo
test('B7a um aviso por vaga, o mais grave', async () => {
  const { slotFlag } = await load('engine/slot-flag.js');
  assert.equal(slotFlag({ natural: true }, 'fit'), null);
  assert.equal(slotFlag({ natural: false }, 'fit'), null);
  assert.equal(slotFlag({ natural: false }, 'sub').level, 'warn');
  assert.equal(slotFlag({ natural: false }, 'none').level, 'bad');
  assert.equal(slotFlag({ natural: false }, null).level, 'warn');
});
test('B7b texto do campo nunca abaixo de 11px', () => {
  const small = [];
  for (const [, sel, body] of read('css/app.css').matchAll(/([^{}]*(?:pitch|slot-name)[^{}]*)\{([^}]*)\}/g)) {
    const f = body.match(/font-size\s*:\s*([\d.]+)px/); if (f && Number(f[1]) < 11) small.push(sel.trim());
  }
  assert.deepEqual(small, []);
});
// B8 corpo
test('B8 corpo: só mostra o que existe e diz o que falta', async () => {
  const { bodySpecs } = await load('engine/body-specs.js');
  const r = bodySpecs({ height_cm: 170 }, { weightKg: 72 });
  assert.deepEqual(r.shown.map(x => [x.label, x.value, x.origin]), [['Altura', '170 cm', 'labo'], ['Peso', '72 kg', 'digitado']]);
  assert.deepEqual(r.missing, ['Comprimento da coxa', 'Comprimento do braço']);
});
// B9 coach
test('B4c classes novas não colidem com as do app.css', () => {
  const used = new Set([...read('css/app.css').matchAll(/\.([a-z][a-z0-9-]+)/g)].map(m => m[1]));
  const mine = [...new Set([...read('css/patch.css').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.([a-z][a-z0-9-]+)/g)].map(m => m[1]))];
  assert.deepEqual(mine.filter(c => used.has(c)), []);
});
test('B4d patch não soma outro blur (app limita a 3)', () => {
  assert.doesNotMatch(read('css/patch.css'), /backdrop-filter/);
});
test('B9 todo fato do coach tem valor e origem', async () => {
  const { cardFacts } = await load('engine/coach-facts.js');
  const facts = cardFacts({ position_main: 'CF', overall_max_confirmed: 111, height_cm: 170, offensive_style_id: 'Atacante Recuado', defensive_style_id: 'Básico' });
  assert.ok(facts.every(f => f.origin && 'value' in f));
  assert.equal(facts.find(f => f.id === 'overall_base').value, null);
  assert.equal(facts.find(f => f.id === 'overall_base').origin, 'nao_confirmado');
  assert.equal(facts.find(f => f.id === 'overall_max').origin, 'labo');
});
