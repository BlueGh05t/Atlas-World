// iPad / touch controls: joystick to walk, drag to look, tap to place, press-and-hold to dig.
export const isTouchDevice = () =>
  ('ontouchstart' in window || navigator.maxTouchPoints > 0) && matchMedia('(pointer: coarse)').matches;

const HOLD_MS = 260, MOVE_PX = 12;

export class TouchControls {
  constructor(view, buttons) {
    this.view = view;
    this.moveX = 0; this.moveZ = 0; this.dyaw = 0; this.dpitch = 0;
    this.jumpHeld = false; this.breakHeld = false; this.placeQueued = false; this.aim = null;
    this.look = null; this.stick = null;
    const el = document.createElement('div'); el.className = 'touch';
    el.innerHTML = `<div class="stick"><i></i></div>
      <button class="tbtn jump" aria-label="Jump">Jump</button>
      <button class="tbtn bag" aria-label="Backpack">Backpack</button>
      <button class="tbtn tmenu" aria-label="Menu">Menu</button>
      <button class="tbtn travel" aria-label="Travel">Travel</button>`;
    view.appendChild(el);
    this.el = el;
    this.knob = el.querySelector('.stick i');
    this.stickEl = el.querySelector('.stick');
    const jump = el.querySelector('.jump');
    jump.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.jumpHeld = true; }, { passive: false });
    jump.addEventListener('touchend', (e) => { e.preventDefault(); this.jumpHeld = false; }, { passive: false });
    const tapBtn = (sel, fn) => el.querySelector(sel).addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
    tapBtn('.bag', buttons.bag); tapBtn('.tmenu', buttons.menu); tapBtn('.travel', buttons.travel);
    for (const b of el.querySelectorAll('.tbtn')) b.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });

    view.addEventListener('touchstart', (e) => this.start(e), { passive: false });
    view.addEventListener('touchmove', (e) => this.move(e), { passive: false });
    view.addEventListener('touchend', (e) => this.end(e), { passive: false });
    view.addEventListener('touchcancel', (e) => this.end(e), { passive: false });
    this.holdTimer = null;
  }
  rel(t) { const r = this.view.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top, w: r.width, h: r.height }; }
  ndc(p) { return { x: (p.x / p.w) * 2 - 1, y: -(p.y / p.h) * 2 + 1 }; }
  start(e) {
    if (e.target.closest('.pack, .hotbar, .tbtn')) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      const p = this.rel(t);
      const sr = this.stickEl.getBoundingClientRect();
      const inStick = t.clientX < sr.right + 40 && t.clientY > sr.top - 40;
      if (inStick && !this.stick) {
        this.stick = { id: t.identifier, cx: sr.left + sr.width / 2, cy: sr.top + sr.height / 2, r: sr.width / 2 };
        this.updStick(t);
      } else if (!this.look) {
        this.look = { id: t.identifier, x0: p.x, y0: p.y, x: p.x, y: p.y, t0: performance.now(), moved: false, holding: false };
        clearTimeout(this.holdTimer);
        this.holdTimer = setTimeout(() => {
          if (this.look && !this.look.moved) { this.look.holding = true; this.breakHeld = true; this.aim = this.ndc(this.rel({ clientX: this.look.x + this.view.getBoundingClientRect().left, clientY: this.look.y + this.view.getBoundingClientRect().top })); }
        }, HOLD_MS);
      }
    }
  }
  updStick(t) {
    const s = this.stick;
    let dx = t.clientX - s.cx, dy = t.clientY - s.cy;
    const d = Math.hypot(dx, dy), m = s.r;
    if (d > m) { dx *= m / d; dy *= m / d; }
    this.moveX = dx / m; this.moveZ = -dy / m;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  move(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (this.stick && t.identifier === this.stick.id) this.updStick(t);
      else if (this.look && t.identifier === this.look.id) {
        const p = this.rel(t), L = this.look;
        if (!L.moved && Math.hypot(p.x - L.x0, p.y - L.y0) > MOVE_PX && !L.holding) L.moved = true;
        if (L.holding) { this.aim = this.ndc(p); }
        else if (L.moved) { this.dyaw -= (p.x - L.x) * 0.006; this.dpitch -= (p.y - L.y) * 0.005; }
        L.x = p.x; L.y = p.y;
      }
    }
  }
  end(e) {
    for (const t of e.changedTouches) {
      if (this.stick && t.identifier === this.stick.id) {
        this.stick = null; this.moveX = this.moveZ = 0; this.knob.style.transform = '';
      } else if (this.look && t.identifier === this.look.id) {
        const L = this.look;
        clearTimeout(this.holdTimer);
        if (!L.moved && !L.holding && performance.now() - L.t0 < HOLD_MS + 60) {
          this.placeQueued = true; this.aim = this.ndc(this.rel(t)); this.tapAim = this.aim;
        }
        this.breakHeld = false; this.look = null;
        if (!this.placeQueued) this.aim = null;
      }
    }
  }
  // state in the same shape as the other controllers
  poll() {
    const s = {
      moveX: this.moveX, moveZ: this.moveZ, yaw: this.dyaw, pitch: this.dpitch, jump: this.jumpHeld,
      breakHeld: this.breakHeld, place: this.placeQueued, aim: this.aim, tap: this.placeQueued,
      next: false, prev: false, craft: false, up: false, down: false, select: false, slot: -1, travel: false, pause: false, view: false,
    };
    this.dyaw = 0; this.dpitch = 0;
    if (this.placeQueued) { this.placeQueued = false; }
    else if (!this.breakHeld) this.aim = null;
    return s;
  }
}
