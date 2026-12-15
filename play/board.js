// 칠판: QR로 반 친구들 모으기 → 게임 시작 → 순위·지도 → 결과
import { Net } from './net.js';
import { $, esc, carSvg, carColor, themeDots, theme, setTheme, beep, fmtTime } from './common.js';
import { track, N } from './games/track.js';

const Q = new URLSearchParams(location.search);
const view = $('#view');
$('#thm').innerHTML = themeDots(); setTheme(theme());
const demo = Q.has('demo');

// 반 방 코드 — 이 칠판에서 한 번 정하면 계속 같아요 (QR도 그대로)
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
let room = (Q.get('r') || localStorage.getItem('cg_board_room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (room.length < 4) room = newCode();
localStorage.setItem('cg_board_room', room);
const bid = 'b' + Math.random().toString(36).slice(2, 8);

let list = [], snap = {}, fins = [], fps = {}, game = { g: 'race3d', ph: 'lobby', round: 0 }, laps = +(localStorage.getItem('cg_laps') || 3);
let net = null, page = '', raceT0 = 0, raf = 0, endTimer = 0;

function netDot(s) { $('#net').className = 'dot ' + ({ ok: 'ok', wait: 'wait', lost: 'lost' }[s] || ''); }
function send(m) { net && net.send(m); }
function setG(g, reset) { game = g; send({ t: 'g', d: g, reset: !!reset }); }

if (!demo && window.GAME_SERVER) {
  net = new Net({ room, role: 'board', id: bid, on: onMsg, status: (s) => { netDot(s); if (s === 'ok' && game) send({ t: 'g', d: game }); } });
} else if (demo) startDemo();

function onMsg(m) {
  if (m.t === 'list') { list = m.list || []; if (page === 'lobby') lobbyWho(); }
  else if (m.t === 'hi') { list = m.list || []; if (page === 'lobby') lobbyWho(); }
  else if (m.t === 'snap') { snap = m.p || {}; for (const id in snap) { const d = snap[id][2]; if (d && d.q) fps[id] = d.q; } }
  else if (m.t === 'ev') onEv(m);
}
function onEv(m) {
  if (m.d && m.d.fin && game.ph === 'race' && !fins.find((f) => f[0] === m.id)) {
    fins.push([m.id, m.n, m.c, m.d.fin]);
    beep(1000 + fins.length * 40, 0.12, 'triangle');
    if (fins.length === 1) { clearTimeout(endTimer); endTimer = setTimeout(endRace, 45000); }   // 1등 들어오고 45초 뒤엔 끝나요
    if (fins.length >= racers().length) setTimeout(endRace, 1500);
  }
}
function racers() { return (game.order || []).filter((id) => list.some((p) => p[0] === id) || snap[id]); }

// ── 대기실 ──
function lobby() {
  page = 'lobby'; cancelAnimationFrame(raf);
  $('#ttl').textContent = '우리 반 게임';
  const url = new URL('./?r=' + room, location.href).href;
  let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) {}
  const noServer = !window.GAME_SERVER && !demo;
  view.innerHTML = `<div class="bwrap lobby">
    <div class="panel qrbox">
      <h2>폰 카메라로 QR을 찍어요</h2>
      <div class="qr">${qr}</div>
      <div class="code">방 코드 ${room}</div>
    </div>
    <div class="panel">
      <div class="gcard">
        <div class="ic"><img src="icon-192.png" alt="" width="84" height="84"></div>
        <div style="flex:1">
          <h3>3D 레이싱</h3>
          <div class="mut">내 폰에서 내 차를 몰아요. 칠판엔 지도와 순위가 나와요.</div>
          <div class="seg" id="laps">${[2, 3, 5].map((n) => `<button data-n="${n}" class="${n === laps ? 'on' : ''}">${n}바퀴</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="start">시작</button>
      </div>
      <div class="cnt">들어온 친구 <b id="cnt">0</b>명</div>
      <div class="chips who" id="who"></div>
      ${noServer ? '<div class="warn">게임 서버가 아직 연결되지 않았어요. 연결되면 바로 쓸 수 있어요.</div>' : ''}
    </div>
  </div>`;
  $('#laps').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; laps = +b.dataset.n; localStorage.setItem('cg_laps', laps); [...$('#laps').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#start').onclick = startRace;
  lobbyWho();
  if (game.ph !== 'lobby') setG({ g: 'race3d', ph: 'lobby', round: game.round }, true);
}
function lobbyWho() {
  const w = $('#who'); if (!w) return;
  $('#cnt').textContent = list.length;
  w.innerHTML = list.map(([id, n, c]) => `<span class="chip" data-id="${esc(id)}" title="눌러서 내보내기">${carSvg(c, 26)}${esc(n)}</span>`).join('') || '<span class="mut">아직 아무도 없어요.</span>';
  w.onclick = (e) => { const c = e.target.closest('.chip'); if (!c) return; if (confirm(c.textContent.trim() + ' 친구를 내보낼까요?')) send({ t: 'kick', id: c.dataset.id }); };
}

// ── 경기 ──
function startRace() {
  if (!list.length && !demo) { alert('아직 들어온 친구가 없어요. QR을 찍고 들어오면 시작해요.'); return; }
  fins = []; fps = {}; snap = {};
  const order = list.map((p) => p[0]).sort(() => Math.random() - 0.5);
  setG({ g: 'race3d', ph: 'count', round: (game.round || 0) + 1, laps, order }, true);
  beep(520, 0.12);
  raceView();
  raceT0 = performance.now() + 3000;
  setTimeout(() => { if (game.ph === 'count') setG({ ...game, ph: 'race' }); }, 3000);
}

function raceView() {
  page = 'race';
  $('#ttl').textContent = '3D 레이싱 · ' + laps + '바퀴';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div></div>
    <div class="panel rank"><h3>순위</h3><div id="rk" style="display:flex;flex-direction:column;gap:6px"></div>
      <div class="btns"><button class="bt" id="stop">경기 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 경기를 끝낼까요?')) endRace(); };
  const cv = $('#map'), g = cv.getContext('2d'), T = track();
  const [x0, x1, z0, z1] = T.box;
  let rkT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, pad = 40 * dpr;
    const sc = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (z1 - z0));
    const ox = (W - (x1 - x0) * sc) / 2, oz = (H - (z1 - z0) * sc) / 2;
    const X = (x) => ox + (x - x0) * sc, Z = (z) => oz + (z - z0) * sc;
    const css = getComputedStyle(document.documentElement);
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = css.getPropertyValue('--line'); g.lineWidth = 16 * sc * 2.2;
    const path = () => { g.beginPath(); for (let i = 0; i <= N; i += 4) { const k = i % N; i ? g.lineTo(X(T.x[k]), Z(T.z[k])) : g.moveTo(X(T.x[k]), Z(T.z[k])); } };
    path(); g.stroke();
    g.strokeStyle = css.getPropertyValue('--mut'); g.globalAlpha = 0.5; g.lineWidth = 2 * dpr; g.setLineDash([8 * dpr, 10 * dpr]); path(); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    // 출발선
    g.strokeStyle = '#fff'; g.lineWidth = 5 * dpr; g.beginPath(); g.moveTo(X(T.x[0] - T.tz[0] * 10), Z(T.z[0] + T.tx[0] * 10)); g.lineTo(X(T.x[0] + T.tz[0] * 10), Z(T.z[0] - T.tx[0] * 10)); g.stroke();
    // 차들
    const rows = standings();
    g.font = `700 ${13 * dpr}px "Noto Sans KR",sans-serif`; g.textAlign = 'center';
    for (const r of rows.slice().reverse()) {
      if (r.x == null) continue;
      const px = X(r.x), pz = Z(r.z);
      g.fillStyle = carColor(r.c); g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr;
      g.beginPath(); g.arc(px, pz, (r.place <= 3 ? 10 : 8) * dpr, 0, 7); g.fill(); g.stroke();
      g.fillStyle = css.getPropertyValue('--tx'); g.fillText(r.n, px, pz - 14 * dpr);
    }
    const left = raceT0 - now;
    $('#tm').textContent = left > 0 ? Math.min(3, Math.ceil(left / 1000)) : fmtTime(now - raceT0);
    if (now - rkT > 250) { rkT = now; rankList(rows); }
  };
  raf = requestAnimationFrame(draw);
}
function standings() {
  const rows = [];
  const ids = new Set([...(game.order || []), ...Object.keys(snap)]);
  for (const id of ids) {
    if (id === '_b') continue;
    const s = snap[id], p = list.find((x) => x[0] === id);
    if (!s && !p) continue;
    const d = (s && s[2]) || {};
    const f = fins.findIndex((x) => x[0] === id);
    rows.push({ id, n: s ? s[0] : p[1], c: s ? s[1] : p[2], x: d.x, z: d.z, lap: d.l || 0, prog: (d.l || 0) * N + (d.i || 0), fin: f >= 0 ? fins[f][3] : 0, fo: f >= 0 ? f : 999 });
  }
  rows.sort((a, b) => (a.fo - b.fo) || (b.prog - a.prog));
  rows.forEach((r, i) => (r.place = i + 1));
  return rows;
}
function rankList(rows) {
  const el = $('#rk'); if (!el) return;
  el.innerHTML = rows.map((r) => `<div class="row ${r.fin ? 'fin' : ''}"><span class="pl">${r.place}</span>${carSvg(r.c, 26)}<span class="nm">${esc(r.n)}</span><span class="lp">${r.fin ? fmtTime(r.fin) : Math.max(1, Math.min(laps, r.lap)) + '/' + laps + '바퀴'}</span></div>`).join('');
}

function endRace() {
  if (page !== 'race') return;
  clearTimeout(endTimer); cancelAnimationFrame(raf);
  const rows = standings();
  const res = rows.map((r) => [r.id, r.n, r.c, r.fin || 0]);
  setG({ ...game, ph: 'end', res });
  beep(1200, 0.3, 'triangle');
  results(rows);
}
function results(rows) {
  page = 'res';
  $('#ttl').textContent = '경기 결과';
  const pod = [1, 0, 2].map((i) => rows[i] ? `<div class="pod" style="animation-delay:${[0.3, 0, 0.6][i]}s">${carSvg(rows[i].c, 56)}<span>${esc(rows[i].n)}</span><span class="mut" style="font-size:14px">${rows[i].fin ? fmtTime(rows[i].fin) : ''}</span><div class="blk" style="height:${[160, 120, 90][i]}px">${i + 1}</div></div>` : '').join('');
  const slow = Object.entries(fps).filter(([, f]) => f < 30).map(([id, f]) => { const r = rows.find((x) => x.id === id); return r ? `${esc(r.n)}(${f})` : ''; }).filter(Boolean);
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="podium">${pod}</div>
    <div class="reslist">${rows.map((r) => `<div class="row ${r.fin ? 'fin' : ''}"><span class="pl">${r.place}</span>${carSvg(r.c, 26)}<span class="nm">${esc(r.n)}</span><span class="lp">${r.fin ? fmtTime(r.fin) : '못 들어옴'}</span></div>`).join('')}</div>
    <div class="btns"><button class="bt main big" id="again">한 번 더</button><button class="bt big" id="home">처음으로</button></div>
    ${slow.length ? `<div class="warn">화면이 느렸던 폰 (1초에 그린 장면 수): ${slow.join(', ')}</div>` : ''}
  </div></div>`;
  $('#again').onclick = () => { lobby(); startRace(); };
  $('#home').onclick = lobby;
}

// ── 시험용: 가짜 친구 8명 (?demo) ──
function startDemo() {
  const T = track(), names = ['하늘', '바다', '솔이', '도윤', '서아', '지호', '민준', '수아'];
  list = names.map((n, i) => ['d' + i, n, i]);
  const st = list.map(([id], i) => ({ id, i: N - 6 - Math.floor(i / 2) * 5, lap: 0, sp: 0.8 + Math.random() * 0.25, off: (i % 2 ? -1 : 1) * 3, fin: 0 }));
  setInterval(() => {
    if (game.ph === 'race') {
      for (const s of st) {
        if (s.fin) continue;
        const ni = s.i + Math.round(s.sp * 4 + Math.random() * 2);
        if (ni >= N) { s.lap++; }
        s.i = ni % N;
        if (s.lap > laps) { s.fin = Math.round(performance.now() - raceT0); onEv({ id: s.id, n: list.find((l) => l[0] === s.id)[1], c: list.find((l) => l[0] === s.id)[2], d: { fin: s.fin } }); }
      }
    }
    const p = {};
    for (const s of st) { const [id, n, c] = list.find((l) => l[0] === s.id); const k = ((s.i % N) + N) % N; p[id] = [n, c, { x: T.x[k] - T.tz[k] * s.off, z: T.z[k] + T.tx[k] * s.off, i: k, l: s.lap, f: s.fin, q: 30 + (id === 'd3' ? -8 : 25) }]; }
    onMsg({ t: 'snap', p });
  }, 100);
  setTimeout(() => page === 'lobby' && lobbyWho(), 50);
  netDot('ok');
}

$('#exit').onclick = () => { if (page === 'race') { if (confirm('경기를 끝내고 나갈까요?')) { endRace(); lobby(); } } else if (page === 'res') lobby(); else history.length > 1 ? history.back() : window.close(); };
$('#fs').onclick = () => { const d = document; if (!d.fullscreenElement) d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(() => {}); else d.exitFullscreen(); };
const muteB = $('#mute'); const mm = () => (muteB.textContent = localStorage.getItem('cg_mute') === '1' ? '🔇' : '🔊'); mm();
muteB.onclick = () => { localStorage.setItem('cg_mute', localStorage.getItem('cg_mute') === '1' ? '0' : '1'); mm(); };

lobby();
