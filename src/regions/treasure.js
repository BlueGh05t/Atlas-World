// Treasure Island, Florida: barrier island, huge white Gulf beach, pastel beach hotels,
// the causeway over Boca Ciega Bay, John's Pass village, and buried pirate treasure.
import { B } from '../blocks.js';

export const NAME = 'Treasure Island';
const PASTEL = [B.PINK, B.TEAL, B.YELLOW, B.BLUE, B.WHITE, B.LIME, B.OCHRE];
const CANOPY = [B.RED_CLOTH, B.YELLOW, B.BLUE, B.PINK, B.TEAL, B.WHITE];

export function build(b, r) {
  const G = 22, S = 21; // island ground, beach sand
  const pick = (arr) => arr[Math.floor(r() * arr.length)];

  // ---- Gulf Boulevard ----
  b.flatten(272, 383, 488, 388, G, B.ASPHALT, B.STONE);
  for (let x = 274; x <= 488; x += 4) b.fill(x, G, 385, x + 1, G, 385, B.YELLOW);
  for (let x = 278; x <= 486; x += 12) { b.lamp(x, G, 382); b.lamp(x + 6, G, 389); }
  // John's Pass bridge
  for (let x = 486; x <= 503; x++) {
    const t = (x - 486) / 17, y = G + Math.round(3 * Math.sin(Math.PI * t));
    b.fill(x, y, 383, x, y, 388, B.CONCRETE);
    b.clear(x, y + 1, 383, x, y + 5, 388);
    b.set(x, y + 1, 383, B.WHITE); b.set(x, y + 1, 388, B.WHITE);
    if (x === 490 || x === 499) b.fill(x, 12, 384, x, y - 1, 387, B.CONCRETE);
  }
  b.flatten(504, 380, 511, 404, G, B.GRASS, B.DIRT);

  // ---- Causeway across Boca Ciega Bay ----
  for (let z = 310; z <= 382; z++) {
    const g = b.ground(380, z);
    const y = Math.max(G + 1, g >= 21 ? g : 0);
    b.fill(378, y, z, 382, y, z, z >= 340 && z <= 346 ? B.STEEL_BLUE : B.CONCRETE);
    b.clear(378, y + 1, z, 382, y + 5, z);
    b.set(377, y + 1, z, B.WHITE); b.set(383, y + 1, z, B.WHITE);
    if (z % 6 === 0 && g < 21) { b.fill(378, 12, z, 378, y - 1, z, B.CONCRETE); b.fill(382, 12, z, 382, y - 1, z, B.CONCRETE); }
  }
  for (const z of [338, 348]) { b.fill(384, G + 1, z, 386, G + 4, z + 1, B.WHITE); b.set(385, G + 3, z, B.GLASS); b.fill(384, G + 5, z, 386, G + 5, z + 1, B.RED_CLOTH); }
  for (let z = 312; z <= 380; z += 10) b.lamp(383, G + 1, z);

  // ---- Beach hotels and motels (between road and sand) ----
  for (let x = 281; x <= 470; x += 21) {
    const z = 391, wall = pick(PASTEL);
    b.flatten(x - 1, 390, x + 18, 403, G, B.CONCRETE, B.STONE);
    if (r() < 0.6) {
      const floors = 3 + Math.floor(r() * 5);
      const top = b.house(x, z, 16, 8, G, { floors, wall, roofType: 'flat', roof: B.WHITE, face: 'n', flatEdge: pick(CANOPY) });
      for (let y = G + 3; y <= top; y += 3) b.fill(x, y, z + 8, x + 15, y, z + 8, B.WHITE);  // balconies
      for (let y = G + 4; y <= top; y += 3) for (let xx = x + 1; xx < x + 15; xx += 2) b.set(xx, y, z + 7, B.GLASS);
    } else {
      b.house(x, z, 16, 6, G, { floors: 2, wall, roof: B.WHITE, roofType: 'flat', face: 'n', flatEdge: B.WHITE, lamp: true });
      b.fill(x + 3, G, 399, x + 12, G, 402, B.WATER);       // pool
      b.walls(x + 2, G, 398, x + 13, G, 403, B.WHITE);
    }
  }
  // shops on the bay side of the road
  for (let x = 278; x <= 450; x += 13) {
    if (x > 366 && x < 390) continue;
    b.flatten(x - 1, 371, x + 10, 381, G, B.GRASS, B.DIRT);
    b.house(x, 373, 9, 7, G, { floors: 1, wall: pick(PASTEL), roof: pick([B.WHITE, B.ROOF]), roofType: 'hip', face: 's' });
    b.palm(x + 10, G, 380, r);
  }

  // ---- John's Pass Village boardwalk + shops ----
  for (let z = 356; z <= 404; z++) {
    b.fill(483, G, z, 488, G, z, B.DARKWOOD);
    b.clear(483, G + 1, z, 488, G + 4, z);
    if (z % 4 === 0) b.fill(488, 14, z, 488, G - 1, z, B.LOG);
    if (z % 8 === 0) b.lamp(488, G, z);
  }
  for (let z = 356; z <= 376; z += 7) for (const x of [466, 474]) {
    b.flatten(x - 1, z - 1, x + 8, z + 6, G, B.DARKWOOD, B.DIRT);
    b.house(x, z, 7, 6, G, { floors: 2, wall: pick([B.DARKWOOD, B.TEAL, B.PINK, B.YELLOW, B.BLUE]), roof: B.STEEL_BLUE, axis: 'z', face: 'e', lamp: true });
  }

  // ---- Pirate ship docked in the pass ----
  for (let z = 408; z <= 434; z++) {
    const bow = z > 428 ? Math.ceil((z - 428) * 0.7) : 0;
    const x0 = 491 + bow, x1 = 498 - bow;
    if (x0 > x1) continue;
    b.fill(x0, 15, z, x1, 23, z, B.DARKWOOD);
    b.fill(x0 + 1, 17, z, x1 - 1, 23, z, B.AIR);
    b.fill(x0, 23, z, x1, 23, z, B.PLANKS);
    b.set(x0, 24, z, B.DARKWOOD); b.set(x1, 24, z, B.DARKWOOD);
    if (z === 408) b.fill(x0, 24, z, x1, 26, z, B.DARKWOOD);
  }
  b.fill(494, 24, 435, 495, 24, 440, B.LOG); // bowsprit
  for (const mz of [415, 425]) {
    b.fill(494, 24, mz, 494, 38, mz, B.LOG);
    b.fill(490, 28, mz + 1, 498, 35, mz + 1, B.WHITE);
    b.fill(491, 37, mz + 1, 497, 37, mz + 1, B.LOG);
  }
  b.fill(495, 36, 425, 498, 38, 425, B.BLACK_CLOTH); b.set(496, 37, 425, B.WHITE);
  b.set(495, 24, 420, B.CHEST);
  // gangway from boardwalk
  b.fill(489, 23, 418, 490, 23, 420, B.PLANKS);

  // ---- The big white beach ----
  const used = [];
  const free = (x, z, rad) => !used.some(([ux, uz]) => Math.abs(ux - x) < rad && Math.abs(uz - z) < rad);
  // sandcastle
  const sx = 350, sz = 428;
  b.fill(sx, S + 1, sz, sx + 6, S + 2, sz + 6, B.SAND);
  for (const [dx, dz] of [[0, 0], [5, 0], [0, 5], [5, 5]]) { b.fill(sx + dx, S + 3, sz + dz, sx + dx + 1, S + 4, sz + dz + 1, B.SAND); b.set(sx + dx, S + 5, sz + dz, B.SAND); }
  b.fill(sx + 2, S + 3, sz + 2, sx + 4, S + 6, sz + 4, B.SAND);
  b.fill(sx + 3, S + 7, sz + 3, sx + 3, S + 8, sz + 3, B.WHITE); b.set(sx + 4, S + 8, sz + 3, B.RED_CLOTH);
  b.fill(sx + 3, S + 1, sz + 6, sx + 3, S + 2, sz + 6, B.AIR);
  used.push([sx + 3, sz + 3]);
  // volleyball net
  b.fill(416, S + 1, 432, 416, S + 4, 432, B.WHITE); b.fill(426, S + 1, 432, 426, S + 4, 432, B.WHITE);
  b.fill(417, S + 3, 432, 425, S + 3, 432, B.GLASS); b.fill(417, S + 4, 432, 425, S + 4, 432, B.WHITE);
  used.push([421, 432]);
  // lifeguard stands
  for (const x of [300, 380, 460]) {
    const z = 440;
    for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) b.fill(x + dx, S + 1, z + dz, x + dx, S + 3, z + dz, B.WHITE);
    b.fill(x, S + 4, z, x + 2, S + 4, z + 2, B.PLANKS);
    b.walls(x, S + 5, z, x + 2, S + 6, z + 2, B.RED_CLOTH);
    b.set(x + 1, S + 6, z + 2, B.GLASS);
    b.fill(x - 1, S + 7, z - 1, x + 3, S + 7, z + 3, B.YELLOW);
    used.push([x + 1, z + 1]);
  }
  // umbrellas and towels
  for (let i = 0; i < 40; i++) {
    const x = 262 + Math.floor(r() * 222), z = 408 + Math.floor(r() * 34);
    if (!free(x, z, 6) || (x > 486 && x < 502)) continue;
    used.push([x, z]);
    const c = pick(CANOPY), c2 = pick(CANOPY);
    b.fill(x, S + 1, z, x, S + 3, z, B.WHITE);
    b.fill(x - 1, S + 4, z - 1, x + 1, S + 4, z + 1, c);
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) b.set(x + dx, S + 4, z + dz, c2);
    b.set(x + 2, S, z + 1, c2); b.set(x + 2, S, z + 2, c2);
  }
  // buried treasure: dig under the red X!
  const treasures = [[320, 420], [445, 447], [282, 436]];
  for (const [tx, tz] of treasures) {
    for (const d of [-1, 0, 1]) { b.set(tx + d, S, tz + d, B.RED_CLOTH); b.set(tx + d, S, tz - d, B.RED_CLOTH); }
    b.set(tx, S - 2, tz, B.CHEST);
  }

  // ---- Mainland houses ----
  for (let z = 276; z <= 306; z += 14) for (let x = 284; x <= 498; x += 14) {
    const g = b.ground(x + 4, z + 4);
    if (g < 21 || g > 26) continue;
    if (x > 372 && x < 392) continue; // causeway approach
    b.flatten(x - 1, z - 1, x + 10, z + 10, g, B.GRASS, B.DIRT);
    b.house(x, z, 9, 7, g, { floors: 1, wall: pick(PASTEL), roof: r() < 0.5 ? B.WHITE : B.ROOF, roofType: 'hip', face: 's' });
    b.palm(x + 10, g, z + 9, r);
  }
  b.flatten(375, 256, 385, 312, G, B.ASPHALT, B.STONE);

  return {
    spawn: { x: 380, z: 412, label: 'Treasure Island Beach' },
    places: [
      { name: 'Treasure Island Beach', x: 380, z: 428, r: 24 },
      { name: 'Gulf Boulevard', x: 320, z: 386, r: 8 },
      { name: 'Treasure Island Causeway', x: 380, z: 343, r: 12 },
      { name: 'Boca Ciega Bay', x: 300, z: 345, r: 16 },
      { name: "John's Pass Village", x: 474, z: 366, r: 12 },
      { name: "John's Pass Bridge", x: 494, z: 385, r: 6 },
      { name: 'Pirate Ship', x: 494, z: 421, r: 9 },
      { name: 'Sandcastle Corner', x: 353, z: 431, r: 6 },
    ],
  };
}
