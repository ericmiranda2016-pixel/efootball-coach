// P7 Camada A: motor tatico deterministico (JS puro, zero DOM, offline).
// Emite squad_diagnosis util sozinho; consultor IA opcional so explica
// estes numeros, nunca calcula de cabeca. Regras aposentadas na v6.0.0
// nao sao emitidas. Limiares de velocidade/estamina sao criterio do app,
// declarado no alerta; gatilho +3 e estimativa comunitaria.
import { floorFor } from './progression.js';
import { POS_PT } from './coach.js';
import { resolveStyle } from './style-registry.js'; // .171 Fatia C: nome do catalogo resolve pelo registro

const STYLE_ID = {
  'Artilheiro':'goal_poacher','Infiltração':'hole_player','Jogador de Infiltração':'hole_player',
  'Lateral Ofensivo':'attacking_fullback','Primeiro Volante':'anchor_man','Destruidor':'destroyer',
  'the_destroyer':'destroyer','Pressão':'front_line_pressure','Pressão na Linha de Frente':'front_line_pressure',
  'Defensor Participativo':'all_action_defender',
};
const styleId = v => (v ? (STYLE_ID[v] || resolveStyle(v)?.id || v) : null);
const off = c => styleId(c?.offensive_style_id);
const def = c => styleId(c?.defensive_style_id);
const alert = (id, severity, category, trigger, consequence, adjustment, extra = {}) =>
  ({ id, severity, category, trigger, consequence, adjustment, source_status: 'confirmed_v6', ...extra });

export function boosterGain(card) {
  const effects = (card?.booster_effects || []).filter(b => (b.attributes || []).length && b.value);
  if (!effects.length) return null;
  const attributes = new Set(effects.flatMap(b => b.attributes)).size;
  const value = Math.max(...effects.map(b => b.value));
  return { attributes, value, label: `+${value} em ${attributes} atributo${attributes > 1 ? 's' : ''}` };
}

export function squadDiagnosis(assignment, opts = {}) {
  const slots = (assignment?.slots || []).filter(s => s.card);
  const style = ({ possession: 'possession_game' })[opts.styleId] || opts.styleId || null;
  const rules = Object.fromEntries((opts.rules?.tactical_rules || []).map(r => [r.id, r]));
  const ruleNum = (id, key, fallback) => rules[id]?.trigger_condition?.[key] ?? fallback;
  const alerts = [], buildOpportunities = [], tokenRecommendations = [], unverified = [];
  const byPos = p => slots.filter(s => s.pos === p);

  const destroyers = byPos('CB').filter(s => def(s.card) === 'destroyer');
  const ddEsc = rules.double_destroyer?.severity_escalation;
  const ddSev = ddEsc ? (ddEsc.red_if_team_style_in?.includes(style) ? 'red' : 'yellow') : 'red';
  if (destroyers.length >= 2) alerts.push(alert('double_destroyer', ddSev, 'defensive_pair',
    `Dois Destruidores (${destroyers.map(s => s.card.player_name).join(' e ')}) lado a lado na zaga.`,
    'Ambos avançam no portador e abrem o corredor central nas costas.',
    'Troque 1 ZC por Cobertura ou Defensor Criativo mais contido.'));

  for (const s of slots) {
    const c = s.card, posPt = POS_PT[s.pos] || s.pos;
    if (s.fit && !s.fit.natural) alerts.push(alert('out_of_position_drop',
      s.fit.total < 65 ? 'red' : 'yellow', 'position',
      `${c.player_name} está ${s.fit.reason} em ${posPt} (encaixe ${s.fit.total}/100).`,
      'Perde encaixe e pode não ativar o estilo individual na vaga.',
      `Mova para ${POS_PT[c.position_main] || c.position_main} ou troque por carta natural de ${posPt}.`,
      { fit_total: s.fit.total, cta: { type: 'swap_slot', slot_id: s.pos, candidate_ids: [] } }));
    if (def(c) === 'anchor_man' && s.pos !== 'DMF') alerts.push(alert('inactive_playstyle_in_slot', 'yellow', 'playstyle',
      `${c.player_name} é Primeiro Volante fora de VOL (está em ${posPt}).`,
      'O estilo defensivo não ativa fora da posição dele.',
      'Recue para VOL ou troque por carta do estilo da vaga.'));
    if (def(c) === 'destroyer' && !['CB','DMF'].includes(s.pos)) alerts.push(alert('inactive_playstyle_in_slot', 'yellow', 'playstyle',
      `${c.player_name} é Destruidor em ${posPt}, longe da zaga.`,
      'Sai da zona onde o estilo rende e deixa buraco atrás.',
      'Volte com ele para ZC/VOL.'));
    if (s.pos === 'CB' && ['quick_counter','possession_game','overload'].includes(style)) {
      const speed = c.base_attributes?.speed;
      if (speed == null) unverified.push(`${c.card_id}.speed`);
      else if (speed < ruleNum('high_line_slow_cb', 'below_effective_value', 75)) alerts.push(alert('high_line_slow_cb', 'red', 'defensive_line',
        `${c.player_name} (Velocidade ${speed}) em linha alta no estilo atual.`,
        'Bola nas costas vira mano a mano com o goleiro.',
        'Troque por ZC mais rápido ou baixe o bloco com estilo mais contido.',
        { source_status: 'app_criterion' }));
    }
    if (['front_line_pressure','all_action_defender','front_line_poacher'].includes(def(c))) {
      const stamina = c.base_attributes?.stamina;
      if (stamina != null && stamina < ruleNum('stamina_press_mismatch', 'below_effective_value', 70)) alerts.push(alert('stamina_press_mismatch', 'yellow', 'stamina',
        `${c.player_name} pressiona alto com Resistência ${stamina}.`,
        'Cansa no 2º tempo e a pressão desmonta.',
        'Reserve a troca cedo ou alivie a função dele.',
        { source_status: 'app_criterion' }));
    }
    // Gatilho +3: atributo a 1 ponto do piso do tecnico (estimativa comunitaria)
    const floor = opts.proficiency ? floorFor(opts.proficiency, opts.thresholds || []) : null;
    if (floor != null && c.base_attributes) {
      // N7 (.136): carta com build (_withBuild) ja traz o impeto somado
      // nos atributos (withBuild/effectiveAttributes); somar aqui de novo
      // contava 2x. Sem build, o impeto entra uma vez, como antes.
      const booster = {};
      if (!c._withBuild) for (const b of c.booster_effects || []) for (const a of b.attributes || []) booster[a] = (booster[a] || 0) + b.value;
      Object.entries(c.base_attributes)
        .filter(([a, v]) => v + (booster[a] || 0) === floor - 1)
        .slice(0, 2)
        .forEach(([a, v]) => buildOpportunities.push({
          player_id: c.card_id, player_name: c.player_name, stat_id: a, current_base: v + (booster[a] || 0),
          needed_for_plus3: floor, manager_proficiency: opts.proficiency,
          source_status: 'community_estimate' }));
    }
    if (['possession_game','overload'].includes(style) && ['DMF','CMF'].includes(s.pos)
        && Array.isArray(c.factory_skills) && c.factory_skills.length
        && !c.factory_skills.some(k => /one-touch|passe de primeira/i.test(k)))
      tokenRecommendations.push({ token_type: 'select_skill_token', tokens_needed: 100,
        player_id: c.card_id, player_name: c.player_name, skill_id: 'first_time_pass',
        reason: `${c.player_name} titular no meio sem Passe de Primeira no estilo atual.` });
  }

  const attackers = slots.filter(s => ['CF','SS','LWF','RWF'].includes(s.pos));
  if (attackers.length && attackers.every(s => off(s.card))
      && !attackers.some(s => ['goal_poacher','hole_player'].includes(off(s.card))))
    alerts.push(alert('no_depth_runner', 'yellow', 'attack',
      'Ataque sem Artilheiro nem Jogador de Infiltração.',
      'Contra bloco baixo, ninguém ataca o espaço nas costas da zaga.',
      'Escale um corredor de profundidade ou suba um meia de infiltração.'));

  if (style === 'overload') {
    const fbs = [...byPos('LB'), ...byPos('RB')].filter(s => off(s.card) === 'attacking_fullback');
    if (fbs.length >= 2) alerts.push(alert('overload_weak_side_exposed', 'red', 'fluid_formation',
      'Os dois laterais são Laterais Ofensivos na Sobreposição.',
      'Sem bola, os dois lados ficam expostos ao contra-ataque.',
      'Segure um lateral mais defensivo ou reforce o VOL central.'));
  }

  const counter = (opts.rules?.counter_playstyles || []).find(c => c.opponent_style_id === opts.opponentStyleId);
  if (counter) {
    const label = id => opts.rules.team_playstyles?.find(t => t.id === id)?.label_pt || id;
    alerts.push(alert('matchup_tip', 'info', 'opponent_matchup',
      `Adversário usando ${label(counter.opponent_style_id)} contra seu ${label(style)}.`,
      counter.rationale_pt,
      `Plano B recomendado: ${counter.recommended_style_ids.map(label).join(' ou ')}. ${counter.formation_adjustment_pt}`,
      { source_status: counter.source_status || 'community_guide_2026' }));
  }
  if (!opts.proficiency) unverified.push('manager.active_proficiency');
  return {
    schema_version: '1.0.0', data_version: 'efootball27-v6.2.1', active_style_id: style,
    manager: { id: opts.managerId || null, active_proficiency: opts.proficiency || null,
      proficiency_verified: Boolean(opts.proficiency) },
    formation_fit: { current: assignment?.formation || null },
    alerts, build_opportunities: buildOpportunities,
    token_recommendations: tokenRecommendations, unverified_fields: unverified,
  };
}
