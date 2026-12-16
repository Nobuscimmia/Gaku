/* Gaku — archivio locale (IndexedDB)
   works:  schede
   images: Blob, chiave "<id>:<full|thumb|cert|certthumb>"
   tombs:  opere eliminate {id, deletedAt} — servono alla sincronizzazione */
'use strict';

const DB = (() => {
  const NAME = 'gaku', VER = 2;
  const KINDS = ['full', 'thumb', 'cert', 'certthumb'];
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('works')) d.createObjectStore('works', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('images')) d.createObjectStore('images');
        if (!d.objectStoreNames.contains('tombs')) d.createObjectStore('tombs', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }

  async function tx(stores, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(stores, mode);
      let out;
      Promise.resolve(fn(t)).then(v => { out = v; });
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Transazione annullata'));
    });
  }

  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  function blobToB64(b) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(',')[1] || '');
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(b);
    });
  }
  function b64ToBlob(s, type = 'image/jpeg') {
    const bin = atob(s);
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type });
  }

  const api = {
    KINDS,
    async all() {
      return tx(['works'], 'readonly', t => req(t.objectStore('works').getAll()));
    },
    async get(id) {
      return tx(['works'], 'readonly', t => req(t.objectStore('works').get(id)));
    },
    async image(id, kind) {
      return tx(['images'], 'readonly', t => req(t.objectStore('images').get(id + ':' + kind)));
    },
    /**
     * Salva la scheda e (opzionale) le immagini in un'unica transazione.
     * images: { full, thumb, cert, certthumb } — Blob per salvare, null per cancellare, undefined per lasciare.
     */
    async save(work, images = {}) {
      return tx(['works', 'images', 'tombs'], 'readwrite', t => {
        t.objectStore('works').put(work);
        t.objectStore('tombs').delete(work.id);
        const st = t.objectStore('images');
        for (const [k, v] of Object.entries(images)) {
          if (v === undefined) continue;
          if (v === null) st.delete(work.id + ':' + k);
          else st.put(v, work.id + ':' + k);
        }
      });
    },
    async remove(id, deletedAt = Date.now()) {
      return tx(['works', 'images', 'tombs'], 'readwrite', t => {
        t.objectStore('works').delete(id);
        t.objectStore('tombs').put({ id, deletedAt });
        const st = t.objectStore('images');
        for (const k of KINDS) st.delete(id + ':' + k);
      });
    },
    async persist() {
      try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (_) {}
    },

    /* ---------- sincronizzazione ---------- */
    /** { id: {u: updatedAt} | {d: deletedAt} } */
    async manifest() {
      const [works, tombs] = await tx(['works', 'tombs'], 'readonly', t =>
        Promise.all([req(t.objectStore('works').getAll()), req(t.objectStore('tombs').getAll())]));
      const m = {};
      for (const tb of tombs) m[tb.id] = { d: tb.deletedAt || 0 };
      for (const w of works) m[w.id] = { u: w.updatedAt || w.createdAt || 0 };
      return m;
    },
    /** scheda + immagini in base64, pronta da spedire */
    async exportWork(id) {
      const w = await api.get(id);
      if (!w) return null;
      const images = {};
      for (const k of KINDS) {
        const b = await api.image(id, k);
        images[k] = b ? await blobToB64(b) : null;
      }
      return { work: w, images };
    },
    /** salva una scheda ricevuta (sostituisce del tutto quella locale) */
    async importWork(p) {
      if (!p || !p.work || !p.work.id) throw new Error('Dati non validi');
      const images = {};
      for (const k of KINDS) {
        const s = p.images && p.images[k];
        images[k] = s ? b64ToBlob(s) : null;
      }
      await api.save(p.work, images);
    }
  };
  return api;
})();
