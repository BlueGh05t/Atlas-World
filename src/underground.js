// Underground: ore veins, gravel pockets, and winding caves (some open to the surface).
import { B } from './blocks.js';
import { W, D, H, SEA } from './world.js';
import { rng } from './noise.js';

const isRock = (b) => b === B.STONE || b === B.DEEPSTONE;

// [block, veins, minY, maxY, size]
const ORES = [
  [B.GRAVEL, 2600, 4, 60, 10],
  [B.COAL_ORE, 9000, 4, 60, 7],
  [B.COPPER_ORE, 4200, 4, 44, 6],
  [B.IRON_ORE, 4200, 3, 36, 5],
  [B.GOLD_ORE, 1300, 2, 18, 4],
  [B.GEM_ORE, 480, 2, 11, 3],
];

export function placeOres(world, hm) {
  const r = rng(4242);
  for (const [id, veins, minY, maxY, size] of ORES) {
    for (let v = 0; v < veins; v++) {
      let x = Math.floor(r() * W), z = Math.floor(r() * D);
      const top = hm[x + z * W] - 4;
      const hi = Math.min(maxY, top);
      if (hi <= minY) continue;
      let y = minY + Math.floor(r() * (hi - minY));
      const n = 1 + Math.floor(r() * size);
      for (let k = 0; k < n; k++) {
        if (isRock(world.get(x, y, z))) world.g(x, y, z, id);
        const d = Math.floor(r() * 6);
        if (d === 0) x++; else if (d === 1) x--; else if (d === 2) z++; else if (d === 3) z--; else if (d === 4) y++; else y--;
        if (y < 1) y = 1;
      }
    }
  }
}

export function carveCaves(world, hm, reserved) {
  const r = rng(777);
  const near = (x, z, rad) => {
    for (let dz = -rad; dz <= rad; dz += rad) for (let dx = -rad; dx <= rad; dx += rad) {
      const xx = x + dx, zz = z + dz;
      if (xx < 0 || zz < 0 || xx >= W || zz >= D || reserved[xx + zz * W]) return true;
    }
    return false;
  };
  const carve = (cx, cy, cz, rad, entrance) => {
    const r2 = rad * rad;
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) {
      if (y < 2) continue;
      for (let z = Math.floor(cz - rad); z <= cz + rad; z++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        if (x < 1 || z < 1 || x >= W - 1 || z >= D - 1) continue;
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz;
        if (dx * dx + dy * dy + dz * dz > r2) continue;
        const col = x + z * W;
        if (reserved[col]) continue;
        const top = hm[col];
        if (top <= SEA + 1) { if (y > top - 4) continue; }            // never break into the sea or beaches
        else if (!entrance && y > top - 3) continue;                   // keep a roof
        const b = world.get(x, y, z);
        if (b === B.AIR || b === B.WATER || b === B.BEDROCK) continue;
        if (world.get(x, y + 1, z) === B.WATER) continue;
        world.g(x, y, z, B.AIR);
        if (y === top) hm[col] = top - 1; // keep heightmap roughly right for decoration
      }
    }
  };
  const worms = 340;
  for (let w = 0; w < worms; w++) {
    let x = 8 + r() * (W - 16), z = 8 + r() * (D - 16);
    const col = Math.floor(x) + Math.floor(z) * W;
    const top = hm[col];
    if (top <= SEA + 1 || near(Math.floor(x), Math.floor(z), 6)) continue;
    const entrance = r() < 0.22;
    let y = entrance ? top + 1 : 6 + r() * Math.max(2, top - 12);
    let yaw = r() * Math.PI * 2, pitch = entrance ? -0.6 : (r() - 0.5) * 0.4;
    const len = 60 + Math.floor(r() * 120);
    let rad = 1.6 + r() * 1.4;
    for (let s = 0; s < len; s++) {
      x += Math.cos(yaw) * Math.cos(pitch); z += Math.sin(yaw) * Math.cos(pitch); y += Math.sin(pitch);
      yaw += (r() - 0.5) * 0.5; pitch = pitch * 0.85 + (r() - 0.5) * 0.25;
      if (entrance && s > 12) { pitch = Math.max(pitch, -0.2); }
      if (y < 4) pitch = Math.abs(pitch);
      rad = Math.max(1.3, Math.min(3.4, rad + (r() - 0.5) * 0.3));
      if (s % 40 === 20 && r() < 0.35) carve(x, y, z, rad + 2.2, false); // little caverns
      carve(x, y, z, rad, entrance && s < 14);
      if (x < 4 || z < 4 || x > W - 5 || z > D - 5) break;
    }
  }
}
