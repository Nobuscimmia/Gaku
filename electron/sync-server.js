/* Gaku — server di sincronizzazione Wi-Fi (gira sul PC, nel processo principale di Electron).
   Il telefono si collega a http://<ip-del-pc>:<porta>/api/<op> con l'header X-Gaku-Pin.
   Ogni richiesta valida viene passata a `handler(op, args)`, che la gira all'interfaccia. */
'use strict';

const http = require('http');
const os = require('os');
const crypto = require('crypto');

const PORT_FIRST = 47321;
const MAX_BODY = 120 * 1024 * 1024;
const OPS = new Set(['hello', 'manifest', 'get', 'put', 'del', 'done']);

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || a.address.startsWith('169.254.')) continue;
      // le reti virtuali (VirtualBox, WSL, VPN…) vanno in fondo
      const virt = /virtual|vbox|vmware|wsl|hyper-v|vethernet|docker|tailscale|zerotier|loopback/i.test(name);
      const priv = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      out.push({ address: a.address, name, score: (virt ? 0 : 2) + (priv ? 1 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score).map(a => a.address);
}

function newPin() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

function samePin(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function createSyncServer(handler, onEvent = () => {}) {
  let server = null, pin = null, port = null;
  let fails = 0, lockedUntil = 0;

  function send(res, code, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    });
    res.end(body);
  }

  async function onRequest(req, res) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, X-Gaku-Pin',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Max-Age': '600'
      });
      return res.end();
    }
    const m = /^\/api\/([a-z]+)$/.exec((req.url || '').split('?')[0]);
    if (!m || !OPS.has(m[1])) return send(res, 404, { error: 'not_found' });
    const op = m[1];

    if (Date.now() < lockedUntil) return send(res, 429, { error: 'locked' });
    if (!samePin(req.headers['x-gaku-pin'], pin)) {
      // troppi PIN sbagliati: blocco di 30 secondi
      if (++fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; }
      onEvent({ type: 'badpin', from: req.socket.remoteAddress });
      return send(res, 401, { error: 'pin' });
    }
    fails = 0;

    let size = 0;
    const chunks = [];
    try {
      await new Promise((ok, ko) => {
        req.on('data', c => {
          size += c.length;
          if (size > MAX_BODY) { ko(new Error('too_large')); req.destroy(); return; }
          chunks.push(c);
        });
        req.on('end', ok);
        req.on('error', ko);
      });
      const raw = Buffer.concat(chunks).toString('utf8');
      const args = raw ? JSON.parse(raw) : {};
      onEvent({ type: 'request', op, from: (req.socket.remoteAddress || '').replace(/^::ffff:/, '') });
      const data = await handler(op, args);
      send(res, 200, { ok: true, data: data === undefined ? null : data });
    } catch (e) {
      send(res, 500, { ok: false, error: String((e && e.message) || e) });
    }
  }

  return {
    async start() {
      if (server) return this.info();
      pin = newPin();
      server = http.createServer(onRequest);
      server.requestTimeout = 120000;
      for (let p = PORT_FIRST; p < PORT_FIRST + 20; p++) {
        try {
          await new Promise((ok, ko) => {
            server.once('error', ko);
            server.listen(p, '0.0.0.0', () => { server.off('error', ko); ok(); });
          });
          port = p;
          break;
        } catch (e) {
          if (e.code !== 'EADDRINUSE') { server = null; throw e; }
        }
      }
      if (!port) { server = null; throw new Error('Nessuna porta libera'); }
      return this.info();
    },
    async stop() {
      if (!server) return;
      const s = server;
      server = null; port = null; pin = null;
      s.closeAllConnections && s.closeAllConnections();
      await new Promise(r => s.close(() => r()));
    },
    info() {
      return server ? { running: true, port, pin, addresses: lanAddresses() } : { running: false };
    }
  };
}

module.exports = { createSyncServer, lanAddresses };
