// City zones: each city owns the land around its buildings; the wild land between the cities is "The Wilds".
import { W, D } from './world.js';

export const WILDS = 4;
export const ZONES = [
  { name: 'Tallinn', sub: 'Estonia', flag: 'ee' },
  { name: 'Skopje', sub: 'North Macedonia', flag: 'mk' },
  { name: 'San Diego', sub: 'California, USA', flag: 'us' },
  { name: 'Treasure Island', sub: 'Florida, USA', flag: 'us' },
  { name: 'The Wilds', sub: 'Forest between the cities', flag: 'wilds' },
];

export const ZC = 4;                       // zone cell size in blocks
export const ZW = W / ZC, ZD = D / ZC;     // 128 x 128 cells
const quad = (x, z) => (x < 256 ? 0 : 1) + (z < 256 ? 0 : 2);
const NEAR = 3;   // cells (12 blocks) of city around its buildings
const BAND = 84;  // blocks either side of the middle lines where The Wilds can be

// Built land (reserved columns and landmark circles) belongs to its city.
// In the middle band of the world, land more than NEAR cells from any city's
// buildings is The Wilds. Outer coasts and mountains stay with their city.
export function computeZones(reserved, places) {
  const N = ZW * ZD;
  const label = new Int8Array(N).fill(-1), dist = new Int16Array(N).fill(9999);
  const queue = [];
  const seed = (cx, cz) => {
    const i = cx + cz * ZW;
    if (label[i] >= 0) return;
    label[i] = quad(cx * ZC + 2, cz * ZC + 2); dist[i] = 0; queue.push(i);
  };
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (reserved[x + z * W]) seed(x >> 2, z >> 2);
  for (const p of places) {
    for (let z = p.z - p.r; z <= p.z + p.r; z += 2) for (let x = p.x - p.r; x <= p.x + p.r; x += 2) {
      if (x >= 0 && z >= 0 && x < W && z < D && (x - p.x) ** 2 + (z - p.z) ** 2 <= p.r * p.r) seed(x >> 2, z >> 2);
    }
  }
  // grow each city outwards (8-neighbour flood fill = distance in cells)
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h], cx = i % ZW, cz = (i / ZW) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, z = cz + dz;
      if (x < 0 || z < 0 || x >= ZW || z >= ZD) continue;
      const j = x + z * ZW;
      if (label[j] >= 0) continue;
      label[j] = label[i]; dist[j] = dist[i] + 1; queue.push(j);
    }
  }
  const zones = new Uint8Array(N);
  for (let cz = 0; cz < ZD; cz++) for (let cx = 0; cx < ZW; cx++) {
    const i = cx + cz * ZW, wx = cx * ZC + 2, wz = cz * ZC + 2;
    const band = Math.min(Math.abs(wx - 256), Math.abs(wz - 256)) < BAND;
    zones[i] = !band ? quad(wx, wz) : dist[i] > NEAR ? WILDS : label[i];
  }
  // tidy: a lone cell takes the zone most of its neighbours have
  const out = zones.slice();
  for (let cz = 1; cz < ZD - 1; cz++) for (let cx = 1; cx < ZW - 1; cx++) {
    const c = zones[cx + cz * ZW], n = [0, 0, 0, 0, 0];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) n[zones[cx + dx + (cz + dz) * ZW]]++;
    if (n[c] <= 2) out[cx + cz * ZW] = n.indexOf(Math.max(...n));
  }
  return out;
}

export function zoneAt(zones, x, z) {
  const cx = Math.max(0, Math.min(ZW - 1, Math.floor(x / ZC))), cz = Math.max(0, Math.min(ZD - 1, Math.floor(z / ZC)));
  return zones[cx + cz * ZW];
}
