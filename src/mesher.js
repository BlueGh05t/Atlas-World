// Builds three.js geometry for one 16x16 column chunk, with simple ambient occlusion.
import * as THREE from 'three';
import { BLOCKS, OPAQUE, B } from './blocks.js';
import { TILE, tileUV } from './textures.js';
import { H, CHUNK } from './world.js';

// faces: normal, 4 corners (BL, BR, TR, TL seen from outside), shade, texture key
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.82, t: 'side' },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.82, t: 'side' },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0, t: 'top' },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.55, t: 'bottom' },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.7, t: 'front' },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.7, t: 'front' },
];
const AO = [0.45, 0.65, 0.82, 1.0];

// group index per render type
const GROUP = { cube: 0, glass: 2, leaves: 1, cross: 1, water: 2, glow: 3 };

// precompute per-block per-face UVs
let UVS = null;
function prepUVs() {
  UVS = [];
  for (let id = 0; id < BLOCKS.length; id++) {
    const d = BLOCKS[id];
    if (!d.tex) { UVS[id] = null; continue; }
    UVS[id] = FACES.map(f => {
      const key = f.t === 'front' ? (d.tex.front || d.tex.side) : d.tex[f.t];
      return tileUV(TILE[key]);
    });
  }
}

class Buf {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
  quad(p, uv, cols, flip) {
    const b = this.n;
    for (let i = 0; i < 4; i++) { this.pos.push(p[i][0], p[i][1], p[i][2]); this.uv.push(uv[i][0], uv[i][1]); this.col.push(cols[i], cols[i], cols[i]); }
    if (flip) this.idx.push(b + 1, b + 2, b + 3, b + 1, b + 3, b);
    else this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    this.n += 4;
  }
  geometry() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

export function meshChunk(world, cx, cz) {
  if (!UVS) prepUVs();
  const bufs = [new Buf(), new Buf(), new Buf(), new Buf()];
  const x0 = cx * CHUNK, z0 = cz * CHUNK;
  const get = (x, y, z) => world.get(x, y, z);
  const op = (x, y, z) => OPAQUE[world.get(x, y, z)];
  const p = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const cols = [0, 0, 0, 0];
  const uvq = [[0, 0], [0, 0], [0, 0], [0, 0]];

  // find the max height in this chunk to skip empty air
  let maxY = 0;
  for (let y = H - 1; y >= 0 && !maxY; y--)
    for (let z = 0; z < CHUNK && !maxY; z++) for (let x = 0; x < CHUNK; x++) if (get(x0 + x, y, z0 + z) !== B.AIR) { maxY = y; break; }

  // Underground darkness: below the original ground surface it gets darker, lanterns light it up.
  const hm = world.hm;
  const lamps = [];
  for (const i of world.lanterns) {
    const lx = i % 512, lz = Math.floor(i / 512) % 512;
    if (lx >= x0 - 8 && lx < x0 + CHUNK + 8 && lz >= z0 - 8 && lz < z0 + CHUNK + 8) lamps.push(lx + 0.5, Math.floor(i / (512 * 512)) + 0.5, lz + 0.5);
  }
  const lightAt = (x, y, z) => {
    if (!hm || x < 0 || z < 0 || x >= 512 || z >= 512) return 1;
    const depth = hm[x + z * 512] - y;
    let L = depth <= 1 ? 1 : Math.max(0.2, 1 - (depth - 1) * 0.16);
    if (L < 1) for (let k = 0; k < lamps.length; k += 3) {
      const dx = lamps[k] - x - 0.5, dy = lamps[k + 1] - y - 0.5, dz = lamps[k + 2] - z - 0.5;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 9) L = Math.max(L, 1 - d / 9);
    }
    return L;
  };

  for (let y = 0; y <= maxY; y++) for (let lz = 0; lz < CHUNK; lz++) for (let lx = 0; lx < CHUNK; lx++) {
    const x = x0 + lx, z = z0 + lz;
    const id = get(x, y, z);
    if (id === B.AIR) continue;
    const d = BLOCKS[id];
    const g = GROUP[d.render];
    const buf = bufs[g];

    if (d.render === 'cross') {
      const [u0, v0, u1, v1] = UVS[id][0];
      const i = 0.15, k = 1 - i;
      const quads = [[[i, 0, i], [k, 0, k], [k, 1, k], [i, 1, i]], [[k, 0, i], [i, 0, k], [i, 1, k], [k, 1, i]]];
      for (const q of quads) {
        for (let n = 0; n < 4; n++) { p[n][0] = x + q[n][0]; p[n][1] = y + q[n][1]; p[n][2] = z + q[n][2]; }
        uvq[0] = [u0, v0]; uvq[1] = [u1, v0]; uvq[2] = [u1, v1]; uvq[3] = [u0, v1];
        buf.quad(p, uvq, [0.9, 0.9, 0.9, 0.9], false);
      }
      continue;
    }

    const isWater = id === B.WATER;
    for (let f = 0; f < 6; f++) {
      const F = FACES[f];
      const nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2];
      const nb = get(nx, ny, nz);
      if (isWater) { if (nb === B.WATER || OPAQUE[nb]) continue; }
      else if (OPAQUE[nb]) continue;
      else if (nb === id && (d.render === 'glass' || d.render === 'leaves')) continue;
      if (ny >= H && f !== 2) continue;

      const [u0, v0, u1, v1] = UVS[id][f];
      let topLower = 0;
      if (isWater && get(x, y + 1, z) !== B.WATER) topLower = 0.12;
      // AO per corner
      const ax = F.n[0] !== 0 ? 1 : 0, ay = F.n[1] !== 0 ? 1 : 0;
      const FL = (d.render === 'glow' || isWater) ? 1 : lightAt(nx, ny, nz);
      for (let k = 0; k < 4; k++) {
        const c = F.c[k];
        p[k][0] = x + c[0]; p[k][1] = y + c[1] - (c[1] === 1 ? topLower : 0); p[k][2] = z + c[2];
        if (d.render === 'glow' || isWater) { cols[k] = isWater ? F.s : 1; continue; }
        // tangent axes
        let s1, s2, cc;
        const dx = c[0] ? 1 : -1, dy = c[1] ? 1 : -1, dz = c[2] ? 1 : -1;
        if (ax) { s1 = op(nx, y + dy, z); s2 = op(nx, y, z + dz); cc = op(nx, y + dy, z + dz); }
        else if (ay) { s1 = op(x + dx, ny, z); s2 = op(x, ny, z + dz); cc = op(x + dx, ny, z + dz); }
        else { s1 = op(x + dx, y, nz); s2 = op(x, y + dy, nz); cc = op(x + dx, y + dy, nz); }
        const ao = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
        cols[k] = AO[ao] * F.s * FL;
      }
      uvq[0] = [u0, v0]; uvq[1] = [u1, v0]; uvq[2] = [u1, v1]; uvq[3] = [u0, v1];
      buf.quad(p, uvq, cols, cols[0] + cols[2] < cols[1] + cols[3]);
    }
  }
  return bufs.map(b => b.geometry());
}
