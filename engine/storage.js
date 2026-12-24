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
  });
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
  async importAll(obj) {
    const allowed = /^(photo:|build:|check:|gameovr:|squad:added$|squad:removed$|lineup:v1$|settings:v1$|favorites:v1$|formations:v1$|skills:v1$|coach-memory:v1$|print-memory:v1$)/;
    for (const [k, v] of Object.entries(obj || {})) {
      if (!allowed.test(k)) continue;
      if (JSON.stringify(v)?.length > 2_000_000) continue;
      await storage.put(k, v);
    }
  }
};
