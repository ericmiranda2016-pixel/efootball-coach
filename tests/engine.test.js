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
