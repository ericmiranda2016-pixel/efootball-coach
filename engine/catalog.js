// Catálogo pesquisável de cartas (índice local enxuto, ver docs/catalogo.md).
// Linha do índice: [id, name, position, card_type, overall_max_labo, labo_slug]
export const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function searchCatalog(rows, query, { type = 'all', limit = 24, offset = 0 } = {}) {
  const q = norm(query);
  const terms = q.split(/\s+/).filter(Boolean);
  const hits = [];
  for (const row of rows) {
    if (type !== 'all' && row[3] !== type) continue;
    if (terms.length) {
      const name = norm(row[1]);
      const slug = norm((row[5] || '').replace(/-/g, ' '));
      // Nome manda; slug só refina a versão (ex.: "messi barcelona"),
      // senão "messi" traria o elenco inteiro do pack Leo Messi Edition.
      const byName = terms.every(t => name.includes(t));
      const byVersion = name.includes(terms[0]) && terms.slice(1).every(t => slug.includes(t) || name.includes(t));
      if (!byName && !byVersion) continue;
    }
    hits.push(row);
  }
  // Maiores overalls primeiro sempre (o índice nem sempre vem ordenado);
  // busca por nome exato sobe primeiro.
  hits.sort((a, b) => b[4] - a[4]);
  if (q) hits.sort((a, b) => {
    const ea = norm(a[1]) === q ? 0 : norm(a[1]).startsWith(q) ? 1 : 2;
    const eb = norm(b[1]) === q ? 0 : norm(b[1]).startsWith(q) ? 1 : 2;
    return ea - eb || b[4] - a[4];
  });
  return { total: hits.length, page: hits.slice(offset, offset + limit) };
}

// Converte a linha do índice numa carta no mesmo formato do detalhe.
// Sem atributos/orçamento confirmados na fonte do índice: ficha bloqueada
// com aviso honesto, nunca número inventado.
export function rowToCard(row) {
  const [id, name, position, cardType, overall, slug] = row;
  return {
    card_id: 'cat_' + id,
    catalog_id: id,
    player_name: name,
    card_type: cardType,
    position_main: position,
    club_or_nation: null,
    box_origin: slug ? slug.replace(/-/g, ' ') : null,
    release_date: null,
    overall_base: null,
    overall_max_confirmed: overall,
    overall_note: 'Overall máximo publicado pela eFootball LABO (com técnico de referência); pode variar com outro técnico/ficha.',
    max_level: null,
    progression_points_total: null,
    offensive_style_id: null,
    defensive_style_id: null,
    fixed_booster: null,
    second_booster_slot: null,
    special_skills: [],
    factory_skills: null,
    base_attributes: null,
    height_cm: null,
    strong_foot: null,
    external_refs: { efhub_id: id, art_source: 'boooost' },
    sources: [{
      type: 'fonte_publica', name: 'eFootball LABO (índice de cartas)',
      url: slug ? `https://ef-labo.com/efootball/${slug}/` : 'https://ef-labo.com/',
      checked_at: '2026-12-22',
      note: 'Nome, posição, tipo, overall máximo e ID da arte. Atributos/orçamento ainda não conferidos nesta carta.'
    }],
    unverified_fields: ['base_attributes', 'progression_points_total', 'max_level', 'club_or_nation'],
    revision: 1
  };
}

// Elenco do usuário: lista de linhas do índice guardada no aparelho.
export const addToSquad = (list, row) =>
  list.some(r => r[0] === row[0]) ? list : [...list, row];
export const removeFromSquad = (list, id) => list.filter(r => r[0] !== id);
export const inSquad = (list, id) => list.some(r => r[0] === id);
