// Adaptador de armazenamento pessoal: IndexedDB hoje, API amanhã sem reescrever a UI.
const DB = 'efootball-coach', STORE = 'personal';
function open() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('transação abortada'));
  });
}
// E1 (.113): backup e entrada externa — validar formato por chave antes de gravar.
// Foto legitima nasce no canvas: data:image/(jpeg|png|webp|gif);base64,... SVG fora (script).
const PHOTO_OK = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;
const isObj = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
export function validBackupEntry(k, v) {
  if (typeof k !== 'string' || JSON.stringify(v)?.length > 2_000_000) return false;
  if (k.startsWith('photo:')) return typeof v === 'string' && PHOTO_OK.test(v);
  if (/^(build:|check:|gameovr:)/.test(k)) return isObj(v);
  if (/^(squad:added|squad:removed|favorites:v1|formations:v1|print-memory:v1)$/.test(k)) return Array.isArray(v);
  if (/^(lineup:v1|settings:v1|skills:v1|coach-memory:v1)$/.test(k)) return isObj(v);
  return false;
}
export function planImport(obj) {
  if (!isObj(obj)) throw new Error('Arquivo inválido — nada foi importado.');
  const entries = [], skippedKeys = [];
  for (const [k, v] of Object.entries(obj)) {
    if (validBackupEntry(k, v)) entries.push([k, v]); else skippedKeys.push(k);
  }
  if (!entries.length) throw new Error('Arquivo inválido — nenhuma chave reconhecida, nada foi importado.');
  return { entries, skipped: skippedKeys.length, skippedKeys };
}
export const storage = {
  get: (key) => tx('readonly', s => s.get(key)),
  put: (key, value) => tx('readwrite', s => s.put(value, key)),
  remove: (key) => tx('readwrite', s => s.delete(key)),
  async exportAll() {
    const db = await open();
    return new Promise((res, rej) => {
      const out = {}; const cur = db.transaction(STORE).objectStore(STORE).openCursor();
      cur.onsuccess = () => { const c = cur.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
      cur.onerror = () => rej(cur.error);
    });
  },
  // E4 (.114): tudo-ou-nada — valida tudo antes, grava numa transação só.
  // Arquivo sem nenhuma chave válida = erro e nada grava; recusadas são contadas.
  async importAll(obj) {
    const plan = planImport(obj);
    await tx('readwrite', s => { for (const [k, v] of plan.entries) s.put(v, k); });
    return { imported: plan.entries.length, skipped: plan.skipped, entries: plan.entries };
  }
};
