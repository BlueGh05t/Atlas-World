// Atlas World: main game loop, rendering, split screen, HUD, saving, online play.
import * as THREE from 'three';
import { B, BLOCKS, I, itemName, isPlaceable, BUILDER_PALETTE, TIER_NAME } from './blocks.js';
import { buildAtlas, itemIcon } from './textures.js';
import { generate } from './gen.js';
import { W, D, H, CHUNK, CX, CZ } from './world.js';
import { meshChunk } from './mesher.js';
import { Player, raycast, MAX_HEARTS } from './player.js';
import { makeAtlas, makeDaddy } from './characters.js';
import { Input, merge } from './input.js';
import { Monsters } from './monsters.js';
import { Backpack } from './backpack.js';
import { tutorialText, tutorialCheck, TUT_STEPS } from './tutorial.js';
import { TouchControls, isTouchDevice } from './touch.js';
import { Net, onlineAvailable } from './net.js';
import { ZONES, WILDS, zoneAt } from './zones.js';
import { flagURL, buildBaseMap, drawMap, chime } from './mapui.js';

const SAVE_KEY = 'atlasworld.save.v1';
const DAY_LEN = 600;          // seconds for a full day
const TOUCH = isTouchDevice();
const RENDER_R = TOUCH ? 6 : 7;
const $ = (id) => document.getElementById(id);

const store = {
  get(k = SAVE_KEY) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(v, k = SAVE_KEY) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

// ---------------- Title screen ----------------
const saved = store.get();
document.documentElement.classList.toggle('is-touch', TOUCH);
document.querySelector('.devnote').textContent = TOUCH
  ? 'This iPad will use touch controls, whoever is playing.'
  : 'This laptop will use keyboard and mouse, whoever is playing.';
if (saved && saved.version === 1) {
  $('continueBtn').classList.remove('hidden');
  if (!(TOUCH && saved.mode === 'together')) document.querySelector(`input[name=mode][value=${saved.mode}]`)?.click();
  document.querySelector(`input[name=type][value=${saved.type}]`)?.click();
}
const choice = (name) => document.querySelector(`input[name=${name}]:checked`).value;
$('newBtn').onclick = () => start(choice('mode'), choice('type'), null, null);
$('continueBtn').onclick = () => start(choice('mode'), choice('type'), saved, null);

// Online play is offered when the page is served by the Atlas World server
onlineAvailable().then((info) => {
  if (!info) return;
  $('online').classList.remove('hidden');
  const prev = store.get('atlasworld.online') || {};
  if (prev.code) $('worldCode').value = prev.code;
  const who = prev.name || (TOUCH ? 'Atlas' : 'Daddy');
  document.querySelector(`input[name=who][value=${who}]`)?.click();
  $('joinBtn').onclick = async () => {
    const name = choice('who'), code = $('worldCode').value.trim();
    $('onlineMsg').textContent = 'Connecting...';
    const net = new Net();
    try {
      const welcome = await net.connect(name, code);
      store.set({ name, code }, 'atlasworld.online');
      start(name === 'Atlas' ? 'atlas' : 'daddy', choice('type'), null, { net, welcome, name });
    } catch (e) { $('onlineMsg').textContent = e.message; }
  };
});

let G = null; // the running game

async function start(mode, type, save, online) {
  $('start').classList.add('hidden');
  $('loading').classList.remove('hidden');
  const prog = (f, msg) => { $('loadBar').style.width = Math.round(f * 100) + '%'; $('loadMsg').textContent = msg; };
  const gen = await generate(prog);
  G = new Game(gen, mode, type, save, online);
  prog(0.97, 'Getting ready'); await new Promise(r => setTimeout(r, 0));
  G.prebuild();
  $('loading').classList.add('hidden');
  if (!TOUCH) $('menuBtn').classList.remove('hidden');
  G.run();
}

// ---------------- Sky ----------------
const SKY_DAY = new THREE.Color('#8ecbff'), SKY_SET = new THREE.Color('#ffb070'), SKY_NIGHT = new THREE.Color('#0d1638');
function skyAt(t) {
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
  constructor(gen, mode, type, save, online) {
    Object.assign(this, gen);
    this.mode = mode; this.type = type;
    this.online = online;
    const w0 = online?.welcome;
    this.discovered = new Set((w0 ? w0.discovered : save?.discovered) || []);
    this.treasures = (w0 ? w0.treasures : save?.treasures) || 0;
    this.time = w0 ? w0.time : (save?.time ?? 0.04);
    if (w0?.edits) { this.world.applyEdits(w0.edits); this.world.scanLanterns(); }
    else if (save?.edits) { this.world.applyEdits(save.edits); this.world.scanLanterns(); }

    const canvas = $('c');
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 1.5));
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x8ecbff, 60, RENDER_R * CHUNK - 6);
    this.input = new Input(canvas);
    this.input.enabled = true;

    const atlas = buildAtlas();
    this.atlasCanvas = atlas;
    this.baseMap = buildBaseMap(this.world, atlas, this.zones);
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

    this.amb = new THREE.AmbientLight(0xffffff, 1.2); this.scene.add(this.amb);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.buildSky();

    // players on this device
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
    const ps = w0 ? (w0.me ? [{ name: online.name, ...w0.me }] : []) : (save?.players || []);
    this.players.forEach((p, i) => {
      const s = ps.find(x => x.name === p.name);
      if (s) p.restore(s);
      else { this.placeAt(p, spawnTI.x + (p.name === 'Atlas' ? 1.5 : -1.5), spawnTI.z); p.yaw = Math.PI; this.starterKit(p); }
      if (p.creative) this.builderKit(p);
      const sel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x111111 }));
      const crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false }));
      sel.add(crack); sel.visible = false; this.scene.add(sel);
      p.selBox = sel; p.crack = crack;
    });
    // which control scheme each local player uses (for tutorial wording)
    this.schemes = this.players.map((p, i) => {
      if (TOUCH && this.players.length === 1) return 'touch';
      if (mode === 'together') return i === 0 ? 'kbm' : (this.input.padCount() ? 'pad' : 'arrows');
      return 'kbm';
    });

    this.monsters = new Monsters(this.scene, this.world, { hitPlayer: (p, m) => this.hitPlayer(p, m) });
    this.monsters.enabled = type !== 'builder';

    document.getElementById('game').classList.toggle('split', this.players.length > 1);
    document.getElementById('game').classList.toggle('touchmode', TOUCH && this.players.length === 1);
    this.buildHUD();
    this.buildTravel();
    this.bindMenus();
    addEventListener('resize', () => this.resize());
    this.resize();
    this.saveT = 0; this.placeT = 0; this.netT = 0; this.paused = false; this.travelOpen = false;
    this.remotes = new Map();
    if (online) this.setupNet(online);
    addEventListener('beforeunload', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  starterKit(p) {
    p.slots = new Array(36).fill(null);
    p.slots[0] = { id: I.WOOD_PICK, n: 1 }; p.slots[1] = { id: I.WOOD_SWORD, n: 1 }; p.slots[2] = { id: B.PLANKS, n: 24 };
    p.slots[3] = { id: B.LANTERN, n: 8 }; p.slots[4] = { id: B.GLASS, n: 8 }; p.slots[5] = { id: I.STICK, n: 4 };
    p.sel = 2; p.tut = 0; p.invVersion++;
  }
  builderKit(p) {
    if (!p.slots.slice(0, 9).some(Boolean) || p.slots.some(s => s && s.n > 1)) {
      p.slots = new Array(36).fill(null);
      [I.GEM_PICK, B.PLANKS, B.COBBLE, B.GLASS, B.ROOF, B.WHITE, B.PINK, B.LANTERN, B.GRASS].forEach((id, k) => { p.slots[k] = { id, n: 1 }; });
    }
    if (p.tut < TUT_STEPS) p.tut = 99;
    p.invVersion++;
  }
  placeAt(p, x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let y = this.world.topSolid(ix, iz) + 1;
    while (y < H - 2 && (this.world.solid(ix, y, iz) || this.world.solid(ix, y + 1, iz))) y++;
    p.pos.set(x, y, z); p.vel.set(0, 0, 0);
  }

  // ---------- online ----------
  setupNet(online) {
    const net = online.net;
    this.net = net;
    for (const o of online.welcome.others || []) this.remoteState(o.name, o.s);
    net.on('state', (m) => this.remoteState(m.name, m.s));
    net.on('join', (m) => this.toastAll(`${m.name} joined the world!`));
    net.on('leave', (m) => {
      const r = this.remotes.get(m.name);
      if (r) { this.scene.remove(r.model.root); this.remotes.delete(m.name); }
      this.toastAll(`${m.name} left the world`);
    });
    net.on('edit', (m) => {
      const i = m.i, x = i % W, z = Math.floor(i / W) % D, y = Math.floor(i / (W * D));
      this.world.set(x, y, z, m.id, true);
    });
    net.on('time', (m) => { this.time = m.time; });
    net.on('meta', (m) => {
      for (const n of m.discovered) this.discovered.add(n);
      this.treasures = m.treasures;
    });
    net.on('closed', () => this.toastAll('Lost the connection to the server. Reload the page to rejoin.'));
  }
  remoteState(name, s) {
    if (!s || this.players.some(p => p.name === name)) return;
    let r = this.remotes.get(name);
    if (!r) {
      const model = name === 'Atlas' ? makeAtlas() : makeDaddy();
      this.scene.add(model.root);
      r = { model, pos: new THREE.Vector3().fromArray(s.p), target: new THREE.Vector3(), yaw: s.yaw, pitch: 0, sw: false };
      this.remotes.set(name, r);
    }
    r.target.fromArray(s.p); r.yawT = s.yaw; r.pitch = s.pitch; r.sw = s.sw;
  }
  setBlock(x, y, z, id) {
    this.world.set(x, y, z, id, true);
    if (this.net) this.net.send({ t: 'edit', i: this.world.idx(x, y, z), id });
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
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillRect((Math.random() * 60) | 0, (Math.random() * 60) | 0, 3 + ((Math.random() * 6) | 0), 2 + ((Math.random() * 3) | 0)); }
    const ct = new THREE.CanvasTexture(cv); ct.magFilter = THREE.NearestFilter; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 6);
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.85, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    this.clouds.rotation.x = -Math.PI / 2; this.clouds.position.set(W / 2, 118, D / 2);
    this.scene.add(this.clouds);
    // open sea all around the island, so the edge of the map is water, not a void
    const seaM = new THREE.MeshBasicMaterial({ color: 0x2f6fb8 });
    this.seaMat = seaM;
    const ext = 700, y = 20.86;
    for (const [x0, z0, x1, z1] of [[-ext, -ext, W + ext, 0], [-ext, D, W + ext, D + ext], [-ext, 0, 0, D], [W, 0, W + ext, D]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), seaM);
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
      this.scene.add(m);
    }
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
        <div class="hearts"></div><div class="who"></div><div class="city"><img alt=""><div><b></b><span></span></div></div>
        <canvas class="minimap" width="256" height="256" title="World map (M)"></canvas><div class="stats"></div>
        <div class="banner"><img alt=""><div><small></small><b></b><span></span></div></div>
        <div class="place"></div><div class="tut"><span></span><button type="button">Skip</button></div><div class="toasts"></div><div class="held"></div><div class="hotbar"></div>
        <div class="hint"></div><div class="clickme"></div>`;
      views.appendChild(v);
      const q = (s) => v.querySelector(s);
      const who = q('.who'); who.textContent = p.name + (this.online ? ' (online)' : ''); who.style.color = p.color;
      const hud = { v, hearts: q('.hearts'), stats: q('.stats'), place: q('.place'), toasts: q('.toasts'), held: q('.held'), hotbar: q('.hotbar'),
        flash: q('.flash'), under: q('.under'), prog: q('.prog'), progBar: q('.prog i'), tut: q('.tut'), tutText: q('.tut span'),
        hint: q('.hint'), clickme: q('.clickme'), last: {},
        city: q('.city'), cityFlag: q('.city img'), cityName: q('.city b'), cityPlace: q('.city span'),
        minimap: q('.minimap'), banner: q('.banner'), bannerFlag: q('.banner img'), bannerSmall: q('.banner small'), bannerName: q('.banner b'), bannerSub: q('.banner span') };
      hud.mapCtx = hud.minimap.getContext('2d');
      const openMap = (e) => { e.preventDefault(); e.stopPropagation(); if (!this.paused) this.openTravel(true); };
      hud.minimap.addEventListener('click', openMap);
      hud.minimap.addEventListener('touchend', openMap, { passive: false });
      q('.tut button').onclick = () => { p.tut = 99; };
      const scheme = this.schemes[i];
      hud.usesMouse = scheme === 'kbm';
      hud.hint.textContent = {
        kbm: '1-9 or wheel: hold an item. Left click: dig. Right click: place. E: backpack. M: world map.',
        arrows: 'Arrows walk. [ ] hold item. . dig, , place. P backpack.',
        pad: 'RB/LB hold item. RT dig, LT place. Y backpack.',
        touch: '',
      }[scheme];
      setTimeout(() => { hud.hint.style.opacity = 0; }, 30000);
      // hotbar slots you can click or tap
      for (let k = 0; k < 9; k++) {
        const s = document.createElement('div'); s.className = 'slot';
        s.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); p.sel = k; });
        hud.hotbar.appendChild(s);
      }
      hud.slots = [...hud.hotbar.children];
      hud.pack = new Backpack(this, i, p, v);
      if (scheme === 'touch') {
        this.touch = new TouchControls(v, {
          bag: () => this.toggleBackpack(i),
          menu: () => this.setPaused(true),
        });
      }
      return hud;
    });
  }
  toggleBackpack(i, open) {
    const h = this.huds[i], p = this.players[i];
    const v = open ?? !h.pack.open;
    if (h.pack.open === v) return;
    h.pack.show(v);
    p.menu = v ? {} : null;
    if (v && h.usesMouse) document.exitPointerLock?.();
    if (!v) this.tutEvent(i, p, 'close');
  }
  onCraft(i, p) { this.tutEvent(i, p, 'craft'); }
  tutEvent(i, p, ev) {
    if (p.tut >= TUT_STEPS) return;
    if (tutorialCheck(p.tut, ev, p)) {
      p.tut++;
      if (p.tut >= TUT_STEPS) this.toast(i, 'Great job! You know how to play.');
    }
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
    if (performance.now() < (h.bannerUntil || 0)) return;
    h.place.innerHTML = '';
    const s = document.createElement('small'); s.textContent = region;
    h.place.append(s, document.createTextNode(name));
    h.place.style.opacity = 1;
    clearTimeout(h.placeTO); h.placeTO = setTimeout(() => { h.place.style.opacity = 0; }, 3500);
  }
  showBanner(i, z) {
    const h = this.huds[i], Z = ZONES[z];
    h.place.style.opacity = 0;
    h.bannerFlag.src = flagURL(Z.flag);
    h.bannerSmall.textContent = z === WILDS ? 'Now entering' : 'Welcome to';
    h.bannerName.textContent = Z.name;
    h.bannerSub.textContent = Z.sub;
    h.banner.classList.remove('on'); void h.banner.offsetWidth; h.banner.classList.add('on');
    h.bannerUntil = performance.now() + 4200;
    chime(z === WILDS ? 'wilds' : 'city');
  }
  setCityLabel(i, z, place) {
    const h = this.huds[i], Z = ZONES[z];
    const key = z + '|' + (place || '');
    if (h.last.city === key) return;
    h.last.city = key;
    h.cityFlag.src = flagURL(Z.flag);
    h.cityName.textContent = Z.name;
    h.cityPlace.textContent = place || '';
    h.city.classList.toggle('has-place', !!place);
  }
  mapPeople(me) {
    const out = this.players.map(p => ({ name: p.name, x: p.pos.x, z: p.pos.z, yaw: p.yaw, color: p.color, me: p === me }));
    for (const [name, r] of this.remotes) out.push({ name, x: r.pos.x, z: r.pos.z, yaw: r.yaw, color: name === 'Atlas' ? '#ff7fbf' : '#9fd0ff', me: false });
    // draw yourself last so your arrow is on top
    return out.sort((a, b) => a.me - b.me);
  }
  drawMinimaps() {
    this.huds.forEach((h, i) => {
      drawMap(h.mapCtx, { base: this.baseMap, places: this.places, discovered: this.discovered, people: this.mapPeople(this.players[i]) });
    });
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
    const hb = p.invVersion + '|' + p.sel;
    if (L.hot !== hb) {
      const selChanged = L.sel !== p.sel; L.sel = p.sel;
      L.hot = hb;
      h.slots.forEach((s, k) => {
        s.className = 'slot' + (k === p.sel ? ' sel' : '');
        s.innerHTML = '';
        const it = p.slots[k];
        if (it) {
          const img = document.createElement('img'); img.src = itemIcon(this.atlasCanvas, it.id); img.alt = '';
          s.appendChild(img);
          if (!p.creative && it.n > 1) { const b = document.createElement('b'); b.textContent = it.n; s.appendChild(b); }
        }
        if (this.schemes[i] === 'kbm') { const n = document.createElement('i'); n.textContent = k + 1; s.appendChild(n); }
      });
      if (selChanged || !L.heldShown) {
        L.heldShown = true;
        const held = p.held();
        h.held.textContent = held != null ? itemName(held) : 'Empty hand';
        h.held.style.opacity = 1;
        clearTimeout(h.heldTO); h.heldTO = setTimeout(() => { h.held.style.opacity = 0; }, 2000);
      }
      if (h.pack.open) h.pack.render();
    }
    // tutorial banner
    const showTut = p.tut < TUT_STEPS && !this.paused;
    h.tut.style.display = showTut ? 'flex' : 'none';
    if (showTut) { const t = tutorialText(this.schemes[i], p.tut); if (h.tutText.textContent !== t) h.tutText.textContent = t; }
    h.under.style.display = p.headInWater ? 'block' : 'none';
    const br = p.breaking && p.breaking.t > 0 && isFinite(p.breaking.need);
    h.prog.style.display = br ? 'block' : 'none';
    if (br) h.progBar.style.width = Math.min(100, p.breaking.t / p.breaking.need * 100) + '%';
    const cm = this.input.lockFailed ? 'Hold the right mouse button and drag to look around' : 'Click here to look around with the mouse';
    if (h.clickme.textContent !== cm) h.clickme.textContent = cm;
    h.clickme.style.display = (h.usesMouse && !this.input.rDown && !this.input.locked && !this.paused && !this.travelOpen && !p.menu) ? 'block' : 'none';
  }

  // ---------- menus ----------
  buildTravel() {
    const wrap = $('bigmapWrap');
    wrap.querySelectorAll('.cityBtn').forEach(b => b.remove());
    this.bigCtx = $('bigmap').getContext('2d');
    this.spawns.forEach((s, k) => {
      const b = document.createElement('button'); b.className = 'cityBtn';
      b.style.left = (s.x / W * 100) + '%'; b.style.top = (s.z / D * 100) + '%';
      const f = document.createElement('img'); f.src = flagURL(ZONES[k].flag); f.alt = '';
      const t = document.createElement('b'); t.textContent = TOUCH ? s.name : `${k + 1} ${s.name}`;
      b.append(f, t);
      b.title = 'Travel to ' + s.label;
      b.onclick = (e) => { e.stopPropagation(); this.travelTo(k); };
      wrap.appendChild(b);
    });
    $('travelNote').textContent = (TOUCH ? 'Tap a city to travel there.' : 'Click a city or press 1 to 4 to travel there. M closes the map.')
      + (this.online ? ' Online, each of you travels on your own.' : this.players.length > 1 ? ' Both players travel together.' : '');
  }
  openTravel(open) {
    this.travelOpen = open;
    $('travel').classList.toggle('hidden', !open);
    if (open) { document.exitPointerLock?.(); this.drawBigMap(); }
  }
  drawBigMap() {
    drawMap(this.bigCtx, { base: this.baseMap, places: this.places, discovered: this.discovered, people: this.mapPeople(this.players[0]), labels: true });
  }
  travelTo(k) {
    const s = this.spawns[k];
    this.players.forEach((p, i) => { this.placeAt(p, s.x + (i ? 1.5 : -1.5), s.z); });
    this.openTravel(false);
    this.prebuild();
  }
  setPaused(v) {
    this.paused = v;
    $('pause').classList.toggle('hidden', !v);
    if (v) document.exitPointerLock?.();
  }
  bindMenus() {
    $('menuBtn').onclick = () => this.setPaused(true);
    $('resumeBtn').onclick = () => { this.setPaused(false); if (!TOUCH) this.input.lock(); };
    $('travelBtn2').onclick = () => { this.setPaused(false); this.openTravel(true); };
    $('saveBtn').onclick = () => { $('saveNote').textContent = this.save() ? (this.online ? 'Saved on the server.' : 'Saved in this browser.') : 'Could not save in this browser.'; };
    $('quitBtn').onclick = () => { this.save(); location.reload(); };
    $('travelClose').onclick = () => this.openTravel(false);
    this.canvas.addEventListener('click', () => {
      if (!this.paused && !this.travelOpen && !this.input.locked && this.huds.some((h, i) => h.usesMouse && !this.players[i].menu)) this.input.lock();
    });
  }

  // ---------- saving ----------
  save() {
    if (this.net) {
      for (const p of this.players) this.net.send({ t: 'player', data: p.serialize() });
      return true;
    }
    const data = {
      version: 1, mode: this.mode, type: this.type, time: this.time,
      edits: [...this.world.edits.entries()],
      players: this.players.map(p => ({ name: p.name, ...p.serialize() })),
      discovered: [...this.discovered], treasures: this.treasures, savedAt: Date.now(),
    };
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
  give(p, i, id, n) { if (p.add(id, n) > 0) this.toast(i, 'Your backpack is full'); }
  giveDrop(p, i, id) {
    const d = BLOCKS[id];
    if (d.drop === 'none') return;
    if (d.drop === 'leaves') { this.give(p, i, id, 1); if (Math.random() < 0.25) this.give(p, i, I.STICK, 1); return; }
    if (d.drop === 'treasure') { this.openTreasure(p, i); return; }
    const out = d.drop ?? id;
    this.give(p, i, out, 1);
    if (out === I.GEM) this.toastAll(`${p.name} found a Starshine Gem!`);
  }
  openTreasure(p, i) {
    this.treasures++;
    if (this.net) this.net.send({ t: 'treasure' });
    const loot = [[B.GOLD, 6], [B.LANTERN, 6], [I.GLOW_DUST, 4], [B.PINK, 12], [B.BLUE, 12], [B.MARBLE, 10], [I.IRON, 3], [B.LIGHT, 4], [B.TEAL, 12], [I.GEM, 1]];
    const got = [];
    for (let k = 0; k < 3; k++) { const [id, n] = loot[Math.floor(Math.random() * loot.length)]; this.give(p, i, id, n); got.push(`${n} ${itemName(id)}`); }
    this.toastAll(`${p.name} found a treasure chest!`);
    this.toast(i, 'Inside: ' + got.join(', '));
  }
  aimDir(p, c) {
    if (c.aim) {
      const v = new THREE.Vector3(c.aim.x, c.aim.y, 0.5).unproject(p.camera).sub(p.camera.position).normalize();
      return v;
    }
    return p.forward(new THREE.Vector3());
  }
  act(i, p, c, dt) {
    const w = this.world, h = this.huds[i];
    if (h.pack.open) {
      h.pack.nav(c);
      if (c.craft) this.toggleBackpack(i, false);
      p.breaking = null; p.swinging = false;
      return;
    }
    if (c.craft) { this.toggleBackpack(i, true); return; }
    if (c.view) p.firstPerson = !p.firstPerson;
    if (c.next) p.sel = (p.sel + 1) % 9;
    if (c.prev) p.sel = (p.sel + 8) % 9;
    if (c.slot >= 0) p.sel = c.slot;
    this.tutEvent(i, p, 'tick');
    // aim
    const cam = p.camera, dir = this.aimDir(p, c), eye = p.eye(new THREE.Vector3());
    const reach = 5.5;
    let hit = raycast(w, cam.position, dir, (p.firstPerson ? 0 : p.camDist) + reach + 1.5);
    if (hit) {
      const dd = Math.hypot(hit.x + 0.5 - eye.x, hit.y + 0.5 - eye.y, hit.z + 0.5 - eye.z);
      if (dd > reach + 0.9) hit = null;
    }
    const mon = this.monsters.pick(cam.position, dir, (p.firstPerson ? 0 : p.camDist) + 4.5);
    const monOk = mon && mon.m.pos.distanceTo(p.pos) < 4.5 && (!hit || mon.dist < hit.dist + 0.5);
    p.target = (this.touch && !c.aim) ? null : hit;
    p.attackCd -= dt;
    p.swinging = c.breakHeld || (c.tap && monOk);
    const attack = () => {
      p.attackCd = 0.4;
      const m = mon.m; m.hp -= p.damage(); m.hurt = 0.2;
      m.vel.x += dir.x * 6; m.vel.z += dir.z * 6; m.vel.y = 5;
      if (m.hp <= 0) { m.dying = true; m.fade = 0.4; this.give(p, i, I.GLOW_DUST, 1 + (Math.random() < 0.4 ? 1 : 0)); this.toast(i, 'Poof! You got Glow Dust'); }
      p.breaking = null;
    };
    if (c.breakHeld) {
      if (monOk && p.attackCd <= 0) attack();
      else if (hit && !monOk) {
        if (!p.canHarvest(hit.id)) {
          if (!p.breaking || p.breaking.warn !== hit.x + ',' + hit.y + ',' + hit.z) {
            this.toast(i, `You need ${TIER_NAME[BLOCKS[hit.id].tier]} to dig ${BLOCKS[hit.id].name}`);
            p.breaking = { warn: hit.x + ',' + hit.y + ',' + hit.z, t: 0, need: Infinity };
          }
        } else {
          if (!p.breaking || p.breaking.x !== hit.x || p.breaking.y !== hit.y || p.breaking.z !== hit.z) p.breaking = { x: hit.x, y: hit.y, z: hit.z, t: 0, need: p.breakTime(hit.id) };
          p.breaking.t += dt;
          if (p.breaking.t >= p.breaking.need) {
            const id = w.get(hit.x, hit.y, hit.z);
            this.setBlock(hit.x, hit.y, hit.z, B.AIR);
            if (!p.creative) this.giveDrop(p, i, id); else if (id === B.CHEST) this.openTreasure(p, i);
            const above = w.get(hit.x, hit.y + 1, hit.z);
            if (BLOCKS[above].render === 'cross') { this.setBlock(hit.x, hit.y + 1, hit.z, B.AIR); if (!p.creative) this.giveDrop(p, i, above); }
            p.breaking = null;
            this.tutEvent(i, p, 'break');
          }
        }
      }
    } else p.breaking = null;
    if (c.tap && monOk && p.attackCd <= 0) { attack(); return; }
    if (c.place && hit) {
      const held = p.held();
      if (held == null || !isPlaceable(held)) {
        if (c.place && !c.tap) this.toast(i, held == null ? 'Your hand is empty. Pick a block first.' : `You can't place ${itemName(held)}. Pick a block.`);
        else if (c.tap && held != null) this.toast(i, `Hold a block to build. You're holding ${itemName(held)}.`);
        return;
      }
      if (p.count(held) <= 0) return;
      let tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
      if (BLOCKS[hit.id].render === 'cross') { tx = hit.x; ty = hit.y; tz = hit.z; }
      const cur = w.get(tx, ty, tz);
      const bodies = [...this.players, ...this.monsters.list];
      for (const r of this.remotes.values()) bodies.push({ w: 0.6, h: 1.8, pos: r.pos });
      const blocked = bodies.some(b => {
        const hw = b.w / 2;
        return tx + 1 > b.pos.x - hw && tx < b.pos.x + hw && ty + 1 > b.pos.y && ty < b.pos.y + b.h && tz + 1 > b.pos.z - hw && tz < b.pos.z + hw;
      });
      const solidNew = BLOCKS[held].solid;
      if (w.inBounds(tx, ty, tz) && (cur === B.AIR || cur === B.WATER || BLOCKS[cur].render === 'cross') && !(blocked && solidNew)) {
        this.setBlock(tx, ty, tz, held);
        p.remove(held, 1);
        this.tutEvent(i, p, 'place');
      }
    }
  }
  movePlayer(p, c, dt) {
    if (this.flying) return; // debug camera
    if (p.menu) { c.moveX = c.moveZ = 0; c.jump = false; c.yaw = c.pitch = 0; }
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
    if ((bx || bz) && p.onGround && len > 0.1) {
      const tx = before.x + wx * 0.45, tz = before.z + wz * 0.45;
      if (!p.collides(this.world, tx, p.pos.y + 1.05, tz) && !p.collides(this.world, p.pos.x, p.pos.y + 1.05, p.pos.z)) p.vel.y = 8.2;
    }
    if (p.pos.y < -8) this.placeAt(p, this.spawns[3].x, this.spawns[3].z);
    // the edge of the world: a gentle invisible wall and a friendly note
    const m = 1.5;
    if (p.pos.x < m || p.pos.z < m || p.pos.x > W - m || p.pos.z > D - m) {
      p.pos.x = Math.max(m, Math.min(W - m, p.pos.x)); p.pos.z = Math.max(m, Math.min(D - m, p.pos.z));
      const t = performance.now();
      if (!p.edgeT || t - p.edgeT > 6000) { p.edgeT = t; this.toast(this.players.indexOf(p), 'The sea is too deep out here. Turn back!'); }
    }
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
      let dist = p.camDist;
      for (let s = 0.3; s <= p.camDist; s += 0.15) {
        const x = eye.x - dir.x * s, y = eye.y - dir.y * s + 0.2, z = eye.z - dir.z * s;
        if (this.world.solid(Math.floor(x), Math.floor(y), Math.floor(z))) { dist = Math.max(0.3, s - 0.35); break; }
      }
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      let side = 0.75;
      for (let s = 0.1; s <= 0.75; s += 0.15) {
        const x = eye.x - dir.x * dist + rx * s, y = eye.y - dir.y * dist + 0.2, z = eye.z - dir.z * dist + rz * s;
        if (this.world.solid(Math.floor(x), Math.floor(y), Math.floor(z))) { side = Math.max(0, s - 0.3); break; }
      }
      cam.position.set(eye.x - dir.x * dist + rx * side, eye.y - dir.y * dist + 0.2, eye.z - dir.z * dist + rz * side);
    }
    cam.lookAt(cam.position.x + dir.x, cam.position.y + dir.y, cam.position.z + dir.z);
    cam.updateMatrixWorld();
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
          if (this.net) this.net.send({ t: 'discover', name: here.name });
        }
      }
      p.lastPlace = here ? here.name : null;
      // which city (or The Wilds) are we in? wait a moment so a border wobble does not repeat the banner
      const z = zoneAt(this.zones, p.pos.x, p.pos.z), first = p.zone == null;
      if (this.zoneStep(p, z)) {
        this.showBanner(i, z);
        if (z !== WILDS && !first) this.players.forEach((_, j) => { if (j !== i) { this.toast(j, `${p.name} arrived in ${ZONES[z].name}`); chime('note'); } });
      }
      if (p.zone != null) this.setCityLabel(i, p.zone, p.lastPlace);
    });
    // the other player online
    for (const [name, r] of this.remotes) {
      const first = r.zone == null;
      const z = zoneAt(this.zones, r.pos.x, r.pos.z);
      if (this.zoneStep(r, z, true) && z !== WILDS) {
        this.toastAll(first ? `${name} is in ${ZONES[z].name}` : `${name} arrived in ${ZONES[z].name}`);
        chime('note');
      }
    }
  }
  // returns true when someone has properly entered a new zone
  zoneStep(o, z, now) {
    if (o.zone === z) { o.zoneCand = null; return false; }
    if (o.zone == null && !now) { o.zone = z; return true; }
    if (o.zoneCand === z) o.zoneN++;
    else { o.zoneCand = z; o.zoneN = 1; }
    if (o.zoneN >= 2 || o.zone == null) { o.zone = z; o.zoneCand = null; return true; }
    return false;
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
    const t = this.touch ? this.touch.poll() : null;
    const m = merge([kbm, arr, p0, p1, t]);
    if (t) { m.aim = t.aim; m.tap = t.tap; }
    return [m];
  }

  frame(dt) {
    this.dt = dt;
    const inp = this.input;
    const ctrls = this.controllers();
    const anyTravel = ctrls.some(c => c.travel) || inp.hit('KeyT') || inp.hit('KeyM');
    const anyPause = ctrls.some(c => c.pause) || inp.hit('Escape');

    const wasFrozen = this.paused || this.travelOpen;
    if (this.travelOpen) {
      for (let k = 0; k < 4; k++) if (inp.hit('Digit' + (k + 1))) this.travelTo(k);
      if (anyTravel || inp.hit('Escape')) this.openTravel(false);
    } else if (this.paused) {
      if (anyPause) this.setPaused(false);
    } else if (this.huds.some(h => h.pack.open) && inp.hit('Escape')) {
      this.huds.forEach((h, i) => this.toggleBackpack(i, false));
    } else {
      if (anyTravel) this.openTravel(true);
      else if (anyPause && !inp.locked) this.setPaused(true);
    }

    const frozen = wasFrozen || this.paused || this.travelOpen;
    if (!frozen || this.online) this.time = (this.time + dt / DAY_LEN) % 1;
    if (!frozen) {
      this.players.forEach((p, i) => {
        const c = ctrls[i];
        this.act(i, p, c, dt);
        this.movePlayer(p, c, dt);
      });
    }
    const sky = skyAt(this.time);
    if (!frozen) this.monsters.update(dt, this.players, sky.night);
    this.checkPlaces(dt);
    this.mapT = (this.mapT || 0) - dt;
    if (this.mapT <= 0) { this.mapT = 0.12; this.drawMinimaps(); if (this.travelOpen) this.drawBigMap(); }
    this.updateChunks();

    // online: send our position ~10 times a second, move the other player smoothly
    if (this.net) {
      this.netT -= dt;
      if (this.netT <= 0) {
        this.netT = 0.1;
        const p = this.players[0];
        this.net.send({ t: 'state', s: { p: p.pos.toArray().map(v => Math.round(v * 100) / 100), yaw: Math.round(p.yaw * 100) / 100, pitch: Math.round(p.pitch * 100) / 100, sw: !!p.swinging } });
      }
      for (const r of this.remotes.values()) {
        const before = r.pos.clone();
        r.pos.lerp(r.target, Math.min(1, dt * 10));
        let dy = (r.yawT ?? r.yaw) - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * Math.min(1, dt * 10);
        r.model.root.position.copy(r.pos); r.model.root.rotation.y = r.yaw;
        const sp = Math.hypot(r.pos.x - before.x, r.pos.z - before.z) / Math.max(dt, 1e-3);
        r.model.update(dt, sp, r.sw, r.pitch);
      }
    }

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
    this.seaMat.color.setRGB(0.18 * Math.max(0.35, L), 0.44 * Math.max(0.35, L), 0.72 * Math.max(0.45, L));
    this.amb.intensity = 0.5 + L * 0.9;
    this.sun.intensity = Math.max(0, sky.elev) * 1.6;
    this.stars.material.opacity = Math.max(0, Math.min(1, -sky.elev * 3));
    this.clouds.material.opacity = 0.25 + L * 0.6;
    this.clouds.material.map.offset.x = (this.clouds.material.map.offset.x + dt * 0.002) % 1;
    const sa = this.time * Math.PI * 2;
    const sd = new THREE.Vector3(Math.cos(sa) * 0.8, Math.sin(sa), 0.35).normalize();
    this.sun.position.copy(sd).multiplyScalar(100);

    for (const p of this.players) {
      const r = p.model.root;
      r.position.copy(p.pos);
      r.rotation.y = p.yaw;
      const sp = Math.hypot(p.vel.x, p.vel.z);
      p.model.update(dt, p.onGround || p.inWater ? sp : 0, p.swinging, p.pitch);
      r.visible = p.invuln > 0 ? Math.floor(p.invuln * 12) % 2 === 0 : true;
    }

    const n = this.players.length;
    const vw = Math.floor(this.W / n), vh = this.H;
    const r = this.renderer;
    r.setScissorTest(true);
    this.players.forEach((p, i) => {
      this.updateCamera(p, vw / vh);
      this.players.forEach((q) => {
        q.selBox.visible = q === p && !!q.target;
        q.model.root.children[1].visible = q !== p;
        if (q === p && q.firstPerson) q.model.root.visible = false;
      });
      if (p.target) {
        p.selBox.position.set(p.target.x + 0.5, p.target.y + 0.5, p.target.z + 0.5);
        p.crack.material.opacity = p.breaking && isFinite(p.breaking.need) ? Math.min(0.6, p.breaking.t / p.breaking.need * 0.6) : 0;
      }
      this.sky.position.copy(p.camera.position);
      this.sunMesh.position.copy(sd).multiplyScalar(300); this.sunMesh.lookAt(0, 0, 0);
      this.moonMesh.position.copy(sd).multiplyScalar(-300); this.moonMesh.lookAt(0, 0, 0);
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

    this.saveT += dt;
    if (this.saveT > (this.net ? 10 : 20)) { this.saveT = 0; this.save(); }
    inp.endFrame();
  }
}

window.__atlas = () => G;
