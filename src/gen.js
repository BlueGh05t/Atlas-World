// World generation: terrain for the four regions, landmarks, and decoration.
import { B } from './blocks.js';
import { World, W, D, H, SEA } from './world.js';
import { fbm, hash2, rng, smoothstep, lerp } from './noise.js';
import { Builder } from './build.js';
import { placeOres, carveCaves } from './underground.js';
import { computeZones, zoneAt, WILDS } from './zones.js';
import * as tallinn from './regions/tallinn.js';
import * as skopje from './regions/skopje.js';
import * as sandiego from './regions/sandiego.js';
import * as treasure from './regions/treasure.js';

export const REGIONS = [tallinn, skopje, sandiego, treasure]; // NW, NE, SW, SE

// ---------- Terrain height functions ----------
export const riverZ = (x) => 128 + 10 * Math.sin(x * 0.02);

function hTallinn(x, z) {
  let h = 22.5 + fbm(x * 0.03, z * 0.03, 1) * 4;
  const coast = 34 + (fbm(x * 0.05, 3, 2) - 0.5) * 16;
  if (z < coast + 6) h = lerp(h, 12, smoothstep(coast + 6, coast - 8, z));
  if (z >= coast + 6 && z < coast + 14) h = Math.min(h, 22.4);
  const dx = (x - 78) / 34, dz = (z - 110) / 26;
  const d = Math.sqrt(dx * dx + dz * dz);
  h = lerp(h, 33.5, smoothstep(1.05, 0.88, d));
  return h;
}
function hSkopje(x, z) {
  let h = 23 + fbm(x * 0.025, z * 0.025, 5) * 4;
  h += smoothstep(70, 0, z) * (8 + fbm(x * 0.04, z * 0.04, 6) * 16);
  h += smoothstep(460, 511, x) * (6 + fbm(x * 0.05, z * 0.05, 7) * 14);
  const rd = Math.abs(z - riverZ(x));
  h = lerp(h, 22.5, smoothstep(34, 16, rd));
  const vx = (x - 390) / 52, vz = (z - 220) / 36;
  h += 40 * Math.exp(-(vx * vx + vz * vz) * 1.6) * smoothstep(12, 40, rd);
  const kx = (x - 335) / 24, kz = (z - 82) / 18;
  const kd = Math.sqrt(kx * kx + kz * kz);
  h = lerp(h, 31.5, smoothstep(1.15, 0.8, kd));
  if (rd < 9) h = lerp(15, 22.5, smoothstep(5, 9, rd));
  return Math.min(h, 66);
}
export function inBay(x, z) {
  const dx = (x - 112) / 38, dz = (z - 426) / 52;
  return dx * dx * dx * dx + dz * dz * dz * dz;
}
export const sdCoastX = (z) => 30 + (fbm(3, z * 0.04, 10) - 0.5) * 10;
function hSanDiego(x, z) {
  let h = 24 + fbm(x * 0.03, z * 0.03, 9) * 5;
  h += smoothstep(120, 250, x) * smoothstep(400, 280, z) * 5;
  const cx = sdCoastX(z);
  if (x < cx) h = lerp(21, 11, smoothstep(cx, cx - 12, x));
  else if (x < cx + 12) h = lerp(21.3, h, smoothstep(cx, cx + 12, x));
  if (x >= cx && x < 74 && z > 372 && z < 486) h = Math.min(h, 22.3);
  if (z > 484) h = lerp(h, 11, smoothstep(484, 498, z));
  const bay = inBay(x, z);
  if (bay < 1.8) h = lerp(h, 14, smoothstep(1.8, 0.95, bay));
  return h;
}
function hTreasure(x, z) {
  let h = 22.4 + fbm(x * 0.03, z * 0.03, 13) * 1.5;
  const bayN = 322 + (fbm(x * 0.05, 1, 14) - 0.5) * 8, bayS = 368;
  if (z > bayN - 4 && z < bayS + 3) {
    const depth = smoothstep(bayN - 4, bayN + 4, z) * smoothstep(bayS + 3, bayS - 3, z);
    h = lerp(h, 16, depth);
    if (fbm(x * 0.09, z * 0.09, 15) > 0.7 && z < bayS - 6 && z > bayN + 4) h = Math.max(h, 21.5);
  }
  if (z >= bayS + 3) h = 22.4;
  if (z > 404) h = 21.4;
  if (z > 452) h = lerp(21.4, 10, smoothstep(452, 505, z));
  if (x > 489 && x < 500 && z > 360) h = Math.min(h, 15);
  return h;
}

function terrainHeight(x, z) {
  const wx = smoothstep(240, 272, x), wz = smoothstep(240, 272, z);
  const w0 = (1 - wx) * (1 - wz), w1 = wx * (1 - wz), w2 = (1 - wx) * wz, w3 = wx * wz;
  let h = 0;
  if (w0 > 0.001) h += w0 * hTallinn(x, z);
  if (w1 > 0.001) h += w1 * hSkopje(x, z);
  if (w2 > 0.001) h += w2 * hSanDiego(x, z);
  if (w3 > 0.001) h += w3 * hTreasure(x, z);
  h /= Math.max(0.001, w0 + w1 + w2 + w3);
  // the whole world is an island: every edge slopes down into the sea
  const edge = Math.min(x, z, W - 1 - x, D - 1 - z) + (fbm(x * 0.05, z * 0.05, 40) - 0.5) * 8;
  if (edge < 26) h = lerp(11, h, smoothstep(6, 26, edge));
  return h;
}
export function regionAt(x, z) { return (x < 256 ? 0 : 1) + (z < 256 ? 0 : 2); }

const tick = () => new Promise(r => setTimeout(r, 0));
export async function generate(onProgress = () => {}) {
  const world = new World();
  const hm = new Int16Array(W * D);
  const reserved = new Uint8Array(W * D);

  // 1. Terrain columns
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const h = Math.max(4, Math.min(H - 8, Math.floor(terrainHeight(x, z))));
      const reg = regionAt(x, z);
      hm[x + z * W] = h;
      let top = B.GRASS, under = B.DIRT;
      if (h < SEA) {
        top = B.SAND; under = B.SAND;
        if (reg === 1 && Math.abs(z - riverZ(x)) < 10) top = hash2(x, z, 3) < 0.4 ? B.CLAY : B.COBBLE;
        else if (hash2(x >> 2, z >> 2, 4) < 0.12) top = B.CLAY;
      } else if (h <= SEA + 1 && reg !== 1) { top = B.SAND; under = B.SAND; }
      if (reg === 3 && z > 400) { top = B.SAND; under = B.SAND; }
      if (reg === 1 && h > 44 && fbm(x * 0.1, z * 0.1, 8) > 0.5) { top = B.STONE; under = B.STONE; }
      if (reg === 1 && h >= 52 - fbm(x * 0.08, z * 0.08, 31) * 6) top = B.SNOW;
      world.g(x, 0, z, B.BEDROCK);
      const deep = 7 + Math.floor(hash2(x >> 3, z >> 3, 30) * 5);
      for (let y = 1; y < h - 3; y++) world.g(x, y, z, y < deep ? B.DEEPSTONE : B.STONE);
      for (let y = Math.max(1, h - 3); y < h; y++) world.g(x, y, z, under);
      world.g(x, h, z, top);
      for (let y = h + 1; y <= SEA; y++) world.g(x, y, z, B.WATER);
    }
    if (z % 32 === 0) { onProgress(0.05 + 0.45 * z / D, 'Shaping the land'); await tick(); }
  }
  // Toompea cliffs: limestone faces
  for (let z = 70; z < 150; z++) for (let x = 30; x < 130; x++) {
    const h = hm[x + z * W];
    if (h < 25) continue;
    const steep = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => hm[x + dx + (z + dz) * W] < h - 2);
    if (steep) for (let y = h - 8; y <= h; y++) if (world.get(x, y, z) !== B.AIR) world.g(x, y, z, B.LIMESTONE);
  }

  // 2. Landmarks
  const b = new Builder(world, hm, reserved);
  const places = [], spawns = [];
  for (let i = 0; i < REGIONS.length; i++) {
    const R = REGIONS[i];
    onProgress(0.5 + 0.08 * i, 'Building ' + R.NAME); await tick();
    const out = R.build(b, rng(1234 + i));
    places.push(...out.places.map(p => ({ ...p, region: R.NAME })));
    spawns.push({ name: R.NAME, label: out.spawn.label, x: out.spawn.x, z: out.spawn.z });
  }

  // 3. Underground: ores, gravel and caves (caves avoid landmarks)
  onProgress(0.8, 'Digging caves'); await tick();
  placeOres(world, hm);
  carveCaves(world, hm, reserved);

  // 4. Decoration (trees, palms, flowers) outside landmarks
  onProgress(0.85, 'Planting trees'); await tick();
  const zones = computeZones(reserved, places);
  decorate(b, hm, reserved, zones);
  let chests = 0;
  for (let i = 0; i < world.data.length; i++) if (world.data[i] === B.CHEST) chests++;

  world.genMode = false;
  world.hm = hm;
  world.scanLanterns();
  onProgress(0.95, 'Almost ready');
  return { world, hm, places, spawns, chests, zones };
}

function nearReserved(reserved, x, z, r) {
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const xx = x + dx, zz = z + dz;
    if (xx < 0 || zz < 0 || xx >= W || zz >= D || reserved[xx + zz * W]) return true;
  }
  return false;
}

function decorate(b, hm, reserved, zones) {
  const w = b.w;
  const r = rng(99);
  for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {
    if (reserved[x + z * W]) continue;
    const y = hm[x + z * W];
    const top = w.get(x, y, z);
    if (w.get(x, y + 1, z) !== B.AIR) continue;
    const reg = regionAt(x, z);
    const h = hash2(x, z, 77);
    const forest = fbm(x * 0.02, z * 0.02, 50);
    if (top === B.GRASS) {
      const wild = zoneAt(zones, x, z) === WILDS;
      let treeP = wild ? 0.03 * (0.5 + forest * 1.4) : [0.012, 0.01, 0.004, 0.003][reg] * (0.3 + forest * 1.6);
      let palmP = wild ? 0 : [0, 0, 0.006, 0.012][reg];
      if (h < treeP && !nearReserved(reserved, x, z, 3)) { b.tree(x, y, z, r); continue; }
      if (h > 1 - palmP && !nearReserved(reserved, x, z, 3)) { b.palm(x, y, z, r); continue; }
      const f = hash2(x, z, 78);
      if (f < 0.05) w.g(x, y + 1, z, B.TALL_GRASS);
      else if (f < 0.058) w.g(x, y + 1, z, B.FLOWER_RED);
      else if (f < 0.066) w.g(x, y + 1, z, B.FLOWER_YELLOW);
      else if (f < 0.072) w.g(x, y + 1, z, B.FLOWER_PURPLE);
    } else if (top === B.SAND && y > SEA && (reg === 2 || reg === 3)) {
      if (h > 0.996 && !nearReserved(reserved, x, z, 3)) b.palm(x, y, z, r);
    }
  }
}
