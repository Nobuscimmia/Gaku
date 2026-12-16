/* Gaku — avvio e flusso “aggiungi opera” */
'use strict';

const App = (() => {
  let adding = false;

  async function addFrom(blob) {
    if (adding) return;
    adding = true;
    try {
      if (!blob) blob = await Capture.pick();
      if (!blob) return;
      if (blob.type && !blob.type.startsWith('image/')) { toast('Il file non è un\'immagine'); return; }
      const canvas = await Editor.open(blob);
      if (canvas) await Form.openNew(canvas);
    } catch (e) {
      toast(e.message || String(e), 4000);
    } finally {
      adding = false;
    }
  }

  function changed(ch) {
    Gallery.refresh(ch);
    Viewer.changed(ch);
  }

  /* trascina una foto nella finestra (PC) */
  function bindDrop() {
    let depth = 0;
    const hint = $('#dropHint');
    const hasFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    window.addEventListener('dragenter', e => { if (!hasFile(e) || Nav.top()) return; depth++; hint.hidden = false; });
    window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) hint.hidden = true; });
    window.addEventListener('dragover', e => { if (hasFile(e)) e.preventDefault(); });
    window.addEventListener('drop', e => {
      if (!hasFile(e)) return;
      e.preventDefault();
      depth = 0; hint.hidden = true;
      if (Nav.top()) return;
      const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/'));
      if (f) addFrom(f); else toast('Trascina un file immagine');
    });
  }

  async function init() {
    $('#btnAdd').onclick = () => addFrom();
    $('#btnAddEmpty').onclick = () => addFrom();
    bindDrop();
    DB.persist();
    await Gallery.refresh();
    // OpenCV è pesante: lo carichiamo in sottofondo quando l'interfaccia è già pronta
    const warm = () => loadCV().catch(() => {});
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2500 }); else setTimeout(warm, 1200);
  }

  document.addEventListener('DOMContentLoaded', init);
  return { changed, addFrom };
})();
