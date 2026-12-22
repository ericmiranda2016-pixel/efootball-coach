import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARD_TYPES = ['standard','trending','highlight','epic','big_time','show_time','ballon_dor'];
export function validateCard(card) {
  const errors = [];
  if (!/_[0-9]{2}$/.test(card.card_id || '')) errors.push(`card_id sem sufixo _NN: ${card.card_id}`);
  if (!CARD_TYPES.includes(card.card_type)) errors.push(`card_type inválido: ${card.card_type}`);
  if (!Array.isArray(card.unverified_fields)) errors.push(`unverified_fields ausente: ${card.card_id}`);
  if (!card.external_refs || typeof card.external_refs !== 'object') errors.push(`external_refs ausente: ${card.card_id}`);
  for (const f of card.unverified_fields || []) if (f !== 'base_attributes_partial' && !(f in card)) errors.push(`unverified_fields cita campo inexistente ${f} em ${card.card_id}`);
  return errors;
}
export function validateAll(base = root) {
  const errors = [];
  const read = (p) => JSON.parse(readFileSync(join(base, p), 'utf8'));
  const index = read('data/index.json');
  if (!index.schema_version) errors.push('data/index.json sem schema_version');
  for (const p of index.meta) { const m = read('data/' + p); if (!m.schema_version) errors.push(`${p} sem schema_version`); }
  const styles = read('data/meta/team_styles.json').team_styles.map(s => s.id);
  for (const id of ['possession','quick_counter','long_ball_counter','out_wide','long_ball','overload'])
    if (!styles.includes(id)) errors.push(`estilo de time faltando: ${id}`);
  const th = read('data/meta/manager_thresholds.json');
  if (th.max_bonus !== 3) errors.push('manager_thresholds max_bonus deve ser 3');
  if (index.catalog) errors.push(...validateCatalog(read('data/' + index.catalog)));
  for (const p of index.boxes) {
    const box = read('data/' + p);
    if (!box.schema_version) errors.push(`${p} sem schema_version`);
    for (const card of box.cards) errors.push(...validateCard(card), ...validateAttributes(card), ...validateArtRef(card));
  }
  return errors;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = validateAll();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('Dados válidos ✓');
}
// Pacote 1: atributo só entra com fonte; fonte pública exige URL e data.
export function validateAttributes(card) {
  const errors = [];
  if (card.base_attributes) {
    for (const [k, v] of Object.entries(card.base_attributes))
      if (!Number.isInteger(v) || v < 1 || v > 110) errors.push(`atributo inválido ${k}=${v} em ${card.card_id}`);
    const hasSource = (card.sources || []).some(s => s.checked_at && (s.url || s.name || s.type === 'print_usuario'));
    if (!hasSource) errors.push(`base_attributes sem fonte em ${card.card_id}`);
  }
  for (const s of card.sources || [])
    if (s.type === 'fonte_publica' && !s.url) errors.push(`fonte_publica sem URL em ${card.card_id}`);
  return errors;
}
// Arte automática: ID externo só entra verificado; formato numérico longo.
export function validateArtRef(card) {
  const errors = [];
  const id = card.external_refs?.efhub_id;
  if (id != null && !/^[0-9]{10,}$/.test(String(id))) errors.push(`efhub_id inválido em ${card.card_id}: ${id}`);
  if (id != null && (card.unverified_fields || []).includes('external_refs'))
    errors.push(`external_refs verificado mas ainda marcado a confirmar em ${card.card_id}`);
  return errors;
}

// Catálogo pesquisável: índice local gerado da LABO, sem imagem commitada.
export function validateCatalog(cat) {
  const errors = [];
  const TYPES = ['standard','trending','highlight','epic','big_time','show_time','featured','legendary'];
  if (!cat.schema_version) errors.push('catalog_index sem schema_version');
  if (!Array.isArray(cat.cards) || !cat.cards.length) errors.push('catalog_index sem cartas');
  if (cat.count !== cat.cards?.length) errors.push('catalog_index count não bate com cards');
  const seen = new Set();
  for (const row of cat.cards || []) {
    const [id, name, pos, type, ovr, slug] = row;
    if (!/^[0-9]{4,}$/.test(String(id))) errors.push(`catálogo: id inválido ${id}`);
    if (seen.has(id)) errors.push(`catálogo: id duplicado ${id}`);
    seen.add(id);
    if (!name || !pos) errors.push(`catálogo: nome/posição vazios em ${id}`);
    if (!TYPES.includes(type)) errors.push(`catálogo: tipo inválido ${type} em ${id}`);
    if (!Number.isInteger(ovr) || ovr < 40 || ovr > 120) errors.push(`catálogo: overall inválido ${ovr} em ${id}`);
    if (slug != null && !/^[a-z0-9-]+$/.test(slug)) errors.push(`catálogo: slug inválido ${slug}`);
  }
  return errors;
}
