// San Diego: Pacific beaches, Ocean Beach pier, Point Loma lighthouse, the bay, Coronado,
// the curved blue bridge, a carrier museum, downtown towers, Gaslamp, Balboa Park.
import { B } from '../blocks.js';
import { fbm } from '../noise.js';

export const NAME = 'San Diego';
const coastX = (z) => 30 + (fbm(3, z * 0.04, 10) - 0.5) * 10;

export function build(b, r) {
  const keep = [];
  const overlaps = (x0, z0, x1, z1) => keep.some(k => x0 <= k[2] && x1 >= k[0] && z0 <= k[3] && z1 >= k[1]);

  // ---- Ocean Beach pier ----
  const pz = 300, cx = Math.round(coastX(pz));
  keep.push([0, pz - 7, cx + 6, pz + 7]);
  for (let x = 1; x <= cx + 5; x++) {
    b.fill(x, 23, pz - 1, x, 23, pz + 1, B.CONCRETE);
    b.set(x, 24, pz - 1, B.WHITE); b.set(x, 24, pz + 1, B.WHITE);
    if (x % 5 === 0) { b.fill(x, 8, pz - 1, x, 22, pz - 1, B.CONCRETE); b.fill(x, 8, pz + 1, x, 22, pz + 1, B.CONCRETE); }
    if (x % 10 === 0) b.set(x, 25, pz + 1, B.LANTERN);
  }
  b.fill(1, 23, pz - 6, 5, 23, pz + 6, B.CONCRETE);
  b.house(2, pz - 5, 4, 4, 23, { floors: 1, wall: B.TEAL, roof: B.WHITE, roofType: 'flat', face: 's' });
  b.set(3, 24, pz + 5, B.CHEST);
  b.clear(cx + 1, 24, pz - 1, cx + 5, 24, pz + 1);

  // ---- Lifeguard towers along the beach ----
  for (let z = 262; z <= 352; z += 30) {
    const x = Math.round(coastX(z)) + 4, g = b.ground(x, z);
    for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) b.fill(x + dx, g + 1, z + dz, x + dx, g + 2, z + dz, B.WHITE);
    b.fill(x, g + 3, z, x + 2, g + 3, z + 2, B.PLANKS);
    b.walls(x, g + 4, z, x + 2, g + 5, z + 2, B.TEAL);
    b.set(x, g + 5, z + 1, B.GLASS);
    b.fill(x - 1, g + 6, z - 1, x + 3, g + 6, z + 3, B.BLUE);
  }

  // ---- Point Loma lighthouse ----
  const lx = Math.round(coastX(362)) + 8, lz = 362, lg = Math.max(23, b.ground(lx, lz));
  b.flatten(lx - 5, lz - 5, lx + 5, lz + 5, lg, B.GRASS, B.DIRT);
  b.house(lx - 4, lz - 2, 6, 5, lg, { floors: 1, wall: B.WHITE, roof: B.ROOF, face: 'e' });
  b.cyl(lx + 3.5, lz + 0.5, lg + 1, lg + 9, 1.6, B.WHITE);
  b.cyl(lx + 3.5, lz + 0.5, lg + 10, lg + 10, 1.6, B.LANTERN);
  b.cone(lx + 3.5, lz + 0.5, lg + 11, 2, 3, B.BLACK_CLOTH);

  // ---- Coronado & Hotel del Coronado ----
  const hg = 23;
  b.flatten(36, 438, 70, 472, hg, B.GRASS, B.DIRT);
  b.house(38, 452, 28, 11, hg, { floors: 4, wall: B.WHITE, roof: B.ROOF, roofType: 'hip', face: 'w', trim: B.WHITE, lamp: true });
  b.house(56, 440, 10, 12, hg, { floors: 4, wall: B.WHITE, roof: B.ROOF, roofType: 'hip', face: 'w' });
  b.cyl(51.5, 457.5, hg + 1, hg + 17, 5.2, B.WHITE);
  for (let y = hg + 3; y < hg + 17; y += 3) for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) b.set(51 + dx, y, 457 + dz, B.GLASS);
  b.cone(51.5, 457.5, hg + 18, 6.2, 11, B.ROOF);
  b.set(51, hg + 29, 457, B.RED_CLOTH);
  for (const [tx, tz] of [[38.5, 452.5], [65.5, 452.5], [38.5, 462.5]]) { b.cyl(tx, tz, hg + 1, hg + 14, 1.8, B.WHITE); b.cone(tx, tz, hg + 15, 2.3, 5, B.ROOF); }
  for (let z = 440; z <= 470; z += 6) b.palm(36, hg, z, r);
  b.set(Math.round(coastX(476)) + 3, b.ground(Math.round(coastX(476)) + 3, 476) + 1, 476, B.CHEST);

  // ---- Coronado Bridge: tall curving blue bridge across the bay ----
  const N = 260;
  for (let s = 0; s <= N; s++) {
    const t = s / N;
    const x = Math.round(152 - 80 * t);
    const z = Math.round(466 - 9 * Math.sin(Math.PI * t));
    const g0 = b.ground(x, z);
    const y = Math.max(23 + Math.round(16 * Math.sin(Math.PI * t)), g0 >= 21 ? g0 : 0);
    for (let w = -2; w <= 2; w++) {
      b.set(x, y, z + w, B.CONCRETE);
      b.set(x, y - 1, z + w, B.STEEL_BLUE);
      b.clear(x, y + 1, z + w, x, y + 4, z + w);
    }
    b.set(x, y + 1, z - 2, B.STEEL_BLUE); b.set(x, y + 1, z + 2, B.STEEL_BLUE);
    if (s % 16 === 8) for (let w = -1; w <= 1; w++) b.fill(x, 12, z + w, x, y - 2, z + w, B.STEEL_BLUE);
  }

  // ---- Carrier museum ship in the bay ----
  keep.push([124, 378, 156, 442]);
  for (let z = 382; z <= 438; z++) {
    const taper = z < 392 ? Math.ceil((392 - z) * 0.5) : 0;
    b.fill(128 + taper, 12, z, 140 - taper, 24, z, B.SHIP_STEEL);
    b.fill(125 + taper, 25, z, 143 - taper, 25, z, B.ASPHALT);
  }
  for (let z = 386; z <= 436; z += 2) b.set(134, 25, z, B.WHITE);
  b.fill(140, 26, 404, 142, 34, 418, B.SHIP_STEEL);
  for (let z = 405; z <= 417; z += 2) b.set(140, 32, z, B.GLASS);
  b.fill(141, 35, 410, 141, 40, 410, B.SHIP_STEEL);
  for (const [px, pz2] of [[130, 395], [131, 425], [136, 412]]) {
    b.fill(px, 26, pz2 - 2, px, 26, pz2 + 2, B.SHIP_STEEL);
    b.fill(px - 2, 26, pz2, px + 2, 26, pz2, B.SHIP_STEEL);
    b.fill(px - 1, 26, pz2 + 2, px + 1, 26, pz2 + 2, B.SHIP_STEEL);
    b.set(px, 27, pz2 + 2, B.SHIP_STEEL);
  }
  b.set(127, 26, 432, B.CHEST);
  // gangway
  for (let x = 144; x <= 154; x++) b.fill(x, 25, 409, x, 25, 411, B.PLANKS);

  // ---- Downtown towers + Gaslamp Quarter ----
  const DG = 25;
  keep.push([148, 370, 216, 440]);
  b.flatten(148, 370, 216, 440, DG, B.ASPHALT, B.STONE);
  b.paint(148, 370, 153, 440, B.CONCRETE); // waterfront promenade
  for (let z = 372; z <= 440; z += 8) b.lamp(150, DG, z);
  for (let z = 374; z <= 440; z += 3) for (let x = 154; x <= 216; x += 16) b.fill(x, DG, z, x + 1, DG, z, B.WHITE); // lane marks
  const TOWER = [B.GLASS, B.CONCRETE, B.STEEL_BLUE, B.GLASS, B.SANDSTONE];
  let tallest = null;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = 157 + i * 15, z = 374 + j * 16;
    b.paint(x - 1, z - 1, x + 11, z + 11, B.CONCRETE);
    if (j === 3) { // Gaslamp: low brick buildings with lamps
      for (let k = 0; k < 2; k++) b.house(x + k * 6, z, 5, 9, DG, { floors: 3, wall: k % 2 ? B.BRICK : B.OCHRE, roofType: 'flat', roof: B.BRICK, face: 'n', flatEdge: B.WHITE, lamp: true });
      continue;
    }
    const floors = 6 + Math.floor(r() * 11);
    const wall = TOWER[Math.floor(r() * TOWER.length)];
    const top = b.house(x, z, 10, 10, DG, { floors, wall, roofType: 'flat', roof: B.CONCRETE, face: 'e' });
    for (let y = DG + 2; y <= top; y += 3) b.walls(x, y, z, x + 9, y, z + 9, B.GLASS);
    if (!tallest || floors > tallest.floors) tallest = { x, z, floors, top };
  }
  // the tallest tower gets a pointed crown
  b.fill(tallest.x, DG + 1, tallest.z, tallest.x + 9, DG + 50, tallest.z + 9, B.GLASS);
  for (let y = DG + 1; y <= DG + 50; y += 4) b.walls(tallest.x, y, tallest.z, tallest.x + 9, y, tallest.z + 9, B.STEEL_BLUE);
  b.spire(tallest.x, tallest.z, 10, DG + 51, 10, B.STEEL_BLUE);
  b.fill(tallest.x + 4, DG + 1, tallest.z + 9, tallest.x + 5, DG + 2, tallest.z + 9, B.AIR);

  // ---- Balboa Park: California Tower, Prado, Botanical Building ----
  const PG = Math.max(26, b.ground(208, 314));
  keep.push([176, 284, 246, 346]);
  b.flatten(176, 284, 246, 346, PG, B.GRASS, B.DIRT);
  b.paint(178, 312, 244, 316, B.SANDSTONE); // El Prado walkway
  for (let x = 180; x <= 244; x += 8) { b.lamp(x, PG, 311); b.lamp(x, PG, 317); }
  // museum + tower
  b.house(196, 294, 20, 14, PG, { floors: 2, wall: B.SANDSTONE, roof: B.TERRACOTTA, roofType: 'gable', face: 's' });
  for (let x = 197; x <= 215; x += 2) b.fill(x, PG + 1, 309, x, PG + 4, 309, B.SANDSTONE);
  b.fill(196, PG + 5, 308, 215, PG + 5, 310, B.TERRACOTTA);
  b.fill(203, PG + 1, 299, 208, PG + 30, 304, B.SANDSTONE);
  for (let y = PG + 10; y < PG + 30; y += 5) for (const [x, z] of [[205, 299], [206, 304], [203, 301], [208, 302]]) b.set(x, y, z, B.GLASS);
  b.fill(202, PG + 26, 298, 209, PG + 26, 305, B.SANDSTONE);
  b.fill(203, PG + 27, 299, 208, PG + 31, 304, B.SANDSTONE);
  b.fill(204, PG + 28, 299, 207, PG + 30, 304, B.AIR);
  b.fill(203, PG + 28, 300, 208, PG + 30, 303, B.AIR);
  b.fill(203, PG + 32, 299, 208, PG + 32, 304, B.SANDSTONE);
  b.dome(205.5, PG + 33, 301.5, 3.3, B.BLUE);
  b.cyl(205.5, 301.5, PG + 33, PG + 33, 3.3, B.YELLOW);
  b.fill(205, PG + 37, 301, 205, PG + 39, 301, B.GOLD);
  // Botanical Building: lattice dome + lily pond
  b.dome(224.5, PG + 1, 324.5, 7, B.PLANKS);
  b.dome(224.5, PG + 1, 324.5, 6, B.AIR);
  for (let y = PG + 2; y <= PG + 7; y += 2) for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; b.set(224.5 + Math.cos(an) * 7, y, 324.5 + Math.sin(an) * 7, B.GLASS); }
  b.fill(224, PG + 1, 317, 225, PG + 3, 318, B.AIR);
  b.fill(214, PG, 332, 235, PG, 341, B.WATER);
  b.walls(213, PG, 331, 236, PG, 342, B.SANDSTONE);
  for (let x = 216; x <= 233; x += 4) b.set(x, PG + 1, 336, B.FLOWER_PURPLE);
  // fountain at the east end
  b.ring(240.5, 314.5, PG + 1, 4.5, B.SANDSTONE, 1.2);
  b.disc(240.5, 314.5, PG + 1, 3.4, B.WATER);
  b.set(240, PG + 2, 314, B.SANDSTONE); b.set(240, PG + 3, 314, B.WATER);
  b.set(243, PG + 1, 320, B.CHEST);
  // Spanish colonial buildings along the Prado
  for (const [x, z, f] of [[180, 300, 's'], [222, 300, 's'], [180, 320, 'n'], [196, 320, 'n']]) {
    b.house(x, z, 12, 9, PG, { floors: 2, wall: r() < 0.5 ? B.SANDSTONE : B.WHITE, roof: B.TERRACOTTA, face: f, lamp: true });
  }
  for (let i = 0; i < 22; i++) {
    const x = 178 + Math.floor(r() * 66), z = 286 + Math.floor(r() * 58);
    if (b.get(x, PG + 1, z) === B.AIR && b.get(x, PG, z) === B.GRASS) (r() < 0.6 ? b.palm(x, PG, z, r) : b.tree(x, PG, z, r));
  }

  // ---- Neighbourhoods: white stucco, tile roofs ----
  for (let z = 262; z <= 368; z += 14) for (let x = 46; x <= 170; x += 13) {
    if (overlaps(x - 2, z - 2, x + 10, z + 10)) continue;
    const g = b.ground(x + 4, z + 4);
    if (g < 22 || g > 33) continue;
    b.flatten(x - 1, z - 1, x + 9, z + 9, g, B.GRASS, B.DIRT);
    b.house(x, z, 8, 7, g, { floors: 1 + (r() < 0.4 ? 1 : 0), wall: r() < 0.7 ? B.WHITE : B.SANDSTONE, roof: B.TERRACOTTA, roofType: 'hip', face: 's' });
    if (r() < 0.5) b.palm(x + 9, g, z + 8, r);
  }

  return {
    spawn: { x: 194, z: 314, label: 'Balboa Park' },
    places: [
      { name: 'Balboa Park', x: 210, z: 315, r: 20 },
      { name: 'California Tower', x: 205, z: 302, r: 8 },
      { name: 'Botanical Building', x: 224, z: 326, r: 9 },
      { name: 'Downtown San Diego', x: 180, z: 395, r: 22 },
      { name: 'Gaslamp Quarter', x: 180, z: 428, r: 10 },
      { name: 'Aircraft Carrier Museum', x: 134, z: 410, r: 14 },
      { name: 'Coronado Bridge', x: 112, z: 458, r: 12 },
      { name: 'Hotel del Coronado', x: 51, z: 457, r: 15 },
      { name: 'Ocean Beach Pier', x: 15, z: pz, r: 10 },
      { name: 'Point Loma Lighthouse', x: lx + 2, z: lz, r: 8 },
    ],
  };
}
