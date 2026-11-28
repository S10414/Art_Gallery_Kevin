// 沒有設定 Supabase 時，作品存在這個瀏覽器的 IndexedDB（只有自己看得到）。
// 新紀錄存 { title, artist, year, medium, desc, mediaType, yaw, size, blob }（blob 是圖片或 .glb）；舊版留下的紀錄是 { ..., img: dataURL }，照樣讀得到。

const DB_NAME = 'gallery3d-v1', STORE = 'works';
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) { reject(e); }
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function tx(mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode), result = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const getRecord = slot => tx('readonly', s => s.get(slot));
export const putRecord = (slot, record) => tx('readwrite', s => { s.put(record, slot); });
export const deleteRecord = slot => tx('readwrite', s => { s.delete(slot); });

export function getAllRecords() {
  return open().then(db => new Promise((resolve, reject) => {
    const out = {}, cur = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    cur.onsuccess = () => { const c = cur.result; if (c) { out[c.key] = c.value; c.continue(); } else resolve(out); };
    cur.onerror = () => reject(cur.error);
  }));
}
