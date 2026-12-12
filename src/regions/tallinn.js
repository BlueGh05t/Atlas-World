// Tallinn: walled medieval Old Town, Toompea hill, harbour, wooden Kalamaja houses.
import { B } from '../blocks.js';
import { hash2 } from '../noise.js';

export const NAME = 'Tallinn';
const G = 23; // lower town ground
const T = 33; // Toompea plateau ground
const PASTELS = [B.WHITE, B.PINK, B.YELLOW, B.TEAL, B.BLUE, B.OCHRE, B.LIME, B.WHITE, B.YELLOW];

const ot = (x, z) => ((x - 152) / 40) ** 2 + ((z - 106) / 50) ** 2; // old-town ellipse
const tp = (x, z) => ((x - 78) / 34) ** 2 + ((z - 110) / 26) ** 2;   // Toompea ellipse

export function build(b, r) {
  const keep = []; // reserved boxes inside the old town: [x0,z0,x1,z1]
  const overlaps = (x0, z0, x1, z1) => keep.some(k => x0 <= k[2] && x1 >= k[0] && z0 <= k[3] && z1 >= k[1]);

  // ---- Lower town ground ----
  for (let z = 50; z <= 162; z++) for (let x = 106; x <= 198; x++) {
    if (ot(x, z) <= 1.12 && !(x < 118 && tp(x, z) < 1)) b.flatten(x, z, x, z, G, B.COBBLE, B.DIRT);
  }
  // ---- Toompea plateau ----
  for (let z = 80; z <= 140; z++) for (let x = 40; x <= 116; x++) {
    if (tp(x, z) <= 0.86) b.flatten(x, z, x, z, T, hash2(x >> 2, z >> 2, 21) < 0.45 ? B.GRASS : B.COBBLE, B.LIMESTONE);
  }

  // ---- Town Hall Square + Town Hall ----
  keep.push([138, 94, 164, 127]);
  b.paint(140, 96, 162, 116, B.COBBLE);
  // Christmas tree in the square (it is December!)
  const tx = 151, tz = 104;
  for (let y = 1; y <= 3; y++) b.set(tx, G + y, tz, B.LOG);
  for (let i = 0; i < 10; i++) {
    const rad = Math.max(0.6, 4.2 - i * 0.42);
    b.disc(tx + 0.5, tz + 0.5, G + 3 + i, rad, B.LEAVES);
    if (i % 2 === 0) for (const [dx, dz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const k = Math.floor(rad * 0.7); if (k > 0) b.set(tx + dx * k, G + 3 + i, tz + dz * k, B.LANTERN);
    }
  }
  b.set(tx, G + 13, tz, B.GOLD); b.set(tx, G + 14, tz, B.GOLD);
  // market stalls around the tree
  for (const [sx, sz] of [[142, 99], [158, 99], [142, 110], [158, 110]]) {
    b.fill(sx - 1, G + 1, sz, sx + 1, G + 1, sz, B.PLANKS);
    b.fill(sx - 1, G + 1, sz - 1, sx - 1, G + 2, sz - 1, B.DARKWOOD); b.fill(sx + 1, G + 1, sz - 1, sx + 1, G + 2, sz - 1, B.DARKWOOD);
    b.fill(sx - 2, G + 3, sz - 2, sx + 2, G + 3, sz + 1, (sx + sz) % 2 ? B.RED_CLOTH : B.WHITE);
    b.set(sx, G + 2, sz, B.LANTERN);
  }
  // Town Hall: grey limestone, arcade facing the square, steep roof, slender spire
  const th = { x0: 142, x1: 160, z0: 117, z1: 125 };
  b.fill(th.x0, G + 1, th.z0, th.x1, G + 11, th.z1, B.LIMESTONE);
  b.fill(th.x0 + 1, G + 1, th.z0 + 1, th.x1 - 1, G + 10, th.z1 - 1, B.AIR);
  for (let x = th.x0 + 1; x < th.x1; x++) if ((x - th.x0) % 3 !== 0) b.fill(x, G + 1, th.z0, x, G + 3, th.z0, B.AIR); // arcade
  b.fill(th.x0 + 1, G + 4, th.z0, th.x1 - 1, G + 4, th.z1, B.LIMESTONE);
  for (let x = th.x0 + 2; x < th.x1; x += 3) { b.fill(x, G + 6, th.z0, x, G + 8, th.z0, B.GLASS); b.fill(x, G + 6, th.z1, x, G + 8, th.z1, B.GLASS); }
  for (let x = th.x0; x <= th.x1; x += 2) b.set(x, G + 12, th.z0, B.LIMESTONE), b.set(x, G + 12, th.z1, B.LIMESTONE); // battlements
  b.gable(th.x0 + 1, th.z0 + 1, th.x1 - 1, th.z1 - 1, G + 12, B.SLATE, 'x');
  // tower at the west end
  b.fill(141, G + 1, 119, 144, G + 26, 123, B.LIMESTONE);
  for (let y = G + 8; y < G + 26; y += 4) { b.set(141, y, 121, B.GLASS); b.set(144, y, 121, B.GLASS); b.set(142, y, 119, B.GLASS); b.set(142, y, 123, B.GLASS); }
  b.fill(140, G + 27, 118, 145, G + 27, 124, B.LIMESTONE);
  b.cone(142.5, 121.5, G + 28, 2.6, 12, B.COPPER);
  b.set(142, G + 40, 121, B.GOLD); b.set(142, G + 41, 121, B.BRONZE); // the old guard weathervane

  // ---- St. Olaf's church: very tall tower and green spire ----
  keep.push([146, 62, 158, 92]);
  b.fill(148, G + 1, 66, 156, G + 14, 83, B.LIMESTONE);
  b.fill(149, G + 1, 67, 155, G + 13, 82, B.AIR);
  for (let z = 68; z < 83; z += 3) { b.fill(148, G + 5, z, 148, G + 11, z, B.GLASS); b.fill(156, G + 5, z, 156, G + 11, z, B.GLASS); }
  b.gable(147, 65, 157, 84, G + 15, B.COPPER, 'z');
  b.fill(149, G + 1, 84, 155, G + 40, 90, B.LIMESTONE);
  for (let y = G + 6; y < G + 40; y += 5) for (const [x, z] of [[152, 90], [152, 84], [149, 87], [155, 87]]) b.set(x, y, z, B.GLASS);
  b.fill(151, G + 1, 90, 153, G + 3, 90, B.AIR);
  b.fill(148, G + 41, 83, 156, G + 41, 91, B.LIMESTONE);
  b.spire(149, 84, 7, G + 42, 24, B.COPPER);
  b.set(152, G + 66, 87, B.GOLD); b.set(152, G + 67, 87, B.GOLD);
  b.set(153, G + 1, 92, B.CHEST);

  // ---- Fat Margaret: wide round cannon tower by the harbour gate ----
  keep.push([156, 52, 171, 67]);
  b.cyl(163.5, 59.5, G + 1, G + 10, 6.5, B.LIMESTONE);
  b.cyl(163.5, 59.5, G + 1, G + 9, 4.5, B.AIR);
  b.disc(163.5, 59.5, G + 10, 6.5, B.LIMESTONE);
  for (let a = 0; a < 24; a += 2) { const ang = a / 24 * Math.PI * 2; b.set(163.5 + Math.cos(ang) * 6, G + 11, 59.5 + Math.sin(ang) * 6, B.LIMESTONE); }
  b.fill(163, G + 1, 65, 164, G + 3, 66, B.AIR);

  // ---- City wall with towers and gates ----
  const gateAt = (x, z) =>
    (x > 186 && z >= 103 && z <= 109) ||          // Viru gate
    (z < 64 && x >= 149 && x <= 155) ||           // harbour (coast) gate
    (x < 122 && z >= 110 && z <= 115) ||          // short leg stairs
    (z > 150 && x >= 149 && x <= 154);            // south gate
  for (let z = 50; z <= 162; z++) for (let x = 106; x <= 198; x++) {
    const e = ot(x, z);
    if (e < 0.9 || e > 1.0) continue;
    if (gateAt(x, z)) continue;
    if (x < 118 && tp(x, z) < 1) continue;
    if (overlaps(x, z, x, z)) continue;
    b.fill(x, G + 1, z, x, G + 8, z, B.LIMESTONE);
    if ((x + z) % 2 === 0) b.set(x, G + 9, z, B.LIMESTONE);
  }
  const towerAngles = [20, 45, 70, 110, 135, 160, 200, 230, 250, 290, 315, 340];
  for (const deg of towerAngles) {
    const a = deg * Math.PI / 180;
    const x = 152 + Math.cos(a) * 40, z = 106 + Math.sin(a) * 50;
    if (gateAt(Math.floor(x), Math.floor(z)) || (x < 118 && tp(x, z) < 1) || overlaps(x - 3, z - 3, x + 3, z + 3)) continue;
    b.cyl(x, z, G + 1, G + 13, 3.2, B.LIMESTONE);
    b.cone(x, z, G + 14, 3.8, 7, B.ROOF);
  }
  // Viru gate twin towers
  for (const z of [101.5, 111.5]) { b.cyl(194.5, z, G + 1, G + 12, 2.6, B.LIMESTONE); b.cone(194.5, z, G + 13, 3.2, 7, B.ROOF); }
  // Kiek in de Kök: tall cannon tower
  keep.push([112, 134, 125, 147]);
  b.cyl(118.5, 140.5, G + 1, G + 19, 5.2, B.LIMESTONE);
  for (let y = G + 4; y < G + 19; y += 4) b.set(113, y, 140, B.GLASS), b.set(124, y, 140, B.GLASS);
  b.cone(118.5, 140.5, G + 20, 5.8, 9, B.ROOF);
  // stairs up to Toompea (the short leg)
  for (let i = 0; i <= 10; i++) {
    const x = 103 + i, y = T - i;
    b.flatten(x, 111, x, 114, Math.max(G, y), B.COBBLE, B.LIMESTONE);
  }
  b.lamp(115, G, 110); b.lamp(102, T, 110);

  // ---- Colourful merchant houses with steep gables facing the streets ----
  for (let z = 58; z <= 150; z += 11) {
    for (let x = 114; x <= 190; x += 6) {
      const w = 6, d = 8;
      if (ot(x, z) > 0.8 || ot(x + w, z + d) > 0.8 || ot(x, z + d) > 0.8 || ot(x + w, z) > 0.8) continue;
      if (overlaps(x - 1, z - 1, x + w, z + d)) continue;
      const k = Math.floor(r() * PASTELS.length);
      const floors = 2 + Math.floor(r() * 3);
      b.house(x, z, w - 1, d, G, { floors, wall: PASTELS[k], roof: B.ROOF, axis: 'z', face: (z / 11) % 2 ? 'n' : 's', lamp: r() < 0.3 });
    }
  }

  // ---- Toompea: castle, Tall Hermann, cathedral ----
  // Toompea Castle: pink baroque palace
  b.house(54, 94, 26, 9, T, { floors: 3, wall: B.PINK, roof: B.ROOF, roofType: 'hip', face: 's', trim: B.WHITE });
  for (let x = 56; x < 80; x += 3) b.fill(x, T + 1, 103, x, T + 9, 103, B.WHITE);
  // Tall Hermann tower with the blue-black-white flag
  b.fill(46, T + 1, 102, 52, T + 30, 108, B.LIMESTONE);
  for (let x = 46; x <= 52; x += 2) { b.set(x, T + 31, 102, B.LIMESTONE); b.set(x, T + 31, 108, B.LIMESTONE); }
  for (let z = 102; z <= 108; z += 2) { b.set(46, T + 31, z, B.LIMESTONE); b.set(52, T + 31, z, B.LIMESTONE); }
  for (let y = T + 31; y <= T + 40; y++) b.set(49, y, 105, B.WHITE);
  b.fill(50, T + 39, 105, 56, T + 39, 105, B.BLUE);
  b.fill(50, T + 38, 105, 56, T + 38, 105, B.BLACK_CLOTH);
  b.fill(50, T + 37, 105, 56, T + 37, 105, B.WHITE);
  // Castle square
  b.paint(54, 105, 82, 113, B.COBBLE);
  // Alexander Nevsky Cathedral: onion domes
  b.fill(64, T + 1, 115, 80, T + 10, 128, B.OCHRE);
  b.fill(65, T + 1, 116, 79, T + 9, 127, B.AIR);
  for (let x = 66; x < 80; x += 3) { b.fill(x, T + 3, 115, x, T + 7, 115, B.GLASS); b.fill(x, T + 3, 128, x, T + 7, 128, B.GLASS); }
  b.fill(71, T + 1, 115, 73, T + 4, 115, B.AIR);
  b.walls(64, T + 10, 115, 80, T + 10, 128, B.WHITE);
  b.fill(64, T + 11, 115, 80, T + 11, 128, B.WHITE);
  b.cyl(72.5, 121.5, T + 12, T + 16, 3.2, B.OCHRE);
  b.onion(72.5, T + 17, 121.5, 4, B.SLATE);
  b.fill(72, T + 26, 121, 72, T + 29, 121, B.GOLD); b.fill(71, T + 28, 121, 73, T + 28, 121, B.GOLD);
  for (const [cx, cz] of [[66.5, 117.5], [78.5, 117.5], [66.5, 126.5], [78.5, 126.5]]) {
    b.cyl(cx, cz, T + 12, T + 13, 1.6, B.OCHRE);
    b.onion(cx, T + 14, cz, 2.2, B.SLATE);
    b.fill(Math.floor(cx), T + 23, Math.floor(cz), Math.floor(cx), T + 24, Math.floor(cz), B.GOLD);
  }
  // Viewing platform on the north edge
  b.fill(80, T + 1, 87, 98, T + 1, 87, B.LIMESTONE);
  b.lamp(80, T, 89); b.lamp(98, T, 89);
  b.set(89, T + 1, 89, B.CHEST);

  // ---- Harbour, pier and ferry ----
  for (let x = 120; x <= 206; x++) for (let z = 42; z <= 49; z++) {
    if (ot(x, z) < 1.0) continue;
    b.flatten(x, z, x, z, 22, B.COBBLE, B.STONE);
  }
  for (let x = 124; x <= 204; x += 10) b.lamp(x, 22, 43);
  b.fill(160, 21, 18, 163, 21, 41, B.DARKWOOD);
  for (let z = 18; z <= 41; z += 5) { b.fill(160, 10, z, 160, 20, z, B.LOG); b.fill(163, 10, z, 163, 20, z, B.LOG); }
  b.set(161, 22, 19, B.CHEST);
  // ferry
  const fx0 = 168, fx1 = 202, fz0 = 22, fz1 = 32;
  for (let x = fx0; x <= fx1; x++) {
    const taper = x < fx0 + 6 ? fx0 + 6 - x : 0;
    b.fill(x, 15, fz0 + taper, x, 24, fz1 - taper, B.WHITE);
    b.fill(x, 21, fz0 + taper, x, 21, fz1 - taper, B.BLUE);
    if (taper < 4) b.fill(x, 16, fz0 + taper + 1, x, 24, fz1 - taper - 1, B.AIR);
    b.fill(x, 24, fz0 + taper, x, 24, fz1 - taper, B.PLANKS);
  }
  b.house(178, 24, 20, 9, 24, { floors: 2, wall: B.WHITE, roofType: 'flat', roof: B.WHITE, face: 'n', flatEdge: B.BLUE });
  b.cyl(196.5, 27.5, 25, 33, 2.2, B.RED_CLOTH); b.cyl(196.5, 27.5, 34, 35, 2.2, B.BLACK_CLOTH);

  // ---- Kalamaja: colourful wooden houses ----
  const WOOD = [B.DARKWOOD, B.YELLOW, B.TEAL, B.PLANKS, B.BLUE, B.LIME];
  for (let z = 48; z <= 92; z += 11) for (let x = 14; x <= 92; x += 10) {
    if (tp(x + 4, z + 4) < 1.4) continue;
    const g = b.ground(x + 3, z + 3);
    if (g < 22) continue;
    b.flatten(x - 1, z - 1, x + 8, z + 8, g, B.GRASS, B.DIRT);
    b.house(x, z, 7, 7, g, { floors: 2, wall: WOOD[Math.floor(r() * WOOD.length)], roof: B.SLATE, axis: 'x', face: 's' });
  }

  // ---- Modern business district (south-east) ----
  for (let z = 176; z <= 214; z += 18) for (let x = 192; x <= 236; x += 16) {
    const g = b.ground(x + 5, z + 5);
    if (g < 22) continue;
    b.flatten(x - 2, z - 2, x + 11, z + 11, g, B.CONCRETE, B.STONE);
    const floors = 6 + Math.floor(r() * 7);
    b.house(x, z, 10, 10, g, { floors, wall: r() < 0.5 ? B.GLASS : B.CONCRETE, roofType: 'flat', roof: B.CONCRETE, face: 'n', window: B.GLASS });
    b.walls(x, g + 1, z, x + 9, g + floors * 3, z + 9, B.STEEL_BLUE);
    for (let y = g + 2; y <= g + floors * 3; y += 3) b.walls(x, y, z, x + 9, y + 1, z + 9, B.GLASS);
    b.fill(x + 4, g + 1, z, x + 5, g + 2, z, B.AIR);
  }

  return {
    spawn: { x: 151, z: 112, label: 'Town Hall Square' },
    places: [
      { name: 'Town Hall Square', x: 151, z: 106, r: 13 },
      { name: "St. Olaf's Church", x: 152, z: 80, r: 10 },
      { name: 'Fat Margaret Tower', x: 163, z: 60, r: 9 },
      { name: 'Viru Gate', x: 194, z: 106, r: 8 },
      { name: 'Kiek in de Kök', x: 118, z: 140, r: 9 },
      { name: 'Toompea Castle', x: 66, z: 100, r: 13 },
      { name: 'Tall Hermann Tower', x: 49, z: 105, r: 7 },
      { name: 'Alexander Nevsky Cathedral', x: 72, z: 121, r: 11 },
      { name: 'Toompea Viewpoint', x: 89, z: 88, r: 7 },
      { name: 'Tallinn Harbour', x: 180, z: 40, r: 16 },
      { name: 'Kalamaja Wooden Houses', x: 50, z: 70, r: 22 },
    ],
  };
}
