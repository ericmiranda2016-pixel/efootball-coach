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
