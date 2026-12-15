// 칠판·폰이 게임 서버(Cloudflare)와 주고받는 통로
// 끊기면 알아서 다시 이어요.
export class Net {
  constructor(opt) {
    this.opt = opt;          // {room, role, id, n, c, on(msg), status(s)}
    this.ws = null;
    this.ok = false;
    this.tries = 0;
    this.closed = false;
    this.lastSend = 0;
    this.pend = null;
    this.lastMsg = 0;
    // 폰 화면을 껐다 켜면 통로가 끊겨 있어도 모를 때가 있어요 → 확인하고 다시 이어요
    this.vis = () => {
      if (document.visibilityState !== 'visible' || this.closed) return;
      if (!this.ok) { clearTimeout(this.rt); this.tries = 0; this.connect(); return; }
      const t = performance.now(); this.raw('{"t":"ping"}');
      clearTimeout(this.vt);
      this.vt = setTimeout(() => { if (this.lastMsg < t && !this.closed) { const w = this.ws; this.ws = null; try { w && w.close(); } catch (e) {} this.ok = false; this.tries = 0; this.connect(); } }, 2500);
    };
    document.addEventListener('visibilitychange', this.vis);
    addEventListener('pageshow', this.vis);
    addEventListener('online', this.vis);
    this.connect();
  }
  url() {
    const base = String(window.GAME_SERVER || '').replace(/\/+$/, '').replace(/^http/, 'ws');
    const o = this.opt;
    const q = new URLSearchParams({ role: o.role, id: o.id || '', n: o.n || '', c: String(o.c || 0) });
    return base + '/room/' + encodeURIComponent(o.room) + '?' + q;
  }
  connect() {
    if (this.closed) return;
    let ws;
    try { ws = new WebSocket(this.url()); } catch (e) { return this.retry(); }
    this.ws = ws;
    this.st('wait');
    ws.onopen = () => { this.ok = true; this.tries = 0; this.st('ok'); };
    ws.onmessage = (e) => {
      this.lastMsg = performance.now();
      let m; try { m = JSON.parse(e.data); } catch (er) { return; }
      if (m.t === 'pong') return;
      this.opt.on && this.opt.on(m);
    };
    ws.onclose = (e) => {
      this.ok = false;
      if (this.ws !== ws) return;
      if (e.code === 4000) { this.st('again'); return; }   // 다른 탭에서 다시 들어옴
      if (e.code === 4001) { this.st('kick'); this.closed = true; return; }
      this.st('lost');
      this.retry();
    };
    ws.onerror = () => {};
    clearInterval(this.pinger);
    this.pinger = setInterval(() => { if (this.ok) this.raw('{"t":"ping"}'); }, 20000);
  }
  retry() {
    if (this.closed) return;
    this.tries++;
    clearTimeout(this.rt);
    this.rt = setTimeout(() => this.connect(), Math.min(8000, 500 * this.tries));
  }
  st(s) { this.opt.status && this.opt.status(s); }
  raw(s) { if (this.ws && this.ws.readyState === 1) { try { this.ws.send(s); } catch (e) {} } }
  send(m) { this.raw(JSON.stringify(m)); }
  // 내 상태 — 1초에 최대 10번만 보내요(무료 한도 아끼기)
  state(d) {
    const now = performance.now();
    this.pend = d;
    if (now - this.lastSend >= 100) { this.lastSend = now; this.send({ t: 's', d }); this.pend = null; }
    else if (!this.st2) {
      this.st2 = setTimeout(() => { this.st2 = null; if (this.pend) { this.lastSend = performance.now(); this.send({ t: 's', d: this.pend }); this.pend = null; } }, 100 - (now - this.lastSend));
    }
  }
  close() { this.closed = true; document.removeEventListener('visibilitychange', this.vis); removeEventListener('pageshow', this.vis); removeEventListener('online', this.vis); clearInterval(this.pinger); clearTimeout(this.rt); try { this.ws && this.ws.close(); } catch (e) {} }
}

// 같은 방에서 같은 이름이면 언제나 같은 번호 → 폰을 닫았다 다시 들어와도 그 사람으로 이어져요
export function nameId(room, name) {
  const s = String(room).toUpperCase() + '|' + String(name).trim();
  let a = 0x811c9dc5, b = 0x12345;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
  return 'n' + a.toString(36) + b.toString(36).slice(0, 4);
}
export function makeId() {
  let id = localStorage.getItem('cg_id');
  if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); localStorage.setItem('cg_id', id); }
  return id;
}
