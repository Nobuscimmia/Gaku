/* Gaku — utilità comuni */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const TIPI = {
  disegno: { label: 'Disegno', short: 'Disegno' },
  lito_firmata: { label: 'Litografia firmata', short: 'Lito firmata' },
  lito_limitata: { label: 'Litografia a edizione limitata', short: 'Ed. limitata' }
};

const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function num(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) ? n : null;
}

const fmtEuro = n => n == null ? '' : n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 });
const fmtNum = n => n == null ? '' : n.toLocaleString('it-IT', { maximumFractionDigits: 1 });
function fmtDate(s) {
  if (!s) return '';
  const d = new Date(s + 'T00:00:00');
  return isNaN(d) ? s : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
}

/* ---------- toast / dialog / busy ---------- */
let toastT;
function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), ms);
}

function confirmDialog(text, yesLabel = 'Elimina') {
  return new Promise(res => {
    const w = $('#dialog');
    $('#dlgText').textContent = text;
    $('#dlgYes').textContent = yesLabel;
    w.hidden = false;
    const done = v => { w.hidden = true; $('#dlgYes').onclick = $('#dlgNo').onclick = w.onclick = null; res(v); };
    $('#dlgYes').onclick = () => done(true);
    $('#dlgNo').onclick = () => done(false);
    w.onclick = e => { if (e.target === w) done(false); };
  });
}

function busy(on, text) {
  $('#busy').hidden = !on;
  if (text) $('#busyText').textContent = text;
}

const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

/* ---------- immagini ---------- */
function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Immagine non leggibile'));
    img.src = src;
  });
}

async function blobToImage(blob) {
  const url = URL.createObjectURL(blob);
  try { return await loadImage(url); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

/** Disegna la sorgente in un canvas con lato massimo `max` (l'orientamento EXIF è già applicato dal browser). */
function toCanvas(src, max) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const k = max ? Math.min(1, max / Math.max(sw, sh)) : 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * k));
  c.height = Math.max(1, Math.round(sh * k));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function canvasToBlob(c, type = 'image/jpeg', q = 0.92) {
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Conversione immagine fallita')), type, q));
}

function rotateCanvas(c, clockwise = true) {
  const r = document.createElement('canvas');
  r.width = c.height; r.height = c.width;
  const g = r.getContext('2d');
  g.translate(r.width / 2, r.height / 2);
  g.rotate((clockwise ? 1 : -1) * Math.PI / 2);
  g.drawImage(c, -c.width / 2, -c.height / 2);
  return r;
}

/** Ridimensionamento a passi (miniature più nitide). */
function downscale(c, max) {
  let cur = c;
  while (Math.max(cur.width, cur.height) > max * 2) cur = toCanvas(cur, Math.round(Math.max(cur.width, cur.height) / 2));
  return toCanvas(cur, max);
}

/* ---------- OpenCV ---------- */
let cvPromise = null;
function loadCV() {
  if (cvPromise) return cvPromise;
  cvPromise = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'lib/opencv.js';
    s.async = true;
    s.onerror = () => rej(new Error('opencv.js mancante (esegui npm install)'));
    document.head.appendChild(s);
    const t0 = Date.now();
    // Il modulo emscripten espone un `then` che risolve se stesso: va rimosso prima di
    // passarlo a una Promise, altrimenti la risoluzione entra in un ciclo infinito.
    const ready = m => { try { delete m.then; } catch (_) {} window.cv = m; res(m); };
    (function poll() {
      const c = window.cv;
      if (c && c instanceof Promise) { c.then(ready, rej); return; }
      if (c && c.Mat && c.getPerspectiveTransform) return ready(c);
      if (Date.now() - t0 > 60000) return rej(new Error('OpenCV non si è avviato'));
      setTimeout(poll, 60);
    })();
  });
  cvPromise.catch(() => { cvPromise = null; });
  return cvPromise;
}

/* ---------- pila delle schermate (tasto Indietro Android / browser) ---------- */
const Nav = (() => {
  const stack = [];
  let waiters = [];
  window.addEventListener('popstate', () => {
    const top = stack.pop();
    if (top) top.close();
    document.body.classList.toggle('locked', stack.length > 0);
    const w = waiters; waiters = [];
    w.forEach(f => f());
  });
  return {
    open(name, close) {
      stack.push({ name, close });
      history.pushState({ gaku: stack.length }, '');
      document.body.classList.add('locked');
    },
    /** sostituisce la schermata in cima senza toccare la cronologia */
    swap(name, close) {
      if (!stack.length) return this.open(name, close);
      stack[stack.length - 1] = { name, close };
    },
    /** chiude la schermata in cima; la Promise si risolve a chiusura avvenuta */
    back() {
      if (!stack.length) return Promise.resolve();
      return new Promise(res => { waiters.push(res); history.back(); });
    },
    top() { return stack.length ? stack[stack.length - 1].name : null; }
  };
})();
