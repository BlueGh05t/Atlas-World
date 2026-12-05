// Skopje: Vardar river, Stone Bridge, Macedonia Square, Kale Fortress, Old Bazaar, Millennium Cross.
import { B } from '../blocks.js';

export const NAME = 'Skopje';
const riverZ = (x) => 128 + 10 * Math.sin(x * 0.02);
const G = 22;

export function build(b, r) {
  const keep = [];
  const overlaps = (x0, z0, x1, z1) => keep.some(k => x0 <= k[2] && x1 >= k[0] && z0 <= k[3] && z1 >= k[1]);

  // ---- Stone Bridge (stone arches across the Vardar) ----
  const zc = Math.round(riverZ(380));
  const stoneBridge = (x0, x1, deck, rail) => {
    for (let z = zc - 13; z <= zc + 13; z++) {
      const t = (z - zc) / 13;
      const dy = G + 1 + Math.round(2 * (1 - t * t));
      const p = (z - (zc - 13)) % 5;
      for (let x = x0; x <= x1; x++) {
        if (p === 0) b.fill(x, 12, z, x, dy, z, deck);
        else b.fill(x, dy - (p === 2 || p === 3 ? 1 : 2), z, x, dy, z, deck);
        b.clear(x, dy + 1, z, x, dy + 6, z);
      }
      b.set(x0, dy + 1, z, rail); b.set(x1, dy + 1, z, rail);
    }
  };
  keep.push([376, zc - 14, 383, zc + 14]);
  stoneBridge(377, 382, B.LIMESTONE, B.LIMESTONE);
  b.set(384, G + 1, zc - 13, B.CHEST);

  // ---- Art Bridge with statues ----
  const az = Math.round(riverZ(355));
  for (let z = az - 11; z <= az + 11; z++) {
    b.fill(353, G + 1, z, 357, G + 1, z, B.MARBLE);
    b.clear(353, G + 2, z, 357, G + 8, z);
    if (Math.abs(z - az) < 9 && (z - az) % 2 === 0) b.fill(353, 12, z, 353, G, z, B.MARBLE), b.fill(357, 12, z, 357, G, z, B.MARBLE);
    if ((z - az) % 3 === 0) {
      b.fill(352, G + 2, z, 352, G + 3, z, B.MARBLE); b.set(352, G + 4, z, B.BRONZE);
      b.fill(358, G + 2, z, 358, G + 3, z, B.MARBLE); b.set(358, G + 4, z, B.BRONZE);
    }
  }

  // ---- Macedonia Square with the warrior statue on a column ----
  const sq = [362, 150, 398, 178];
  keep.push(sq);
  for (let z = sq[1]; z <= sq[3]; z++) for (let x = sq[0]; x <= sq[2]; x++) b.flatten(x, z, x, z, G, (Math.floor(x / 3) + Math.floor(z / 3)) % 2 ? B.MARBLE : B.COBBLE, B.STONE);
  const fx = 380.5, fz = 164.5;
  b.ring(fx, fz, G + 1, 8.5, B.MARBLE, 1.2);
  b.disc(fx, fz, G + 1, 7.4, B.WATER);
  b.cyl(fx, fz, G + 1, G + 4, 3.3, B.MARBLE);
  for (const [dx, dz] of [[0, -3], [3, 0], [0, 3], [-3, 0]]) b.set(fx + dx, G + 5, fz + dz, B.BRONZE);
  b.cyl(fx, fz, G + 5, G + 22, 1.9, B.MARBLE);
  b.disc(fx, fz, G + 23, 2.6, B.BRONZE);
  // horse (rearing) and rider, facing +x
  const y0 = G + 24, cz0 = 164;
  b.fill(378, y0 + 2, cz0, 383, y0 + 4, cz0 + 1, B.BRONZE);         // body
  b.fill(378, y0, cz0, 378, y0 + 1, cz0 + 1, B.BRONZE);             // hind legs
  b.fill(379, y0, cz0, 379, y0 + 1, cz0 + 1, B.BRONZE);
  b.fill(384, y0 + 4, cz0, 385, y0 + 4, cz0 + 1, B.BRONZE);         // raised front legs
  b.fill(385, y0 + 3, cz0, 385, y0 + 3, cz0 + 1, B.BRONZE);
  b.fill(383, y0 + 5, cz0, 384, y0 + 7, cz0 + 1, B.BRONZE);         // neck
  b.fill(384, y0 + 8, cz0, 386, y0 + 9, cz0 + 1, B.BRONZE);         // head
  b.fill(377, y0 + 2, cz0, 377, y0 + 4, cz0 + 1, B.BRONZE);         // tail
  b.fill(380, y0 + 5, cz0, 381, y0 + 7, cz0 + 1, B.BRONZE);         // rider
  b.fill(380, y0 + 8, cz0, 380, y0 + 8, cz0 + 1, B.BRONZE);         // rider head
  b.fill(381, y0 + 7, cz0 + 2, 381, y0 + 12, cz0 + 2, B.GOLD);      // raised sword
  for (const [lx, lz] of [[367, 154], [393, 154], [367, 175], [393, 175]]) b.lamp(lx, G, lz);
  b.set(363, G + 1, 151, B.FLOWER_RED); b.set(397, G + 1, 151, B.FLOWER_YELLOW);

  // ---- Porta Macedonia: triumphal arch ----
  keep.push([400, 163, 423, 178]);
  for (let z = 163; z <= 178; z++) for (let x = 400; x <= 423; x++) b.flatten(x, z, x, z, G, B.MARBLE, B.STONE);
  b.fill(405, G + 1, 168, 418, G + 16, 171, B.MARBLE);
  b.fill(409, G + 1, 168, 414, G + 10, 171, B.AIR);
  b.fill(410, G + 11, 168, 413, G + 11, 171, B.AIR);
  b.fill(405, G + 14, 168, 418, G + 14, 168, B.GOLD); b.fill(405, G + 14, 171, 418, G + 14, 171, B.GOLD);
  for (const x of [406, 417]) b.fill(x, G + 2, 167, x, G + 12, 167, B.WHITE);

  // ---- Archaeological Museum on the north bank ----
  keep.push([334, 104, 374, 123]);
  for (let z = 104; z <= 123; z++) for (let x = 334; x <= 374; x++) b.flatten(x, z, x, z, G, B.MARBLE, B.STONE);
  b.fill(338, G + 1, 107, 370, G + 10, 116, B.WHITE);
  b.fill(339, G + 1, 108, 369, G + 9, 115, B.AIR);
  for (let x = 340; x < 370; x += 3) b.fill(x, G + 3, 107, x, G + 7, 107, B.GLASS);
  for (let x = 338; x <= 370; x += 2) b.fill(x, G + 1, 119, x, G + 10, 119, B.MARBLE);   // colonnade
  b.fill(338, G + 11, 107, 370, G + 11, 120, B.MARBLE);
  b.gable(346, 117, 362, 121, G + 12, B.MARBLE, 'z');
  b.fill(353, G + 1, 116, 355, G + 3, 116, B.AIR);
  b.cyl(354.5, 111.5, G + 12, G + 13, 3.5, B.WHITE);
  b.dome(354.5, G + 14, 111.5, 3.6, B.COPPER);

  // ---- Kale Fortress on its hill ----
  const ke = (x, z) => ((x - 335) / 24) ** 2 + ((z - 82) / 18) ** 2;
  const KG = 31;
  for (let z = 60; z <= 104; z++) for (let x = 305; x <= 365; x++) if (ke(x, z) < 0.72) b.flatten(x, z, x, z, KG, B.GRASS, B.DIRT);
  for (let z = 60; z <= 104; z++) for (let x = 305; x <= 365; x++) {
    const e = ke(x, z);
    if (e < 0.6 || e > 0.72) continue;
    if (z > 90 && x >= 341 && x <= 345) continue; // gate
    b.fill(x, KG + 1, z, x, KG + 6, z, B.COBBLE);
    if ((x + z) % 2) b.set(x, KG + 7, z, B.COBBLE);
  }
  for (const deg of [0, 60, 120, 180, 240, 300]) {
    const a = deg * Math.PI / 180, x = Math.round(335 + Math.cos(a) * 20.5), z = Math.round(82 + Math.sin(a) * 15);
    b.fill(x - 2, KG + 1, z - 2, x + 2, KG + 9, z + 2, B.COBBLE);
    for (let i = -2; i <= 2; i += 2) { b.set(x + i, KG + 10, z - 2, B.COBBLE); b.set(x + i, KG + 10, z + 2, B.COBBLE); b.set(x - 2, KG + 10, z + i, B.COBBLE); b.set(x + 2, KG + 10, z + i, B.COBBLE); }
  }
  b.fill(339, KG + 1, 97, 347, KG + 9, 98, B.COBBLE); b.fill(342, KG + 1, 97, 344, KG + 4, 98, B.AIR); // gatehouse
  // path down to the bazaar
  for (let i = 0; i <= 9; i++) b.flatten(341, 99 + i, 345, 99 + i, Math.max(G, KG - i), B.COBBLE, B.STONE);
  b.lamp(341, KG, 96); b.lamp(345, KG, 96);
  b.set(330, KG + 1, 78, B.CHEST);

  // ---- Old Bazaar, mosque, hamam ----
  keep.push([364, 86, 432, 120]);
  for (let z = 86; z <= 120; z++) for (let x = 364; x <= 432; x++) b.flatten(x, z, x, z, G, B.COBBLE, B.STONE);
  // mosque
  b.fill(386, G + 1, 90, 397, G + 9, 101, B.LIMESTONE);
  b.fill(387, G + 1, 91, 396, G + 8, 100, B.AIR);
  for (let x = 388; x < 397; x += 3) b.fill(x, G + 4, 101, x, G + 7, 101, B.GLASS);
  b.fill(390, G + 1, 101, 393, G + 4, 101, B.AIR);
  b.fill(386, G + 10, 90, 397, G + 10, 101, B.LIMESTONE);
  b.dome(391.5, G + 11, 95.5, 5.2, B.SLATE);
  b.fill(391, G + 17, 95, 391, G + 18, 95, B.GOLD);
  b.fill(386, G + 1, 103, 397, G + 1, 106, B.MARBLE);                         // portico floor
  for (let x = 386; x <= 397; x += 3) b.fill(x, G + 2, 106, x, G + 6, 106, B.MARBLE);
  b.fill(386, G + 7, 102, 397, G + 7, 106, B.SLATE);
  b.cyl(400.5, 92.5, G + 1, G + 28, 1.4, B.WHITE);
  b.ring(400.5, 92.5, G + 22, 2.4, B.WHITE, 1.2);
  b.cone(400.5, 92.5, G + 29, 1.6, 7, B.SLATE);
  b.set(400, G + 36, 92, B.GOLD);
  // hamam with little domes
  b.fill(368, G + 1, 88, 381, G + 5, 95, B.BRICK);
  b.fill(373, G + 1, 95, 375, G + 3, 95, B.AIR);
  for (const cx of [370.5, 374.5, 378.5]) b.dome(cx, G + 6, 91.5, 2.2, B.SLATE);
  // shops
  const W2 = [B.WHITE, B.WHITE, B.OCHRE, B.WHITE, B.PINK];
  for (const z of [108, 114]) for (let x = 366; x <= 426; x += 7) {
    if (x >= 384 && x <= 399 && z < 110) continue;
    b.house(x, z, 6, 5, G, { floors: 2, wall: W2[Math.floor(r() * W2.length)], roof: B.ROOF, roofType: 'hip', face: z === 108 ? 'n' : 's', lamp: r() < 0.4 });
  }

  // ---- River embankment lamps ----
  for (let x = 300; x <= 480; x += 8) {
    const zc2 = riverZ(x);
    for (const zz of [Math.round(zc2 - 10), Math.round(zc2 + 10)]) {
      if (overlaps(x, zz, x, zz)) continue;
      const g = b.ground(x, zz);
      if (g >= 21 && g <= 24) b.lamp(x, g, zz);
    }
  }

  // ---- City blocks: neoclassical facades and apartment blocks ----
  const FAC = [B.WHITE, B.MARBLE, B.OCHRE, B.CONCRETE, B.YELLOW, B.WHITE];
  for (let z = 150; z <= 206; z += 15) for (let x = 300; x <= 470; x += 15) {
    if (overlaps(x - 2, z - 2, x + 12, z + 12)) continue;
    const g = b.ground(x + 5, z + 5);
    if (g < 21 || g > 34) continue;
    b.flatten(x - 2, z - 2, x + 12, z + 12, g, B.COBBLE, B.STONE);
    const wall = FAC[Math.floor(r() * FAC.length)];
    const floors = 3 + Math.floor(r() * 4);
    b.house(x, z, 11, 10, g, { floors, wall, roofType: r() < 0.5 ? 'hip' : 'flat', roof: r() < 0.5 ? B.ROOF : B.COPPER, face: 'n', trim: B.WHITE });
    if (wall !== B.CONCRETE) for (let xx = x + 1; xx < x + 11; xx += 2) b.fill(xx, g + 1, z - 1, xx, g + 4, z - 1, B.MARBLE);
  }
  for (let x = 436; x <= 490; x += 14) {
    const z = 96;
    const g = b.ground(x + 5, z + 5);
    if (g < 21 || g > 30) continue;
    b.flatten(x - 2, z - 2, x + 11, z + 11, g, B.COBBLE, B.STONE);
    b.house(x, z, 10, 10, g, { floors: 6 + Math.floor(r() * 4), wall: B.CONCRETE, roofType: 'flat', roof: B.CONCRETE, face: 's' });
  }

  // ---- Millennium Cross on Vodno mountain ----
  let peak = { x: 390, z: 220, g: 0 };
  for (let z = 205; z <= 235; z += 2) for (let x = 375; x <= 405; x += 2) { const g = b.ground(x, z); if (g > peak.g) peak = { x, z, g }; }
  const cg = peak.g, cx = peak.x, cz = peak.z;
  const h = Math.min(26, 94 - cg);
  b.flatten(cx - 4, cz - 4, cx + 4, cz + 4, cg, B.COBBLE, B.STONE);
  b.fill(cx - 1, cg + 1, cz - 1, cx + 1, cg + h, cz + 1, B.LIGHT);
  const armY = cg + Math.round(h * 0.68);
  b.fill(cx - 7, armY, cz - 1, cx + 7, armY + 2, cz + 1, B.LIGHT);
  b.set(cx + 3, cg + 1, cz + 3, B.CHEST);

  return {
    spawn: { x: 380, z: 176, label: 'Macedonia Square' },
    places: [
      { name: 'Stone Bridge', x: 380, z: zc, r: 9 },
      { name: 'Macedonia Square', x: 380, z: 164, r: 14 },
      { name: 'Porta Macedonia', x: 412, z: 170, r: 8 },
      { name: 'Art Bridge', x: 355, z: az, r: 7 },
      { name: 'Archaeological Museum', x: 354, z: 113, r: 12 },
      { name: 'Kale Fortress', x: 335, z: 82, r: 18 },
      { name: 'Old Bazaar', x: 410, z: 112, r: 14 },
      { name: 'Mustafa Pasha Mosque', x: 392, z: 96, r: 9 },
      { name: 'Millennium Cross', x: cx, z: cz, r: 10 },
      { name: 'Vardar River', x: 450, z: Math.round(riverZ(450)), r: 10 },
    ],
  };
}
