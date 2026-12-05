// Keyboard, mouse and gamepad input, turned into per-controller action states.

const blank = () => ({
  moveX: 0, moveZ: 0, yaw: 0, pitch: 0, jump: false, breakHeld: false,
  place: false, next: false, prev: false, craft: false, up: false, down: false, select: false,
  slot: -1, travel: false, pause: false, view: false,
});

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.mouseL = false; this.mouseRPressed = false; this.mouseLPressed = false;
    this.locked = false;
    this.padPrev = [[], [], [], []];
    this.sens = 0.0024;
    this.enabled = false;

    addEventListener('keydown', (e) => {
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote', 'Tab'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => { this.down.clear(); this.mouseL = false; });
    this.rDown = false; this.rMoved = 0;
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) { this.mouseL = true; this.mouseLPressed = true; }
      if (e.button === 2) {
        if (this.locked) this.mouseRPressed = true;
        else { this.rDown = true; this.rMoved = 0; }   // drag-to-look fallback
      }
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseL = false;
      if (e.button === 2 && this.rDown) { if (this.rMoved < 6) this.mouseRPressed = true; this.rDown = false; }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.locked && !this.rDown) return;
      this.mouseDX += e.movementX || 0; this.mouseDY += e.movementY || 0;
      if (this.rDown) this.rMoved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
    });
    addEventListener('wheel', (e) => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    this.lockFailed = false;
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) this.mouseL = false;
    });
  }
  lock() {
    if (this.lockFailed) return;
    try {
      if (!this.canvas.requestPointerLock) { this.lockFailed = true; return; }
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { this.lockFailed = true; });
    } catch (e) { this.lockFailed = true; } // sandboxed frames may refuse
  }
  key(code) { return this.down.has(code); }
  hit(code) { return this.pressed.has(code); }

  // Keyboard + mouse: WASD, mouse look
  kbm(dt) {
    const s = blank();
    s.moveZ = (this.key('KeyW') ? 1 : 0) - (this.key('KeyS') ? 1 : 0);
    s.moveX = (this.key('KeyD') ? 1 : 0) - (this.key('KeyA') ? 1 : 0);
    s.yaw = -this.mouseDX * this.sens; s.pitch = -this.mouseDY * this.sens;
    s.jump = this.key('Space');
    s.breakHeld = this.mouseL || this.key('KeyR');
    s.place = this.mouseRPressed || this.hit('KeyF');
    s.next = this.wheel > 0 || this.hit('KeyE');
    s.prev = this.wheel < 0 || this.hit('KeyQ');
    s.craft = this.hit('KeyC');
    s.up = this.hit('KeyW'); s.down = this.hit('KeyS'); s.select = this.hit('Space');
    for (let i = 1; i <= 9; i++) if (this.hit('Digit' + i)) s.slot = i - 1;
    return s;
  }
  // Keyboard only, right-hand cluster: arrows walk and turn
  arrows(dt) {
    const s = blank();
    s.moveZ = (this.key('ArrowUp') ? 1 : 0) - (this.key('ArrowDown') ? 1 : 0);
    s.yaw = ((this.key('ArrowLeft') ? 1 : 0) - (this.key('ArrowRight') ? 1 : 0)) * 2.4 * dt;
    s.pitch = ((this.key('Quote') ? 1 : 0) - (this.key('Slash') ? 1 : 0)) * 1.6 * dt;
    s.jump = this.key('Enter') || this.key('NumpadEnter');
    s.breakHeld = this.key('Period');
    s.place = this.hit('Comma');
    s.next = this.hit('BracketRight');
    s.prev = this.hit('BracketLeft');
    s.craft = this.hit('KeyP');
    s.up = this.hit('ArrowUp'); s.down = this.hit('ArrowDown'); s.select = this.hit('Enter') || this.hit('NumpadEnter');
    return s;
  }
  // Gamepad i (standard mapping)
  pad(i, dt) {
    const s = blank();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && pads[i];
    if (!p || !p.connected) return null;
    const dz = (v) => Math.abs(v) < 0.16 ? 0 : v;
    const btn = (k) => !!(p.buttons[k] && (p.buttons[k].pressed || p.buttons[k].value > 0.4));
    const prev = this.padPrev[i];
    const edge = (k) => btn(k) && !prev[k];
    s.moveX = dz(p.axes[0] || 0); s.moveZ = -dz(p.axes[1] || 0);
    s.yaw = -dz(p.axes[2] || 0) * 2.8 * dt; s.pitch = -dz(p.axes[3] || 0) * 2.0 * dt;
    s.jump = btn(0);
    s.breakHeld = btn(7) || btn(2);
    s.place = edge(6) || edge(1);
    s.prev = edge(4); s.next = edge(5);
    s.craft = edge(3);
    s.up = edge(12); s.down = edge(13); s.select = edge(0);
    s.travel = edge(8); s.pause = edge(9); s.view = edge(10) || edge(11);
    this.padPrev[i] = p.buttons.map((b, k) => btn(k));
    return s;
  }
  padCount() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let n = 0; for (const p of pads || []) if (p && p.connected) n++;
    return n;
  }
  endFrame() {
    this.pressed.clear();
    this.mouseDX = this.mouseDY = 0; this.wheel = 0;
    this.mouseRPressed = false; this.mouseLPressed = false;
  }
}

export function merge(list) {
  const s = blank();
  for (const c of list) {
    if (!c) continue;
    s.moveX += c.moveX; s.moveZ += c.moveZ; s.yaw += c.yaw; s.pitch += c.pitch;
    for (const k of ['jump', 'breakHeld', 'place', 'next', 'prev', 'craft', 'up', 'down', 'select', 'travel', 'pause', 'view']) s[k] = s[k] || c[k];
    if (c.slot >= 0) s.slot = c.slot;
  }
  s.moveX = Math.max(-1, Math.min(1, s.moveX)); s.moveZ = Math.max(-1, Math.min(1, s.moveZ));
  return s;
}
