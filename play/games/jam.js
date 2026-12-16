// 상대 팀 대표 방해하기 — 팀마다 대표 한 명이 달리고, 다른 팀은 폰으로 장애물을 던져요
import { teamColor, teamName, TEAMS } from './arena.js';
import { beep, vibrate } from '../common.js';

export const LEN = 520, BASE = 24, BOOST = 34, THROW_GAP = 2.5, CHEER_GAP = 5;
// 정해진 장애물 (모든 팀이 같아요): [거리, 칸(0~2), 종류 0=낮은 울타리(뛰어넘기) 1=벽(옆으로 피하기)]
export function course(seed) {
  let s = (seed * 9301 + 49297) >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = [];
  // 한 줄에 두 칸을 막는 일이 많아서, 가만히 있으면 부딪혀요
  let ord = [];
  for (let d = 50; d < LEN - 30; d += 28 + r() * 16) {
    if (!ord.length) ord = [0, 1, 2].sort(() => r() - 0.5);
    const free = ord.pop(), two = r() < 0.65;
    for (let l = 0; l < 3; l++) if (l !== free && (two || l === (free + 1) % 3)) out.push([Math.round(d), l, r() < 0.5 ? 0 : 1]);
  }
  return out;
}

// 폰 화면. opt: {el, me, team, runner:bool, runners:{t:id}, names, nt, seed, send, ev, others, resume}
export function create(opt) {
  const el = opt.el;
  css();
  const isRun = opt.runner;
  el.innerHTML = `<div class="jm-wrap ${isRun ? 'run' : 'watch'}">
    <canvas class="jm-cv"></canvas>
    <div class="jm-top" id="jmtop"></div>
    <div class="jm-big" id="jmbig"></div>
    <div class="jm-msg" id="jmmsg"></div>
    ${isRun ? `<div class="jm-ctl">
      <button class="jm-b" id="jmL" aria-label="왼쪽"><svg viewBox="0 0 24 24" width="46" height="46"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button class="jm-b jump" id="jmJ">점프</button>
      <button class="jm-b" id="jmR" aria-label="오른쪽"><svg viewBox="0 0 24 24" width="46" height="46"><path d="m9 4 8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>` : `<div class="jm-panel" id="jmpanel"></div>`}
  </div>`;
  const cv = el.querySelector('.jm-cv'), g = cv.getContext('2d');
  const big = el.querySelector('#jmbig'), msg = el.querySelector('#jmmsg'), top = el.querySelector('#jmtop');
  function bigText(s, cls = '') { big.className = 'jm-big ' + cls; big.textContent = s; void big.offsetWidth; big.classList.add('show'); }
  function message(s) { msg.textContent = s || ''; msg.classList.toggle('show', !!s); }

  const fixed = course(opt.seed).map((o) => ({ d: o[0], lane: o[1], k: o[2] }));
  const thrown = [];   // 내가 달릴 때 받은 장애물
  const R = { d: 0, lane: 1, lx: 1, jump: 0, stun: 0, boost: 0, fin: 0, hits: 0 };
  const R0 = opt.resume; if (R0 && R0.p != null) { R.d = R0.p; R.lane = R.lx = R0.ln != null ? R0.ln : 1; }
  let phase = 'wait', goAt = 0, t0 = 0, late = 0, lastCount = -1;
  function countdown(ms = 3000, elapsed = 0) { phase = 'count'; goAt = performance.now() + ms; late = elapsed; }

  // 달리는 사람 조작 (누르는 순간 바로)
  const tap = (id, fn) => { const b = el.querySelector(id); if (!b) return; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); fn(); }); const off = () => b.classList.remove('on'); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); };
  const left = () => { if (R.lane > 0) { R.lane--; beep(600, 0.04); } }, right = () => { if (R.lane < 2) { R.lane++; beep(600, 0.04); } };
  const jump = () => { if (R.jump <= 0 && R.stun <= 0) { R.jump = 0.75; beep(880, 0.08, 'triangle'); vibrate(15); } };
  if (isRun) { tap('#jmL', left); tap('#jmR', right); tap('#jmJ', jump); }
  let sx = null, sy = null;
  cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  cv.addEventListener('pointerup', (e) => { if (!isRun || sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? left : right)(); else if (dy < -30) jump(); sx = null; });
  const kd = (e) => { if (!isRun) return; if (/Left|KeyA/.test(e.code)) left(); if (/Right|KeyD/.test(e.code)) right(); if (/Space|Up|KeyW/.test(e.code)) jump(); };
  addEventListener('keydown', kd);
  el.querySelector('.jm-wrap').addEventListener('contextmenu', (e) => e.preventDefault());

  // 구경하는 사람: 다른 팀 대표에게 던지기, 우리 팀 대표 응원하기
  let throwCd = 0, cheerCd = 0;
  function panel() {
    const pn = el.querySelector('#jmpanel'); if (!pn) return;
    const rows = [];
    for (let t = 0; t < opt.nt; t++) {
      const rid = opt.runners[t]; if (!rid) continue;
      const nm = opt.names[rid] || '대표';
      if (t === opt.team) rows.push(`<div class="jm-row mine" style="--c:${teamColor(t)}"><div class="jm-who"><b>우리 팀 대표</b> ${esc(nm)}</div><button class="jm-c" data-cheer="1">응원하기<small>잠깐 빨라져요</small></button></div>`);
      else rows.push(`<div class="jm-row" style="--c:${teamColor(t)}"><div class="jm-who"><b>${teamName(t)}</b> ${esc(nm)}</div><div class="jm-lanes">${[0, 1, 2].map((l) => `<button class="jm-t" data-t="${t}" data-l="${l}">${['왼쪽', '가운데', '오른쪽'][l]}</button>`).join('')}</div></div>`);
    }
    pn.innerHTML = (opt.team >= 0 ? '<div class="jm-hint">상대 대표가 달리는 칸을 눌러 장애물을 던져요</div>' : '<div class="jm-hint">이번 판은 구경해요</div>') + (opt.team >= 0 ? rows.join('') : '') + '<div class="jm-cd" id="jmcd"></div>';
    pn.onpointerdown = (e) => {
      const b = e.target.closest('button'); if (!b || phase !== 'run') return; e.preventDefault();
      if (b.dataset.cheer) { if (cheerCd > 0) return; cheerCd = CHEER_GAP; opt.ev && opt.ev({ cheer: 1 }); beep(990, 0.1, 'triangle'); vibrate(20); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 200); return; }
      if (throwCd > 0) { beep(160, 0.06); return; }
      throwCd = THROW_GAP; opt.ev && opt.ev({ thr: +b.dataset.t, lane: +b.dataset.l }); beep(500, 0.08, 'sawtooth', 0.05); vibrate(25);
      b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 200);
    };
  }
  panel();

  function resize() { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
  resize(); addEventListener('resize', resize);

  let last = performance.now(), raf = 0, sendT = 0, hudT = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (phase === 'count') {
      const lft = goAt - now, n = Math.ceil(lft / 1000);
      if (n !== lastCount && n > 0 && n <= 3) { lastCount = n; bigText(String(n)); beep(520, 0.12); }
      if (lft <= 0) { phase = 'run'; t0 = now - late; bigText(isRun ? '달려요!' : '시작!', 'go'); beep(880, 0.25); vibrate(60); }
    }
    throwCd -= dt; cheerCd -= dt;
    if (isRun && phase === 'run' && !R.fin) {
      R.stun -= dt; R.jump -= dt; R.boost -= dt;
      const v = R.stun > 0 ? 0 : (R.boost > 0 ? BOOST : BASE);
      const prev = R.d; R.d += v * dt;
      R.lx += (R.lane - R.lx) * Math.min(1, dt * 14);
      const air = R.jump > 0;
      for (const o of fixed.concat(thrown)) {
        if (o.hit || o.d <= prev || o.d > R.d) continue;
        if (Math.round(R.lx) !== o.lane) continue;
        if (o.k === 0 && air) continue;
        o.hit = true; R.stun = 1.2; R.hits++; R.d = o.d - 0.5; bigText(o.by ? o.by + '의 장애물!' : '쿵!', 'bad'); beep(140, 0.2, 'sawtooth', 0.07); vibrate([60, 30, 60]);
      }
      if (R.d >= LEN) { R.fin = Math.round(now - t0); R.d = LEN; bigText('도착!', 'go'); beep(1200, 0.4, 'triangle', 0.08); vibrate([60, 40, 120]); opt.ev && opt.ev({ fin: R.fin }); }
    }
    draw(now);
    sendT += dt;
    if (isRun && sendT > 0.1 && phase !== 'wait') { sendT = 0; opt.send && opt.send({ p: Math.round(R.d * 10) / 10, ln: R.lane, j: R.jump > 0 ? 1 : 0, st: R.stun > 0 ? 1 : 0, f: R.fin }); }
    if (now - hudT > 250) { hudT = now; hud(); }
  }

  function runnerState(t) {
    const rid = opt.runners[t]; if (!rid) return null;
    if (isRun && rid === opt.me.id) return { p: R.d, f: R.fin };
    const s = (opt.others && opt.others()[rid]); return s && s[2] ? s[2] : { p: 0 };
  }
  function hud() {
    const rows = [];
    for (let t = 0; t < opt.nt; t++) { const s = runnerState(t); if (!s) continue; rows.push(`<div class="jm-bar" style="--c:${teamColor(t)}"><span>${TEAMS[t][0]}</span><i><b style="width:${Math.min(100, (s.p || 0) / LEN * 100)}%"></b></i>${s.f ? '<em>도착</em>' : ''}</div>`); }
    top.innerHTML = rows.join('');
    const cd = el.querySelector('#jmcd'); if (cd) cd.textContent = throwCd > 0 ? `다시 던지기까지 ${throwCd.toFixed(1)}초` : '';
    el.querySelectorAll('.jm-t').forEach((b) => b.classList.toggle('wait', throwCd > 0));
  }

  // 그리기: 달리는 사람은 길을 앞에서 보듯, 구경하는 사람은 위에서 본 길
  function draw(now) {
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    if (!isRun) return drawTop(W, H);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.4); sky.addColorStop(0, '#1b0f3d'); sky.addColorStop(1, '#4b2a8a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.4);
    g.fillStyle = '#0c1424'; g.fillRect(0, H * 0.4, W, H * 0.6);
    const hz = H * 0.4, cx = W / 2, bot = H * 0.92, roadW = W * 0.95;
    const proj = (dz, lane) => { const z = Math.max(0.1, dz); const k = 8 / (z + 8); return { y: hz + (bot - hz) * k, x: cx + (lane - 1) * (roadW / 3) * k, s: k }; };
    // 길
    g.fillStyle = '#20263a'; g.beginPath(); g.moveTo(cx - roadW / 2, bot); g.lineTo(cx + roadW / 2, bot); g.lineTo(cx + 6, hz); g.lineTo(cx - 6, hz); g.fill();
    g.strokeStyle = teamColor(opt.team); g.lineWidth = 4; g.beginPath(); g.moveTo(cx - roadW / 2, bot); g.lineTo(cx - 6, hz); g.moveTo(cx + roadW / 2, bot); g.lineTo(cx + 6, hz); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.setLineDash([18, 22]); g.lineDashOffset = -R.d * 12;
    for (const l of [0.5, 1.5]) { const a = proj(0, l), b = proj(200, l); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    g.setLineDash([]);
    // 결승선
    const fz = LEN - R.d; if (fz < 200) { const a = proj(fz, -0.5), b = proj(fz, 2.5); g.fillStyle = '#fff'; g.fillRect(a.x, a.y - 6 * a.s, b.x - a.x, 12 * a.s); }
    // 장애물 (먼 것부터)
    const obs = fixed.concat(thrown).filter((o) => !o.hit && o.d > R.d - 2 && o.d < R.d + 200).sort((a, b) => b.d - a.d);
    for (const o of obs) {
      const q = proj(o.d - R.d + 3, o.lane), w = (roadW / 3) * q.s * 0.8;
      if (o.k === 0) { g.fillStyle = o.by ? '#ff3df2' : '#facc15'; g.fillRect(q.x - w / 2, q.y - 22 * q.s, w, 22 * q.s); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(q.x - w / 2 + i * w / 4, q.y - 22 * q.s, w / 8, 22 * q.s); }
      else { g.fillStyle = o.by ? '#ef4444' : '#64748b'; g.fillRect(q.x - w / 2, q.y - 90 * q.s, w, 90 * q.s); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(q.x - w / 2, q.y - 90 * q.s, w, 90 * q.s); }
      if (o.by && q.s > 0.25) { g.fillStyle = '#fff'; g.font = `700 ${Math.round(28 * q.s)}px "Noto Sans KR",sans-serif`; g.textAlign = 'center'; g.fillText(o.by, q.x, q.y - (o.k ? 96 : 30) * q.s); }
    }
    // 나
    const me = proj(3, R.lx), up = R.jump > 0 ? Math.sin((0.75 - R.jump) / 0.75 * Math.PI) * 90 : 0, sz = 70 * me.s;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(me.x, me.y, sz * 0.6, sz * 0.18, 0, 0, 7); g.fill();
    const by = me.y - up - sz * 1.4, bob = R.stun > 0 ? 0 : Math.sin(now / 70) * 4;
    g.fillStyle = teamColor(opt.team); g.beginPath(); g.roundRect(me.x - sz * 0.4, by + bob, sz * 0.8, sz * 1.05, sz * 0.35); g.fill();
    g.fillStyle = '#f2c9a0'; g.beginPath(); g.arc(me.x, by - sz * 0.25 + bob, sz * 0.32, 0, 7); g.fill();
    g.fillStyle = teamColor(opt.team); g.beginPath(); g.arc(me.x, by - sz * 0.32 + bob, sz * 0.34, Math.PI, 0); g.fill();
    if (R.stun > 0) { g.fillStyle = '#fde047'; g.font = `800 ${Math.round(sz * 0.5)}px sans-serif`; g.textAlign = 'center'; g.fillText('* *', me.x, by - sz * 0.75); }
    if (R.boost > 0) { g.strokeStyle = '#22d3ee'; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(me.x - sz * 0.6 + i * sz * 0.6, me.y + 10); g.lineTo(me.x - sz * 0.6 + i * sz * 0.6, me.y + 40); g.stroke(); } }
  }
  function drawTop(W, H) {
    const css = getComputedStyle(document.documentElement);
    const n = opt.nt, laneH = Math.min(120, (H - 20) / n), x0 = 20, x1 = W - 20;
    for (let t = 0; t < n; t++) {
      const y = 10 + t * laneH, s = runnerState(t) || { p: 0 };
      g.fillStyle = css.getPropertyValue('--card') || '#111729'; g.fillRect(x0, y + 6, x1 - x0, laneH - 12);
      g.fillStyle = teamColor(t); g.globalAlpha = 0.25; g.fillRect(x0, y + 6, (x1 - x0) * Math.min(1, (s.p || 0) / LEN), laneH - 12); g.globalAlpha = 1;
      const px = x0 + (x1 - x0) * Math.min(1, (s.p || 0) / LEN), py = y + laneH / 2;
      g.fillStyle = teamColor(t); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(px, py - (s.j ? 10 : 0), Math.min(18, laneH * 0.22), 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.fillRect(x1 - 6, y + 6, 6, laneH - 12);
    }
  }

  raf = requestAnimationFrame(frame);
  return {
    countdown, message,
    onTo(d) {
      if (d.obs && isRun) { thrown.push({ d: d.obs[1], lane: d.obs[0], k: d.obs[2], by: d.bn || '' }); beep(300, 0.1, 'square', 0.05); }
      if (d.boost && isRun) { R.boost = 1.6; bigText('응원 받았어요!', 'go'); beep(1100, 0.12, 'triangle'); vibrate(30); }
    },
    end(res) { phase = 'end'; if (!res) return message('이번 판 끝!'); const pl = res.order.findIndex((t) => t === opt.team); message(opt.team >= 0 && pl >= 0 ? `우리 팀 ${pl + 1}등!\n+${res.pts[opt.team]}점` : '이번 판 끝!'); if (pl === 0) bigText('1등!', 'go'); },
    destroy() { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', kd); el.innerHTML = ''; },
  };
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
function css() {
  if (document.getElementById('jmcss')) return;
  const s = document.createElement('style'); s.id = 'jmcss';
  s.textContent = `
.jm-wrap{position:fixed;inset:0;display:flex;flex-direction:column;background:var(--bg);touch-action:none;user-select:none;-webkit-user-select:none;padding-top:calc(env(safe-area-inset-top,0px) + 52px)}
.jm-cv{width:100%;flex:1;min-height:0;display:block}
.jm-wrap.watch .jm-cv{flex:0 0 26%}
.jm-top{position:absolute;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 54px);display:flex;flex-direction:column;gap:4px;pointer-events:none}
.jm-wrap.watch .jm-top{display:none}
.jm-bar{display:flex;align-items:center;gap:6px;color:#fff;font-size:12px;font-weight:800;text-shadow:0 1px 3px #000}
.jm-bar span{width:32px}.jm-bar i{flex:1;height:8px;border-radius:5px;background:rgba(255,255,255,.2);overflow:hidden}.jm-bar b{display:block;height:100%;background:var(--c)}
.jm-bar em{font-style:normal;color:#fde047}
.jm-ctl{display:grid;grid-template-columns:1fr 1.1fr 1fr;gap:10px;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 14px)}
.jm-b{height:min(26vw,120px);border-radius:24px;border:2px solid var(--line);background:var(--card);color:var(--tx);font-size:24px;font-weight:900;display:flex;align-items:center;justify-content:center;touch-action:none}
.jm-b.jump{background:linear-gradient(135deg,var(--ac),var(--ac2));color:var(--btx);border:0}
.jm-b.on{transform:scale(.95);filter:brightness(1.3)}
.jm-panel{flex:1;overflow:auto;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 14px);display:flex;flex-direction:column;gap:10px}
.jm-hint{color:var(--mut);font-size:14px;text-align:center}
.jm-row{border:2px solid var(--c);border-radius:18px;padding:10px;background:color-mix(in srgb,var(--c) 10%,transparent)}
.jm-who{font-size:16px;margin-bottom:8px}.jm-who b{color:var(--c);margin-right:6px}
.jm-lanes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.jm-t,.jm-c{min-height:72px;border-radius:16px;border:0;background:var(--c);color:#fff;font-size:19px;font-weight:900;touch-action:none;text-shadow:0 1px 2px rgba(0,0,0,.4)}
.jm-c{width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center}.jm-c small{font-size:12px;opacity:.9}
.jm-t.wait{opacity:.45}.jm-t.on,.jm-c.on{transform:scale(.94);filter:brightness(1.3)}
.jm-cd{text-align:center;color:var(--mut);font-size:14px;min-height:1.3em}
.jm-big{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:72px;font-weight:900;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35),0 0 30px rgba(124,92,255,.8);pointer-events:none;opacity:0}
.jm-big.show{animation:b3pop 1.1s ease-out forwards}.jm-big.go{color:#ffe14d}.jm-big.bad{color:#f87171;font-size:42px}
@keyframes b3pop{0%{transform:scale(.3);opacity:0}25%{transform:scale(1.15);opacity:1}70%{opacity:1}100%{transform:scale(1);opacity:0}}
.jm-msg{position:absolute;left:16px;right:16px;top:40%;text-align:center;color:#fff;font-size:22px;font-weight:800;background:rgba(0,0,0,.6);border-radius:18px;padding:16px;display:none;white-space:pre-line;pointer-events:none}
.jm-msg.show{display:block}
`;
  document.head.appendChild(s);
}
