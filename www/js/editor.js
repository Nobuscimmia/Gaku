/* Gaku — editor di ritaglio: rilevamento automatico + angoli trascinabili + raddrizzamento */
'use strict';

const Editor = (() => {
  const WORK_MAX = 3200;   // lato massimo della foto su cui si lavora
  const VIEW_MAX = 1600;   // lato massimo dell'anteprima a schermo
  const OUT_MAX = 3000;    // lato massimo dell'immagine salvata

  let work = null;         // canvas di lavoro (risoluzione piena)
  let corners = null;      // [tl,tr,br,bl] in coordinate di `work`
  let autoCorners = null;  // risultato del rilevamento
  let view = { s: 1, ox: 0, oy: 0 };
  let drag = null;
  let resolver = null, result = null;

  const stage = () => $('#edStage');
  const cnv = () => $('#edCanvas');
  const svg = () => $('#edSvg');

  function msg(text, warn) {
    const m = $('#edMsg');
    m.textContent = text || '';
    m.classList.toggle('warn', !!warn);
  }

  function fullCorners() {
    const w = work.width, h = work.height;
    return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  }

  async function detect() {
    const cv = await loadCV();
    const small = toCanvas(work, 1000);
    const k = work.width / small.width;
    const id = small.getContext('2d').getImageData(0, 0, small.width, small.height);
    const r = GakuScanner.detect(cv, id);
    return { auto: r.auto, corners: r.corners.map(p => ({ x: p.x * k, y: p.y * k })) };
  }

  /* ---------- disegno ---------- */
  function layout() {
    const st = stage().getBoundingClientRect();
    const pad = 22;
    const s = Math.min((st.width - pad * 2) / work.width, (st.height - pad * 2) / work.height);
    const w = work.width * s, h = work.height * s;
    view = { s, ox: (st.width - w) / 2, oy: (st.height - h) / 2 };
    const c = cnv();
    Object.assign(c.style, { left: view.ox + 'px', top: view.oy + 'px', width: w + 'px', height: h + 'px' });
    draw();
  }

  function paintCanvas() {
    const disp = toCanvas(work, VIEW_MAX);
    const c = cnv();
    c.width = disp.width; c.height = disp.height;
    c.getContext('2d').drawImage(disp, 0, 0);
  }

  const toScreen = p => ({ x: view.ox + p.x * view.s, y: view.oy + p.y * view.s });
  const toImage = (x, y) => ({ x: (x - view.ox) / view.s, y: (y - view.oy) / view.s });

  function mids() {
    return [0, 1, 2, 3].map(i => {
      const a = corners[i], b = corners[(i + 1) % 4];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    });
  }

  function draw() {
    const st = stage().getBoundingClientRect();
    const sp = corners.map(toScreen);
    const poly = sp.map(p => `${p.x},${p.y}`).join(' ');
    const shade = `M0,0H${st.width}V${st.height}H0Z M${sp.map(p => `${p.x},${p.y}`).join(' L')}Z`;
    const on = drag && drag.type === 'c' ? drag.i : -1;
    let h = `<path class="shade" d="${shade}"/><polygon class="quad" points="${poly}"/>`;
    mids().map(toScreen).forEach(p => { h += `<rect class="mid" x="${p.x - 9}" y="${p.y - 4}" width="18" height="8" rx="4"/>`; });
    sp.forEach((p, i) => { h += `<circle class="h${i === on ? ' on' : ''}" cx="${p.x}" cy="${p.y}" r="13"/>`; });
    svg().innerHTML = h;
  }

  function drawLoupe(p) {
    const L = $('#edLoupe');
    const size = 150, zoom = Math.max(2.5 * view.s, 0.6);
    const g = L.getContext('2d');
    const src = size / zoom;
    g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
    g.imageSmoothingQuality = 'high';
    g.drawImage(work, p.x - src / 2, p.y - src / 2, src, src, 0, 0, size, size);
    g.strokeStyle = 'rgba(226,194,127,.95)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(size / 2, 0); g.lineTo(size / 2, size); g.moveTo(0, size / 2); g.lineTo(size, size / 2); g.stroke();
    const sp = toScreen(p);
    const st = stage().getBoundingClientRect();
    L.style.left = (sp.x < st.width / 2 ? st.width - size - 6 : 6) + 'px';
    L.hidden = false;
  }

  /* ---------- trascinamento ---------- */
  function clamp(p) {
    return { x: Math.max(0, Math.min(work.width, p.x)), y: Math.max(0, Math.min(work.height, p.y)) };
  }

  function onDown(e) {
    const r = stage().getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const hit = e.pointerType === 'touch' ? 40 : 24;
    let best = null, bd = Infinity;
    corners.map(toScreen).forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { type: 'c', i }; } });
    mids().map(toScreen).forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd - 4) { bd = d; best = { type: 'm', i }; } });
    if (!best || bd > hit) return;
    e.preventDefault();
    stage().setPointerCapture(e.pointerId);
    const p0 = toImage(x, y);
    drag = { ...best, id: e.pointerId, start: p0, orig: corners.map(c => ({ ...c })) };
    // offset dito/angolo così l'angolo non “salta” sotto il dito
    if (best.type === 'c') drag.off = { x: corners[best.i].x - p0.x, y: corners[best.i].y - p0.y };
    draw();
    drawLoupe(best.type === 'c' ? corners[best.i] : mids()[best.i]);
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const r = stage().getBoundingClientRect();
    const p = toImage(e.clientX - r.left, e.clientY - r.top);
    if (drag.type === 'c') {
      corners[drag.i] = clamp({ x: p.x + drag.off.x, y: p.y + drag.off.y });
      drawLoupe(corners[drag.i]);
    } else {
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      const a = drag.i, b = (drag.i + 1) % 4;
      corners[a] = clamp({ x: drag.orig[a].x + dx, y: drag.orig[a].y + dy });
      corners[b] = clamp({ x: drag.orig[b].x + dx, y: drag.orig[b].y + dy });
      drawLoupe(mids()[drag.i]);
    }
    draw();
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    $('#edLoupe').hidden = true;
    draw();
  }

  /* ---------- azioni ---------- */
  function rotate() {
    const H = work.height;
    work = rotateCanvas(work, true);
    const rot = p => ({ x: H - p.y, y: p.x });
    corners = GakuScanner.orderPoints(corners.map(rot));
    if (autoCorners) autoCorners = GakuScanner.orderPoints(autoCorners.map(rot));
    paintCanvas();
    layout();
  }

  async function runAuto() {
    try {
      busy(true, 'Cerco i bordi…');
      await nextFrame();
      const r = await detect();
      if (!work) return; // editor chiuso nel frattempo
      autoCorners = r.corners;
      corners = r.corners.map(p => ({ ...p }));
      msg(r.auto ? 'Bordi trovati. Trascina gli angoli per correggere.' : 'Bordi non trovati: trascina gli angoli sul foglio.', !r.auto);
    } catch (e) {
      msg('Rilevamento non disponibile: ' + e.message, true);
    } finally {
      busy(false);
      if (work) draw();
    }
  }

  async function done() {
    try {
      busy(true, 'Raddrizzo l\'immagine…');
      await nextFrame();
      const cv = await loadCV();
      const id = work.getContext('2d').getImageData(0, 0, work.width, work.height);
      const out = GakuScanner.warp(cv, id, corners, OUT_MAX);
      const c = document.createElement('canvas');
      c.width = out.width; c.height = out.height;
      c.getContext('2d').putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
      result = c;
      busy(false);
      Nav.back();
    } catch (e) {
      busy(false);
      toast('Errore nel ritaglio: ' + e.message, 4000);
    }
  }

  function close() {
    $('#editor').hidden = true;
    window.removeEventListener('resize', layout);
    const r = resolver, out = result;
    resolver = null; result = null; work = null;
    svg().innerHTML = '';
    if (r) r(out);
  }

  function bind() {
    const st = stage();
    st.addEventListener('pointerdown', onDown);
    st.addEventListener('pointermove', onMove);
    st.addEventListener('pointerup', onUp);
    st.addEventListener('pointercancel', onUp);
    $('#edCancel').onclick = () => Nav.back();
    $('#edDone').onclick = done;
    $('#edRotate').onclick = rotate;
    $('#edAuto').onclick = runAuto;
    $('#edFull').onclick = () => { corners = fullCorners(); msg('Tutta la foto selezionata.'); draw(); };
  }

  /**
   * Apre l'editor sulla foto.
   * @param {Blob|HTMLCanvasElement} source
   * @param {{detect?:boolean}} opt  detect=false parte con tutta l'immagine (es. per ri-ritagliare)
   * @returns {Promise<HTMLCanvasElement|null>}
   */
  async function open(source, opt = {}) {
    busy(true, 'Carico la foto…');
    try {
      const img = source instanceof Blob ? await blobToImage(source) : source;
      work = toCanvas(img, WORK_MAX);
    } catch (e) {
      busy(false);
      toast(e.message, 3500);
      return null;
    }
    corners = fullCorners();
    autoCorners = null;
    result = null;
    $('#editor').hidden = false;
    paintCanvas();
    layout();
    window.addEventListener('resize', layout);
    const p = new Promise(res => { resolver = res; });
    Nav.open('editor', close);
    busy(false);
    if (opt.detect !== false) await runAuto();
    else msg('Trascina gli angoli per ritagliare.');
    return p;
  }

  document.addEventListener('DOMContentLoaded', bind);
  return { open };
})();
