/*
 * PhotoStore - hands a photograph from the home page to the repair page.
 *
 * A page navigation destroys in-memory objects, so the chosen file is parked in
 * IndexedDB (which can hold the file itself, however big). If IndexedDB is not
 * available (some private-browsing modes) it falls back to sessionStorage.
 * The photo is removed as soon as the repair page has taken it.
 */
(function () {
  'use strict';

  var DB = 'aashray', STORE = 'handoff', KEY = 'photo', SS_KEY = 'aashray-photo';

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      var req = indexedDB.open(DB, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function run(mode, action) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode), req = action(tx.objectStore(STORE));
        tx.oncomplete = function () { db.close(); resolve(req && req.result); };
        tx.onerror = tx.onabort = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function toDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }

  /** Store a File/Blob. Resolves when it is safely stored, rejects otherwise. */
  function save(file) {
    return run('readwrite', function (s) { return s.put(file, KEY); }).catch(function () {
      return toDataUrl(file).then(function (url) {
        sessionStorage.setItem(SS_KEY, JSON.stringify({ url: url, name: file.name || 'photo' }));
      });
    });
  }

  /** Return the parked photo (a Blob/File) or null, and forget it. */
  function take() {
    return run('readonly', function (s) { return s.get(KEY); })
      .then(function (blob) {
        if (blob) return run('readwrite', function (s) { return s.delete(KEY); }).then(function () { return blob; });
        return fromSession();
      })
      .catch(fromSession);
  }

  function fromSession() {
    try {
      var raw = sessionStorage.getItem(SS_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(SS_KEY);
      var data = JSON.parse(raw);
      return fetch(data.url).then(function (r) { return r.blob(); });
    } catch (e) { return null; }
  }

  window.PhotoStore = { save: save, take: take };
})();
