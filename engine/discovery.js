// Home por descoberta (mapa eFootBase 22/12): seções derivadas só do índice
// local, sem inventar tendência nem pacote. "Em alta" = maiores overalls do
// catálogo; "Pacotes recentes" = lotes agrupados pela data no slug da fonte
// (anos 25/26), rotulados com a data do índice.
const MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
export const MONTH_PT = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DATE_RE = /-(\d{1,2})-(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)-(25|26)$/;

export function parseSlugDate(slug) {
  const m = DATE_RE.exec(slug || '');
  if (!m) return null;
  return { day: Number(m[1]), month: MONTHS[m[2]], year: 2000 + Number(m[3]) };
}
export function trending(rows, limit = 12) {
  const seen = new Set(), out = [];
  for (const row of [...rows].sort((a, b) => b[4] - a[4])) {
    if (seen.has(row[1])) continue;
    seen.add(row[1]); out.push(row);
    if (out.length >= limit) break;
  }
  return out;
}
export function recentPacks(rows, groups = 3, perGroup = 12) {
  const byDate = new Map();
  for (const row of rows) {
    const d = parseSlugDate(row[5]);
    if (!d) continue;
    const key = `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
    if (!byDate.has(key)) byDate.set(key, { date: d, rows: [] });
    byDate.get(key).rows.push(row);
  }
  return [...byDate.values()]
    .sort((a, b) => (b.date.year - a.date.year) || (b.date.month - a.date.month) || (b.date.day - a.date.day))
    .slice(0, groups)
    .map(g => { const sorted = g.rows.sort((a, b) => b[4] - a[4]);
      return { date: g.date, total: g.rows.length, allRows: sorted, rows: sorted.slice(0, perGroup) }; });
}
export function formatPackDate(d) {
  return `${d.day} de ${MONTH_PT[d.month]} de ${d.year}`;
}
