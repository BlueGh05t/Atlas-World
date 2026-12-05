// Gloomlings: gentle night monsters. They wander toward players at night, bonk them,
// pop into Glow Dust when hit, and melt away at sunrise. Lanterns keep them away.
import * as THREE from 'three';
import { Body } from './player.js';
import { B } from './blocks.js';
import { W, D } from './world.js';

const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3b2a66 });
const bellyMat = new THREE.MeshLambertMaterial({ color: 0x5a3f99 });
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff27a });
const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a0f33 });
const hurtMat = new THREE.MeshLambertMaterial({ color: 0xff7aa8 });

function makeMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), bodyMat); body.position.y = 0.45; g.add(body);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.05), bellyMat); belly.position.set(0, 0.35, -0.41); g.add(belly);
  for (const sx of [-0.18, 0.18]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.04), eyeMat); e.position.set(sx, 0.6, -0.42); g.add(e);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), pupilMat); p.position.set(sx, 0.58, -0.445); g.add(p);
  }
  for (const sx of [-0.25, 0.25]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), bodyMat); horn.position.set(sx, 0.95, 0); g.add(horn); }
  for (const sx of [-0.22, 0.22]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), bodyMat); f.position.set(sx, 0.06, 0); g.add(f); }
  g.userData.body = body;
  return g;
}

export class Monster extends Body {
  constructor(scene, x, y, z) {
    super(0.8, 0.95);
    this.pos.set(x, y, z);
    this.mesh = makeMesh(); scene.add(this.mesh);
    this.hp = 3; this.hurt = 0; this.fade = 1; this.dying = false; this.yaw = 0; this.t = Math.random() * 10;
    this.wander = Math.random() * Math.PI * 2;
  }
  remove(scene) { scene.remove(this.mesh); }
}

export class Monsters {
  constructor(scene, world, hooks) {
    this.scene = scene; this.world = world; this.list = []; this.spawnT = 0; this.hooks = hooks;
    this.enabled = true;
  }
  clear() { for (const m of this.list) m.remove(this.scene); this.list = []; }
  nearLantern(x, y, z, r) {
    const r2 = r * r;
    for (const i of this.world.lanterns) {
      const lx = i % W, lz = Math.floor(i / W) % D, ly = Math.floor(i / (W * D));
      const dx = lx - x, dz = lz - z, dy = ly - y;
      if (dx * dx + dz * dz + dy * dy * 0.25 < r2) return true;
    }
    return false;
  }
  trySpawn(players) {
    if (this.list.length >= 4 * players.length) return;
    const p = players[Math.floor(Math.random() * players.length)];
    const a = Math.random() * Math.PI * 2, d = 16 + Math.random() * 14;
    const x = Math.floor(p.pos.x + Math.cos(a) * d), z = Math.floor(p.pos.z + Math.sin(a) * d);
    if (x < 2 || z < 2 || x > W - 3 || z > D - 3) return;
    const y = this.world.topSolid(x, z);
    if (y < 0) return;
    const above = this.world.get(x, y + 1, z);
    if (above === B.WATER || this.world.get(x, y, z) === B.LEAVES || this.world.get(x, y, z) === B.PALM_LEAVES) return;
    if (Math.abs(y - p.pos.y) > 12) return;
    if (this.nearLantern(x, y, z, 9)) return;
    this.list.push(new Monster(this.scene, x + 0.5, y + 1, z + 0.5));
  }
  update(dt, players, night) {
    if (this.enabled && night) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) { this.spawnT = 2.5; this.trySpawn(players); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      m.t += dt;
      if (!night || !this.enabled) m.dying = true;
      if (m.dying) {
        m.fade -= dt * 1.2;
        m.mesh.scale.setScalar(Math.max(0.01, m.fade));
        if (m.fade <= 0) { m.remove(this.scene); this.list.splice(i, 1); }
        continue;
      }
      // pick the nearest player
      let tgt = null, best = 26 * 26;
      for (const p of players) { const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, d = dx * dx + dz * dz; if (d < best) { best = d; tgt = p; } }
      let wx = 0, wz = 0;
      if (tgt) { const d = Math.sqrt(best) || 1; wx = (tgt.pos.x - m.pos.x) / d; wz = (tgt.pos.z - m.pos.z) / d; }
      else { m.wander += (Math.random() - 0.5) * dt; wx = Math.cos(m.wander) * 0.4; wz = Math.sin(m.wander) * 0.4; }
      // stay out of lantern light
      if (this.nearLantern(m.pos.x, m.pos.y, m.pos.z, 6)) m.dying = true;
      const sp = 2.3;
      m.vel.x += (wx * sp - m.vel.x) * Math.min(1, dt * 6);
      m.vel.z += (wz * sp - m.vel.z) * Math.min(1, dt * 6);
      m.vel.y -= (m.inWater ? 6 : 24) * dt;
      if (m.inWater) m.vel.y = Math.max(m.vel.y, -1.5);
      const { bx, bz } = m.step(this.world, dt);
      if ((bx || bz) && m.onGround) m.vel.y = 8;
      if (m.pos.y < -10) m.dying = true;
      if (Math.abs(wx) + Math.abs(wz) > 0.01) m.yaw = Math.atan2(-wx, -wz);
      // bonk players
      for (const p of players) {
        const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, dy = p.pos.y - m.pos.y;
        if (dx * dx + dz * dz < 0.8 && Math.abs(dy) < 1.4 && p.invuln <= 0) this.hooks.hitPlayer(p, m);
      }
      m.hurt = Math.max(0, m.hurt - dt);
      m.mesh.userData.body.material = m.hurt > 0 ? hurtMat : bodyMat;
      m.mesh.position.set(m.pos.x, m.pos.y + Math.abs(Math.sin(m.t * 6)) * 0.12, m.pos.z);
      m.mesh.rotation.y = m.yaw;
      m.mesh.scale.set(1 + Math.sin(m.t * 6) * 0.05, 1 - Math.sin(m.t * 6) * 0.05, 1);
    }
  }
  // ray vs monsters (sphere test). returns {m, dist}
  pick(origin, dir, maxDist) {
    let best = null;
    const v = new THREE.Vector3();
    for (const m of this.list) {
      if (m.dying) continue;
      v.set(m.pos.x - origin.x, m.pos.y + 0.45 - origin.y, m.pos.z - origin.z);
      const t = v.dot(dir);
      if (t < 0 || t > maxDist) continue;
      const d2 = v.lengthSq() - t * t;
      if (d2 < 0.36 && (!best || t < best.dist)) best = { m, dist: t };
    }
    return best;
  }
}
