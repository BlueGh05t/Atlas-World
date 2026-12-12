// Flags, the world map picture, map drawing, and the little welcome chime.
import { BLOCKS, B } from './blocks.js';
import { TILE } from './textures.js';
import { W, D, SEA } from './world.js';
import { ZW, ZD, ZC } from './zones.js';

// ---------- flags (drawn, so they look the same on every device) ----------
const flagCache = new Map();
export function flagURL(kind) {
  if (flagCache.has(kind)) return flagCache.get(kind);
  const w = 60, h = 40;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  if (kind === 'ee') {
    [['#0072ce', 0], ['#000000', 1], ['#ffffff', 2]].forEach(([col, k]) => { c.fillStyle = col; c.fillRect(0, k * h / 3, w, h / 3 + 1); });
  } else if (kind === 'mk') {
    c.fillStyle = '#d20000'; c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    c.fillStyle = '#ffe600';
    const ends = [[0, 0], [w / 2, 0], [w, 0], [w, h / 2], [w, h], [w / 2, h], [0, h], [0, h / 2]];
    for (const [ex, ey] of ends) {
      const a = Math.atan2(ey - cy, ex - cx), s = ex === w / 2 || ey === h / 2 ? 0.2 : 0.14;
      const L = Math.hypot(ex - cx, ey - cy) + 4;
      c.beginPath(); c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a - s) * L, cy + Math.sin(a - s) * L);
      c.lineTo(cx + Math.cos(a + s) * L, cy + Math.sin(a + s) * L);
      c.closePath(); c.fill();
    }
    c.beginPath(); c.arc(cx, cy, 7.5, 0, Math.PI * 2); c.fillStyle = '#d20000'; c.fill();
    c.beginPath(); c.arc(cx, cy, 6, 0, Math.PI * 2); c.fillStyle = '#ffe600'; c.fill();
  } else if (kind === 'us') {
    for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#b22234'; c.fillRect(0, i * h / 13, w, h / 13 + 1); }
    c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, w * 0.42, h * 7 / 13);
    c.fillStyle = '#ffffff';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 6 - (r % 2); k++) {
      c.beginPath(); c.arc(2.6 + k * 4 + (r % 2) * 2, 2.6 + r * 4.3, 0.9, 0, Math.PI * 2); c.fill();
    }
  } else {
    // The Wilds: little pine forest badge
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fe0a0'); g.addColorStop(1, '#3f8f4a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const pine = (x, s, col) => {
      c.fillStyle = '#6b4523'; c.fillRect(x - 1.5 * s, h - 6 * s, 3 * s, 6 * s);
      c.fillStyle = col;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x, h - 30 * s + k * 7 * s); c.lineTo(x - (8 + k * 3) * s, h - (14 - k * 1) * s + k * 4 * s); c.lineTo(x + (8 + k * 3) * s, h - (14 - k * 1) * s + k * 4 * s); c.fill(); }
    };
    pine(18, 0.95, '#1f6b34'); pine(42, 1.15, '#185a2b'); pine(30, 0.8, '#2b7d40');
  }
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h);
  const url = cv.toDataURL();
  flagCache.set(kind, url);
  return url;
}

// ---------- the world picture (computed once, 2 blocks per pixel) ----------
export const MAP_PX = 256;
export function buildBaseMap(world, atlasCanvas, zones) {
  const S = MAP_PX, step = W / S;
  const T = 16, COLS = atlasCanvas.width / T, AW = atlasCanvas.width;
  const all = atlasCanvas.getContext('2d').getImageData(0, 0, AW, atlasCanvas.height).data;
  const avg = new Map();
  const tileColor = (name) => {
    if (avg.has(name)) return avg.get(name);
    const t = TILE[name];
    const ox = (t % COLS) * T, oy = Math.floor(t / COLS) * T;
    let r = 0, g = 0, b = 0, n = 0;
    for (let yy = 0; yy < T; yy++) for (let xx = 0; xx < T; xx++) {
      const i = ((oy + yy) * AW + ox + xx) * 4;
      if (all[i + 3] > 40) { r += all[i]; g += all[i + 1]; b += all[i + 2]; n++; }
    }
    const col = n ? [r / n, g / n, b / n] : [128, 128, 128];
    avg.set(name, col); return col;
  };
  const tops = new Int16Array(S * S);
  for (let pz = 0; pz < S; pz++) for (let px = 0; px < S; px++) {
    const x = px * step, z = pz * step;
    const y = world.top(x, z);
    tops[px + pz * S] = y;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  const img = c.createImageData(S, S);
  for (let pz = 0; pz < S; pz++) for (let px = 0; px < S; px++) {
    const x = px * step, z = pz * step, y = tops[px + pz * S];
    const id = y >= 0 ? world.get(x, y, z) : B.AIR;
    let col;
    if (id === B.WATER) {
      let floor = y; while (floor > 0 && world.get(x, floor, z) === B.WATER) floor--;
      const depth = Math.min(1, (y - floor) / 9);
      col = [70 - depth * 40, 160 - depth * 70, 230 - depth * 60];
    } else {
      const d = BLOCKS[id];
      col = d && d.tex ? tileColor(d.tex.top).slice() : [120, 120, 120];
      if (id === B.LEAVES) col = [50, 120, 55];
      const yn = tops[Math.max(0, px - 1) + Math.max(0, pz - 1) * S];
      const shade = Math.max(0.72, Math.min(1.25, 1 + (y - yn) * 0.07));
      const lift = Math.max(0, Math.min(1, (y - SEA) / 40)) * 0.12;
      col = col.map(v => v * shade * (1 + lift));
    }
    // soft dashed line where one zone meets another
    if (zones && id !== B.WATER) {
      const zc = (xx, zz) => zones[Math.min(ZW - 1, Math.floor(xx / ZC)) + Math.min(ZD - 1, Math.floor(zz / ZC)) * ZW];
      const here = zc(x, z);
      if ((zc(x + step, z) !== here || zc(x, z + step) !== here) && ((px + pz) & 2)) col = col.map(v => v * 0.5 + 127);
    }
    const o = (px + pz * S) * 4;
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return cv;
}

// ---------- drawing a map (minimap and big map share this) ----------
function star(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fill(); c.stroke();
}
// opts: { base, places, discovered, people:[{x,z,yaw,color,me}], labels, size }
export function drawMap(c, opts) {
  const S = c.canvas.width, k = S / W;
  c.imageSmoothingEnabled = false;
  c.drawImage(opts.base, 0, 0, S, S);
  const big = !!opts.labels;
  // landmarks: stars for places you found, small rings for ones still to find
  c.lineWidth = Math.max(1, S / 300);
  for (const pl of opts.places) {
    const x = pl.x * k, y = pl.z * k;
    if (opts.discovered.has(pl.name)) {
      c.fillStyle = '#ffd447'; c.strokeStyle = '#7a4a00';
      star(c, x, y, big ? S / 70 : S / 46);
    } else if (big) {
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.fillStyle = 'rgba(20,37,74,.45)';
      c.beginPath(); c.arc(x, y, S / 170, 0, Math.PI * 2); c.fill(); c.stroke();
    }
  }
  if (big) {
    c.font = `600 ${Math.round(S / 52)}px Fredoka, system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'top';
    c.lineWidth = 3; c.strokeStyle = 'rgba(20,37,74,.9)'; c.fillStyle = '#fff';
    for (const pl of opts.places) {
      if (!opts.discovered.has(pl.name)) continue;
      const x = pl.x * k, y = pl.z * k + S / 60;
      c.strokeText(pl.name, x, y); c.fillText(pl.name, x, y);
    }
  }
  // people: others as dots, you as an arrow pointing where you face
  for (const p of opts.people) {
    const x = p.x * k, y = p.z * k;
    const r = big ? S / 70 : S / 24;
    c.save(); c.translate(x, y);
    c.lineWidth = Math.max(2, r * 0.35); c.strokeStyle = '#fff'; c.fillStyle = p.color;
    if (p.me) {
      c.rotate(-p.yaw);
      c.beginPath(); c.moveTo(0, -r * 1.45); c.lineTo(r * 1.05, r); c.lineTo(0, r * 0.45); c.lineTo(-r * 1.05, r); c.closePath();
    } else {
      c.beginPath(); c.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    }
    c.stroke(); c.fill(); c.restore();
    if (big) {
      c.font = `700 ${Math.round(S / 42)}px Fredoka, system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 4; c.strokeStyle = 'rgba(20,37,74,.95)'; c.fillStyle = p.color;
      c.strokeText(p.name, x, y - r * 1.6); c.fillText(p.name, x, y - r * 1.6);
    }
  }
}

// ---------- chimes ----------
let actx = null;
function unlock() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { /* no sound on this device */ }
}
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { capture: true });

export function chime(kind) {
  if (!actx || actx.state !== 'running') return;
  const notes = kind === 'city' ? [523.25, 659.25, 783.99, 1046.5] : kind === 'wilds' ? [392, 587.33] : [880, 1174.66];
  const gap = kind === 'city' ? 0.11 : 0.16, vol = kind === 'note' ? 0.08 : 0.14;
  const t0 = actx.currentTime + 0.02;
  notes.forEach((f, i) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = kind === 'wilds' ? 'sine' : 'triangle';
    o.frequency.value = f;
    const t = t0 + i * gap;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(g).connect(actx.destination);
    o.start(t); o.stop(t + 1);
  });
}
