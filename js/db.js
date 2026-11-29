// IndexedDB persistence with versioned migrations. Every multi-record change runs in ONE
// transaction, so an interrupted operation (app closed, crash) leaves either all or nothing.

const DB_NAME = 'forme';
export const DB_VERSION = 1;

// Each migration receives (db, tx) and must be idempotent.
const MIGRATIONS = {
  1: (db) => {
    const mk = (name, opts, indexes = []) => {
      if (db.objectStoreNames.contains(name)) return;
      const s = db.createObjectStore(name, opts);
      for (const [n, k] of indexes) s.createIndex(n, k);
    };
    mk('meta', { keyPath: 'key' });
    mk('workouts', { keyPath: 'id' }, [['date', 'date']]);
    mk('weights', { keyPath: 'date' });
    mk('daily', { keyPath: 'date' });
    mk('foodEntries', { keyPath: 'id' }, [['date', 'date']]);
    mk('foods', { keyPath: 'id' });
    mk('recipes', { keyPath: 'id' });
    mk('measurements', { keyPath: 'id' });
    mk('changes', { keyPath: 'id' });
  },
};

let dbp = null;

export function openDB() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) { reject(new Error('indexeddb_unavailable')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      for (let v = ev.oldVersion + 1; v <= DB_VERSION; v++) MIGRATIONS[v]?.(db, req.transaction);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); location.reload(); };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('db_blocked'));
  });
  return dbp;
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('aborted'));
  });
}

export async function getAll(store) {
  const db = await openDB();
  const tx = db.transaction(store, 'readonly');
  const req = tx.objectStore(store).getAll();
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Atomic batch across stores.
 * ops: [{ store, put: obj } | { store, del: key } | { store, clear: true }]
 */
export async function batch(ops) {
  const db = await openDB();
  const stores = [...new Set(ops.map((o) => o.store))];
  const tx = db.transaction(stores, 'readwrite');
  for (const o of ops) {
    const s = tx.objectStore(o.store);
    if (o.clear) s.clear();
    else if (o.del !== undefined) s.delete(o.del);
    else s.put(o.put);
  }
  return done(tx);
}

export const put = (store, obj) => batch([{ store, put: obj }]);
export const del = (store, key) => batch([{ store, del: key }]);

export async function loadAll(stores) {
  const out = {};
  for (const s of stores) out[s] = await getAll(s);
  return out;
}

/** Replace the whole database content in one transaction (restore). */
export async function replaceAll(data, stores) {
  const ops = [];
  for (const s of stores) {
    ops.push({ store: s, clear: true });
    for (const r of data[s] || []) ops.push({ store: s, put: r });
  }
  return batch(ops);
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* ignore */ }
  return false;
}
