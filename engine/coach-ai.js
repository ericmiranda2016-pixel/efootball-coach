// Coach-ai: transforma o diagnostico deterministico em instrucao acionavel.
// Contexto tecnico em coach-ai/ (fontes conferidas). Motor calcula e
// prioriza; IA opcional so explica este objeto, nunca inventa numero.
// Formato: prioridade unica, "Se X -> faca Y", aplicar em 1 toque quando
// executavel, memoria de resultado rebaixa o que falhou.
const SEV = { red: 100, yellow: 60, info: 20 };
// Titulo especifico por alerta: "Depois:" nunca repete o mesmo rotulo.
const TITLES = {
  out_of_position_drop: 'Jogador fora de posição',
  high_line_slow_cb: 'Zaga lenta em linha alta',
  double_destroyer: 'Dois Destruidores na zaga',
  inactive_playstyle_in_slot: 'Estilo individual não ativa',
  stamina_press_mismatch: 'Pressão sem resistência',
  no_depth_runner: 'Sem corredor de profundidade',
  overload_weak_side_exposed: 'Lado fraco exposto na Sobreposição',
  matchup_tip: 'Dica contra o adversário',
};
const cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function recordOutcome(memory = {}, id, result) {
  const next = { ...memory, [id]: { worked: 0, failed: 0, ...(memory[id] || {}) } };
  if (result === 'worked') next[id].worked += 1;
  else if (result === 'failed') next[id].failed += 1;
  return next;
}
const memoryAdj = (memory, id) => {
  const m = memory?.[id]; if (!m) return 0;
  return cap((m.worked || 0) * 5 - (m.failed || 0) * 15, -45, 15);
};

export function prioritize(diag = {}, opts = {}) {
  const items = [];
  // Agrupa alertas do mesmo tipo (ex.: 2 fora de posicao) num item so:
  // sem "Depois:" repetido. Dentro do grupo, o elo mais fraco (menor
  // encaixe) lidera o gatilho e puxa o score — prioridade e ele.
  const groups = new Map();
  for (const a of diag.alerts || []) {
    const key = a.id + '|' + a.adjustment;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  }
  for (const group of groups.values()) {
    const sorted = [...group].sort((x, y) => (x.fit_total ?? 100) - (y.fit_total ?? 100));
    const a = sorted[0];
    const weakest = Math.min(...group.map(x => x.fit_total ?? 100));
    items.push({
      id: a.id,
      score: (SEV[a.severity] ?? 40) + (weakest < 100 ? (100 - weakest) : 0) + memoryAdj(opts.memory, a.id),
      title: TITLES[a.id] || (a.severity === 'red' ? 'Corrigir agora' : a.severity === 'info' ? 'Dica' : 'Atenção'),
      // Gatilho ja e frase completa do diagnostico; prefixo "Se"
      // deixava condicional pendurado na tela (.144).
      trigger: sorted.map(x => x.trigger.replace(/\.$/, '')).join('; e ') + '.',
      why: a.consequence, then: a.adjustment, action: null,
      source_status: a.source_status || 'app_criterion',
    });
  }
  if (opts.bestFormation && opts.currentFormation && opts.bestFormation !== opts.currentFormation
      && (opts.bestScore ?? 0) > (opts.score ?? 0)) items.push({
    id: 'apply_best_formation',
    score: 55 + (opts.bestScore - opts.score) * 5 + memoryAdj(opts.memory, 'apply_best_formation'),
    title: 'Formação melhor para este elenco',
    trigger: `A formação atual ${opts.currentFormation} encaixa ${opts.score}/100.`,
    why: `A ${opts.bestFormation} encaixa ${opts.bestScore}/100 com as mesmas cartas.`,
    then: `Aplique a ${opts.bestFormation} e confira o diagnóstico de novo.`,
    action: { type: 'apply_formation', label: `Aplicar ${opts.bestFormation}`, params: { formation: opts.bestFormation } },
    source_status: 'app_criterion',
  });
  const opp = (diag.build_opportunities || [])[0];
  if (opp) items.push({
    id: 'plus3_one_away', score: 40 + memoryAdj(opts.memory, 'plus3_one_away'),
    title: 'A 1 ponto do bônus máximo do técnico',
    trigger: `A ficha de ${opp.player_name} está a 1 ponto do bônus do técnico.`,
    why: `Atributo em ${opp.current_base} pode destravar o +3 do técnico em ${opp.needed_for_plus3} (estimativa comunitária).`,
    then: 'Abra a ficha dele e ajuste a categoria que sobe esse atributo.',
    action: null, source_status: 'community_estimate',
  });
  const tok = (diag.token_recommendations || [])[0];
  if (tok) items.push({
    id: 'teach_skill', score: 30 + memoryAdj(opts.memory, 'teach_skill'),
    title: 'Habilidade para ensinar',
    trigger: 'Há um Token de Habilidade Selecionado para gastar.',
    why: tok.reason, then: 'Ensine essa habilidade primeiro (custa 100 tokens).',
    action: null, source_status: 'app_criterion',
  });
  return items.sort((a, b) => b.score - a.score).map((x, i) => ({ ...x, rank: i + 1 }));
}
