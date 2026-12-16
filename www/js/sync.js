/* Gaku — sincronizzazione PC ⇄ telefono sulla stessa rete Wi-Fi.
   PC: apre un server temporaneo e mostra indirizzo + PIN.
   Telefono: si collega al PC, confronta gli archivi e scambia solo ciò che è cambiato.
   Regola: vince la modifica più recente; un'eliminazione più recente di una modifica cancella l'opera. */
'use strict';

const Sync = (() => {
  const NATIVE_PC = !!window.gakuNative;
  const PROTO = 1;
  let stats = null, refreshT = null;

  const t = e => (e ? (e.d != null ? e.d : e.u) || 0 : -1);

  /* ---------- operazioni locali (usate dal server sul PC e dal client sul telefono) ---------- */
  async function applyPut(p) {
    const inc = p.work.updatedAt || p.work.createdAt || 0;
    const loc = (await DB.manifest())[p.work.id];
    if (loc && t(loc) >= inc) return false;
    await DB.importWork(p);
    return true;
  }
  async function applyDel(id, deletedAt) {
    const loc = (await DB.manifest())[id];
    if (loc && loc.u != null && loc.u > deletedAt) return false;
    if (loc && loc.d != null && loc.d >= deletedAt) return false;
    await DB.remove(id, deletedAt);
    return !!(loc && loc.u != null);
  }

  function refreshSoon(ch) {
    clearTimeout(refreshT);
    refreshT = setTimeout(() => App.changed(ch || {}), 250);
  }

  async function handle(op, a = {}) {
    switch (op) {
      case 'hello': return { app: 'gaku', proto: PROTO, count: (await DB.all()).length };
      case 'manifest': return DB.manifest();
      case 'get': if (stats) stats.sent++; updatePcStats(); return DB.exportWork(a.id);
      case 'put': {
        const ok = await applyPut(a);
        if (ok && stats) { stats.recv++; updatePcStats(); }
        if (ok) refreshSoon({ saved: a.work.id, images: ['thumb'] });
        return ok;
      }
      case 'del': {
        const ok = await applyDel(a.id, a.deletedAt);
        if (ok && stats) { stats.del++; updatePcStats(); }
        if (ok) refreshSoon({ deleted: a.id });
        return ok;
      }
      case 'done': pcLine('Sincronizzazione completata ✓', 'ok'); return true;
    }
    throw new Error('Operazione sconosciuta');
  }

  /* ---------- trasporto lato telefono ---------- */
  let http = null;
  function nativeHttp() {
    if (!IS_NATIVE) return null;
    if (!http) http = window.Capacitor.registerPlugin('CapacitorHttp');
    return http;
  }

  async function call(base, pin, op, args) {
    const url = `${base}/api/${op}`;
    const headers = { 'Content-Type': 'application/json', 'X-Gaku-Pin': pin };
    let status, body;
    const H = nativeHttp();
    if (H) {
      const r = await H.request({ url, method: 'POST', headers, data: args || {}, responseType: 'json', connectTimeout: 6000, readTimeout: 120000 });
      status = r.status;
      body = typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data;
    } else {
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), op === 'hello' ? 6000 : 120000);
      try {
        const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(args || {}), signal: ctl.signal });
        status = r.status;
        body = await r.json().catch(() => ({}));
      } finally { clearTimeout(to); }
    }
    if (status === 401) throw new Error('PIN errato');
    if (status === 429) throw new Error('Troppi tentativi: riprova tra 30 secondi');
    if (status !== 200 || !body || !body.ok) throw new Error((body && body.error) || `Errore ${status}`);
    return body.data;
  }

  function normBase(addr) {
    let a = addr.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    if (!a) throw new Error('Inserisci l\'indirizzo del PC');
    if (!/:\d+$/.test(a)) a += ':47321';
    return 'http://' + a;
  }

  /** sincronizzazione completa, dal telefono */
  async function run(addr, pin, progress) {
    const base = normBase(addr);
    progress('Collegamento al PC…');
    let hello;
    try { hello = await call(base, pin, 'hello'); }
    catch (e) {
      if (/PIN|tentativi/.test(e.message)) throw e;
      throw new Error('PC non raggiungibile. Controlla che Gaku sul PC abbia la finestra “Sincronizza” aperta e che siate sulla stessa rete Wi-Fi.');
    }
    if (!hello || hello.app !== 'gaku') throw new Error('All\'indirizzo indicato non risponde Gaku');

    progress('Confronto gli archivi…');
    const [loc, rem] = await Promise.all([DB.manifest(), call(base, pin, 'manifest')]);
    const jobs = [];
    for (const id of new Set([...Object.keys(loc), ...Object.keys(rem)])) {
      const L = loc[id], R = rem[id];
      const tl = t(L), tr = t(R);
      if (tl === tr) continue;
      if (tl > tr) jobs.push(L.d != null ? { k: 'delR', id, at: L.d } : { k: 'push', id });
      else jobs.push(R.d != null ? { k: 'delL', id, at: R.d } : { k: 'pull', id });
    }
    const r = { push: 0, pull: 0, delR: 0, delL: 0 };
    let n = 0;
    for (const j of jobs) {
      n++;
      const tag = { push: 'Invio al PC', pull: 'Ricevo dal PC', delR: 'Elimino sul PC', delL: 'Elimino qui' }[j.k];
      progress(`${tag} (${n}/${jobs.length})…`, n / jobs.length);
      if (j.k === 'push') {
        const p = await DB.exportWork(j.id);
        if (p && await call(base, pin, 'put', p)) r.push++;
      } else if (j.k === 'pull') {
        const p = await call(base, pin, 'get', { id: j.id });
        if (p && await applyPut(p)) r.pull++;
      } else if (j.k === 'delR') {
        if (await call(base, pin, 'del', { id: j.id, deletedAt: j.at })) r.delR++;
      } else if (await applyDel(j.id, j.at)) r.delL++;
    }
    await call(base, pin, 'done').catch(() => {});
    return r;
  }

  /* ---------- interfaccia PC ---------- */
  function pcLine(text, cls) {
    const log = $('#syPcLog');
    if (!log) return;
    const d = document.createElement('div');
    d.textContent = text;
    if (cls) d.className = cls;
    log.prepend(d);
    while (log.children.length > 6) log.lastChild.remove();
  }
  function updatePcStats() {
    if (!stats) return;
    $('#syPcStats').textContent = `Ricevute ${stats.recv} · Inviate ${stats.sent} · Eliminate ${stats.del}`;
  }

  async function openPc() {
    const w = $('#syncPc');
    $('#syPcLog').innerHTML = '';
    stats = { recv: 0, sent: 0, del: 0 };
    updatePcStats();
    w.hidden = false;
    Nav.open('sync', closePc);
    let info;
    try { info = await window.gakuNative.syncStart(); }
    catch (e) { $('#syPcAddr').textContent = '—'; pcLine('Impossibile avviare: ' + e.message, 'err'); return; }
    const addr = info.addresses.length ? info.addresses : ['(nessuna rete trovata)'];
    $('#syPcAddr').innerHTML = addr.map((a, i) => `<div class="${i ? 'alt' : ''}">${esc(a)}${info.port !== 47321 ? ':' + info.port : ''}</div>`).join('');
    $('#syPcPin').textContent = info.pin.replace(/(\d{3})(\d{3})/, '$1 $2');
    pcLine('In attesa del telefono…');
  }
  function closePc() {
    $('#syncPc').hidden = true;
    stats = null;
    window.gakuNative.syncStop();
  }

  /* ---------- interfaccia telefono ---------- */
  let running = false;
  function openPhone() {
    const w = $('#syncPhone');
    try {
      $('#syAddr').value = localStorage.getItem('gaku.sync.addr') || '';
      $('#syPin').value = localStorage.getItem('gaku.sync.pin') || '';
    } catch (_) {}
    $('#syMsg').textContent = '';
    $('#syMsg').className = 'sy-msg';
    $('#syBar').style.width = '0';
    w.hidden = false;
    Nav.open('sync', () => { w.hidden = true; });
  }

  async function startPhone() {
    if (running) return;
    const addr = $('#syAddr').value, pin = $('#syPin').value.replace(/\D/g, '');
    const msg = $('#syMsg'), bar = $('#syBar');
    if (pin.length !== 6) { msg.textContent = 'Il PIN ha 6 cifre'; msg.className = 'sy-msg err'; return; }
    running = true;
    $('#syGo').disabled = true;
    msg.className = 'sy-msg';
    try {
      const r = await run(addr, pin, (text, f) => { msg.textContent = text; if (f != null) bar.style.width = Math.round(f * 100) + '%'; });
      try { localStorage.setItem('gaku.sync.addr', addr.trim()); localStorage.setItem('gaku.sync.pin', pin); } catch (_) {}
      bar.style.width = '100%';
      const parts = [];
      if (r.pull) parts.push(`${r.pull} ricevute`);
      if (r.push) parts.push(`${r.push} inviate`);
      if (r.delL + r.delR) parts.push(`${r.delL + r.delR} eliminate`);
      msg.textContent = parts.length ? 'Fatto: ' + parts.join(', ') + '.' : 'Già tutto sincronizzato.';
      msg.className = 'sy-msg ok';
      App.changed({});
    } catch (e) {
      msg.textContent = e.message || String(e);
      msg.className = 'sy-msg err';
      bar.style.width = '0';
      App.changed({});
    } finally {
      running = false;
      $('#syGo').disabled = false;
    }
  }

  function open() { NATIVE_PC ? openPc() : openPhone(); }

  function bind() {
    $('#btnSync').onclick = open;
    if (NATIVE_PC) {
      window.gakuNative.onSync(handle, ev => {
        if (ev.type === 'badpin') pcLine('Tentativo con PIN errato da ' + (ev.from || '').replace(/^::ffff:/, ''), 'err');
        else if (ev.type === 'request' && ev.op === 'hello') pcLine('Telefono collegato (' + ev.from + ')');
      });
      $('#syPcClose').onclick = () => Nav.back();
    } else {
      $('#syGo').onclick = startPhone;
      $('#syClose').onclick = () => { if (!running) Nav.back(); };
      $('#syPin').addEventListener('keydown', e => { if (e.key === 'Enter') startPhone(); });
    }
  }

  document.addEventListener('DOMContentLoaded', bind);
  return { open, handle, run };
})();
