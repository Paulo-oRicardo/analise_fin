// Armazenamento local (IndexedDB). Tudo fica só no aparelho.
const DB_NAME = 'financas-app';
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains('tx')) db.createObjectStore('tx', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
  return dbp;
}

const wrap = (rq) => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
async function store(name, mode = 'readonly') {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}
async function done(tx) {
  return new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
}

export const getAllTx = async () => wrap((await store('tx')).getAll());
export async function putTx(list) {
  if (!list.length) return;
  const db = await open();
  const tx = db.transaction('tx', 'readwrite');
  list.forEach((t) => tx.objectStore('tx').put(stripDerived(t)));
  await done(tx);
}
export async function delTx(ids) {
  if (!ids.length) return;
  const db = await open();
  const tx = db.transaction('tx', 'readwrite');
  ids.forEach((id) => tx.objectStore('tx').delete(id));
  await done(tx);
}
export async function clearAll() {
  const db = await open();
  const tx = db.transaction(['tx', 'kv'], 'readwrite');
  tx.objectStore('tx').clear();
  tx.objectStore('kv').clear();
  await done(tx);
}
export async function kvGet(k, def = null) {
  const v = await wrap((await store('kv')).get(k));
  return v === undefined ? def : v;
}
export async function kvSet(k, v) {
  const db = await open();
  const tx = db.transaction('kv', 'readwrite');
  tx.objectStore('kv').put(v, k);
  await done(tx);
}

// campos calculados não são gravados
const stripDerived = (t) => { const { cat, tipo, ...rest } = t; return rest; };

export async function exportAll() {
  const db = await open();
  const kv = {};
  const keys = await wrap(db.transaction('kv').objectStore('kv').getAllKeys());
  for (const k of keys) kv[k] = await kvGet(k);
  return { app: 'financas', versao: 1, exportadoEm: new Date().toISOString(), tx: await getAllTx(), kv };
}
export async function importAll(obj) {
  if (!obj || obj.app !== 'financas') throw new Error('Arquivo de backup inválido');
  await clearAll();
  await putTx(obj.tx || []);
  for (const [k, v] of Object.entries(obj.kv || {})) await kvSet(k, v);
}
