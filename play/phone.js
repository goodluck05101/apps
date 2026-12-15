// 학생 폰: 들어오기 → 기다리기 → 칠판이 고른 게임을 내 폰에서
import { Net, makeId } from './net.js';
import { $, esc, carSvg, CARS, themeDots, theme, setTheme, beep, fmtTime } from './common.js';

const Q = new URLSearchParams(location.search);
const view = $('#view'), gameEl = $('#game');
// 문제가 생기면 화면 아래에 작게 보여 줘요 (고칠 때 도움이 돼요)
function oops(msg) { let b = document.getElementById('oops'); if (!b) { b = document.createElement('div'); b.id = 'oops'; b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99;background:#7f1d1d;color:#fff;font-size:12px;padding:8px 10px;border-radius:10px;white-space:pre-wrap'; document.body.appendChild(b); } b.textContent = '문제가 생겼어요: ' + msg; }
addEventListener('error', (e) => oops((e.message || '') + ' ' + (e.filename || '').split('/').pop() + ':' + (e.lineno || '')));
addEventListener('unhandledrejection', (e) => oops(String(e.reason && (e.reason.stack || e.reason.message) || e.reason).slice(0, 300)));
$('#thm').innerHTML = themeDots(); setTheme(theme());

const solo = Q.has('solo') || !window.GAME_SERVER;
let room = (Q.get('r') || localStorage.getItem('cg_room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (Q.get('r')) localStorage.setItem('cg_room', room);
const me = { id: makeId(), n: localStorage.getItem('cg_name') || '', c: +(localStorage.getItem('cg_car') || 0) };

let net = null, G = null, list = [], snap = {}, game = null, gameKey = '', joined = false;

function netDot(s) { const d = $('#net'); d.className = 'dot ' + ({ ok: 'ok', wait: 'wait', lost: 'lost' }[s] || ''); if (s === 'again') showMsg('다른 화면에서 다시 들어왔어요', '이 화면은 쉬고 있어요.'); if (s === 'kick') showMsg('선생님이 내보냈어요', '다시 들어오려면 QR을 찍어요.'); }

// ── 들어오기 화면 ──
function joinView(err = '') {
  stopGame();
  joined = false;
  $('#ttl').textContent = '우리 반 게임';
  const needRoom = !room && !solo;
  view.innerHTML = `<div class="wrap"><div class="card">
    <h2>게임에 들어가요</h2>
    <p class="mut" style="margin:0 0 14px">${solo ? '혼자 연습하기예요. 컴퓨터 차 3대와 달려요.' : '이름과 내 차 색을 골라요.'}</p>
    ${needRoom ? '<input class="inp" id="room" maxlength="8" placeholder="칠판에 보이는 방 코드" autocomplete="off" style="text-transform:uppercase;margin-bottom:10px">' : ''}
    <input class="inp" id="nm" maxlength="8" placeholder="내 이름" value="${esc(me.n)}" autocomplete="off">
    <div class="cars" id="cars">${CARS.map((c, i) => `<button data-c="${i}" class="${i === me.c ? 'on' : ''}">${carSvg(i, 38)}<span>${c[0]}</span></button>`).join('')}</div>
    <button class="bt main big" id="go" style="width:100%">들어가기</button>
    <div class="err" id="err">${esc(err)}</div>
  </div></div>`;
  $('#cars').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; me.c = +b.dataset.c; [...$('#cars').children].forEach((x) => x.classList.toggle('on', x === b)); beep(600, 0.05); };
  $('#go').onclick = go;
  $('#nm').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  function go() {
    const n = $('#nm').value.trim();
    if (needRoom) { const r = ($('#room').value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (r.length < 4) { $('#err').textContent = '방 코드를 넣어요.'; return; } room = r; localStorage.setItem('cg_room', room); }
    if (!n) { $('#err').textContent = '이름을 넣어요.'; $('#nm').focus(); return; }
    me.n = n.slice(0, 8);
    localStorage.setItem('cg_name', me.n); localStorage.setItem('cg_car', me.c);
    beep(760, 0.08);
    connect();
  }
}

function connect() {
  joined = true;
  if (solo) { waitView(); startSolo(); return; }
  net && net.close();
  net = new Net({ room, role: 'phone', id: me.id, n: me.n, c: me.c, on: onMsg, status: netDot });
  waitView();
}

function onMsg(m) {
  if (m.t === 'hi') { list = m.list || []; setGame(m.g); waitInfo(); }
  else if (m.t === 'list') { list = m.list || []; waitInfo(); }
  else if (m.t === 'snap') { snap = m.p || {}; }
  else if (m.t === 'g') setGame(m.d);
  else if (m.t === 'to') { if (m.d && m.d.msg && G) G.message(m.d.msg); }
}

// ── 기다리기 화면 ──
function waitView() {
  stopGame();
  $('#ttl').textContent = solo ? '혼자 연습하기' : '우리 반 게임';
  view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center">
    <div style="animation:pop .5s">${carSvg(me.c, 84)}</div>
    <h2 style="margin-top:6px">${esc(me.n)}, 들어왔어요!</h2>
    <p class="mut" id="wmsg" style="margin:6px 0 14px">선생님이 게임을 시작하면 바로 바뀌어요.</p>
    <div class="chips" id="who"></div>
    <button class="bt main hide" id="back" style="margin-top:16px">경기로 돌아가기</button>
    <button class="bt" id="edit" style="margin-top:16px">이름·차 바꾸기</button>
  </div></div>`;
  $('#edit').onclick = () => { net && net.close(); net = null; joinView(); };
  $('#back').onclick = () => { if (game && (game.ph === 'race' || game.ph === 'count')) { gameKey = ''; race(game); } };
  waitInfo();
}
function waitInfo() {
  const w = $('#who'); if (!w) return;
  w.innerHTML = list.length ? list.map(([id, n, c]) => `<span class="chip">${carSvg(c, 24)}${esc(n)}</span>`).join('') : '';
  if (game && game.ph === 'end' && game.res) $('#wmsg').innerHTML = resultsHtml(game.res);
  const bk = $('#back'); if (bk) bk.classList.toggle('hide', !(game && (game.ph === 'race' || game.ph === 'count') && !solo));
}
function resultsHtml(res) {
  const mine = res.findIndex((r) => r[0] === me.id);
  const top = res.slice(0, 3).map((r, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(r[1])} ${r[3] ? fmtTime(r[3]) : ''}`).join('<br>');
  return `<b style="font-size:20px;color:var(--tx)">${mine >= 0 ? (mine + 1) + '등!' : '경기 끝!'}</b><br>${top}`;
}

// ── 게임 ──
function setGame(g) {
  game = g;
  if (!joined) return;
  if (!g || !g.g || g.ph === 'lobby' || g.ph === 'off') { if (G) waitView(); else waitInfo(); return; }
  if (g.g === 'race3d') return race(g);
}

async function race(g) {
  const key = 'race3d:' + g.round;
  if (g.ph === 'end') {
    if (G) G.message(resultsText(g.res));
    return;
  }
  if (gameKey !== key) {
    stopGame();
    gameKey = key;
    view.innerHTML = '<div class="wrap"><div class="card" style="text-align:center"><h2>3D 레이싱 준비 중…</h2><p class="mut">잠깐만 기다려요.</p></div></div>';
    $('#ttl').textContent = '우리 반 3D 레이싱';
    const mod = await import('./games/race3d.js?v=3');
    if (gameKey !== key) return;
    view.innerHTML = '';
    G = mod.create({
      el: gameEl, me, laps: g.laps || 3, order: g.order || [], theme: theme(), solo: false,
      send: (d) => net && net.state(d), ev: (d) => net && net.send({ t: 'ev', d }), others: () => snap,
    });
    document.body.classList.add('ingame');
  }
  if (g.ph === 'count' && G && !G._counted) { G._counted = true; G.countdown(3000); }
  else if (g.ph === 'race' && G && !G._counted) { G._counted = true; G.countdown(1000); }
}
function resultsText(res) {
  if (!res) return '경기 끝!';
  const i = res.findIndex((r) => r[0] === me.id);
  return i >= 0 ? `경기 끝! 나는 ${i + 1}등` : '경기 끝!';
}

function startSolo() {
  stopGame();
  import('./games/race3d.js?v=3').then((mod) => {
    view.innerHTML = '';
    $('#ttl').textContent = '혼자 연습하기';
    G = mod.create({ el: gameEl, me, laps: 2, order: [me.id, 'bot1', 'bot2', 'bot3'], theme: theme(), solo: true, ev: (d) => { if (d.fin) setTimeout(() => G && G.message('도착! ' + fmtTime(d.fin) + '\n나가기를 누르면 다시 해요.'), 1200); } });
    document.body.classList.add('ingame');
    setTimeout(() => G && G.countdown(3000), 600);
  });
}

function stopGame() { if (G) { G.destroy(); G = null; } gameKey = ''; document.body.classList.remove('ingame'); }
function showMsg(h, p) { stopGame(); view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center"><h2>${esc(h)}</h2><p class="mut">${esc(p)}</p><button class="bt main" onclick="location.reload()">다시 들어가기</button></div></div>`; }

$('#exit').onclick = () => {
  if (G) { stopGame(); if (solo) return joinView(); waitView(); return; }   // 게임 중이면 기다리기 화면으로
  net && net.close(); net = null; joinView();
};
addEventListener('theme', () => { if (solo && G) startSolo(); });

if (me.n && (room || solo) && !Q.has('edit')) connect(); else joinView();
