// Blocky character models for Atlas (cat-girl) and Daddy. Original designs.
import * as THREE from 'three';

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); paint(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const mat = (color) => new THREE.MeshLambertMaterial({ color });
const texMat = (t) => new THREE.MeshLambertMaterial({ map: t });

function box(w, h, d, materials, y = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (y) g.translate(0, y, 0);
  return new THREE.Mesh(g, materials);
}
// limb that pivots at the top
function limb(w, h, d, materials) {
  const pivot = new THREE.Group();
  const m = box(w, h, d, materials, -h / 2);
  pivot.add(m);
  return pivot;
}
function nameTag(text, color) {
  const t = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = 'rgba(20,20,40,0.55)';
    c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 18); c.fill();
    c.font = 'bold 34px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = color; c.fillText(text, w / 2, h / 2 + 2);
  });
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.2, 0.3, 1);
  s.renderOrder = 10;
  return s;
}

// ---------------- Atlas ----------------
function atlasFace() {
  return canvasTex(16, 16, (c) => {
    c.fillStyle = '#f6d2b8'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#5a3420'; c.fillRect(0, 0, 16, 4); c.fillRect(0, 4, 3, 2); c.fillRect(13, 4, 3, 2); c.fillRect(6, 4, 4, 1); // bangs
    // big green kitty eyes
    c.fillStyle = '#ffffff'; c.fillRect(3, 7, 3, 3); c.fillRect(10, 7, 3, 3);
    c.fillStyle = '#2fa86a'; c.fillRect(4, 7, 2, 3); c.fillRect(10, 7, 2, 3);
    c.fillStyle = '#10301e'; c.fillRect(5, 8, 1, 2); c.fillRect(10, 8, 1, 2);
    c.fillStyle = '#ffffff'; c.fillRect(4, 7, 1, 1); c.fillRect(11, 7, 1, 1);
    c.fillStyle = '#f29aaa'; c.fillRect(2, 11, 2, 1); c.fillRect(12, 11, 2, 1);           // blush
    c.fillStyle = '#c96a6a'; c.fillRect(7, 11, 2, 1); c.fillRect(6, 12, 1, 1); c.fillRect(9, 12, 1, 1); // cat smile
    c.fillStyle = '#e8a090'; c.fillRect(7, 10, 2, 1);                                     // little nose
  });
}
function dressTex() {
  // stripes of purple, red, blue, pink with tiny hearts
  return canvasTex(32, 32, (c) => {
    const cols = ['#8e44d8', '#e0344a', '#3a78e0', '#ff7fbf'];
    for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(0, i * 4, 32, 4); }
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 8; i++) for (let x = (i % 2) * 4 + 1; x < 32; x += 8) { c.fillRect(x, i * 4 + 1, 1, 1); c.fillRect(x + 2, i * 4 + 1, 1, 1); c.fillRect(x, i * 4 + 2, 3, 1); c.fillRect(x + 1, i * 4 + 3, 1, 1); }
  });
}
function bodiceTex() {
  return canvasTex(16, 16, (c) => {
    c.fillStyle = '#8e44d8'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#ff7fbf'; c.fillRect(0, 12, 16, 2);          // sash
    c.fillStyle = '#3a78e0'; c.fillRect(6, 11, 4, 4);           // bow
    c.fillStyle = '#e0344a'; c.fillRect(7, 3, 2, 2); c.fillRect(6, 4, 4, 2); c.fillRect(7, 6, 2, 1); // heart
    c.fillStyle = '#ffffff'; c.fillRect(4, 0, 8, 1);            // collar
  });
}

export function makeAtlas() {
  const root = new THREE.Group();
  const skin = '#f6d2b8', hair = '#5a3420', orange = '#f28a1e';
  const body = new THREE.Group(); root.add(body);

  const legM = [mat(skin), mat(skin), mat(skin), mat('#ff5fa2'), mat(skin), mat(skin)];
  const legL = limb(0.17, 0.66, 0.19, legM); legL.position.set(-0.11, 0.66, 0);
  const legR = limb(0.17, 0.66, 0.19, legM); legR.position.set(0.11, 0.66, 0);
  // shoes
  for (const l of [legL, legR]) { const s = box(0.19, 0.12, 0.24, mat('#ff5fa2'), -0.6); s.position.z = -0.02; l.add(s); }
  body.add(legL, legR);

  const dress = dressTex(); dress.wrapS = THREE.RepeatWrapping;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.42, 0.5, 8, 1, false), [texMat(dress), mat('#8e44d8'), mat('#ff7fbf')]);
  skirt.position.y = 0.86; body.add(skirt);
  // frilly hem
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.45, 0.05, 8), mat('#ffffff')); hem.position.y = 0.6; body.add(hem);

  const bod = bodiceTex();
  const torso = box(0.4, 0.44, 0.24, [mat('#8e44d8'), mat('#8e44d8'), mat('#8e44d8'), mat('#8e44d8'), mat('#8e44d8'), texMat(bod)]);
  torso.position.y = 1.32; body.add(torso);

  const armM = mat(skin);
  const armL = limb(0.12, 0.56, 0.13, armM); armL.position.set(-0.27, 1.52, 0);
  const armR = limb(0.12, 0.56, 0.13, armM); armR.position.set(0.27, 1.52, 0);
  for (const a of [armL, armR]) { const s = box(0.17, 0.15, 0.17, mat('#ff7fbf'), -0.06); a.add(s); }
  body.add(armL, armR);

  const head = new THREE.Group(); head.position.y = 1.54; body.add(head);
  const hm = mat(skin), hairM = mat(hair);
  head.add(box(0.42, 0.42, 0.42, [hm, hm, hairM, hm, hairM, texMat(atlasFace())], 0.21));
  // shoulder-length hair: top cap, back sheet, side locks
  const cap = box(0.46, 0.08, 0.46, hairM, 0.44); head.add(cap);
  const back = box(0.46, 0.52, 0.08, hairM); back.position.set(0, 0.16, 0.23); head.add(back);
  for (const sx of [-0.23, 0.23]) { const lock = box(0.07, 0.44, 0.3, hairM); lock.position.set(sx, 0.18, 0.06); head.add(lock); }
  // cat ears
  for (const sx of [-0.13, 0.13]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), mat(orange));
    ear.rotation.y = Math.PI / 4; ear.position.set(sx, 0.55, 0.02); head.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), mat('#ffb3c8'));
    inner.rotation.y = Math.PI / 4; inner.position.set(sx, 0.53, -0.04); head.add(inner);
  }
  // hair clip
  const clip = box(0.08, 0.06, 0.04, mat('#3a78e0')); clip.position.set(0.17, 0.4, -0.22); head.add(clip);

  // tail: chain of segments
  const tail = new THREE.Group(); tail.position.set(0, 0.92, 0.2); body.add(tail);
  const segs = [];
  let parent = tail;
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Group();
    s.position.set(0, i === 0 ? 0 : 0.11, 0);
    const m = box(0.08, 0.12, 0.08, mat(i === 6 ? '#fff3e0' : orange), 0.06);
    s.add(m); s.rotation.x = i === 0 ? 1.1 : -0.12;
    parent.add(s); parent = s; segs.push(s);
  }

  const tag = nameTag('Atlas', '#ffb3e6'); tag.position.y = 2.35; root.add(tag);
  return animate(root, { legL, legR, armL, armR, head, tail: segs, body });
}

// ---------------- Daddy ----------------
function daddyFace() {
  return canvasTex(16, 16, (c) => {
    c.fillStyle = '#e8b896'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#3b2716'; c.fillRect(0, 0, 16, 3); c.fillRect(0, 3, 2, 2); c.fillRect(14, 3, 2, 2); c.fillRect(3, 3, 3, 1); c.fillRect(11, 3, 2, 1);
    c.fillStyle = '#3b2716'; c.fillRect(3, 5, 4, 1); c.fillRect(9, 5, 4, 1);               // strong brows
    c.fillStyle = '#ffffff'; c.fillRect(3, 7, 3, 2); c.fillRect(10, 7, 3, 2);
    c.fillStyle = '#2f7de0'; c.fillRect(4, 7, 2, 2); c.fillRect(10, 7, 2, 2);               // blue eyes
    c.fillStyle = '#0d2a55'; c.fillRect(5, 7, 1, 1); c.fillRect(10, 7, 1, 1);
    c.fillStyle = '#d29c7a'; c.fillRect(7, 8, 2, 3);                                        // nose
    c.fillStyle = '#a0604a'; c.fillRect(5, 12, 6, 1); c.fillRect(4, 11, 1, 1); c.fillRect(11, 11, 1, 1); // grin
    c.fillStyle = '#d9a785'; c.fillRect(0, 13, 3, 3); c.fillRect(13, 13, 3, 3);             // jaw shading
  });
}
function plaidTex() {
  return canvasTex(16, 16, (c) => {
    c.fillStyle = '#9b2a2a'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#4a1414';
    for (let i = 0; i < 16; i += 6) { c.fillRect(i, 0, 2, 16); c.fillRect(0, i, 16, 2); }
    c.fillStyle = '#d9a64a'; for (let i = 3; i < 16; i += 6) { c.fillRect(i, 0, 1, 16); c.fillRect(0, i, 16, 1); }
  });
}
function plaidFront() {
  return canvasTex(16, 16, (c) => {
    const base = plaidTex().image; c.drawImage(base, 0, 0);
    c.fillStyle = '#e9e2d0'; c.fillRect(6, 0, 4, 3);             // undershirt at the collar
    c.fillStyle = '#2b1a0e'; c.fillRect(8, 3, 1, 13);             // button line
    c.fillStyle = '#e0d8c0'; for (let y = 5; y < 16; y += 3) c.fillRect(8, y, 1, 1);
  });
}

export function makeDaddy() {
  const root = new THREE.Group();
  const skin = '#e8b896', hair = '#3b2716';
  const body = new THREE.Group(); root.add(body);
  const jeans = mat('#34507a'), boot = mat('#5a3a20');
  const legL = limb(0.2, 0.86, 0.22, jeans); legL.position.set(-0.13, 0.86, 0);
  const legR = limb(0.2, 0.86, 0.22, jeans); legR.position.set(0.13, 0.86, 0);
  for (const l of [legL, legR]) { const b = box(0.22, 0.18, 0.28, boot, -0.78); b.position.z = -0.03; l.add(b); }
  body.add(legL, legR);

  const pl = texMat(plaidTex()), plF = texMat(plaidFront());
  const torso = box(0.54, 0.64, 0.3, [pl, pl, pl, pl, pl, plF]);
  torso.position.y = 1.18; body.add(torso);
  const belt = box(0.56, 0.07, 0.32, mat('#3a2412')); belt.position.y = 0.89; body.add(belt);
  const buckle = box(0.08, 0.06, 0.02, mat('#c9a646')); buckle.position.set(0, 0.89, -0.17); body.add(buckle);

  const armL = limb(0.16, 0.66, 0.17, mat(skin)); armL.position.set(-0.36, 1.48, 0);
  const armR = limb(0.16, 0.66, 0.17, mat(skin)); armR.position.set(0.36, 1.48, 0);
  for (const a of [armL, armR]) { const s = box(0.18, 0.36, 0.19, pl, -0.17); a.add(s); }  // rolled sleeves
  body.add(armL, armR);

  const head = new THREE.Group(); head.position.y = 1.52; body.add(head);
  const hm = mat(skin), hairM = mat(hair);
  head.add(box(0.44, 0.46, 0.42, [hm, hm, hairM, hm, hairM, texMat(daddyFace())], 0.23));
  const top = box(0.48, 0.1, 0.46, hairM, 0.48); head.add(top);
  const tuft = box(0.2, 0.07, 0.2, hairM, 0.55); tuft.position.x = 0.08; tuft.position.z = -0.08; tuft.rotation.y = 0.4; head.add(tuft);
  const backHair = box(0.48, 0.2, 0.06, hairM); backHair.position.set(0, 0.36, 0.22); head.add(backHair);

  const tag = nameTag('Daddy', '#9fd0ff'); tag.position.y = 2.45; root.add(tag);
  return animate(root, { legL, legR, armL, armR, head, tail: null, body });
}

function animate(root, p) {
  let phase = 0, swing = 0, t = 0;
  return {
    root, parts: p,
    update(dt, speed, swinging, pitch = 0) {
      t += dt;
      phase += dt * speed * 2.4;
      const amp = Math.min(1, speed / 4) * 0.7;
      p.legL.rotation.x = Math.sin(phase) * amp;
      p.legR.rotation.x = -Math.sin(phase) * amp;
      p.armL.rotation.x = -Math.sin(phase) * amp * 0.8;
      if (swinging) swing += dt * 14; else swing = 0;
      p.armR.rotation.x = swinging ? 1.2 + Math.sin(swing) * 0.7 : Math.sin(phase) * amp * 0.8;
      p.head.rotation.x = pitch * 0.5;
      if (p.tail) p.tail.forEach((s, i) => { if (i > 0) s.rotation.z = Math.sin(t * 2.2 + i * 0.6) * 0.18; });
    },
  };
}
