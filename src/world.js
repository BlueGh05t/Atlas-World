// Voxel world storage.
import { B, SOLID } from './blocks.js';

export const W = 512, D = 512, H = 96, SEA = 20;
export const CHUNK = 16;
export const CX = W / CHUNK, CZ = D / CHUNK;

export class World {
  constructor() {
    this.data = new Uint8Array(W * D * H);
    this.edits = new Map();          // idx -> block id (player changes, saved)
    this.dirty = new Set();          // chunk keys needing a re-mesh
    this.lanterns = new Set();       // idx of light-giving blocks (keeps monsters away)
    this.genMode = true;             // during generation we skip bookkeeping
  }
  idx(x, y, z) { return x + W * (z + D * y); }
  inBounds(x, y, z) { return x >= 0 && z >= 0 && x < W && z < D && y >= 0 && y < H; }

  get(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= H) return B.AIR;
    if (x < 0 || z < 0 || x >= W || z >= D) return B.STONE; // invisible edge
    return this.data[x + W * (z + D * y)];
  }
  // Generation-time setter (no chunk bookkeeping)
  g(x, y, z, id) {
    if (x < 0 || z < 0 || x >= W || z >= D || y < 0 || y >= H) return;
    this.data[x + W * (z + D * y)] = id;
  }
  set(x, y, z, id, byPlayer = false) {
    if (!this.inBounds(x, y, z)) return;
    const i = this.idx(x, y, z);
    const old = this.data[i];
    if (old === id) return;
    this.data[i] = id;
    if (old === B.LANTERN || old === B.LIGHT) this.lanterns.delete(i);
    if (id === B.LANTERN || id === B.LIGHT) this.lanterns.add(i);
    if (byPlayer) this.edits.set(i, id);
    const cx = x >> 4, cz = z >> 4;
    this.dirty.add(cx + ',' + cz);
    if (old === B.LANTERN || old === B.LIGHT || id === B.LANTERN || id === B.LIGHT) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const a = cx + dx, c = cz + dz;
        if (a >= 0 && c >= 0 && a < CX && c < CZ) this.dirty.add(a + ',' + c);
      }
    }
    const lx = x & 15, lz = z & 15;
    if (lx === 0 && cx > 0) this.dirty.add((cx - 1) + ',' + cz);
    if (lx === 15 && cx < CX - 1) this.dirty.add((cx + 1) + ',' + cz);
    if (lz === 0 && cz > 0) this.dirty.add(cx + ',' + (cz - 1));
    if (lz === 15 && cz < CZ - 1) this.dirty.add(cx + ',' + (cz + 1));
  }
  // Solid check for physics (outside the map counts as a wall)
  solid(x, y, z) {
    if (x < 0 || z < 0 || x >= W || z >= D) return true;
    if (y < 0) return true;
    if (y >= H) return false;
    return SOLID[this.data[x + W * (z + D * y)]] === 1;
  }
  // y of the highest block that is solid or water, -1 if none
  top(x, z) {
    for (let y = H - 1; y >= 0; y--) {
      const b = this.get(x, y, z);
      if (b !== B.AIR && SOLID[b] || b === B.WATER) return y;
    }
    return -1;
  }
  topSolid(x, z) {
    for (let y = H - 1; y >= 0; y--) if (SOLID[this.get(x, y, z)]) return y;
    return -1;
  }
  scanLanterns() {
    this.lanterns.clear();
    const n = this.data.length;
    for (let i = 0; i < n; i++) { const b = this.data[i]; if (b === B.LANTERN || b === B.LIGHT) this.lanterns.add(i); }
  }
  applyEdits(edits) {
    for (const [i, id] of edits) {
      this.data[i] = id;
      this.edits.set(i, id);
    }
  }
}
