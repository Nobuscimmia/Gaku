/* Gaku — acquisizione foto: fotocamera/galleria su Android (Capacitor Camera), file su PC */
'use strict';

const Capture = (() => {
  let cam = null;
  function camPlugin() {
    if (!IS_NATIVE) return null;
    if (!cam) cam = window.Capacitor.registerPlugin('Camera');
    return cam;
  }

  function askSource() {
    return new Promise(res => {
      const w = $('#sheet');
      w.hidden = false;
      const done = v => { w.hidden = true; w.onclick = null; res(v); };
      w.onclick = e => {
        const b = e.target.closest('[data-src]');
        if (b) done(b.dataset.src || null);
        else if (e.target === w) done(null);
      };
    });
  }

  function pickFile() {
    return new Promise(res => {
      const inp = $('#fileIn');
      inp.value = '';
      const finish = f => { inp.onchange = inp.oncancel = null; res(f); };
      inp.onchange = () => finish(inp.files && inp.files[0] ? inp.files[0] : null);
      inp.oncancel = () => finish(null);
      inp.click();
    });
  }

  async function fromWebPath(webPath) {
    const r = await fetch(webPath);
    if (!r.ok) throw new Error('Foto non leggibile');
    return r.blob();
  }

  /** Restituisce un Blob immagine oppure null se l'utente annulla. */
  async function pick() {
    const Cam = camPlugin();
    if (!Cam) return pickFile();
    const src = await askSource();
    if (!src) return null;
    try {
      if (src === 'camera') {
        const r = await Cam.takePhoto({ quality: 95, correctOrientation: true, editable: 'no' });
        return r && r.webPath ? fromWebPath(r.webPath) : null;
      }
      const r = await Cam.chooseFromGallery({ mediaType: 0, allowMultipleSelection: false, quality: 95 });
      const item = r && r.results && r.results[0];
      return item && item.webPath ? fromWebPath(item.webPath) : null;
    } catch (e) {
      // l'annullamento dell'utente arriva come errore: lo trattiamo come null
      const m = String((e && e.message) || e).toLowerCase();
      if (/cancel|annull|no image|dismiss/.test(m)) return null;
      throw e;
    }
  }

  return { pick };
})();
