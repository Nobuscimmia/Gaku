/* Gaku — scheda dell'opera (nuova / modifica) */
'use strict';

const Form = (() => {
  const THUMB = 600;
  let work = null;       // scheda in modifica
  let isNew = true;
  let full = null;       // canvas o Blob dell'immagine principale (null = invariata)
  let fullChanged = false;
  let fullBlobCache = null;
  let cert = undefined;  // canvas nuovo | null = da cancellare | undefined = invariato
  let hadCert = false;
  let imgUrl = null, certUrl = null;

  const F = () => $('#fm');

  function setTipo(v) {
    $$('#fmTipo button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    work.tipo = v;
    $$('[data-only]', F()).forEach(el => { el.hidden = el.dataset.only !== v; });
    // una litografia firmata è firmata per definizione
    if (v === 'lito_firmata' && isNew) F().firmata.checked = true;
  }

  function syncConditional() {
    $$('[data-if]', $('#form')).forEach(el => { el.hidden = !F()[el.dataset.if].checked; });
  }

  function showImage(blobOrCanvas) {
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    imgUrl = null;
    const img = $('#fmImg');
    if (blobOrCanvas instanceof HTMLCanvasElement) img.src = blobOrCanvas.toDataURL('image/jpeg', 0.8);
    else if (blobOrCanvas) { imgUrl = URL.createObjectURL(blobOrCanvas); img.src = imgUrl; }
  }

  function showCert(src) {
    if (certUrl) URL.revokeObjectURL(certUrl);
    certUrl = null;
    const box = $('#fmCertThumb');
    if (!src) { box.innerHTML = '<span>Nessuna foto</span>'; $('#fmCertDel').hidden = true; $('#fmCertAdd').textContent = 'Fotografa il certificato'; return; }
    let url;
    if (src instanceof HTMLCanvasElement) url = downscale(src, 300).toDataURL('image/jpeg', 0.8);
    else url = certUrl = URL.createObjectURL(src);
    box.innerHTML = `<img src="${url}" alt="">`;
    $('#fmCertDel').hidden = false;
    $('#fmCertAdd').textContent = 'Sostituisci';
  }

  async function fillArtists() {
    const list = await DB.all();
    const names = [...new Set(list.map(w => (w.artista || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
    $('#dlArtisti').innerHTML = names.map(n => `<option value="${esc(n)}">`).join('');
  }

  function fill(w) {
    const f = F();
    for (const k of ['titolo', 'artista', 'anno', 'tecnica', 'dedicaTesto', 'provenienza', 'dataAcquisto', 'note', 'tiraturaNum', 'tiraturaTot'])
      f[k].value = w[k] != null ? w[k] : '';
    for (const k of ['larghezza', 'altezza', 'prezzo', 'valore'])
      f[k].value = w[k] != null ? String(w[k]).replace('.', ',') : '';
    for (const k of ['firmata', 'dedica', 'certificato']) f[k].checked = !!w[k];
  }

  function collect() {
    const f = F();
    const w = { ...work };
    for (const k of ['titolo', 'artista', 'anno', 'tecnica', 'dedicaTesto', 'provenienza', 'dataAcquisto', 'note'])
      w[k] = f[k].value.trim();
    for (const k of ['larghezza', 'altezza', 'prezzo', 'valore']) w[k] = num(f[k].value);
    for (const k of ['firmata', 'dedica', 'certificato']) w[k] = f[k].checked;
    if (w.tipo === 'lito_limitata') {
      w.tiraturaNum = f.tiraturaNum.value.trim();
      w.tiraturaTot = f.tiraturaTot.value.trim();
    } else { w.tiraturaNum = ''; w.tiraturaTot = ''; }
    if (!w.dedica) w.dedicaTesto = '';
    w.updatedAt = Date.now();
    return w;
  }

  async function currentFullSource() {
    if (full) return full;
    if (!fullBlobCache) fullBlobCache = await DB.image(work.id, 'full');
    return fullBlobCache;
  }

  /* ---------- azioni immagine ---------- */
  async function recrop() {
    const src = await currentFullSource();
    if (!src) return;
    const img = src instanceof Blob ? await blobToImage(src) : src;
    const c = await Editor.open(img, { detect: false });
    if (c) { full = c; fullChanged = true; showImage(c); }
  }

  async function replace() {
    try {
      const blob = await Capture.pick();
      if (!blob) return;
      const c = await Editor.open(blob);
      if (c) { full = c; fullChanged = true; showImage(c); }
    } catch (e) { toast(e.message, 3500); }
  }

  async function certAdd() {
    try {
      const blob = await Capture.pick();
      if (!blob) return;
      const c = await Editor.open(blob);
      if (c) { cert = c; showCert(c); }
    } catch (e) { toast(e.message, 3500); }
  }

  function certDel() { cert = null; showCert(null); }

  /* ---------- salvataggio ---------- */
  async function save() {
    const w = collect();
    const images = {};
    try {
      busy(true, 'Salvo…');
      await nextFrame();
      if (fullChanged && full) {
        images.full = await canvasToBlob(full, 'image/jpeg', 0.92);
        images.thumb = await canvasToBlob(downscale(full, THUMB), 'image/jpeg', 0.85);
        w.w = full.width; w.h = full.height;
      }
      if (!w.certificato) cert = hadCert ? null : undefined;
      if (cert instanceof HTMLCanvasElement) {
        images.cert = await canvasToBlob(cert, 'image/jpeg', 0.9);
        images.certthumb = await canvasToBlob(downscale(cert, 300), 'image/jpeg', 0.82);
      } else if (cert === null) { images.cert = null; images.certthumb = null; }
      w.hasCert = cert === undefined ? hadCert : !!(cert instanceof HTMLCanvasElement);
      await DB.save(w, images);
      busy(false);
      await Nav.back();
      toast(isNew ? 'Opera aggiunta' : 'Modifiche salvate');
      App.changed({ saved: w.id, images: Object.keys(images) });
    } catch (e) {
      busy(false);
      toast('Salvataggio non riuscito: ' + e.message, 4500);
    }
  }

  async function del() {
    const ok = await confirmDialog(`Eliminare “${work.titolo || 'Senza titolo'}”? L'operazione non si può annullare.`);
    if (!ok) return;
    await DB.remove(work.id);
    await Nav.back();
    toast('Opera eliminata');
    App.changed({ deleted: work.id });
  }

  function close() {
    $('#form').hidden = true;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    if (certUrl) URL.revokeObjectURL(certUrl);
    imgUrl = certUrl = null;
    full = null; fullBlobCache = null; cert = undefined;
  }

  function show() {
    $('#form').hidden = false;
    $('#form .fm-body').scrollTop = 0;
    Nav.open('form', close);
  }

  /** Nuova opera da un'immagine già ritagliata. */
  async function openNew(canvas) {
    isNew = true;
    work = { id: uid(), tipo: 'disegno', createdAt: Date.now() };
    full = canvas; fullChanged = true; cert = undefined; hadCert = false;
    F().reset();
    fill({});
    setTipo('disegno');
    syncConditional();
    showImage(canvas);
    showCert(null);
    $('#fmTitle').textContent = 'Nuova opera';
    $('#fmDelete').hidden = true;
    fillArtists();
    show();
  }

  async function openEdit(id) {
    const w = await DB.get(id);
    if (!w) return;
    isNew = false;
    work = { ...w };
    full = null; fullChanged = false; fullBlobCache = null; cert = undefined; hadCert = !!w.hasCert;
    F().reset();
    fill(w);
    setTipo(w.tipo || 'disegno');
    syncConditional();
    showImage(await DB.image(id, 'full'));
    showCert(hadCert ? await DB.image(id, 'certthumb') : null);
    $('#fmTitle').textContent = 'Modifica opera';
    $('#fmDelete').hidden = false;
    fillArtists();
    show();
  }

  function bind() {
    $('#fmTipo').onclick = e => { const b = e.target.closest('button'); if (b) setTipo(b.dataset.v); };
    F().addEventListener('change', e => { if (['dedica', 'certificato'].includes(e.target.name)) syncConditional(); });
    $('#fmCancel').onclick = () => Nav.back();
    $('#fmSave').onclick = save;
    $('#fmRecrop').onclick = recrop;
    $('#fmReplace').onclick = replace;
    $('#fmCertAdd').onclick = certAdd;
    $('#fmCertDel').onclick = certDel;
    $('#fmDelete').onclick = del;
    // Invio nei campi = niente submit accidentale; Ctrl+S salva su PC
    document.addEventListener('keydown', e => {
      if (!$('#form').hidden && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    });
  }

  document.addEventListener('DOMContentLoaded', bind);
  return { openNew, openEdit };
})();
