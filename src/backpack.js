// The backpack screen: inventory slots you can rearrange, and a crafting panel with Make buttons.
import { BLOCKS, itemName, BUILDER_PALETTE, I } from './blocks.js';
import { itemIcon } from './textures.js';
import { RECIPES, canCraft, craft } from './crafting.js';

const CREATIVE_EXTRA = [I.GEM_PICK, I.GEM_SWORD];

export class Backpack {
  constructor(game, i, player, view) {
    this.g = game; this.i = i; this.p = player;
    this.el = document.createElement('div');
    this.el.className = 'pack';
    this.el.innerHTML = `
      <div class="pack-head"><h3></h3><button class="x" aria-label="Close backpack">Close</button></div>
      <div class="pack-body">
        <section class="bag"><h4></h4><div class="grid main"></div><h4>Hotbar (what you can hold)</h4><div class="grid hot"></div><p class="tip"></p></section>
        <section class="make"><h4>Make things</h4><div class="list"></div></section>
      </div>`;
    view.appendChild(this.el);
    this.el.querySelector('h3').textContent = `${player.name}'s backpack`;
    this.el.querySelector('.bag h4').textContent = player.creative ? 'Every block (tap one to hold it)' : 'Backpack';
    if (player.creative) this.el.querySelector('.make').style.display = 'none';
    this.mainGrid = this.el.querySelector('.grid.main');
    this.hotGrid = this.el.querySelector('.grid.hot');
    this.list = this.el.querySelector('.make .list');
    this.tip = this.el.querySelector('.tip');
    this.el.querySelector('.x').onclick = () => this.g.toggleBackpack(this.i, false);
    this.picked = -1;   // slot index picked up for moving
    this.ri = 0;        // keyboard-selected recipe
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  }
  get open() { return this.el.classList.contains('on'); }
  show(v) {
    this.el.classList.toggle('on', v);
    this.picked = -1;
    if (v) this.render();
  }
  slotEl(idx, item, opts = {}) {
    const s = document.createElement('button');
    s.className = 'cell' + (opts.sel ? ' sel' : '') + (opts.picked ? ' picked' : '');
    s.type = 'button';
    if (item) {
      const img = document.createElement('img'); img.src = itemIcon(this.g.atlasCanvas, item.id); img.alt = itemName(item.id);
      s.appendChild(img);
      if (item.n > 1 && !this.p.creative) { const b = document.createElement('b'); b.textContent = item.n; s.appendChild(b); }
      s.title = itemName(item.id);
    }
    if (opts.key) { const k = document.createElement('i'); k.textContent = opts.key; s.appendChild(k); }
    return s;
  }
  clickSlot(idx) {
    const p = this.p;
    if (this.picked === -1) {
      if (!p.slots[idx] && idx > 8) return;
      if (idx <= 8) { p.sel = idx; }
      if (p.slots[idx]) this.picked = idx;
    } else if (this.picked === idx) {
      this.picked = -1;
    } else {
      p.swap(this.picked, idx);
      if (idx <= 8) p.sel = idx;
      this.picked = -1;
    }
    this.render();
  }
  render() {
    const p = this.p;
    this.mainGrid.innerHTML = ''; this.hotGrid.innerHTML = '';
    if (p.creative) {
      for (const id of [...BUILDER_PALETTE, ...CREATIVE_EXTRA]) {
        const s = this.slotEl(-1, { id, n: 1 });
        s.onclick = () => { p.slots[p.sel] = { id, n: 1 }; p.invVersion++; this.render(); };
        this.mainGrid.appendChild(s);
      }
    } else {
      for (let k = 9; k < 36; k++) {
        const s = this.slotEl(k, p.slots[k], { picked: this.picked === k });
        s.onclick = () => this.clickSlot(k);
        this.mainGrid.appendChild(s);
      }
    }
    for (let k = 0; k < 9; k++) {
      const s = this.slotEl(k, p.slots[k], { sel: p.sel === k, picked: this.picked === k, key: String(k + 1) });
      s.onclick = () => (p.creative ? (p.sel = k, this.render()) : this.clickSlot(k));
      this.hotGrid.appendChild(s);
    }
    const held = p.held();
    this.tip.textContent = this.picked >= 0
      ? `Moving ${itemName(p.slots[this.picked].id)}: tap another square to put it there.`
      : p.creative ? `Holding: ${held != null ? itemName(held) : 'nothing'}. Tap a block above to put it in your hand.`
      : `Holding: ${held != null ? itemName(held) : 'nothing'}. Tap a thing, then tap a square to move it. Tap a hotbar square to hold it.`;
    if (!p.creative) this.renderRecipes();
  }
  renderRecipes() {
    const p = this.p;
    this.list.innerHTML = '';
    // things you can make right now come first
    const order = RECIPES.map((rc, k) => [rc, k]).sort((a, b) => (canCraft(p, b[0]) - canCraft(p, a[0])) || (a[1] - b[1]));
    this.order = order;
    if (this.ri >= order.length) this.ri = 0;
    order.forEach(([rc, k], n) => {
      const ok = canCraft(p, rc);
      const row = document.createElement('div');
      row.className = 'rec' + (ok ? ' ok' : '') + (n === this.ri ? ' sel' : '');
      const out = document.createElement('img'); out.src = itemIcon(this.g.atlasCanvas, rc.out[0]); out.alt = '';
      const txt = document.createElement('div'); txt.className = 'txt';
      const nm = document.createElement('b'); nm.textContent = `${itemName(rc.out[0])}${rc.out[1] > 1 ? ' ×' + rc.out[1] : ''}`;
      const need = document.createElement('span');
      need.textContent = 'Needs ' + rc.need.map(([id, c]) => `${c} ${itemName(id)} (${Math.min(p.count(id), 999)})`).join(' + ');
      txt.append(nm, need);
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Make'; btn.disabled = !ok;
      btn.onclick = () => { this.ri = n; this.make(rc); };
      row.onclick = (e) => { if (e.target !== btn) { this.ri = n; this.renderRecipes(); } };
      row.append(out, txt, btn);
      this.list.appendChild(row);
      if (n === this.ri) requestAnimationFrame(() => row.scrollIntoView({ block: 'nearest' }));
    });
  }
  make(rc) {
    const r = craft(this.p, rc);
    if (r === true) this.g.toast(this.i, `Made ${rc.out[1]} ${itemName(rc.out[0])}`);
    else if (r === 'full') this.g.toast(this.i, 'Your backpack is full');
    else this.g.toast(this.i, 'Not enough materials yet');
    if (r) this.g.onCraft(this.i, this.p);
    this.render();
  }
  // keyboard / gamepad navigation
  nav(c) {
    if (this.p.creative || !this.order) return;
    if (c.up) { this.ri = (this.ri + this.order.length - 1) % this.order.length; this.renderRecipes(); }
    if (c.down) { this.ri = (this.ri + 1) % this.order.length; this.renderRecipes(); }
    if (c.select) this.make(this.order[this.ri][0]);
  }
}
