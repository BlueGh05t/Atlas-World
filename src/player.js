// Physics bodies, players, inventory and voxel ray casting.
import * as THREE from 'three';
import { B, BLOCKS, I, ITEMS } from './blocks.js';

export class Body {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.onGround = false; this.inWater = false; this.headInWater = false;
  }
  collides(world, px = this.pos.x, py = this.pos.y, pz = this.pos.z) {
    const hw = this.w / 2;
    const x0 = Math.floor(px - hw), x1 = Math.floor(px + hw - 1e-6);
    const y0 = Math.floor(py), y1 = Math.floor(py + this.h - 1e-6);
    const z0 = Math.floor(pz - hw), z1 = Math.floor(pz + hw - 1e-6);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (world.solid(x, y, z)) return true;
    return false;
  }
  moveAxis(world, axis, d) {
    if (d === 0) return false;
    const p = this.pos, hw = this.w / 2;
    p[axis] += d;
    if (!this.collides(world)) return false;
    if (axis === 'y') {
      if (d < 0) { p.y = Math.floor(p.y) + 1; this.onGround = true; }
      else p.y = Math.floor(p.y + this.h) - this.h - 1e-3;
      this.vel.y = 0;
    } else {
      if (d > 0) p[axis] = Math.floor(p[axis] + hw) - hw - 1e-3;
      else p[axis] = Math.floor(p[axis] - hw) + 1 + hw + 1e-3;
      if (this.collides(world)) p[axis] -= d; // safety: undo
    }
    return true;
  }
  step(world, dt) {
    let bx = false, bz = false;
    this.onGround = false;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt / 0.4));
    const sdt = dt / n;
    for (let i = 0; i < n; i++) {
      this.moveAxis(world, 'y', this.vel.y * sdt);
      bx = this.moveAxis(world, 'x', this.vel.x * sdt) || bx;
      bz = this.moveAxis(world, 'z', this.vel.z * sdt) || bz;
    }
    if (!this.onGround && this.vel.y <= 0 && this.collides(world, this.pos.x, this.pos.y - 0.02, this.pos.z)) this.onGround = true;
    const feet = world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.3), Math.floor(this.pos.z));
    const head = world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + this.h * 0.85), Math.floor(this.pos.z));
    this.inWater = feet === B.WATER || head === B.WATER;
    this.headInWater = head === B.WATER;
    return { bx, bz };
  }
}

export const MAX_HEARTS = 6;

export class Player extends Body {
  constructor(name, model, color) {
    super(0.6, 1.8);
    this.name = name; this.model = model; this.color = color;
    this.yaw = 0; this.pitch = -0.15;
    this.hearts = MAX_HEARTS; this.invuln = 0; this.sinceHit = 99;
    this.inv = new Map(); this.order = []; this.sel = 0;
    this.creative = false;
    this.breaking = null;      // {x,y,z,t}
    this.target = null;        // ray hit
    this.swingT = 0; this.attackCd = 0;
    this.menu = null;          // crafting menu state {i}
    this.camDist = 4.2; this.firstPerson = false;
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.08, 420);
  }
  forward(v = new THREE.Vector3()) {
    const cp = Math.cos(this.pitch);
    return v.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }
  eye(v = new THREE.Vector3()) { return v.set(this.pos.x, this.pos.y + 1.62, this.pos.z); }

  // ---- inventory ----
  count(id) { return this.creative && id < 100 ? 999 : (this.inv.get(id) || 0); }
  add(id, n = 1) {
    if (this.creative && id < 100) return;
    const had = this.inv.get(id) || 0;
    this.inv.set(id, had + n);
    if (!had) this.order.push(id);
  }
  remove(id, n = 1) {
    if (this.creative && id < 100) return true;
    const had = this.inv.get(id) || 0;
    if (had < n) return false;
    if (had === n) {
      this.inv.delete(id);
      const k = this.order.indexOf(id);
      this.order.splice(k, 1);
      if (this.sel >= this.order.length) this.sel = Math.max(0, this.order.length - 1);
      else if (k < this.sel) this.sel--;
    } else this.inv.set(id, had - n);
    return true;
  }
  held() { return this.order[this.sel] ?? null; }
  bestTool(kind) {
    let best = 1;
    for (const id of this.order) { const it = ITEMS[id]; if (it && it.tool === kind) best = Math.max(best, it.speed); }
    return best;
  }
  damage() {
    let d = 1;
    for (const id of this.order) { const it = ITEMS[id]; if (it && it.damage) d = Math.max(d, it.damage); }
    return d;
  }
  breakTime(id) {
    const d = BLOCKS[id];
    if (!d || d.hardness === Infinity) return Infinity;
    if (this.creative) return 0.12;
    let t = d.hardness * 0.75;
    if (d.tool) t /= this.bestTool(d.tool);
    return Math.max(0.08, t);
  }
  serialize() {
    return { pos: this.pos.toArray(), yaw: this.yaw, pitch: this.pitch, hearts: this.hearts, inv: this.order.map(id => [id, this.inv.get(id)]), sel: this.sel };
  }
  restore(s) {
    this.pos.fromArray(s.pos); this.yaw = s.yaw; this.pitch = s.pitch; this.hearts = s.hearts || MAX_HEARTS;
    this.inv.clear(); this.order = [];
    for (const [id, n] of s.inv) { this.inv.set(id, n); this.order.push(id); }
    this.sel = Math.min(s.sel || 0, Math.max(0, this.order.length - 1));
  }
}

// Amanatides-Woo voxel traversal. Returns the first targetable block.
export function raycast(world, o, d, maxDist) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = sx ? Math.abs(1 / d.x) : Infinity, tdy = sy ? Math.abs(1 / d.y) : Infinity, tdz = sz ? Math.abs(1 / d.z) : Infinity;
  let tmx = sx > 0 ? (x + 1 - o.x) * tdx : sx < 0 ? (o.x - x) * tdx : Infinity;
  let tmy = sy > 0 ? (y + 1 - o.y) * tdy : sy < 0 ? (o.y - y) * tdy : Infinity;
  let tmz = sz > 0 ? (z + 1 - o.z) * tdz : sz < 0 ? (o.z - z) * tdz : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  while (t <= maxDist) {
    const id = world.get(x, y, z);
    if (id !== B.AIR && id !== B.WATER && world.inBounds(x, y, z)) return { x, y, z, nx, ny, nz, id, dist: t };
    if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
    else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
    else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
  }
  return null;
}
