// .169 Fatia B2 do patch externo: barras de compatibilidade da ficha.
// Sem dado = value null = "a confirmar" na tela, nunca zero fingindo
// medida. Cada barra declara a origem do numero. Escape completo:
// label/texto/origem/id (data-meter) e aria-label.
const pct = (v, max) => (Number.isFinite(v) && max > 0 ? Math.round(Math.max(0, Math.min(v / max, 1)) * 100) : null);
const TIER = { fit: 'forte', sub: 'parcial', none: 'sem cor' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function compatMeters({ fit = null, tier = null, spent = null, total = null } = {}) {
  const t = TIER[tier];
  const pos = pct(fit?.position, 60), fun = pct(fit?.quality, 35), use = pct(spent, total);
  return [
    { id: 'posicao', label: 'Posição', value: pos, text: pos == null ? null : pos + '%',
      note: t ? 'Aptidão LABO: ' + t : null, origin: 'Critério do app (posição ÷ 60)' },
    { id: 'funcao', label: 'Função', value: fun, text: fun == null ? null : fun + '%', origin: 'Critério do app (atributos da função)' },
    { id: 'upagem', label: 'Pontos usados', value: use, text: use == null ? null : `${spent}/${total}`, origin: 'Sua build no app' },
    { id: 'estilo', label: 'Estilo x time', value: null, text: null, origin: 'Sem tabela com fonte no app' },
  ];
}
export function meterHTML(m) {
  const head = `<span class="meter-label">${esc(m.label)}</span><b class="meter-value">${m.value == null ? 'a confirmar' : esc(m.text)}</b>`;
  const foot = `<small class="meter-origin">${esc(m.note ? m.note + ' · ' : '')}${esc(m.origin)}</small>`;
  if (m.value == null) return `<div class="meter is-unknown" data-meter="${esc(m.id)}">${head}<span class="meter-track" aria-hidden="true"></span>${foot}</div>`;
  const v = Math.max(0, Math.min(100, Number(m.value) || 0));
  return `<div class="meter" data-meter="${esc(m.id)}">${head}<span class="meter-track" role="meter" aria-label="${esc(m.label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}"><i style="transform:scaleX(${v / 100})"></i></span>${foot}</div>`;
}
