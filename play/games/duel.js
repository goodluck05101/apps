// 1:1 짝 대결 — 화면이 초록으로 바뀌면 먼저 누르는 사람이 이겨요 (3점 먼저)
import { beep, vibrate } from '../common.js';
export const WIN = 3;

// opt: {el, me, ev}
export function create(opt) {
  css();
  const el = opt.el, me = opt.me;
  el.innerHTML = `<div class="du">
    <div class="du-top"><div class="du-side me"><b id="dmn"></b><span id="dms">0</span></div><div class="du-vs">VS</div><div class="du-side op"><b id="don"></b><span id="dos">0</span></div></div>
    <button class="du-pad" id="dpad"><span id="dbig">곧 시작해요</span><small id="dsub">화면이 초록색이 되면 바로 눌러요</small></button>
  </div>`;
  const pad = el.querySelector('#dpad'), big = el.querySelector('#dbig'), sub = el.querySelector('#dsub');
  let g = null, rn = 0, ph = 'idle', tGo = 0, tm = 0, tm2 = 0, opp = null, myMs = null;
  const show = (cls, b, s = '') => { pad.className = 'du-pad ' + cls; big.textContent = b; sub.textContent = s; };
  const sec = (ms) => (ms / 1000).toFixed(3) + '초';
  function tap(e) {
    if (e) e.preventDefault();
    if (ph === 'wait') { clearTimeout(tm); ph = 'sent'; myMs = -1; opt.ev({ r: rn, ms: -1 }); show('bad', '너무 빨랐어요!', '초록색이 된 다음에 눌러요'); beep(160, 0.25, 'sawtooth', 0.06); vibrate(150); }
    else if (ph === 'go') { clearTimeout(tm2); ph = 'sent'; myMs = Math.round(performance.now() - tGo); opt.ev({ r: rn, ms: myMs }); show('sent', sec(myMs), '상대를 기다려요'); beep(1100, 0.08); }
  }
  pad.addEventListener('pointerdown', tap);
  const kd = (e) => { if (e.code === 'Space' || e.code === 'Enter') tap(e); };
  addEventListener('keydown', kd);
  function go() { ph = 'go'; tGo = performance.now(); show('go', '지금!', '빨리 눌러요'); beep(1000, 0.12, 'square', 0.07); vibrate(40); tm2 = setTimeout(() => { if (ph === 'go') { ph = 'sent'; show('sent', '늦었어요', '다음엔 더 빨리!'); } }, 2500); }
  function names() {
    const nm = g.nm || {};
    el.querySelector('#dmn').textContent = me.n;
    el.querySelector('#don').textContent = opp ? nm[opp] || '친구' : '';
    const sc = g.sc || {};
    el.querySelector('#dms').textContent = sc[me.id] || 0;
    el.querySelector('#dos').textContent = opp ? sc[opp] || 0 : '';
  }
  return {
    message() {},
    update(ng) {
      g = ng; opp = (g.pr || {})[me.id] || null;
      if (!opp) { clearTimeout(tm); clearTimeout(tm2); ph = 'idle'; names(); show('', '이번 판은 구경해요', '칠판에서 대결을 봐요'); return; }
      names();
      const done = (g.done || []).includes(me.id);
      if (g.ph === 'end') {
        clearTimeout(tm); clearTimeout(tm2); ph = 'idle';
        const w = (g.res && g.res.w) || [];
        if (w.includes(me.id)) { show('win', '이겼어요!', '칠판에서 다음 대결을 기다려요'); beep(1200, 0.4, 'triangle', 0.08); }
        else show('', '대결 끝!', '다음 판에 다시 해 봐요');
        return;
      }
      if (done) { ph = 'idle'; const win = (g.sc || {})[me.id] >= WIN; show(win ? 'win' : '', win ? '이겼어요!' : '아쉬워요', '다른 짝이 끝나기를 기다려요'); return; }
      if (g.ph === 'count') { ph = 'idle'; show('', '곧 시작해요', '화면이 초록색이 되면 바로 눌러요'); return; }
      if (g.ph === 'play' && g.rn !== rn) {
        rn = g.rn; myMs = null; clearTimeout(tm); clearTimeout(tm2);
        ph = 'wait'; show('wait', '기다려요…', '아직 누르면 안 돼요');
        tm = setTimeout(go, Math.max(300, g.dl || 2000));
        return;
      }
      if (g.ph === 'show' && g.rn === rn) {
        clearTimeout(tm); clearTimeout(tm2); ph = 'idle';
        const L = g.last || {}, a = L[me.id], b = L[opp];
        const t = (v) => (v == null ? '못 누름' : v < 0 ? '먼저 누름' : sec(v));
        const w = (g.rw || {})[me.id];
        show(w === 1 ? 'win' : w === -1 ? 'bad' : '', w === 1 ? '1점!' : w === -1 ? '상대 1점' : '무승부', `나 ${t(a)} · 상대 ${t(b)}`);
        if (w === 1) beep(1300, 0.15, 'triangle', 0.07);
      }
    },
    end(res) { this.update({ ...(g || {}), ph: 'end', res }); },
    destroy() { clearTimeout(tm); clearTimeout(tm2); removeEventListener('keydown', kd); el.innerHTML = ''; },
  };
}
function css() {
  if (document.getElementById('ducss')) return;
  const s = document.createElement('style'); s.id = 'ducss';
  s.textContent = `.du{position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;padding:calc(env(safe-area-inset-top,0px) + 64px) 14px calc(env(safe-area-inset-bottom,0px) + 14px);word-break:keep-all}
.du-top{display:flex;align-items:center;gap:10px}
.du-side{flex:1;min-width:0;background:var(--card,rgba(255,255,255,.08));border:1px solid var(--line,rgba(255,255,255,.15));border-radius:16px;padding:10px;text-align:center}
.du-side b{display:block;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.du-side span{display:block;font-size:40px;font-weight:900;line-height:1.1}
.du-side.me span{color:var(--ac,#7c5cff)}
.du-vs{font-weight:900;font-size:18px;opacity:.7}
.du-pad{flex:1;border:0;border-radius:28px;background:#334155;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;touch-action:none;user-select:none;-webkit-user-select:none;padding:16px;font-family:inherit;transition:background .08s}
.du-pad span{font-size:clamp(34px,11vw,64px);font-weight:900;line-height:1.15;text-align:center}
.du-pad small{font-size:18px;font-weight:700;opacity:.9;text-align:center}
.du-pad.wait{background:#7f1d1d}.du-pad.go{background:#16a34a}.du-pad.bad{background:#b45309}.du-pad.sent{background:#1e3a8a}.du-pad.win{background:linear-gradient(135deg,#a855f7,#f59e0b)}`;
  document.head.appendChild(s);
}
