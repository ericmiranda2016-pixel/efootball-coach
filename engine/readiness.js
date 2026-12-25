// .156 Pacote 4: Prontidão do Elenco (7 pilares). Módulo de LEITURA puro:
// não altera fórmula existente; cada pilar nasce de sinal que o coach/
// diagnóstico/elenco já produzem, com origem exibível. Pilar sem dado =
// null ("a confirmar"), fora da média — nunca número inventado.
//
// Origem de cada pilar:
// - Formação: média do encaixe (fitScore.total 0-95) nas 11 vagas,
//   vaga vazia conta 0. Fonte: engine/coach.js fitScore.
// - Cartas: qualidade média dos titulares (fit.quality/35), mesma conta
//   de compatibility().quality. Fonte: coach.js.
// - Upagem: % de titulares com build real salva no app (hasBuild, regra
//   .151 build vazia não conta). Fonte: builds do IndexedDB.
// - Estilo Individual: % de titulares com estilo ofensivo+defensivo
//   confirmado na base (fit.styleKnown). Fonte: coach.js/coachAlerts.
// - Técnico: proficiência no estilo atual ÷ melhor proficiência do
//   próprio técnico. Fonte: engine/managers.js. Sem técnico/prof. = null.
// - Estilo do Técnico: 100 − 15 por alerta tático ligado ao estilo do
//   time no diagnóstico (linha alta, sobreposição, ataque, stamina).
//   Critério do app declarado; sem diagnóstico = null.
// - Posições: posição média dos titulares (fit.position/60), mesma
//   conta de compatibility().position. Fonte: coach.js.
const clamp100 = v => Math.max(0, Math.min(100, Math.round(v)));

export function readinessTone(value) {
  if (value == null || !Number.isFinite(value)) return { key: 'muted', label: 'A confirmar', color: 'var(--text-muted)' };
  if (value < 50) return { key: 'bad', label: 'Crítico', color: 'var(--bad)' };
  if (value < 80) return { key: 'accent', label: 'Ajuste pendente', color: 'var(--accent)' };
  return { key: 'good', label: 'Time otimizado', color: 'var(--good)' };
}

export function computeReadiness({ slots = [], manager = null, styleAlerts = null, pending = false } = {}) {
  // .157: ficha de titular ainda carregando (fragmento local) muda estilo/
  // atributo da carta quando pousa — publicar número antes disso gera dois
  // scores pro mesmo elenco (70% -> 74% visto no publicado .156). Enquanto
  // pending, nenhum pilar publica valor: tudo "a confirmar", score null, e
  // o número entra uma vez só, sobre a base completa.
  if (pending) {
    const labels = ['Formação', 'Cartas', 'Upagem', 'Estilo Individual', 'Técnico', 'Estilo do Técnico', 'Posições'];
    const ids = ['formacao', 'cartas', 'upagem', 'estilo-individual', 'tecnico', 'estilo-tecnico', 'posicoes'];
    return { score: null, tone: readinessTone(null), knownCount: 0, weakest: null, formula: null,
      pillars: ids.map((id, i) => ({ id, label: labels[i], value: null,
        origin: 'Carregando as fichas dos titulares — sem número parcial.' })) };
  }
  const filled = slots.filter(s => s && s.card && s.fit);
  const n = filled.length, totalSlots = Math.max(slots.length, 11);
  const avg = fn => filled.reduce((a, s) => a + fn(s), 0) / n;
  const pillars = [
    { id: 'formacao', label: 'Formação',
      value: n ? clamp100(filled.reduce((a, s) => a + s.fit.total, 0) / totalSlots / 95 * 100) : null,
      origin: n ? `Encaixe médio nas ${totalSlots} vagas (${n} preenchidas; vaga vazia conta 0), nota do coach por vaga.` : 'Sem titulares escalados.' },
    { id: 'cartas', label: 'Cartas',
      value: n ? clamp100(avg(s => s.fit.quality) / 35 * 100) : null,
      origin: n ? 'Qualidade média dos titulares na função (mesma conta da compatibilidade do coach).' : 'Sem titulares escalados.' },
    { id: 'upagem', label: 'Upagem',
      value: n ? clamp100(filled.filter(s => s.hasBuild).length / n * 100) : null,
      origin: n ? `${filled.filter(s => s.hasBuild).length} de ${n} titulares com build salva no app (build vazia não conta).` : 'Sem titulares escalados.' },
    { id: 'estilo-individual', label: 'Estilo Individual',
      value: n ? clamp100(filled.filter(s => s.fit.styleKnown).length / n * 100) : null,
      origin: n ? `${filled.filter(s => s.fit.styleKnown).length} de ${n} titulares com estilo individual confirmado na base.` : 'Sem titulares escalados.' },
    { id: 'tecnico', label: 'Técnico',
      value: manager && Number.isFinite(manager.proficiency) && manager.bestProficiency > 0
        ? clamp100(manager.proficiency / manager.bestProficiency * 100) : null,
      origin: manager && Number.isFinite(manager.proficiency)
        ? `Proficiência ${manager.proficiency} em ${manager.styleName || 'estilo atual'}; melhor dele é ${manager.bestProficiency}.`
        : 'Técnico/proficiência a confirmar.' },
    { id: 'estilo-tecnico', label: 'Estilo do Técnico',
      value: styleAlerts == null ? null : clamp100(100 - 15 * styleAlerts),
      origin: styleAlerts == null ? 'Sem diagnóstico do estilo atual.'
        : styleAlerts === 0 ? 'Nenhum alerta tático ligado ao estilo do time no diagnóstico.'
        : `${styleAlerts} alerta(s) tático(s) ligado(s) ao estilo do time (−15 cada, critério do app).` },
    { id: 'posicoes', label: 'Posições',
      value: n ? clamp100(avg(s => s.fit.position) / 60 * 100) : null,
      origin: n ? 'Posição média dos titulares: natural vale cheio, adaptado parcial (nota do coach).' : 'Sem titulares escalados.' },
  ];
  const known = pillars.filter(p => p.value != null);
  const score = known.length ? clamp100(known.reduce((a, p) => a + p.value, 0) / known.length) : null;
  const weakest = known.length ? [...known].sort((a, b) => a.value - b.value)[0] : null;
  return { score, tone: readinessTone(score), pillars, knownCount: known.length, weakest,
    formula: known.length ? `(${known.map(p => p.value).join('+')}) ÷ ${known.length} = ${score}%` : null };
}
