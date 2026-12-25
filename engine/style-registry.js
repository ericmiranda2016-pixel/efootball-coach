// Registro de estilos. A chave é o texto que está no dado; o dado nunca é reescrito.
// status: cruzado = mesma carta nas duas fontes do repo (piloto x LABO)
//         igual = o dado já bate com data/meta/individual_styles.json
//         a_confirmar = falta print da tela do jogo
const S = (id, label, status) => ({ id, label, status });
export const STYLES = {
  // ofensivos
  'Básico': S('basic', 'Básico', 'igual'),
  'Artilheiro': S('goal_poacher', 'Artilheiro', 'cruzado'),
  'Infiltração': S('hole_player', 'Jogador de Infiltração', 'cruzado'),
  'Atacante Recuado': S('deep_lying_forward', 'Atacante Recuado', 'cruzado'),
  'Armador': S('orchestrator', 'Orquestrador', 'cruzado'),
  'Construtor': S('build_up', 'Defensor Criativo', 'cruzado'),
  'Lateral Ofensivo': S('attacking_fullback', 'Lateral Ofensivo', 'igual'),
  'Criador de Jogadas': S('creative_playmaker', 'Armador Criativo', 'a_confirmar'),
  'Atacante de Área': S('fox_in_the_box', 'Homem de Área', 'a_confirmar'),
  'Ponta Artilheiro': S('prolific_winger', 'Ponta Prolífico', 'a_confirmar'),
  'Cruzador': S('cross_specialist', 'Especialista em Cruzamento', 'a_confirmar'),
  'Pivô': S('target_man', 'Pivô', 'a_confirmar'),
  'Camisa 10': S('classic_no10', 'Camisa 10', 'a_confirmar'),
  'Recebedor Interno': S('inside_receiver', 'Recebedor Interno', 'a_confirmar'),
  'Ultrapassagem': S('overlap', 'Ultrapassagem', 'a_confirmar'),
  'Lateral Defensivo': S('defensive_fullback', 'Lateral Defensivo', 'a_confirmar'),
  'Lateral Invertido': S('inverted_fullback', 'Lateral Invertido', 'a_confirmar'),
  'Corrida Isca': S('decoy_run', 'Corrida Isca', 'a_confirmar'),
  // defensivos (ou dos dois lados)
  'Bloqueador de Linha': S('pass_disruptor', 'Interceptador de Passe', 'cruzado'),
  'Trabalhador': S('all_action_defender', 'Defensor Participativo', 'cruzado'),
  'Primeiro Defensor': S('front_line_pressure', 'Pressão na Linha de Frente', 'cruzado'),
  'Cobertura Sombra': S('front_line_poacher', 'Ladrão no Ataque', 'cruzado'),
  'Saída de Bola': S('attack_outlet', 'Saída Ofensiva', 'cruzado'),
  'Defensor Recuado': S('deep_defender', 'Defensor Recuado', 'cruzado'),
  'Goleiro Defensivo': S('defensive_gk', 'Goleiro Defensivo', 'cruzado'),
  // "Pressão": o motor .166 já a tratava como front_line_pressure; mantido e marcado.
  'Pressão': S('front_line_pressure', 'Pressão', 'a_confirmar'),
  'Box-to-Box': S('box_to_box', 'Meia Versátil', 'a_confirmar'),
  'Primeiro Volante': S('anchor_man', 'Primeiro Volante', 'a_confirmar'),
  'Cobertura': S('covering_role', 'Cobertura', 'a_confirmar'),
  'Goleiro Ofensivo': S('attacking_gk', 'Goleiro Ofensivo', 'a_confirmar'),
  'Goleiro Líbero': S('sweeper_gk', 'Goleiro Líbero', 'a_confirmar'),
  'Goleiro Construtor': S('build_up_gk', 'Goleiro Construtor', 'a_confirmar'),
  'Controlador de Linha': S('line_controller', 'Controlador de Linha', 'a_confirmar'),
  'Pressão Reversa': S('press_back', 'Pressão Reversa', 'a_confirmar'),
  'Marcador Duro': S('tough_marker', 'Marcador Duro', 'a_confirmar'),
};
const BY_ID = Object.fromEntries(Object.values(STYLES).map(s => [s.id, s]));
export const resolveStyle = v => (v ? STYLES[v] || BY_ID[v] || null : null);
export function styleView(raw) {
  const s = resolveStyle(raw);
  if (!s) return { label: raw || 'a confirmar', raw: raw ?? null, status: 'a_confirmar' };
  // sem confirmação, mostra o texto do dado em vez de afirmar o nome do jogo
  return { label: s.status === 'a_confirmar' ? raw : s.label, raw, status: s.status };
}
