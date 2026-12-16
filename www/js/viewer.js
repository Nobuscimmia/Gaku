/* Gaku — visualizzatore a schermo intero: zoom (rotellina, pizzico, doppio tocco), trascinamento, swipe */
'use strict';

const Viewer = (() => {
  let ids = [], idx = 0, cur = null;
  let url = null, certMode = false;
  let nat = { w: 1, h: 1 }, base = { w: 1, h: 1 };
  let z = 1, tx = 0, ty = 0;
  const ptrs = new Map();
  let g = null;              // gesto in corso
  let lastTap = 0, tapTimer = null;
  let infoOpen = false;
  let loadToken = 0;

  const stage = () => $('#vwStage');
  const img = () => $('#vwImg');

  try { infoOpen = localStorage.getItem('gaku.info') === '1' || window.innerWidth >= 980; } catch (_) { infoOpen = window.innerWidth >= 980; }

  /* ---------- geometria ---------- */
  function fitBase() {
    const r = stage().getBoundingClientRect();
    const k = Math.min(r.width / nat.w, r.height / nat.h);
    base = { w: nat.w * k, h: nat.h * k };
    const el = img();
    el.style.width = base.w + 'px';
    el.style.height = base.h + 'px';
    el.style.maxWidth = 'none'; el.style.maxHeight = 'none';
  }
  const maxZ = () => Math.min(10, Math.max(3, (nat.w / base.w) * 1.5));

  function clampT() {
    const r = stage().getBoundingClientRect();
    const W = base.w * z, H = base.h * z;
    tx = W <= r.width ? (r.width - W) / 2 : Math.min(0, Math.max(r.width - W, tx));
    ty = H <= r.height ? (r.height - H) / 2 : Math.min(0, Math.max(r.height - H, ty));
  }
  function apply(anim) {
    const el = img();
    el.style.transition = anim ? 'transform .22s ease' : 'none';
    el.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
  }
  function reset(anim) { z = 1; clampT(); apply(anim); }

  function zoomAt(nz, cx, cy, anim) {
    nz = Math.max(1, Math.min(maxZ(), nz));
    const px = (cx - tx) / z, py = (cy - ty) / z;
    z = nz; tx = cx - px * z; ty = cy - py * z;
    clampT(); apply(anim);
  }

  /* ---------- caricamento ---------- */
  async function load() {
    const token = ++loadToken;
    const id = ids[idx];
    cur = await DB.get(id);
    if (token !== loadToken) return;
    if (!cur) return;
    certMode = false;
    $('#vwCount').textContent = `${idx + 1} / ${ids.length}`;
    $('#vwPrev').disabled = idx <= 0;
    $('#vwNext').disabled = idx >= ids.length - 1;
    renderInfo();
    await showBlob(await DB.image(id, 'thumb'), token, true);
    await showBlob(await DB.image(id, 'full'), token);
  }

  async function showBlob(blob, token, isThumb) {
    if (!blob || token !== loadToken) return;
    const u = URL.createObjectURL(blob);
    const el = img();
    await new Promise(res => {
      const t = new Image();
      t.onload = () => {
        if (token !== loadToken) { URL.revokeObjectURL(u); return res(); }
        // la miniatura definisce subito le proporzioni; la foto piena le rifinisce
        if (isThumb || !cur.w) nat = { w: t.naturalWidth, h: t.naturalHeight };
        else nat = { w: cur.w, h: cur.h };
        const keepZoom = !isThumb && z > 1.01;
        el.src = u;
        if (url) URL.revokeObjectURL(url);
        url = u;
        if (!keepZoom) { fitBase(); reset(false); }
        res();
      };
      t.onerror = () => { URL.revokeObjectURL(u); res(); };
      t.src = u;
    });
  }

  async function showCert(on) {
    const token = ++loadToken;
    certMode = on;
    if (on) {
      $('#vwCount').textContent = 'Certificato';
      await showBlob(await DB.image(cur.id, 'cert'), token);
    } else {
      $('#vwCount').textContent = `${idx + 1} / ${ids.length}`;
      await showBlob(await DB.image(cur.id, 'full'), token);
    }
    renderInfo();
  }

  /* ---------- pannello dettagli ---------- */
  function renderInfo() {
    const w = cur;
    if (!w) return;
    const rows = [];
    const add = (k, v) => { if (v !== '' && v != null && v !== false) rows.push(`<dt>${k}</dt><dd>${v}</dd>`); };
    if (w.tipo === 'lito_limitata' && (w.tiraturaNum || w.tiraturaTot)) add('Tiratura', esc(`${w.tiraturaNum || '?'} / ${w.tiraturaTot || '?'}`));
    add('Tecnica', esc(w.tecnica));
    if (w.larghezza || w.altezza) add('Dimensioni', `${fmtNum(w.larghezza) || '?'} × ${fmtNum(w.altezza) || '?'} cm`);
    add('Firmata', w.firmata ? 'Sì' : 'No');
    if (w.dedica) add('Dedica', w.dedicaTesto ? '“' + esc(w.dedicaTesto) + '”' : 'Sì');
    add('Provenienza', esc(w.provenienza));
    add('Acquisto', esc(fmtDate(w.dataAcquisto)));
    add('Prezzo pagato', fmtEuro(w.prezzo));
    add('Valore stimato', fmtEuro(w.valore));
    add('Note', esc(w.note));
    if (w.hasCert && w.certificato) {
      add('Certificato', certMode
        ? '<button class="btn ghost sm" id="vwBackArt">Torna all\'opera</button>'
        : '<button class="btn ghost sm" id="vwCert">Vedi certificato</button>');
    } else if (w.certificato) add('Certificato', 'Sì');

    $('#vwPanel').innerHTML = `
      <span class="tag badge-inline ${w.tipo}">${esc(TIPI[w.tipo] ? TIPI[w.tipo].label : '')}</span>
      <h2>${esc(w.titolo || 'Senza titolo')}</h2>
      <div class="by">${esc([w.artista, w.anno].filter(Boolean).join(', ') || 'Artista sconosciuto')}</div>
      <dl>${rows.join('')}</dl>`;
    const c = $('#vwCert'), b = $('#vwBackArt');
    if (c) c.onclick = () => showCert(true);
    if (b) b.onclick = () => showCert(false);
    setInfo(infoOpen);
  }

  function setInfo(on) {
    infoOpen = on;
    $('#vwPanel').classList.toggle('open', on);
    const v = $('#viewer');
    const changedLayout = v.classList.contains('viewer-info-open') !== on;
    v.classList.toggle('viewer-info-open', on);
    if (changedLayout && !v.hidden) requestAnimationFrame(onResize);
    try { localStorage.setItem('gaku.info', on ? '1' : '0'); } catch (_) {}
  }

  /* ---------- navigazione ---------- */
  function go(d) {
    const n = idx + d;
    if (n < 0 || n >= ids.length) { reset(true); return; }
    idx = n;
    z = 1;
    load();
  }

  function toggleChrome() { $('#viewer').classList.toggle('chrome-off'); }

  /* ---------- gesti ---------- */
  function local(e) {
    const r = stage().getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (e.button > 0) return;
    stage().setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, local(e));
    if (ptrs.size === 1) {
      const p = local(e);
      g = { type: 'pan', sx: p.x, sy: p.y, tx0: tx, ty0: ty, t0: Date.now(), moved: false };
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      g = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), z0: z,
        mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, tx0: tx, ty0: ty, moved: true };
    }
  }

  function onMove(e) {
    if (!ptrs.has(e.pointerId) || !g) return;
    ptrs.set(e.pointerId, local(e));
    if (g.type === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const nz = Math.max(1, Math.min(maxZ(), g.z0 * d / g.d0));
      const px = (g.mx - g.tx0) / g.z0, py = (g.my - g.ty0) / g.z0;
      z = nz; tx = mx - px * z; ty = my - py * z;
      clampT(); apply(false);
    } else if (g.type === 'pan') {
      const p = local(e);
      const dx = p.x - g.sx, dy = p.y - g.sy;
      if (Math.hypot(dx, dy) > 8) g.moved = true;
      if (z > 1.01) { tx = g.tx0 + dx; ty = g.ty0 + dy; clampT(); apply(false); }
      else if (g.moved && Math.abs(dx) > Math.abs(dy)) {
        // anteprima dello swipe
        const el = img();
        el.style.transition = 'none';
        el.style.transform = `translate(${tx + dx}px, ${ty}px) scale(${z})`;
      }
    }
  }

  function onUp(e) {
    if (!ptrs.has(e.pointerId)) return;
    const p = local(e);
    ptrs.delete(e.pointerId);
    if (!g) return;
    if (g.type === 'pinch') {
      if (ptrs.size === 1) { // continua come trascinamento col dito rimasto
        const [q] = [...ptrs.values()];
        g = { type: 'pan', sx: q.x, sy: q.y, tx0: tx, ty0: ty, t0: Date.now(), moved: true };
      } else g = null;
      if (z < 1.03) reset(true);
      return;
    }
    const dx = p.x - g.sx, dy = p.y - g.sy;
    const wasMoved = g.moved, dt = Date.now() - g.t0;
    g = null;
    if (z <= 1.01 && wasMoved) {
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.2 && !certMode) go(dx < 0 ? 1 : -1);
      else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.5) Nav.back(); // trascina giù per chiudere
      else reset(true);
      return;
    }
    if (!wasMoved && dt < 350) tap(p);
  }

  function tap(p) {
    const now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapTimer);
      lastTap = 0;
      if (z > 1.05) reset(true); else zoomAt(2.5, p.x, p.y, true);
      return;
    }
    lastTap = now;
    tapTimer = setTimeout(toggleChrome, 300);
  }

  function onWheel(e) {
    e.preventDefault();
    const p = local(e);
    zoomAt(z * Math.exp(-e.deltaY * 0.0015), p.x, p.y, false);
  }

  function onKey(e) {
    if ($('#viewer').hidden || Nav.top() !== 'viewer') return;
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') Nav.back();
    else if (e.key === 'i') setInfo(!infoOpen);
    else if (e.key === '+' || e.key === '=') { const r = stage().getBoundingClientRect(); zoomAt(z * 1.4, r.width / 2, r.height / 2, true); }
    else if (e.key === '-') { const r = stage().getBoundingClientRect(); zoomAt(z / 1.4, r.width / 2, r.height / 2, true); }
    else if (e.key === '0') reset(true);
  }

  function onResize() {
    if ($('#viewer').hidden) return;
    fitBase(); reset(false);
  }

  function close() {
    $('#viewer').hidden = true;
    $('#viewer').classList.remove('chrome-off');
    loadToken++;
    if (url) URL.revokeObjectURL(url);
    url = null; cur = null;
    img().removeAttribute('src');
  }

  /* ---------- API ---------- */
  function open(list, index) {
    ids = list.slice();
    idx = Math.max(0, Math.min(index, ids.length - 1));
    z = 1;
    img().removeAttribute('src');
    $('#viewer').hidden = false;
    Nav.open('viewer', close);
    load();
  }

  /** dati cambiati (salvataggio/eliminazione) mentre il visualizzatore è aperto */
  async function changed(ch) {
    if ($('#viewer').hidden) return;
    if (ch.deleted) {
      const i = ids.indexOf(ch.deleted);
      if (i < 0) return;
      ids.splice(i, 1);
      if (!ids.length) { Nav.back(); return; }
      idx = Math.min(i, ids.length - 1);
      load();
    } else if (ch.saved && ids[idx] === ch.saved) {
      load();
    }
  }

  function bind() {
    const st = stage();
    st.addEventListener('pointerdown', onDown);
    st.addEventListener('pointermove', onMove);
    st.addEventListener('pointerup', onUp);
    st.addEventListener('pointercancel', onUp);
    st.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    $('#vwClose').onclick = () => Nav.back();
    $('#vwPrev').onclick = () => go(-1);
    $('#vwNext').onclick = () => go(1);
    $('#vwInfo').onclick = () => setInfo(!infoOpen);
    $('#vwEdit').onclick = () => { if (cur) Form.openEdit(cur.id); };
  }

  document.addEventListener('DOMContentLoaded', bind);
  return { open, changed };
})();
