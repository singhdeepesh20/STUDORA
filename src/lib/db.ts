/**
 * IndexedDB layer.
 *  - `kv`: one record per collection (small collections, written as a whole).
 *  - `focus_sessions`: one record per focus/study session, keyed by id, with indexes on
 *    `day` (local yyyy-MM-dd), `taskId` and `start` for date and task queries. Written incrementally.
 *  - `vision_assets` (v3): uploaded Vision images as Blobs, keyed by id. Kept out of the JSON
 *    collections so large binaries never get rewritten with every save.
 */
const DB_NAME = 'studyline';
const KV = 'kv';
export const SESSIONS = 'focus_sessions';
export const ASSETS = 'vision_assets';
const VERSION = 3;

let dbPromise: Promise<IDBDatabase> | null = null;

const localDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      const tx = req.transaction!;
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      if (e.oldVersion < 2) {
        const fs = db.createObjectStore(SESSIONS, { keyPath: 'id' });
        fs.createIndex('day', 'day');
        fs.createIndex('taskId', 'taskId');
        fs.createIndex('start', 'start');
        // Migrate sessions previously stored as one array in the kv store.
        const kv = tx.objectStore(KV);
        const g = kv.get('sessions');
        g.onsuccess = () => {
          const list = Array.isArray(g.result) ? g.result : [];
          for (const s of list) {
            if (s && typeof s.id === 'string' && typeof s.start === 'string') fs.put({ ...s, day: s.day ?? localDay(s.start) });
          }
          kv.delete('sessions');
        };
      }
      if (e.oldVersion < 3 && !db.objectStoreNames.contains(ASSETS)) db.createObjectStore(ASSETS, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Please close other STUDORA tabs to finish updating the database.'));
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function run<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const t = db.transaction(stores, mode);
        const req = fn(t);
        t.oncomplete = () => resolve(req ? (req.result as T) : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error ?? new Error('Transaction aborted'));
      }),
  );
}

export const idb = {
  get: <T>(key: string) => run<T>([KV], 'readonly', (t) => t.objectStore(KV).get(key) as IDBRequest<T>),
  set: (key: string, value: unknown) => run([KV], 'readwrite', (t) => { t.objectStore(KV).put(value, key); }),
  setMany: (entries: [string, unknown][]) =>
    run([KV], 'readwrite', (t) => { const s = t.objectStore(KV); for (const [k, v] of entries) s.put(v, k); }),
  /** Atomically write collection records and session record changes. */
  commit: (entries: [string, unknown][], sessionPuts: object[], sessionDeletes: string[]) =>
    run([KV, SESSIONS], 'readwrite', (t) => {
      const kv = t.objectStore(KV);
      for (const [k, v] of entries) kv.put(v, k);
      const fs = t.objectStore(SESSIONS);
      for (const s of sessionPuts) fs.put(s);
      for (const id of sessionDeletes) fs.delete(id);
    }),
  allSessions: <T>() => run<T[]>([SESSIONS], 'readonly', (t) => t.objectStore(SESSIONS).getAll() as IDBRequest<T[]>),
  /** Sessions whose local day is within [from, to] — uses the `day` index. */
  sessionsBetween: <T>(from: string, to: string) =>
    run<T[]>([SESSIONS], 'readonly', (t) => t.objectStore(SESSIONS).index('day').getAll(IDBKeyRange.bound(from, to)) as IDBRequest<T[]>),
  /** All sessions linked to a task — uses the `taskId` index. */
  sessionsForTask: <T>(taskId: string) =>
    run<T[]>([SESSIONS], 'readonly', (t) => t.objectStore(SESSIONS).index('taskId').getAll(taskId) as IDBRequest<T[]>),
  clear: () => run([KV, SESSIONS], 'readwrite', (t) => { t.objectStore(KV).clear(); t.objectStore(SESSIONS).clear(); }),
  assetGet: <T>(id: string) => run<T>([ASSETS], 'readonly', (t) => t.objectStore(ASSETS).get(id) as IDBRequest<T>),
  assetPut: (rec: object) => run([ASSETS], 'readwrite', (t) => { t.objectStore(ASSETS).put(rec); }),
  assetDelete: (ids: string[]) => run([ASSETS], 'readwrite', (t) => { const s = t.objectStore(ASSETS); for (const id of ids) s.delete(id); }),
  assetAll: <T>() => run<T[]>([ASSETS], 'readonly', (t) => t.objectStore(ASSETS).getAll() as IDBRequest<T[]>),
  assetKeys: () => run<IDBValidKey[]>([ASSETS], 'readonly', (t) => t.objectStore(ASSETS).getAllKeys()),
  assetClear: () => run([ASSETS], 'readwrite', (t) => { t.objectStore(ASSETS).clear(); }),
};

/** Ask the browser not to evict our data under storage pressure. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch { /* ignore */ }
  return false;
}
