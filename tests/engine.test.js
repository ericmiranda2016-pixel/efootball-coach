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
