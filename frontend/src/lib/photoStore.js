/*
 * photoStore - hands a photograph from the home page to the repair page.
 *
 * The chosen file is parked in IndexedDB (which can hold the file itself,
 * however big), so it also survives a reload of the page. If IndexedDB is not
 * available (some private-browsing modes) it falls back to sessionStorage.
 * The photo is removed as soon as the repair page has taken it.
 */

const DB = 'aashray';
const STORE = 'handoff';
const KEY = 'photo';
const SS_KEY = 'aashray-photo';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run(mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = action(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req && req.result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      })
  );
}

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function fromSession() {
  try {
    const raw = sessionStorage.getItem(SS_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(SS_KEY);
    const data = JSON.parse(raw);
    return fetch(data.url).then((r) => r.blob());
  } catch (e) {
    return null;
  }
}

/** Store a File/Blob. Resolves when it is safely stored, rejects otherwise. */
export function save(file) {
  return run('readwrite', (s) => s.put(file, KEY)).catch(() =>
    toDataUrl(file).then((url) => {
      sessionStorage.setItem(SS_KEY, JSON.stringify({ url, name: file.name || 'photo' }));
    })
  );
}

/** Return the parked photo (a Blob/File) or null, and forget it. */
export function take() {
  return run('readonly', (s) => s.get(KEY))
    .then((blob) => {
      if (blob) return run('readwrite', (s) => s.delete(KEY)).then(() => blob);
      return fromSession();
    })
    .catch(fromSession);
}

export default { save, take };
