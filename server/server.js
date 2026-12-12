// Atlas World online server: serves the game and keeps one shared, saved world.
//   WORLD_CODE=yoursecret PORT=8080 node server/server.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const SAVE_FILE = path.join(DATA_DIR, 'world.json');
let WORLD_CODE = process.env.WORLD_CODE || '';
const NAMES = ['Atlas', 'Daddy'];
const WORLD_SIZE = 512 * 512 * 96;
const DAY_LEN = 600;

if (!WORLD_CODE) {
  WORLD_CODE = crypto.randomBytes(4).toString('hex');
  console.log(`No WORLD_CODE set. Using this one for now: ${WORLD_CODE}`);
}

// ---------- saved state ----------
fs.mkdirSync(DATA_DIR, { recursive: true });
let state = { edits: {}, time: 0.04, discovered: [], treasures: 0, players: {} };
try {
  state = { ...state, ...JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8')) };
  console.log(`Loaded world: ${Object.keys(state.edits).length} changed blocks.`);
} catch (e) { console.log('Starting a fresh world.'); }
let dirty = false;
function saveNow() {
  if (!dirty) return;
  dirty = false;
  const tmp = SAVE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, SAVE_FILE);
}
setInterval(saveNow, 10000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { dirty = true; saveNow(); process.exit(0); });

// ---------- static files ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const PUBLIC = ['index.html', 'style.css', 'src', 'vendor'];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/info') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ game: 'atlas-world', online: [...clients.keys()] }));
    return;
  }
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.resolve(ROOT, rel);
  const top = rel.split('/')[0];
  if (!file.startsWith(ROOT + path.sep) || !PUBLIC.includes(top)) { res.writeHead(404); res.end('Not found'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});

// ---------- multiplayer ----------
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 });
const clients = new Map(); // name -> { ws, s }
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const broadcast = (o, except) => { for (const [n, c] of clients) if (n !== except) send(c.ws, o); };
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  if (clients.size) state.time = (state.time + (now - last) / 1000 / DAY_LEN) % 1;
  last = now;
  broadcast({ t: 'time', time: state.time });
}, 5000);

wss.on('connection', (ws) => {
  let name = null;
  let budget = 60; // edits per second allowance
  const refill = setInterval(() => { budget = 60; }, 1000);
  const hello = setTimeout(() => ws.close(), 10000);
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!name) {
      if (m.t !== 'hello') return;
      clearTimeout(hello);
      if (!safeEq(m.code || '', WORLD_CODE)) { send(ws, { t: 'error', msg: 'That world code is not right.' }); ws.close(); return; }
      if (!NAMES.includes(m.name)) { send(ws, { t: 'error', msg: 'Pick Atlas or Daddy.' }); ws.close(); return; }
      if (clients.has(m.name)) { send(ws, { t: 'error', msg: `${m.name} is already playing on another device.` }); ws.close(); return; }
      name = m.name;
      clients.set(name, { ws, s: null });
      send(ws, {
        t: 'welcome', time: state.time, discovered: state.discovered, treasures: state.treasures,
        edits: Object.entries(state.edits).map(([i, id]) => [Number(i), id]),
        me: state.players[name] || null,
        others: [...clients].filter(([n]) => n !== name).map(([n, c]) => ({ name: n, s: c.s })),
      });
      broadcast({ t: 'join', name }, name);
      console.log(`${name} joined`);
      return;
    }
    switch (m.t) {
      case 'state': {
        const s = m.s;
        if (!s || !Array.isArray(s.p) || s.p.length !== 3 || !s.p.every(Number.isFinite)) return;
        const c = clients.get(name); c.s = { p: s.p, yaw: +s.yaw || 0, pitch: +s.pitch || 0, sw: !!s.sw };
        broadcast({ t: 'state', name, s: c.s }, name);
        break;
      }
      case 'edit': {
        if (budget-- <= 0) return;
        const i = m.i, id = m.id;
        if (!Number.isInteger(i) || i < 0 || i >= WORLD_SIZE || !Number.isInteger(id) || id < 0 || id > 99) return;
        state.edits[i] = id; dirty = true;
        broadcast({ t: 'edit', i, id }, name);
        break;
      }
      case 'player': {
        if (m.data && typeof m.data === 'object' && JSON.stringify(m.data).length < 20000) { state.players[name] = m.data; dirty = true; }
        break;
      }
      case 'discover': {
        if (typeof m.name === 'string' && m.name.length < 80 && !state.discovered.includes(m.name)) {
          state.discovered.push(m.name); dirty = true;
          broadcast({ t: 'meta', discovered: state.discovered, treasures: state.treasures });
        }
        break;
      }
      case 'treasure': {
        state.treasures++; dirty = true;
        broadcast({ t: 'meta', discovered: state.discovered, treasures: state.treasures }, name);
        break;
      }
    }
  });
  ws.on('close', () => {
    clearInterval(refill); clearTimeout(hello);
    if (name && clients.get(name)?.ws === ws) {
      clients.delete(name);
      broadcast({ t: 'leave', name });
      console.log(`${name} left`);
      dirty = true; saveNow();
    }
  });
});

server.listen(PORT, () => console.log(`Atlas World is running on port ${PORT}`));
