// Esqueleto de migração: lê schema_version e sobe o formato sem apagar histórico.
export function migrate(data) {
  if (!data || typeof data !== 'object') return data;
  if (!data.schema_version) return { ...data, schema_version: '1.0.0' };
  return data;
}
