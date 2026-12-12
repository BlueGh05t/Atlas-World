// Procedurally painted 16x16 pixel textures packed into one atlas. All original art.
import { rng } from './noise.js';
import { BLOCKS, B, I } from './blocks.js';

const T = 16;          // tile size in pixels
const COLS = 16;       // tiles per atlas row
export const ATLAS_PX = T * COLS;

const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const clampc = (v) => Math.max(0, Math.min(255, v));

function noisy(ctx, r, base, v, alpha = 1) {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const k = (r() - 0.5) * v;
    ctx.fillStyle = rgb(clampc(base[0] + k), clampc(base[1] + k), clampc(base[2] + k), alpha);
    ctx.fillRect(x, y, 1, 1);
  }
}
function px(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
function shade(base, k) { return rgb(clampc(base[0] * k), clampc(base[1] * k), clampc(base[2] * k)); }

function plaster(base) {
  return (ctx, r) => {
    noisy(ctx, r, base, 10);
    for (let i = 0; i < 6; i++) px(ctx, (r() * 16) | 0, (r() * 16) | 0, shade(base, 0.93));
  };
}
function tileRows(base, rowH = 4) {
  return (ctx, r) => {
    noisy(ctx, r, base, 18);
    for (let y = 0; y < T; y += rowH) {
      ctx.fillStyle = shade(base, 0.7); ctx.fillRect(0, y + rowH - 1, T, 1);
      const off = (y / rowH) % 2 ? 4 : 0;
      for (let x = off; x < T; x += 8) { ctx.fillStyle = shade(base, 0.78); ctx.fillRect(x, y, 1, rowH - 1); }
      ctx.fillStyle = shade(base, 1.12); ctx.fillRect(0, y, T, 1);
    }
  };
}
function bricks(base, mortar, bw = 8, bh = 4) {
  return (ctx, r) => {
    noisy(ctx, r, base, 22);
    ctx.fillStyle = mortar;
    for (let y = 0; y < T; y += bh) {
      ctx.fillRect(0, y, T, 1);
      const off = (y / bh) % 2 ? bw / 2 : 0;
      for (let x = off; x < T; x += bw) ctx.fillRect(x, y, 1, bh);
    }
  };
}
function ore(base, cols) {
  return (ctx, r) => {
    noisy(ctx, r, base, 24);
    for (let i = 0; i < 5; i++) {
      const x = 1 + ((r() * 12) | 0), y = 1 + ((r() * 12) | 0), col = cols[i % cols.length];
      ctx.fillStyle = rgb(col[0], col[1], col[2]); ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 1, y + 1, 2, 1);
      ctx.fillStyle = rgb(col[0] * 0.7, col[1] * 0.7, col[2] * 0.7); ctx.fillRect(x, y + 2, 2, 1);
    }
  };
}
function flower(petal, center) {
  return (ctx, r) => {
    ctx.clearRect(0, 0, T, T);
    ctx.fillStyle = rgb(60, 140, 50); ctx.fillRect(7, 7, 2, 9);
    ctx.fillRect(5, 11, 2, 1); ctx.fillRect(9, 12, 2, 1);
    ctx.fillStyle = petal;
    ctx.fillRect(5, 3, 6, 4); ctx.fillRect(6, 2, 4, 6);
    ctx.fillStyle = center; ctx.fillRect(7, 4, 2, 2);
  };
}

const PAINT = {
  grass_top: (c, r) => { noisy(c, r, [98, 172, 74], 34); for (let i = 0; i < 10; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, rgb(130, 200, 90)); },
  grass_side: (c, r) => {
    noisy(c, r, [134, 96, 67], 30);
    for (let x = 0; x < T; x++) {
      const d = 3 + ((r() * 3) | 0);
      for (let y = 0; y < d; y++) px(c, x, y, rgb(90 + r() * 30, 165 + r() * 20, 70));
    }
  },
  dirt: (c, r) => { noisy(c, r, [134, 96, 67], 30); for (let i = 0; i < 8; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, rgb(100, 70, 48)); },
  stone: (c, r) => {
    noisy(c, r, [128, 128, 132], 26);
    for (let i = 0; i < 5; i++) { const x = (r() * 14) | 0, y = (r() * 15) | 0; c.fillStyle = rgb(105, 105, 110); c.fillRect(x, y, 3, 1); }
  },
  sand: (c, r) => { noisy(c, r, [240, 228, 192], 16); for (let i = 0; i < 6; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, rgb(215, 200, 160)); },
  water: (c, r) => { noisy(c, r, [52, 128, 205], 14); for (let i = 0; i < 5; i++) { c.fillStyle = rgb(120, 180, 235); c.fillRect((r() * 12) | 0, (r() * 16) | 0, 4, 1); } },
  log_side: (c, r) => { noisy(c, r, [112, 82, 52], 16); for (let x = 1; x < T; x += 4) { c.fillStyle = rgb(85, 60, 38); c.fillRect(x, 0, 1, T); } },
  log_top: (c, r) => {
    noisy(c, r, [190, 150, 100], 12);
    c.strokeStyle = rgb(140, 100, 60); c.lineWidth = 1;
    for (const rad of [6.5, 4.5, 2.5]) { c.beginPath(); c.arc(8, 8, rad, 0, Math.PI * 2); c.stroke(); }
    c.strokeStyle = rgb(100, 72, 45); c.strokeRect(0.5, 0.5, 15, 15);
  },
  leaves: (c, r) => {
    c.clearRect(0, 0, T, T);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if (r() < 0.14) continue;
      const k = r();
      px(c, x, y, rgb(46 + k * 40, 120 + k * 50, 46 + k * 25));
    }
  },
  planks: (c, r) => {
    noisy(c, r, [186, 144, 92], 14);
    for (let y = 0; y < T; y += 4) {
      c.fillStyle = rgb(130, 95, 58); c.fillRect(0, y + 3, T, 1);
      const sx = ((y * 7) % 16);
      c.fillRect(sx, y, 1, 3);
    }
  },
  cobble: (c, r) => {
    noisy(c, r, [120, 120, 122], 20);
    const stones = [[0, 0, 6, 5], [6, 0, 5, 4], [11, 0, 5, 6], [0, 5, 4, 6], [4, 4, 7, 6], [11, 6, 5, 5], [0, 11, 7, 5], [7, 10, 5, 6], [12, 11, 4, 5]];
    for (const [x, y, w, h] of stones) {
      c.fillStyle = rgb(140 + r() * 30, 140 + r() * 30, 145 + r() * 25); c.fillRect(x + 1, y + 1, w - 1, h - 1);
      c.fillStyle = rgb(80, 80, 85); c.fillRect(x, y, w, 1); c.fillRect(x, y, 1, h);
    }
  },
  limestone: bricks([212, 206, 186], rgb(170, 165, 150), 8, 5),
  roof_red: tileRows([182, 62, 42], 4),
  terracotta: tileRows([205, 112, 62], 3),
  slate: tileRows([64, 68, 78], 3),
  plaster_white: plaster([238, 236, 228]),
  plaster_pink: plaster([238, 160, 180]),
  plaster_yellow: plaster([244, 214, 110]),
  plaster_teal: plaster([140, 214, 196]),
  plaster_blue: plaster([130, 172, 226]),
  plaster_ochre: plaster([214, 164, 82]),
  plaster_lime: plaster([186, 216, 120]),
  glass: (c, r) => {
    c.clearRect(0, 0, T, T);
    c.fillStyle = rgb(170, 215, 240, 0.42); c.fillRect(1, 1, 14, 14);
    c.fillStyle = rgb(200, 230, 245, 1); c.fillRect(0, 0, T, 1); c.fillRect(0, 15, T, 1); c.fillRect(0, 0, 1, T); c.fillRect(15, 0, 1, T);
    c.fillStyle = rgb(225, 245, 255, 1); c.fillRect(3, 3, 1, 3); c.fillRect(4, 2, 1, 1); c.fillRect(11, 10, 1, 3);
  },
  copper: (c, r) => { noisy(c, r, [84, 160, 138], 22); for (let i = 0; i < 10; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, rgb(60, 120, 100)); },
  gold: (c, r) => { noisy(c, r, [238, 196, 64], 22); c.fillStyle = rgb(255, 240, 150); c.fillRect(2, 2, 4, 1); c.fillRect(9, 8, 3, 1); c.fillStyle = rgb(190, 150, 40); c.fillRect(0, 15, 16, 1); c.fillRect(15, 0, 1, 16); },
  marble: (c, r) => {
    noisy(c, r, [236, 236, 232], 8);
    let x = 0, y = (r() * 16) | 0;
    for (let i = 0; i < 18; i++) { px(c, x, y, rgb(185, 185, 190)); x++; y += r() < 0.5 ? 1 : -1; y = (y + 16) % 16; }
  },
  concrete: (c, r) => { noisy(c, r, [172, 172, 170], 8); c.fillStyle = rgb(150, 150, 150); c.fillRect(0, 15, 16, 1); },
  asphalt: (c, r) => { noisy(c, r, [62, 62, 66], 14); },
  palm_side: (c, r) => { noisy(c, r, [156, 124, 82], 18); for (let y = 1; y < T; y += 3) { c.fillStyle = rgb(120, 92, 58); c.fillRect(0, y, T, 1); } },
  palm_top: (c, r) => { noisy(c, r, [176, 146, 100], 14); },
  palm_leaves: (c, r) => {
    c.clearRect(0, 0, T, T);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if ((x + y) % 4 === 0 || r() < 0.1) continue;
      const k = r(); px(c, x, y, rgb(70 + k * 40, 160 + k * 40, 60));
    }
  },
  brick: bricks([168, 74, 54], rgb(200, 190, 175), 8, 4),
  lantern: (c, r) => {
    c.fillStyle = rgb(60, 50, 40); c.fillRect(0, 0, T, T);
    c.fillStyle = rgb(255, 214, 110); c.fillRect(2, 2, 12, 12);
    c.fillStyle = rgb(255, 245, 200); c.fillRect(5, 4, 6, 8);
    c.fillStyle = rgb(60, 50, 40); c.fillRect(7, 2, 2, 12); c.fillRect(2, 7, 12, 2);
  },
  light: (c, r) => { noisy(c, r, [250, 250, 238], 6); },
  flower_red: flower(rgb(230, 50, 60), rgb(250, 220, 80)),
  flower_yellow: flower(rgb(250, 210, 50), rgb(200, 120, 30)),
  flower_purple: flower(rgb(170, 90, 220), rgb(250, 240, 250)),
  tall_grass: (c, r) => {
    c.clearRect(0, 0, T, T);
    for (let i = 0; i < 7; i++) {
      const x = 1 + ((r() * 14) | 0), h = 6 + ((r() * 9) | 0);
      c.fillStyle = rgb(80 + r() * 40, 160 + r() * 40, 60); c.fillRect(x, 16 - h, 1, h);
    }
  },
  chest_side: (c, r) => { noisy(c, r, [150, 100, 50], 16); c.fillStyle = rgb(80, 50, 25); c.fillRect(0, 0, 16, 1); c.fillRect(0, 15, 16, 1); c.fillRect(0, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillRect(0, 6, 16, 1); c.fillStyle = rgb(230, 190, 60); c.fillRect(0, 5, 16, 1); },
  chest_front: (c, r) => { PAINT.chest_side(c, r); c.fillStyle = rgb(240, 200, 70); c.fillRect(6, 5, 4, 5); c.fillStyle = rgb(60, 40, 20); c.fillRect(7, 7, 2, 2); },
  chest_top: (c, r) => { noisy(c, r, [160, 108, 55], 16); c.fillStyle = rgb(230, 190, 60); c.fillRect(0, 7, 16, 2); c.fillStyle = rgb(80, 50, 25); c.strokeStyle = rgb(80, 50, 25); c.strokeRect(0.5, 0.5, 15, 15); },
  darkwood: (c, r) => { noisy(c, r, [96, 66, 42], 14); for (let y = 0; y < T; y += 4) { c.fillStyle = rgb(60, 40, 25); c.fillRect(0, y + 3, T, 1); } },
  steel_blue: (c, r) => { noisy(c, r, [62, 114, 176], 12); c.fillStyle = rgb(40, 80, 130); c.fillRect(0, 0, 16, 1); c.fillRect(0, 8, 16, 1); for (const [x, y] of [[2, 3], [13, 3], [2, 12], [13, 12]]) px(c, x, y, rgb(150, 190, 230)); },
  ship_steel: (c, r) => { noisy(c, r, [122, 128, 134], 10); c.fillStyle = rgb(95, 100, 105); c.fillRect(0, 7, 16, 1); },
  red_cloth: (c, r) => { noisy(c, r, [205, 40, 45], 14); },
  black_cloth: (c, r) => { noisy(c, r, [32, 32, 38], 10); },
  bedrock: (c, r) => { noisy(c, r, [50, 50, 54], 40); },
  clay: (c, r) => { noisy(c, r, [162, 166, 182], 14); },
  sandstone: (c, r) => { noisy(c, r, [226, 200, 154], 12); for (let y = 3; y < T; y += 5) { c.fillStyle = rgb(200, 172, 124); c.fillRect(0, y, T, 1); } },
  bronze: (c, r) => { noisy(c, r, [150, 108, 54], 26); for (let i = 0; i < 8; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, rgb(100, 140, 110)); },
  snow: (c, r) => { noisy(c, r, [245, 248, 252], 8); },
  deepstone: (c, r) => { noisy(c, r, [72, 72, 82], 22); for (let y = 2; y < T; y += 4) { c.fillStyle = rgb(58, 58, 66); c.fillRect(0, y, T, 1); } },
  coal_ore: ore([128, 128, 132], [[30, 30, 34], [55, 55, 60]]),
  copper_ore: ore([128, 128, 132], [[214, 120, 70], [90, 180, 150]]),
  iron_ore: ore([128, 128, 132], [[222, 182, 150], [190, 140, 110]]),
  gold_ore: ore([118, 118, 124], [[255, 214, 60], [255, 245, 160]]),
  gem_ore: ore([72, 72, 82], [[90, 240, 255], [220, 140, 255]]),
  gravel: (c, r) => { noisy(c, r, [140, 132, 128], 40); for (let i = 0; i < 14; i++) { c.fillStyle = rgb(100 + r() * 80, 95 + r() * 70, 90 + r() * 70); c.fillRect((r() * 15) | 0, (r() * 15) | 0, 2, 2); } },
  gem_block: (c, r) => { noisy(c, r, [80, 220, 240], 30); for (let i = 0; i < 10; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, rgb(255, 255, 255)); c.strokeStyle = rgb(40, 140, 170); c.strokeRect(0.5, 0.5, 15, 15); },
};

export const TILE = {}; // name -> index
export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d');
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = T;
  const tctx = tmp.getContext('2d');
  let i = 0;
  for (const [name, fn] of Object.entries(PAINT)) {
    tctx.clearRect(0, 0, T, T);
    fn(tctx, rng(1000 + i * 7919));
    ctx.drawImage(tmp, (i % COLS) * T, Math.floor(i / COLS) * T);
    TILE[name] = i++;
  }
  return canvas;
}

// UV rectangle for a tile index (three.js uv origin is bottom-left)
export function tileUV(idx) {
  const c = idx % COLS, r = Math.floor(idx / COLS);
  const e = 0.0005;
  return [c / COLS + e, 1 - (r + 1) / COLS + e, (c + 1) / COLS - e, 1 - r / COLS - e];
}

// ---------- Item icons for the HUD (data URLs) ----------
const iconCache = new Map();
export function itemIcon(atlas, id) {
  if (iconCache.has(id)) return iconCache.get(id);
  const S = 32;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const src = (name) => { const t = TILE[name]; return [(t % COLS) * T, Math.floor(t / COLS) * T]; };
  if (id < 100) {
    const d = BLOCKS[id];
    if (d.render === 'cross') {
      const [sx, sy] = src(d.tex.side); c.drawImage(atlas, sx, sy, T, T, 0, 0, S, S);
    } else {
      // little isometric cube
      const [tx, ty] = src(d.tex.top), [fx, fy] = src(d.tex.front || d.tex.side);
      c.save(); c.setTransform(1, 0.5, -1, 0.5, 16, 1); c.drawImage(atlas, tx, ty, T, T, 0, 0, 15, 15); c.restore();
      c.save(); c.setTransform(1, 0.5, 0, 1, 1, 8.5); c.drawImage(atlas, fx, fy, T, T, 0, 0, 15, 15);
      c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(0, 0, 15, 15); c.restore();
      c.save(); c.setTransform(1, -0.5, 0, 1, 16, 16); c.drawImage(atlas, fx, fy, T, T, 0, 0, 15, 15);
      c.fillStyle = 'rgba(0,0,0,0.32)'; c.fillRect(0, 0, 15, 15); c.restore();
    }
  } else {
    drawToolIcon(c, id);
  }
  const url = cv.toDataURL();
  iconCache.set(id, url);
  return url;
}

function drawToolIcon(c, id) {
  const p = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * 2, y * 2, w * 2, h * 2); };
  const wood = '#8a5a2b', woodL = '#b57d43';
  if (id === I.STICK) { for (let i = 0; i < 10; i++) p(3 + i, 12 - i, 2, 2, i % 2 ? wood : woodL); return; }
  if (id === I.GLOW_DUST) {
    const cols = ['#ffe680', '#fff4c0', '#c9a6ff', '#ffd040'];
    for (let i = 0; i < 9; i++) { const x = 3 + ((i * 7) % 10), y = 3 + ((i * 4) % 10); p(x, y + 1, 3, 1, cols[i % 4]); p(x + 1, y, 1, 3, cols[i % 4]); }
    return;
  }
  const lump = { [I.COAL]: ['#222226', '#4a4a52'], [I.COPPER]: ['#d6784a', '#5ab496'], [I.IRON]: ['#d8b496', '#f2dcc8'], [I.GOLD_NUGGET]: ['#f5c832', '#fff2a0'], [I.GEM]: ['#4ae6ff', '#e08cff'] }[id];
  if (lump) {
    p(5, 5, 6, 6, lump[0]); p(4, 7, 8, 3, lump[0]); p(6, 4, 4, 8, lump[0]);
    p(6, 6, 2, 2, lump[1]); p(9, 8, 1, 1, lump[1]);
    return;
  }
  const heads = { [I.WOOD_PICK]: ['#c48a4a', '#e0a865'], [I.WOOD_SWORD]: ['#c48a4a', '#e0a865'], [I.STONE_PICK]: ['#8d8d92', '#bdbdc2'], [I.STONE_SWORD]: ['#8d8d92', '#bdbdc2'],
    [I.IRON_PICK]: ['#d9d9de', '#ffffff'], [I.IRON_SWORD]: ['#d9d9de', '#ffffff'], [I.GEM_PICK]: ['#4ae6ff', '#c8f8ff'], [I.GEM_SWORD]: ['#4ae6ff', '#c8f8ff'] };
  const head = heads[id] || ['#8d8d92', '#bdbdc2'];
  if (id === I.WOOD_PICK || id === I.STONE_PICK || id === I.IRON_PICK || id === I.GEM_PICK) {
    for (let i = 0; i < 9; i++) p(4 + i, 13 - i, 2, 2, wood);
    for (let i = 0; i < 9; i++) p(5 + i, 2 + Math.abs(4 - i) * 0.6, 2, 2, i % 2 ? head[0] : head[1]);
    return;
  }
  // sword
  for (let i = 0; i < 8; i++) p(6 + i, 9 - i, 2, 2, i % 2 ? head[0] : head[1]);
  p(3, 10, 5, 2, '#5a3a1a'); p(5, 8, 2, 5, '#5a3a1a'); p(2, 12, 3, 3, wood);
}
