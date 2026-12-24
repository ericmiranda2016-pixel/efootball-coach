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
// E7 (.127): falha ao salvar avisa — nunca some em silêncio. Antes, um
// put recusado (armazenamento cheio) virava rejeição sem dono ou era
// engolido por catch {} do chamador: a tela dizia "salva ✓" e o dado
// sumia ao recarregar. O gancho mora na causa (toda escrita passa aqui);
// o erro continua sendo lançado para quem chamou não afirmar sucesso.
let writeErrorHandler = null;
export function setStorageErrorHandler(fn) { writeErrorHandler = typeof fn === 'function' ? fn : null; }
export function storageErrorMessage(err) {
  if (err?.name === 'QuotaExceededError')
    return 'Armazenamento cheio neste aparelho — não salvou. Exporte um backup (Elenco), libere espaço e tente de novo.';
  return 'Não salvou neste aparelho. Exporte um backup (Elenco) e tente de novo.';
}
function notifyWriteError(err) {
  try { writeErrorHandler?.(storageErrorMessage(err)); } catch { /* aviso nunca quebra a escrita */ }
  throw err;
}
export const storage = {
  get: (key) => tx('readonly', s => s.get(key)),
  put: (key, value) => tx('readwrite', s => s.put(value, key)).catch(notifyWriteError),
  remove: (key) => tx('readwrite', s => s.delete(key)).catch(notifyWriteError),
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
    await tx('readwrite', s => { for (const [k, v] of plan.entries) s.put(v, k); }).catch(notifyWriteError);
    return { imported: plan.entries.length, skipped: plan.skipped, entries: plan.entries };
  }
};
