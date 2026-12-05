// Building helpers used by world generation and the region landmark builders.
import { B } from './blocks.js';
import { W, D, H } from './world.js';

export class Builder {
  constructor(world, hm, reserved) {
    this.w = world; this.hm = hm; this.reserved = reserved;
  }
  set(x, y, z, id) { x |= 0; y |= 0; z |= 0; this.w.g(x, y, z, id); this.mark(x, z); }
  get(x, y, z) { return this.w.get(x | 0, y | 0, z | 0); }
  mark(x, z) { if (x >= 0 && z >= 0 && x < W && z < D) this.reserved[x + z * W] = 1; }
  ground(x, z) { x = Math.max(0, Math.min(W - 1, x | 0)); z = Math.max(0, Math.min(D - 1, z | 0)); return this.hm[x + z * W]; }

  fill(x0, y0, z0, x1, y1, z1, id) {
    const [ax, bx] = x0 < x1 ? [x0, x1] : [x1, x0];
    const [ay, by] = y0 < y1 ? [y0, y1] : [y1, y0];
    const [az, bz] = z0 < z1 ? [z0, z1] : [z1, z0];
    for (let y = ay | 0; y <= by; y++) for (let z = az | 0; z <= bz; z++) for (let x = ax | 0; x <= bx; x++) this.set(x, y, z, id);
  }
  clear(x0, y0, z0, x1, y1, z1) { this.fill(x0, y0, z0, x1, y1, z1, B.AIR); }
  // four walls (no floor/ceiling)
  walls(x0, y0, z0, x1, y1, z1, id) {
    this.fill(x0, y0, z0, x1, y1, z0, id); this.fill(x0, y0, z1, x1, y1, z1, id);
    this.fill(x0, y0, z0, x0, y1, z1, id); this.fill(x1, y0, z0, x1, y1, z1, id);
  }
  // make a flat patch of ground at height y and clear everything above it
  flatten(x0, z0, x1, z1, y, top = B.GRASS, under = B.DIRT) {
    for (let z = z0 | 0; z <= z1; z++) for (let x = x0 | 0; x <= x1; x++) {
      if (x < 0 || z < 0 || x >= W || z >= D) continue;
      for (let yy = 1; yy < y - 3; yy++) if (this.w.get(x, yy, z) === B.AIR || this.w.get(x, yy, z) === B.WATER) this.w.g(x, yy, z, B.STONE);
      for (let yy = Math.max(1, y - 3); yy < y; yy++) this.w.g(x, yy, z, under);
      this.w.g(x, y, z, top);
      for (let yy = y + 1; yy < H; yy++) this.w.g(x, yy, z, B.AIR);
      this.hm[x + z * W] = y;
      this.mark(x, z);
    }
  }
  // set a surface material without changing height
  paint(x0, z0, x1, z1, id) {
    for (let z = z0 | 0; z <= z1; z++) for (let x = x0 | 0; x <= x1; x++) this.set(x, this.ground(x, z), z, id);
  }
  disc(cx, cz, y, r, id) {
    const r2 = r * r;
    for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
      if (dx * dx + dz * dz <= r2) this.set(x, y, z, id);
    }
  }
  ring(cx, cz, y, r, id, thick = 1) {
    const r2 = r * r, ri = (r - thick) * (r - thick);
    for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz, d = dx * dx + dz * dz;
      if (d <= r2 && d > ri) this.set(x, y, z, id);
    }
  }
  cyl(cx, cz, y0, y1, r, id, hollow = false) {
    for (let y = y0; y <= y1; y++) hollow ? this.ring(cx, cz, y, r, id) : this.disc(cx, cz, y, r, id);
  }
  cone(cx, cz, y0, r, h, id) {
    for (let i = 0; i < h; i++) this.disc(cx, cz, y0 + i, Math.max(0.5, r * (1 - i / h)), id);
  }
  // square pyramid spire
  spire(x0, z0, size, y0, h, id) {
    for (let i = 0; i < h; i++) {
      const inset = Math.floor((i / h) * (size / 2));
      this.fill(x0 + inset, y0 + i, z0 + inset, x0 + size - 1 - inset, y0 + i, z0 + size - 1 - inset, id);
    }
  }
  dome(cx, cy, cz, r, id) {
    for (let y = 0; y <= r; y++) {
      const rr = Math.sqrt(Math.max(0, r * r - y * y));
      this.disc(cx, cz, cy + y, rr + 0.3, id);
    }
  }
  // onion dome: bulb wider than its base, pointed top
  onion(cx, cy, cz, r, id) {
    const prof = [0.55, 0.85, 1.0, 1.0, 0.9, 0.7, 0.45, 0.25];
    prof.forEach((k, i) => this.disc(cx, cz, cy + i, Math.max(0.5, r * k), id));
    this.set(Math.floor(cx), cy + prof.length, Math.floor(cz), id);
  }
  // gable roof over a rectangle, ridge along 'x' or 'z'
  gable(x0, z0, x1, z1, y, id, axis = 'x', gableWall = null) {
    const span = axis === 'x' ? (z1 - z0) : (x1 - x0);
    const layers = Math.ceil((span + 1) / 2);
    for (let i = 0; i < layers; i++) {
      if (axis === 'x') {
        this.fill(x0, y + i, z0 + i, x1, y + i, z0 + i, id);
        this.fill(x0, y + i, z1 - i, x1, y + i, z1 - i, id);
        if (gableWall !== null && z1 - i - 1 >= z0 + i + 1) {
          this.fill(x0 + 1, y + i, z0 + i + 1, x0 + 1, y + i, z1 - i - 1, gableWall);
          this.fill(x1 - 1, y + i, z0 + i + 1, x1 - 1, y + i, z1 - i - 1, gableWall);
        }
      } else {
        this.fill(x0 + i, y + i, z0, x0 + i, y + i, z1, id);
        this.fill(x1 - i, y + i, z0, x1 - i, y + i, z1, id);
        if (gableWall !== null && x1 - i - 1 >= x0 + i + 1) {
          this.fill(x0 + i + 1, y + i, z0 + 1, x1 - i - 1, y + i, z0 + 1, gableWall);
          this.fill(x0 + i + 1, y + i, z1 - 1, x1 - i - 1, y + i, z1 - 1, gableWall);
        }
      }
    }
    return y + layers;
  }
  // low hip roof (flat-topped pyramid)
  hip(x0, z0, x1, z1, y, id, maxLayers = 99) {
    let i = 0;
    while (x0 + i <= x1 - i && z0 + i <= z1 - i && i < maxLayers) {
      this.fill(x0 + i, y + i, z0 + i, x1 - i, y + i, z1 - i, id);
      i++;
    }
    return y + i;
  }

  /**
   * A simple building: hollow walls, windows, a door, floors, and a roof.
   * face: which side the door is on: 'n' (-z), 's' (+z), 'e' (+x), 'w' (-x)
   */
  house(x0, z0, w, d, y, opts = {}) {
    const { floors = 2, wall = B.WHITE, roof = B.ROOF, roofType = 'gable', face = 's', floorH = 3,
      trim = null, window = B.GLASS, axis = (w >= d ? 'x' : 'z'), flatEdge = null, lamp = false } = opts;
    const x1 = x0 + w - 1, z1 = z0 + d - 1;
    const top = y + floors * floorH;
    this.fill(x0, y, z0, x1, y, z1, B.PLANKS);             // ground floor
    this.walls(x0, y + 1, z0, x1, top, z1, wall);
    for (let f = 1; f < floors; f++) this.fill(x0 + 1, y + f * floorH, z0 + 1, x1 - 1, y + f * floorH, z1 - 1, B.PLANKS);
    // windows
    for (let f = 0; f < floors; f++) {
      const wy = y + f * floorH + 2;
      for (let x = x0 + 2; x <= x1 - 2; x += 2) { this.set(x, wy, z0, window); this.set(x, wy, z1, window); }
      for (let z = z0 + 2; z <= z1 - 2; z += 2) { this.set(x0, wy, z, window); this.set(x1, wy, z, window); }
    }
    if (trim !== null) { this.walls(x0, top, z0, x1, top, z1, trim); }
    // door
    const mx = Math.floor((x0 + x1) / 2), mz = Math.floor((z0 + z1) / 2);
    const door = { s: [mx, z1], n: [mx, z0], e: [x1, mz], w: [x0, mz] }[face];
    this.set(door[0], y + 1, door[1], B.AIR); this.set(door[0], y + 2, door[1], B.AIR);
    if (lamp) {
      const off = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[face];
      this.set(door[0] + off[0] + 1, y + 3, door[1] + off[1], B.LANTERN);
    }
    // roof
    if (roofType === 'gable') this.gable(x0 - 1, z0 - 1, x1 + 1, z1 + 1, top + 1, roof, axis, wall);
    else if (roofType === 'hip') this.hip(x0 - 1, z0 - 1, x1 + 1, z1 + 1, top + 1, roof, 3);
    else if (roofType === 'flat') { this.fill(x0, top + 1, z0, x1, top + 1, z1, roof); if (flatEdge !== null) this.walls(x0, top + 2, z0, x1, top + 2, z1, flatEdge); }
    return top;
  }

  tree(x, y, z, r = Math.random) {
    const h = 4 + Math.floor(r() * 3);
    for (let i = 1; i <= h; i++) this.w.g(x, y + i, z, B.LOG);
    for (let dy = h - 2; dy <= h + 1; dy++) {
      const rad = dy > h ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy > h - 1 || r() < 0.5)) continue;
        if (this.w.get(x + dx, y + dy, z + dz) === B.AIR) this.w.g(x + dx, y + dy, z + dz, B.LEAVES);
      }
    }
  }
  palm(x, y, z, r = Math.random) {
    const h = 6 + Math.floor(r() * 4);
    let ox = 0, oz = 0;
    const lean = r() < 0.5 ? [1, 0] : [0, 1];
    for (let i = 1; i <= h; i++) {
      if (i === Math.floor(h * 0.6) && r() < 0.6) { ox += lean[0]; oz += lean[1]; }
      this.w.g(x + ox, y + i, z + oz, B.PALM_LOG);
    }
    const tx = x + ox, ty = y + h, tz = z + oz;
    this.w.g(tx, ty + 1, tz, B.PALM_LEAVES);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      this.w.g(tx + dx, ty + 1, tz + dz, B.PALM_LEAVES);
      this.w.g(tx + dx * 2, ty, tz + dz * 2, B.PALM_LEAVES);
      if (dx === 0 || dz === 0) this.w.g(tx + dx * 3, ty - 1, tz + dz * 3, B.PALM_LEAVES);
    }
  }
  lamp(x, y, z, post = B.DARKWOOD) {
    this.set(x, y + 1, z, post); this.set(x, y + 2, z, post); this.set(x, y + 3, z, B.LANTERN);
  }
}
