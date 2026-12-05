// Atlas World: main game loop, rendering, split screen, HUD, saving.
import * as THREE from 'three';
import { B, BLOCKS, I, ITEMS, itemName, isPlaceable, BUILDER_PALETTE } from './blocks.js';
import { buildAtlas, itemIcon } from './textures.js';
import { generate } from './gen.js';
import { W, D, H, CHUNK, CX, CZ } from './world.js';
import { meshChunk } from './mesher.js';
import { Player, raycast, MAX_HEARTS } from './player.js';
import { makeAtlas, makeDaddy } from './characters.js';
import { Input, merge } from './input.js';
import { Monsters } from './monsters.js';
import { RECIPES, canCraft, craft } from './crafting.js';

const SAVE_KEY = 'atlasworld.save.v1';
const DAY_LEN = 600;          // seconds for a full day
const RENDER_R = 7;           // chunk radius drawn around each player
const $ = (id) => document.getElementById(id);

const store = {
  get() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

// ---------------- Title screen ----------------
const saved = store.get();
if (saved && saved.version === 1) {
  $('continueBtn').classList.remove('hidden');
  document.querySelector(`input[name=mode][value=${saved.mode}]`)?.click();
  document.querySelector(`input[name=type][value=${saved.type}]`)?.click();
}
const choice = (name) => document.querySelector(`input[name=${name}]:checked`).value;
$('newBtn').onclick = () => start(choice('mode'), choice('type'), null);
$('continueBtn').onclick = () => start(choice('mode'), choice('type'), saved);

let G = null; // the running game

async function start(mode, type, save) {
  $('start').classList.add('hidden');
  $('loading').classList.remove('hidden');
  const prog = (f, msg) => { $('loadBar').style.width = Math.round(f * 100) + '%'; $('loadMsg').textContent = msg; };
  const gen = await generate(prog);
  G = new Game(gen, mode, type, save);
  prog(0.97, 'Getting ready'); await new Promise(r => setTimeout(r, 0));
  G.prebuild();
  $('loading').classList.add('hidden');
  $('menuBtn').classList.remove('hidden');
  G.run();
}

// ---------------- Sky ----------------
const SKY_DAY = new THREE.Color('#8ecbff'), SKY_SET = new THREE.Color('#ffb070'), SKY_NIGHT = new THREE.Color('#0d1638');
function skyAt(t) {
  // t: 0..1 day phase. 0-0.5 sun up, 0.5-1 night
  const elev = Math.sin(t * Math.PI * 2);
  const c = new THREE.Color();
  if (elev > 0.25) c.copy(SKY_DAY);
  else if (elev > -0.15) {
    const k = (elev + 0.15) / 0.4;
    c.copy(SKY_NIGHT).lerp(SKY_SET, Math.min(1, k * 1.6)).lerp(SKY_DAY, Math.max(0, k * 1.6 - 0.6));
  } else c.copy(SKY_NIGHT);
  const light = Math.max(0.3, Math.min(1, 0.3 + (elev + 0.1) * 1.8));
  return { color: c, light, elev, night: elev < -0.05 };
}

// ---------------- Game ----------------
class Game {
  constructor(gen, mode, type, save) {
    Object.assign(this, gen);
    this.mode = mode; this.type = type;
    this.discovered = new Set(save?.discovered || []);
    this.treasures = save?.treasures || 0;
    this.time = save?.time ?? 0.04;
    if (save?.edits) { this.world.applyEdits(save.edits); this.world.scanLanterns(); }

    const canvas = $('c');
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x8ecbff, 60, RENDER_R * CHUNK - 6);
    this.input = new Input(canvas);
    this.input.enabled = true;

    // materials
    const atlas = buildAtlas();
    this.atlasCanvas = atlas;
    const tex = new THREE.CanvasTexture(atlas);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.mats = [
      new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }),
      new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }),
    ];
    this.chunks = new Map();

    // lights for characters and monsters
    this.amb = new THREE.AmbientLight(0xffffff, 1.2); this.scene.add(this.amb);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.buildSky();

    // players
    this.players = [];
    const spawnTI = this.spawns[3];
    const mk = (who) => {
      const model = who === 'Atlas' ? makeAtlas() : makeDaddy();
      const p = new Player(who, model, who === 'Atlas' ? '#ff7fbf' : '#9fd0ff');
      this.scene.add(model.root);
      p.creative = type === 'builder';
      return p;
    };
    if (mode === 'together') this.players = [mk('Daddy'), mk('Atlas')];
    else if (mode === 'atlas') this.players = [mk('Atlas')];
    else this.players = [mk('Daddy')];
    const ps = save?.players || [];
    this.players.forEach((p, i) => {
      const s = ps.find(x => x.name === p.name);
      if (s) p.restore(s);
      else { this.placeAt(p, spawnTI.x + (i ? 1.5 : -1.5), spawnTI.z); p.yaw = Math.PI; this.starterKit(p); }
      if (p.creative) { p.inv.clear(); p.order = [...BUILDER_PALETTE, I.STONE_SWORD]; p.order.forEach(id => p.inv.set(id, 999)); p.sel = Math.min(p.sel, p.order.length - 1); }
      // selection outline + break overlay, only visible in this player's view
      const sel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x111111 }));
      const crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false }));
      sel.add(crack); sel.visible = false; this.scene.add(sel);
      p.selBox = sel; p.crack = crack;
    });

    this.monsters = new Monsters(this.scene, this.world, { hitPlayer: (p, m) => this.hitPlayer(p, m) });
    this.monsters.enabled = type !== 'builder';

    document.getElementById('game').classList.toggle('split', this.players.length > 1);
    this.buildHUD();
    this.buildTravel();
    this.bindMenus();
    addEventListener('resize', () => this.resize());
    this.resize();
    this.saveT = 0; this.placeT = 0; this.paused = false; this.travelOpen = false;
    addEventListener('beforeunload', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  starterKit(p) {
    p.add(I.WOOD_PICK, 1); p.add(I.WOOD_SWORD, 1); p.add(B.PLANKS, 24); p.add(B.LANTERN, 8); p.add(B.GLASS, 8); p.add(I.STICK, 4);
    p.sel = 2;
  }
  placeAt(p, x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let y = this.world.topSolid(ix, iz) + 1;
    while (y < H - 2 && (this.world.solid(ix, y, iz) || this.world.solid(ix, y + 1, iz))) y++;
    p.pos.set(x, y, z); p.vel.set(0, 0, 0);
  }

  // ---------- sky dome: sun, moon, stars, clouds ----------
  buildSky() {
    this.sky = new THREE.Group();
    const sunM = new THREE.MeshBasicMaterial({ color: 0xfff2a8, fog: false });
    const moonM = new THREE.MeshBasicMaterial({ color: 0xe8ecff, fog: false });
    this.sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), sunM);
    this.moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), moonM);
    this.sky.add(this.sunMesh, this.moonMesh);
    const starG = new THREE.BufferGeometry(), pts = [];
    for (let i = 0; i < 700; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      if (u < 0.05) continue;
      pts.push(Math.cos(a) * r * 380, u * 380, Math.sin(a) * r * 380);
    }
    starG.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
    this.sky.add(this.stars);
    for (const o of [this.sunMesh, this.moonMesh, this.stars]) { o.material.depthWrite = false; o.renderOrder = -1; }
    this.scene.add(this.sky);
    // blocky clouds
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillRect((Math.random() * 60) | 0, (Math.random() * 60) | 0, 3 + ((Math.random() * 6) | 0), 2 + ((Math.random() * 3) | 0)); }
    const ct = new THREE.CanvasTexture(cv); ct.magFilter = THREE.NearestFilter; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 6);
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.85, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    this.clouds.rotation.x = -Math.PI / 2; this.clouds.position.set(W / 2, 118, D / 2);
    this.scene.add(this.clouds);
  }

  // ---------- chunks ----------
  key(cx, cz) { return cx + ',' + cz; }
  buildChunk(cx, cz) {
    const k = this.key(cx, cz);
    const old = this.chunks.get(k);
    if (old) for (const m of old) { this.scene.remove(m); m.geometry.dispose(); }
    const geos = meshChunk(this.world, cx, cz);
    const meshes = [];
    geos.forEach((g, i) => {
      if (!g) return;
      const m = new THREE.Mesh(g, this.mats[i]);
      m.matrixAutoUpdate = false;
      if (i === 2) m.renderOrder = 1;
      this.scene.add(m); meshes.push(m);
    });
    this.chunks.set(k, meshes);
    this.world.dirty.delete(k);
  }
  prebuild() {
    for (const p of this.players) {
      const pcx = Math.floor(p.pos.x / CHUNK), pcz = Math.floor(p.pos.z / CHUNK);
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const cx = pcx + dx, cz = pcz + dz;
        if (cx >= 0 && cz >= 0 && cx < CX && cz < CZ && !this.chunks.has(this.key(cx, cz))) this.buildChunk(cx, cz);
      }
    }
  }
  updateChunks() {
    // edits first, so breaking and placing feel instant
    for (const k of [...this.world.dirty]) {
      if (this.chunks.has(k)) { const [cx, cz] = k.split(',').map(Number); this.buildChunk(cx, cz); }
      else this.world.dirty.delete(k);
    }
    const want = [];
    const keep = new Set();
    for (const p of this.players) {
      const pcx = Math.floor(p.pos.x / CHUNK), pcz = Math.floor(p.pos.z / CHUNK);
      for (let dz = -RENDER_R - 2; dz <= RENDER_R + 2; dz++) for (let dx = -RENDER_R - 2; dx <= RENDER_R + 2; dx++) {
        const cx = pcx + dx, cz = pcz + dz;
        if (cx < 0 || cz < 0 || cx >= CX || cz >= CZ) continue;
        const d2 = dx * dx + dz * dz;
        const k = this.key(cx, cz);
        if (d2 <= (RENDER_R + 2) ** 2) keep.add(k);
        if (d2 <= RENDER_R * RENDER_R && !this.chunks.has(k)) want.push([d2, cx, cz]);
      }
    }
    for (const [k, meshes] of this.chunks) if (!keep.has(k)) { for (const m of meshes) { this.scene.remove(m); m.geometry.dispose(); } this.chunks.delete(k); }
    want.sort((a, b) => a[0] - b[0]);
    const t0 = performance.now();
    for (const [, cx, cz] of want) {
      if (this.chunks.has(this.key(cx, cz))) continue;
      this.buildChunk(cx, cz);
      if (performance.now() - t0 > 7) break;
    }
  }

  // ---------- HUD ----------
  buildHUD() {
    const views = $('views'); views.innerHTML = '';
    this.huds = this.players.map((p, i) => {
      const v = document.createElement('div'); v.className = 'view';
      v.innerHTML = `<div class="under"></div><div class="flash"></div><div class="cross"></div><div class="prog"><i></i></div>
        <div class="hearts"></div><div class="who" style="color:${p.color}">${p.name}</div><div class="stats"></div>
        <div class="place"></div><div class="toasts"></div><div class="held"></div><div class="hotbar"></div>
        <div class="hint"></div><div class="clickme">Click here to look around with the mouse</div>
        <div class="craft"><h3>${p.name}'s crafting</h3><div class="list"></div><div class="foot"></div></div>`;
      views.appendChild(v);
      const q = (s) => v.querySelector(s);
      const hud = { v, hearts: q('.hearts'), stats: q('.stats'), place: q('.place'), toasts: q('.toasts'), held: q('.held'), hotbar: q('.hotbar'),
        flash: q('.flash'), under: q('.under'), prog: q('.prog'), progBar: q('.prog i'), craft: q('.craft'), craftList: q('.craft .list'), craftFoot: q('.craft .foot'),
        hint: q('.hint'), clickme: q('.clickme'), last: {} };
      const usesMouse = (this.mode !== 'together') || i === 0;
      const usesArrows = (this.mode !== 'together') || i === 1;
      hud.hint.innerHTML = usesMouse && !usesArrows ? 'Daddy: WASD walk, mouse look, click break, right-click place, C craft'
        : !usesMouse ? 'Atlas: arrows walk, \' / look, Enter jump, . break, , place, P craft'
        : 'WASD or arrows walk, mouse to look, click break, right-click place, C craft';
      hud.usesMouse = usesMouse;
      hud.craftFoot.textContent = usesMouse && !usesArrows ? 'W/S choose, Space craft, C close (or click a recipe)' : !usesMouse ? 'Arrows choose, Enter craft, P close' : 'W/S choose, Space craft, C close';
      setTimeout(() => { hud.hint.style.opacity = 0; }, 25000);
      return hud;
    });
  }
  toast(i, text) {
    const h = this.huds[i]; if (!h) return;
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
    h.toasts.appendChild(t); setTimeout(() => t.remove(), 3300);
    while (h.toasts.children.length > 3) h.toasts.firstChild.remove();
  }
  toastAll(text) { this.players.forEach((_, i) => this.toast(i, text)); }
  showPlace(i, name, region) {
    const h = this.huds[i];
    h.place.innerHTML = '';
    const s = document.createElement('small'); s.textContent = region;
    h.place.append(s, document.createTextNode(name));
    h.place.style.opacity = 1;
    clearTimeout(h.placeTO); h.placeTO = setTimeout(() => { h.place.style.opacity = 0; }, 3500);
  }
  updateHUD(i, p) {
    const h = this.huds[i], L = h.last;
    const hk = p.hearts + '|' + (p.creative ? 1 : 0);
    if (L.hearts !== hk) {
      L.hearts = hk;
      h.hearts.innerHTML = p.creative ? '' : Array.from({ length: MAX_HEARTS }, (_, k) => `<i class="${k < p.hearts ? '' : 'off'}">&#9829;</i>`).join('');
    }
    const sk = this.discovered.size + '|' + this.treasures;
    if (L.stats !== sk) {
      L.stats = sk;
      h.stats.textContent = '';
      const a = document.createElement('div'); a.textContent = `Places found ${this.discovered.size} of ${this.places.length}`;
      const b = document.createElement('div'); b.textContent = `Treasure ${this.treasures} of ${this.chests}`;
      h.stats.append(a, b);
    }
    // hotbar: a window of 9 items around the selection
    const n = p.order.length, start = Math.max(0, Math.min(p.sel - 4, n - 9));
    p.hotStart = start;
    const hb = p.order.slice(start, start + 9).map(id => id + ':' + (p.creative ? '' : p.inv.get(id))).join(',') + '|' + p.sel;
    if (L.hot !== hb) {
      L.hot = hb;
      h.hotbar.innerHTML = '';
      for (let k = 0; k < 9; k++) {
        const id = p.order[start + k];
        const s = document.createElement('div'); s.className = 'slot' + (start + k === p.sel ? ' sel' : '');
        if (id !== undefined) {
          const img = document.createElement('img'); img.src = itemIcon(this.atlasCanvas, id); img.alt = '';
          s.appendChild(img);
          const c = p.inv.get(id);
          if (!p.creative && c > 1) { const b = document.createElement('b'); b.textContent = c; s.appendChild(b); }
        }
        h.hotbar.appendChild(s);
      }
      const held = p.held();
      h.held.textContent = held != null ? itemName(held) : 'Empty hands';
      h.held.style.opacity = 1;
      clearTimeout(h.heldTO); h.heldTO = setTimeout(() => { h.held.style.opacity = 0; }, 2000);
    }
    h.under.style.display = p.headInWater ? 'block' : 'none';
    const br = p.breaking && p.breaking.t > 0 && isFinite(p.breaking.need);
    h.prog.style.display = br ? 'block' : 'none';
    if (br) h.progBar.style.width = Math.min(100, p.breaking.t / p.breaking.need * 100) + '%';
    const cm = this.input.lockFailed ? 'Hold the right mouse button and drag to look around' : 'Click here to look around with the mouse';
    if (h.clickme.textContent !== cm) h.clickme.textContent = cm;
    h.clickme.style.display = (h.usesMouse && !this.input.rDown && !this.input.locked && !this.paused && !this.travelOpen && !p.menu) ? 'block' : 'none';
  }
  renderCraft(i, p) {
    const h = this.huds[i];
    h.craft.style.display = p.menu ? 'flex' : 'none';
    if (!p.menu) return;
    h.craftList.innerHTML = '';
    RECIPES.forEach((rc, k) => {
      const row = document.createElement('div');
      row.className = 'r' + (canCraft(p, rc) ? ' ok' : '') + (k === p.menu.i ? ' sel' : '');
      const add = (id, n) => {
        const img = document.createElement('img'); img.src = itemIcon(this.atlasCanvas, id); img.alt = '';
        const t = document.createElement('span'); t.textContent = '×' + n;
        row.append(img, t);
      };
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = itemName(rc.out[0]);
      row.append(nm); add(rc.out[0], rc.out[1]);
      const eq = document.createElement('span'); eq.className = 'eq'; eq.textContent = 'from'; row.append(eq);
      rc.need.forEach(([id, n]) => add(id, n));
      row.onclick = () => { p.menu.i = k; this.doCraft(i, p); };
      h.craftList.appendChild(row);
      if (k === p.menu.i) requestAnimationFrame(() => row.scrollIntoView({ block: 'nearest' }));
    });
  }
  doCraft(i, p) {
    const rc = RECIPES[p.menu.i];
    if (craft(p, rc)) this.toast(i, `Made ${rc.out[1]} ${itemName(rc.out[0])}`);
    else this.toast(i, 'Not enough materials yet');
    this.renderCraft(i, p);
  }

  // ---------- menus ----------
  buildTravel() {
    const list = $('travelList'); list.innerHTML = '';
    this.spawns.forEach((s, k) => {
      const b = document.createElement('button');
      const t = document.createElement('b'); t.textContent = `${k + 1}. ${s.name}`;
      const sub = document.createElement('span'); sub.textContent = s.label;
      b.append(t, sub);
      b.onclick = () => this.travelTo(k);
      list.appendChild(b);
    });
  }
  openTravel(open) {
    this.travelOpen = open;
    $('travel').classList.toggle('hidden', !open);
    if (open) { document.exitPointerLock?.(); this.travelSel = 0; }
  }
  travelTo(k) {
    const s = this.spawns[k];
    this.players.forEach((p, i) => { this.placeAt(p, s.x + (i ? 1.5 : -1.5), s.z); });
    this.openTravel(false);
    this.prebuild();
    this.toastAll(`Welcome to ${s.name}!`);
  }
  setPaused(v) {
    this.paused = v;
    $('pause').classList.toggle('hidden', !v);
    if (v) document.exitPointerLock?.();
  }
  bindMenus() {
    $('menuBtn').onclick = () => this.setPaused(true);
    $('resumeBtn').onclick = () => { this.setPaused(false); this.input.lock(); };
    $('travelBtn2').onclick = () => { this.setPaused(false); this.openTravel(true); };
    $('saveBtn').onclick = () => { $('saveNote').textContent = this.save() ? 'Saved in this browser.' : 'Could not save in this browser.'; };
    $('quitBtn').onclick = () => { this.save(); location.reload(); };
    $('travelClose').onclick = () => this.openTravel(false);
    this.canvas.addEventListener('click', () => {
      if (!this.paused && !this.travelOpen && !this.input.locked && this.huds.some(h => h.usesMouse)) this.input.lock();
    });
  }

  // ---------- saving ----------
  save() {
    const data = {
      version: 1, mode: this.mode, type: this.type, time: this.time,
      edits: [...this.world.edits.entries()],
      players: this.players.map(p => ({ name: p.name, ...p.serialize() })),
      discovered: [...this.discovered], treasures: this.treasures, savedAt: Date.now(),
    };
    // keep players of the other mode too
    const prev = store.get();
    if (prev?.players) for (const op of prev.players) if (!data.players.find(x => x.name === op.name)) data.players.push(op);
    return store.set(data);
  }

  // ---------- gameplay ----------
  hitPlayer(p, m) {
    if (p.creative) return;
    p.hearts -= 1; p.invuln = 1.1; p.sinceHit = 0;
    const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 1;
    p.vel.x = dx / d * 7; p.vel.z = dz / d * 7; p.vel.y = 6;
    const i = this.players.indexOf(p);
    const f = this.huds[i].flash; f.style.opacity = 1; setTimeout(() => { f.style.opacity = 0; }, 180);
    if (p.hearts <= 0) {
      let best = this.spawns[0], bd = Infinity;
      for (const s of this.spawns) { const dd = (s.x - p.pos.x) ** 2 + (s.z - p.pos.z) ** 2; if (dd < bd) { bd = dd; best = s; } }
      this.placeAt(p, best.x, best.z);
      p.hearts = MAX_HEARTS;
      this.toast(i, `Bonk! ${p.name} hopped back to ${best.label}`);
    } else this.toast(i, 'A Gloomling bonked you!');
  }
  giveDrop(p, i, id) {
    const d = BLOCKS[id];
    if (d.drop === 'none') return;
    if (d.drop === 'leaves') { p.add(id, 1); if (Math.random() < 0.25) p.add(I.STICK, 1); return; }
    if (d.drop === 'treasure') { this.openTreasure(p, i); return; }
    p.add(d.drop ?? id, 1);
  }
  openTreasure(p, i) {
    this.treasures++;
    const loot = [[B.GOLD, 6], [B.LANTERN, 6], [I.GLOW_DUST, 4], [B.PINK, 12], [B.BLUE, 12], [B.MARBLE, 10], [I.STONE_SWORD, 1], [B.LIGHT, 4], [B.TEAL, 12]];
    const got = [];
    for (let k = 0; k < 3; k++) { const [id, n] = loot[Math.floor(Math.random() * loot.length)]; p.add(id, n); got.push(`${n} ${itemName(id)}`); }
    this.toastAll(`${p.name} found a treasure chest!`);
    this.toast(i, 'Inside: ' + got.join(', '));
  }
  act(i, p, c, dt) {
    const w = this.world;
    if (p.menu) {
      if (c.up) p.menu.i = (p.menu.i + RECIPES.length - 1) % RECIPES.length;
      if (c.down) p.menu.i = (p.menu.i + 1) % RECIPES.length;
      if (c.up || c.down) this.renderCraft(i, p);
      if (c.select) this.doCraft(i, p);
      if (c.craft) { p.menu = null; this.renderCraft(i, p); }
      return;
    }
    if (c.craft) { p.menu = { i: p.menu?.i || 0 }; this.renderCraft(i, p); return; }
    if (c.view) p.firstPerson = !p.firstPerson;
    const n = p.order.length;
    if (n) {
      if (c.next) p.sel = (p.sel + 1) % n;
      if (c.prev) p.sel = (p.sel + n - 1) % n;
      if (c.slot >= 0 && (p.hotStart || 0) + c.slot < n) p.sel = (p.hotStart || 0) + c.slot;
    }
    // aim
    const cam = p.camera, dir = p.forward(new THREE.Vector3()), eye = p.eye(new THREE.Vector3());
    const reach = 5.5;
    let hit = raycast(w, cam.position, dir, (p.firstPerson ? 0 : p.camDist) + reach + 1);
    if (hit) {
      const dd = Math.hypot(hit.x + 0.5 - eye.x, hit.y + 0.5 - eye.y, hit.z + 0.5 - eye.z);
      if (dd > reach + 0.9) hit = null;
    }
    const mon = this.monsters.pick(cam.position, dir, (p.firstPerson ? 0 : p.camDist) + 4.5);
    const monOk = mon && mon.m.pos.distanceTo(p.pos) < 4.5 && (!hit || mon.dist < hit.dist + 0.5);
    p.target = hit;
    p.attackCd -= dt;
    p.swinging = c.breakHeld;
    if (c.breakHeld) {
      if (monOk && p.attackCd <= 0) {
        p.attackCd = 0.4;
        const m = mon.m; m.hp -= p.damage(); m.hurt = 0.2;
        m.vel.x += dir.x * 6; m.vel.z += dir.z * 6; m.vel.y = 5;
        if (m.hp <= 0) { m.dying = true; m.fade = 0.4; p.add(I.GLOW_DUST, 1 + (Math.random() < 0.4 ? 1 : 0)); this.toast(i, 'Poof! You got Glow Dust'); }
        p.breaking = null;
      } else if (hit && !monOk) {
        if (!p.breaking || p.breaking.x !== hit.x || p.breaking.y !== hit.y || p.breaking.z !== hit.z) p.breaking = { x: hit.x, y: hit.y, z: hit.z, t: 0, need: p.breakTime(hit.id) };
        p.breaking.t += dt;
        if (p.breaking.t >= p.breaking.need) {
          const id = w.get(hit.x, hit.y, hit.z);
          w.set(hit.x, hit.y, hit.z, B.AIR, true);
          if (!p.creative) this.giveDrop(p, i, id); else if (id === B.CHEST) this.openTreasure(p, i);
          const above = w.get(hit.x, hit.y + 1, hit.z);
          if (BLOCKS[above].render === 'cross') { w.set(hit.x, hit.y + 1, hit.z, B.AIR, true); if (!p.creative) this.giveDrop(p, i, above); }
          p.breaking = null;
        }
      }
    } else p.breaking = null;
    if (c.place && hit) {
      const held = p.held();
      if (held != null && isPlaceable(held) && p.count(held) > 0) {
        let tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
        if (BLOCKS[hit.id].render === 'cross') { tx = hit.x; ty = hit.y; tz = hit.z; }
        const cur = w.get(tx, ty, tz);
        const blocked = [...this.players, ...this.monsters.list].some(b => {
          const hw = b.w / 2;
          return tx + 1 > b.pos.x - hw && tx < b.pos.x + hw && ty + 1 > b.pos.y && ty < b.pos.y + b.h && tz + 1 > b.pos.z - hw && tz < b.pos.z + hw;
        });
        const solidNew = BLOCKS[held].solid;
        if (w.inBounds(tx, ty, tz) && (cur === B.AIR || cur === B.WATER || BLOCKS[cur].render === 'cross') && !(blocked && solidNew)) {
          w.set(tx, ty, tz, held, true);
          p.remove(held, 1);
        }
      }
    }
  }
  movePlayer(p, c, dt) {
    if (this.flying) return; // debug camera
    if (p.menu) { c.moveX = c.moveZ = 0; c.jump = false; }
    p.yaw += c.yaw; p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch + c.pitch));
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    let wx = fx * c.moveZ + rx * c.moveX, wz = fz * c.moveZ + rz * c.moveX;
    const len = Math.hypot(wx, wz); if (len > 1) { wx /= len; wz /= len; }
    const speed = p.inWater ? 2.6 : 4.6;
    const k = 1 - Math.exp(-(p.onGround || p.inWater ? 14 : 4) * dt);
    if (p.invuln > 0.8) { /* knockback: let it fly */ } else {
      p.vel.x += (wx * speed - p.vel.x) * k; p.vel.z += (wz * speed - p.vel.z) * k;
    }
    if (p.inWater) {
      p.vel.y -= 9 * dt; if (p.vel.y < -2.5) p.vel.y = -2.5;
      if (c.jump) p.vel.y = Math.min(p.vel.y + 26 * dt, 3.4);
    } else {
      p.vel.y -= 28 * dt; if (p.vel.y < -40) p.vel.y = -40;
      if (c.jump && p.onGround) p.vel.y = 8.6;
    }
    const before = p.pos.clone();
    const { bx, bz } = p.step(this.world, dt);
    // auto-jump onto one-block steps
    if ((bx || bz) && p.onGround && len > 0.1) {
      const tx = before.x + wx * 0.45, tz = before.z + wz * 0.45;
      if (!p.collides(this.world, tx, p.pos.y + 1.05, tz) && !p.collides(this.world, p.pos.x, p.pos.y + 1.05, p.pos.z)) p.vel.y = 8.2;
    }
    if (p.pos.y < -8) this.placeAt(p, this.spawns[3].x, this.spawns[3].z);
    p.invuln = Math.max(0, p.invuln - dt);
    p.sinceHit += dt;
    if (!p.creative && p.hearts < MAX_HEARTS && p.sinceHit > 6) { p.regen = (p.regen || 0) + dt; if (p.regen > 4) { p.regen = 0; p.hearts++; } }
  }
  updateCamera(p, aspect) {
    const cam = p.camera;
    cam.aspect = aspect; cam.updateProjectionMatrix();
    const eye = p.eye(new THREE.Vector3()), dir = p.forward(new THREE.Vector3());
    if (p.firstPerson) { cam.position.copy(eye); }
    else {
      // pull back behind the head, stop before walls
      let dist = p.camDist;
      for (let s = 0.3; s <= p.camDist; s += 0.15) {
        const x = eye.x - dir.x * s, y = eye.y - dir.y * s + 0.2, z = eye.z - dir.z * s;
        if (this.world.solid(Math.floor(x), Math.floor(y), Math.floor(z))) { dist = Math.max(0.3, s - 0.35); break; }
      }
      // over-the-shoulder offset to the right, so the character never hides the crosshair
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      let side = 0.75;
      for (let s = 0.1; s <= 0.75; s += 0.15) {
        const x = eye.x - dir.x * dist + rx * s, y = eye.y - dir.y * dist + 0.2, z = eye.z - dir.z * dist + rz * s;
        if (this.world.solid(Math.floor(x), Math.floor(y), Math.floor(z))) { side = Math.max(0, s - 0.3); break; }
      }
      cam.position.set(eye.x - dir.x * dist + rx * side, eye.y - dir.y * dist + 0.2, eye.z - dir.z * dist + rz * side);
    }
    cam.lookAt(cam.position.x + dir.x, cam.position.y + dir.y, cam.position.z + dir.z);
  }
  checkPlaces(dt) {
    this.placeT -= dt; if (this.placeT > 0) return; this.placeT = 0.5;
    this.players.forEach((p, i) => {
      let here = null;
      for (const pl of this.places) {
        if ((pl.x - p.pos.x) ** 2 + (pl.z - p.pos.z) ** 2 < pl.r * pl.r) { here = pl; break; }
      }
      if (here && p.lastPlace !== here.name) {
        this.showPlace(i, here.name, here.region);
        if (!this.discovered.has(here.name)) {
          this.discovered.add(here.name);
          this.toastAll(`${p.name} discovered ${here.name}!`);
        }
      }
      p.lastPlace = here ? here.name : null;
    });
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.W = w; this.H = h;
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      try { this.frame(dt); } catch (e) { console.error(e); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  controllers() {
    const inp = this.input;
    const dt = this.dt;
    const kbm = inp.kbm(dt), arr = inp.arrows(dt), p0 = inp.pad(0, dt), p1 = inp.pad(1, dt);
    if (this.mode === 'together') return [merge([kbm, p1]), merge([arr, p0])];
    return [merge([kbm, arr, p0, p1])];
  }

  frame(dt) {
    this.dt = dt;
    const inp = this.input;
    const ctrls = this.controllers();
    const anyTravel = ctrls.some(c => c.travel) || inp.hit('KeyT');
    const anyPause = ctrls.some(c => c.pause) || inp.hit('Escape');

    const wasFrozen = this.paused || this.travelOpen;
    if (this.travelOpen) {
      for (let k = 0; k < 4; k++) if (inp.hit('Digit' + (k + 1))) this.travelTo(k);
      if (anyTravel || inp.hit('Escape')) this.openTravel(false);
    } else if (this.paused) {
      if (anyPause) this.setPaused(false);
    } else {
      if (anyTravel) this.openTravel(true);
      else if (anyPause && !inp.locked) this.setPaused(true);
    }

    const frozen = wasFrozen || this.paused || this.travelOpen;
    if (!frozen) {
      this.time = (this.time + dt / DAY_LEN) % 1;
      this.players.forEach((p, i) => {
        const c = ctrls[i];
        this.act(i, p, c, dt);
        this.movePlayer(p, c, dt);
      });
    }
    const sky = skyAt(this.time);
    if (!frozen) this.monsters.update(dt, this.players, sky.night);
    this.checkPlaces(dt);
    this.updateChunks();

    // sky + lights
    const under = this.players.length === 1 && this.players[0].headInWater;
    const fogCol = under ? new THREE.Color('#1d4f9a') : sky.color;
    this.scene.background = fogCol;
    this.scene.fog.color.copy(fogCol);
    this.scene.fog.near = under ? 2 : 50; this.scene.fog.far = under ? 24 : RENDER_R * CHUNK - 6;
    const L = sky.light;
    this.mats[0].color.setRGB(L, L, L * (sky.night ? 1.15 : 1));
    this.mats[1].color.copy(this.mats[0].color);
    this.mats[2].color.setRGB(Math.max(0.35, L), Math.max(0.35, L), Math.max(0.45, L));
    this.amb.intensity = 0.5 + L * 0.9;
    this.sun.intensity = Math.max(0, sky.elev) * 1.6;
    this.stars.material.opacity = Math.max(0, Math.min(1, -sky.elev * 3));
    this.clouds.material.opacity = 0.25 + L * 0.6;
    this.clouds.material.map.offset.x = (this.clouds.material.map.offset.x + dt * 0.002) % 1;
    const sa = this.time * Math.PI * 2;
    const sd = new THREE.Vector3(Math.cos(sa) * 0.8, Math.sin(sa), 0.35).normalize();
    this.sun.position.copy(sd).multiplyScalar(100);

    // characters
    for (const p of this.players) {
      const r = p.model.root;
      r.position.copy(p.pos);
      r.rotation.y = p.yaw;
      const sp = Math.hypot(p.vel.x, p.vel.z);
      p.model.update(dt, p.onGround || p.inWater ? sp : 0, p.swinging, p.pitch);
      r.visible = p.invuln > 0 ? Math.floor(p.invuln * 12) % 2 === 0 : true;
    }

    // render each view
    const n = this.players.length;
    const vw = Math.floor(this.W / n), vh = this.H;
    const r = this.renderer;
    r.setScissorTest(true);
    this.players.forEach((p, i) => {
      this.updateCamera(p, vw / vh);
      // view-specific visibility
      this.players.forEach((q, k) => {
        q.selBox.visible = q === p && !!q.target;
        q.model.root.children[1].visible = q !== p; // name tag
        if (q === p && q.firstPerson) q.model.root.visible = false;
      });
      if (p.target) {
        p.selBox.position.set(p.target.x + 0.5, p.target.y + 0.5, p.target.z + 0.5);
        p.crack.material.opacity = p.breaking && isFinite(p.breaking.need) ? Math.min(0.6, p.breaking.t / p.breaking.need * 0.6) : 0;
      }
      this.sky.position.copy(p.camera.position);
      this.sunMesh.position.copy(sd).multiplyScalar(300); this.sunMesh.lookAt(0, 0, 0);
      this.moonMesh.position.copy(sd).multiplyScalar(-300); this.moonMesh.lookAt(0, 0, 0);
      // fog per view for underwater
      if (n > 1) {
        const uw = p.headInWater;
        const col = uw ? new THREE.Color('#1d4f9a') : sky.color;
        this.scene.background = col; this.scene.fog.color.copy(col);
        this.scene.fog.near = uw ? 2 : 50; this.scene.fog.far = uw ? 24 : RENDER_R * CHUNK - 6;
      }
      const x = i * vw;
      r.setViewport(x, 0, vw, vh); r.setScissor(x, 0, vw, vh);
      r.render(this.scene, p.camera);
      if (p.firstPerson) p.model.root.visible = true;
      this.updateHUD(i, p);
    });

    // autosave
    this.saveT += dt;
    if (this.saveT > 20) { this.saveT = 0; this.save(); }
    inp.endFrame();
  }
}

// expose for debugging in the console
window.__atlas = () => G;
