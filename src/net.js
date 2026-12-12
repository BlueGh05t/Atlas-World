// Online play: talks to the Atlas World server over a WebSocket.

export async function onlineAvailable() {
  try {
    const r = await fetch('api/info', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.game === 'atlas-world' ? j : null;
  } catch (e) { return null; }
}

export class Net {
  constructor() { this.ws = null; this.handlers = {}; this.open = false; }
  on(t, fn) { this.handlers[t] = fn; }
  connect(name, code) {
    return new Promise((resolve, reject) => {
      const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + location.pathname.replace(/[^/]*$/, '') + 'ws';
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', name, code }));
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (!settled) {
          settled = true;
          if (m.t === 'welcome') { this.open = true; resolve(m); }
          else reject(new Error(m.msg || 'Could not join'));
          return;
        }
        const h = this.handlers[m.t]; if (h) h(m);
      };
      ws.onclose = () => {
        this.open = false;
        if (!settled) { settled = true; reject(new Error('Could not reach the game server')); }
        else this.handlers.closed?.();
      };
      ws.onerror = () => {};
    });
  }
  send(o) { if (this.open && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
}
