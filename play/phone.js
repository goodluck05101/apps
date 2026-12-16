// 학생 폰: 들어오기 → 기다리기 → 칠판이 고른 게임을 내 폰에서
import { Net, makeId, nameId } from './net.js?v=4';
import { $, esc, carSvg, CARS, themeDots, theme, setTheme, beep, fmtTime } from './common.js';
import { TEAMS } from './games/arena.js';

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
  $('#ttl').textContent = '놀이터';
  const needRoom = !room && !solo;
  view.innerHTML = `<div class="wrap"><div class="card">
    <h2>게임에 들어가요</h2>
    <p class="mut" style="margin:0 0 14px">${solo ? '혼자 연습하기예요. 컴퓨터 차 3대와 달려요.' : '이름과 내 색을 골라요. 나갔다 와도 같은 이름을 쓰면 하던 대로 이어져요.'}</p>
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
  joined = true; guard();
  if (room && me.n) me.id = nameId(room, me.n);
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
  else if (m.t === 'to') { if (m.d && m.d.msg && G) G.message(m.d.msg); else if (m.d && G && G.onTo) G.onTo(m.d); }
}

// ── 기다리기 화면 ──
function waitView() {
  stopGame();
  $('#ttl').textContent = solo ? '혼자 연습하기' : '놀이터';
  view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center">
    <div style="animation:pop .5s">${carSvg(me.c, 84)}</div>
    <h2 style="margin-top:6px">${esc(me.n)}, 들어왔어요!</h2>
    <p class="mut" id="wmsg" style="margin:6px 0 14px">선생님이 게임을 시작하면 바로 바뀌어요.</p>
    <div class="chips" id="who"></div>
    <button class="bt main hide" id="back" style="margin-top:16px">경기로 돌아가기</button>
    <button class="bt" id="edit" style="margin-top:16px">이름·차 바꾸기</button>
  </div></div>`;
  $('#edit').onclick = () => { net && net.close(); net = null; joinView(); };
  $('#back').onclick = () => { if (game && ['race', 'count', 'fight', 'hide', 'seek', 'run', 'play', 'show'].includes(game.ph)) { gameKey = ''; setGame(game); } };
  waitInfo();
}
function waitInfo() {
  const w = $('#who'); if (!w) return;
  w.innerHTML = list.length ? list.map(([id, n, c]) => `<span class="chip">${carSvg(c, 24)}${esc(n)}</span>`).join('') : '';
  if (game && game.ph === 'end' && game.res) $('#wmsg').innerHTML = resultsHtml(game.res);
  const bk = $('#back'); if (bk) bk.classList.toggle('hide', !(game && ['race', 'count', 'fight', 'hide', 'seek', 'run', 'play', 'show'].includes(game.ph) && !solo));
}
function resultsHtml(res) {
  if (game && (game.g === 'hide3d' || game.g === 'jam' || game.g === 'soc3d' || game.g === 'paint3d' || game.g === 'boss3d' || game.g === 'duel' || game.g === 'hock3d')) return '<b style="font-size:20px;color:var(--tx)">이번 판 끝!</b><br>칠판에서 점수를 봐요.';
  if (game && game.g === 'br3d') { const w = res.win, t = (game.teams || {})[me.id]; return `<b style="font-size:20px;color:var(--tx)">${w == null || w < 0 ? '경기 끝!' : (w === t ? '우리 팀 승리!' : TEAMS[w][0] + '팀 승리!')}</b>`; }
  const mine = res.findIndex((r) => r[0] === me.id);
  const top = res.slice(0, 3).map((r, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(r[1])} ${r[3] ? fmtTime(r[3]) : ''}`).join('<br>');
  return `<b style="font-size:20px;color:var(--tx)">${mine >= 0 ? (mine + 1) + '등!' : '경기 끝!'}</b><br>${top}`;
}

// ── 하던 판 기억하기 (폰을 닫았다 와도 이어서) ──
let saveT = 0;
function saver(key, send) {
  return (d) => { send(d); const now = Date.now(); if (now - saveT > 1500) { saveT = now; try { localStorage.setItem('cg_save', JSON.stringify({ key, room, id: me.id, d, at: now })); } catch (e) {} } };
}
function saved(key) {
  try { const s = JSON.parse(localStorage.getItem('cg_save') || 'null'); if (s && s.key === key && s.room === room && s.id === me.id && Date.now() - s.at < 15 * 60000) return s.d; } catch (e) {}
  return null;
}

// ── 게임 ──
function setGame(g) {
  game = g;
  if (!joined) return;
  if (!g || !g.g || g.ph === 'lobby' || g.ph === 'off') { if (G) waitView(); else waitInfo(); return; }
  if (g.g === 'race3d') return race(g);
  if (g.g === 'br3d') return br(g);
  if (g.g === 'hide3d') return hide(g);
  if (g.g === 'jam') return jam(g);
  if (g.g === 'soc3d') return team3d(g, 'soc3d', './games/soccer3d.js?v=6', '우리 반 축구');
  if (g.g === 'hock3d') return g.ph === 'bracket' ? hockWait(g) : team3d(g, 'hock3d', './games/soccer3d.js?v=6', '하키 토너먼트');
  if (g.g === 'paint3d') return team3d(g, 'paint3d', './games/paint3d.js?v=4', '우리 반 땅따먹기');
  if (g.g === 'boss3d') return team3d(g, 'boss3d', './games/boss3d.js?v=2', '우리 반 레이드 보스전');
  if (g.g === 'duel') return duel(g);
  // 모르는 게임이면 폰에 옛 화면이 남아 있는 거라 한 번 새로 불러요
  if (!sessionStorage.getItem('cg_rl')) { sessionStorage.setItem('cg_rl', '1'); location.reload(); }
}

// 새 판이면 게임을 새로 열고, 같은 판이면 그대로 둬요
async function open(key, file, title, make) {
  if (gameKey === key) return false;
  stopGame(); gameKey = key;
  view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center"><h2>${title} 준비 중…</h2><p class="mut">잠깐만 기다려요.</p></div></div>`;
  $('#ttl').textContent = title;
  const mod = await import(file);
  if (gameKey !== key) return false;
  view.innerHTML = '';
  G = mod.create(make());
  document.body.classList.add('ingame');
  return true;
}
const base = (key) => ({ el: gameEl, me, theme: theme(), send: saver(key, (d) => net && net.state(d)), ev: (d) => net && net.send({ t: 'ev', d }), others: () => snap });

async function hide(g) {
  const key = 'hide3d:' + g.round;
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  const teams = g.teams || {}, t = teams[me.id], role = t == null ? 'watch' : t === g.hideTeam ? 'hide' : 'seek';
  await open(key, './games/hide3d.js?v=4', '우리 반 숨바꼭질', () => ({ ...base(key), role, hideTeam: g.hideTeam, seekTeam: 1 - g.hideTeam, teams, caught: (g.caught || []).includes(me.id), resume: g.ph !== 'count' ? saved(key) : null,
    slot: Math.max(0, Object.keys(teams).filter((id) => teams[id] === t).indexOf(me.id)) }));
  if (!G || !G.setPhase || G._ph === g.ph) return;
  G._ph = g.ph;
  if (g.ph === 'count') { G.setPhase('count', 3000); G.message(role === 'hide' ? '숨는 팀이에요!' : role === 'seek' ? '찾는 팀이에요!' : ''); setTimeout(() => G && G.message && G.message(''), 2500); }
  else if (g.ph === 'hide') G.setPhase('hide', g.hideSec * 1000 - Math.max(0, Date.now() - g.tHide));
  else if (g.ph === 'seek') G.setPhase('seek', g.dur * 1000 - Math.max(0, Date.now() - g.tSeek));
}

// 축구·땅따먹기: 팀 나누고 3초 세고 시작
async function team3d(g, name, file, title) {
  const key = name + ':' + g.round;
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  const teams = g.teams || {}, t = teams[me.id] != null ? teams[me.id] : -1;
  await open(key, file, title, () => ({ ...base(key), team: t, teams, nt: g.nt || 2, pair: g.pair, kind: name, resume: g.ph === 'play' ? saved(key) : null,
    slot: Math.max(0, Object.keys(teams).filter((id) => teams[id] === t).indexOf(me.id)) }));
  if (!G || !G.play || G._ph === g.ph) return;
  G._ph = g.ph;
  if (g.ph === 'count') G.countdown(3000);
  else if (g.ph === 'play') G.play(g.dur * 1000 - Math.max(0, Date.now() - (g.t0 || Date.now())));
}

// 하키 토너먼트: 경기 사이엔 대진표를 보여 줘요
function hockWait(g) {
  stopGame();
  const t = (g.teams || {})[me.id], nm = (x) => x == null ? '?' : `<b style="color:${TEAMS[x][1]}">${TEAMS[x][0]}</b>`;
  $('#ttl').textContent = '하키 토너먼트';
  view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center">
    <h2>${t == null ? '이번엔 구경해요' : '우리 팀은 ' + nm(t)}</h2>
    <p class="mut" style="margin:8px 0 12px">선생님이 경기를 시작하면 바로 바뀌어요.</p>
    ${(g.br || []).map((p, i, a) => `<p style="margin:6px 0;font-size:18px">${i === a.length - 1 ? '결승' : i + 1 + '경기'} : ${nm(p[0])} vs ${nm(p[1])}</p>`).join('')}
  </div></div>`;
}

// 1:1 짝 대결: 폰 화면 게임 (3D 아님)
async function duel(g) {
  const key = 'duel:' + g.round;
  await open(key, './games/duel.js?v=1', '1:1 짝 대결', () => base(key));
  if (G && G.update) G.update(g);
}

async function jam(g) {
  const key = 'jam:' + g.round;
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  const teams = g.teams || {}, t = teams[me.id] != null ? teams[me.id] : -1, runner = t >= 0 && (g.runners || {})[t] === me.id;
  await open(key, './games/jam.js?v=1', '대표 방해하기', () => ({ ...base(key), team: t, runner, runners: g.runners || {}, names: g.names || {}, nt: g.nt || 2, seed: g.round || 1, resume: g.ph === 'run' ? saved(key) : null }));
  if (!G || !G.countdown || G._ph === g.ph) return;
  G._ph = g.ph;
  if (g.ph === 'count') { G.countdown(3000); G.message(runner ? '내가 우리 팀 대표예요!\n장애물을 피해 끝까지 달려요' : ''); setTimeout(() => G && G.message && G.message(''), 2600); }
  else if (g.ph === 'run') G.countdown(500, g.t0 ? Math.max(0, Date.now() - g.t0) : 0);
}

async function br(g) {
  const key = 'br3d:' + g.round;
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  if (gameKey !== key) {
    stopGame();
    gameKey = key;
    view.innerHTML = '<div class="wrap"><div class="card" style="text-align:center"><h2>3D 배틀로얄 준비 중…</h2><p class="mut">잠깐만 기다려요.</p></div></div>';
    $('#ttl').textContent = '우리 반 배틀로얄';
    const mod = await import('./games/br3d.js?v=3');
    if (gameKey !== key) return;
    view.innerHTML = '';
    const teams = g.teams || {}, team = teams[me.id] != null ? teams[me.id] : -1;
    const slot = Object.keys(teams).filter((id) => teams[id] === team).indexOf(me.id);
    G = mod.create({
      el: gameEl, me, team, nTeams: g.nt || 2, slot: Math.max(0, slot), dur: g.dur || 180, seed: g.round || 1, teams, theme: theme(), dead: (g.dead || []).includes(me.id),
      resume: g.ph === 'fight' ? saved(key) : null,
      send: saver(key, (d) => net && net.state(d)), ev: (d) => net && net.send({ t: 'ev', d }), others: () => snap,
    });
    document.body.classList.add('ingame');
    if (team >= 0 && !(g.dead || []).includes(me.id)) setTimeout(() => G && G.message && G.message(TEAMS[team][0] + '팀이에요!'), 50), setTimeout(() => G && G.message && G.message(''), 2400);
  }
  if (g.ph === 'count' && G && !G._counted) { G._counted = true; G.countdown(3000); }
  else if (g.ph === 'fight' && G && !G._counted) { G._counted = true; G.countdown(1000, g.t0 ? Math.max(0, Math.min((g.dur || 180) * 1000, Date.now() - g.t0)) : 0); }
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
    const mod = await import('./games/race3d.js?v=5');
    if (gameKey !== key) return;
    view.innerHTML = '';
    G = mod.create({
      el: gameEl, me, laps: g.laps || 3, order: g.order || [], theme: theme(), solo: false,
      resume: g.ph === 'race' ? saved(key) : null,
      send: saver(key, (d) => net && net.state(d)), ev: (d) => net && net.send({ t: 'ev', d }), others: () => snap,
    });
    document.body.classList.add('ingame');
  }
  if (g.ph === 'count' && G && !G._counted) { G._counted = true; G.countdown(3000); }
  else if (g.ph === 'race' && G && !G._counted) { G._counted = true; G.countdown(1000, g.t0 ? Math.max(0, Date.now() - g.t0) : 0); }
}
function resultsText(res) {
  if (!res) return '경기 끝!';
  const i = res.findIndex((r) => r[0] === me.id);
  return i >= 0 ? `경기 끝! 나는 ${i + 1}등` : '경기 끝!';
}

function startSolo() {
  stopGame();
  import('./games/race3d.js?v=5').then((mod) => {
    view.innerHTML = '';
    $('#ttl').textContent = '혼자 연습하기';
    G = mod.create({ el: gameEl, me, laps: 2, order: [me.id, 'bot1', 'bot2', 'bot3'], theme: theme(), solo: true, ev: (d) => { if (d.fin) setTimeout(() => G && G.message('도착! ' + fmtTime(d.fin) + '\n나가기를 누르면 다시 해요.'), 1200); } });
    document.body.classList.add('ingame');
    setTimeout(() => G && G.countdown(3000), 600);
  });
}

function stopGame() { if (G) { G.destroy(); G = null; } gameKey = ''; document.body.classList.remove('ingame'); }
function showMsg(h, p) { stopGame(); view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center"><h2>${esc(h)}</h2><p class="mut">${esc(p)}</p><button class="bt main" onclick="location.reload()">다시 들어가기</button></div></div>`; }

// ── 폰의 '이전' 버튼 ──
// 들어와 있는 동안엔 이전을 눌러도 앱이 닫히지 않아요. 나갈 땐 위쪽 나가기 버튼을 써요.
let needGuard = false;
function guard() { if (!joined || solo) return; if (!history.state || !history.state.cg || needGuard) { history.pushState({ cg: 1 }, ''); needGuard = false; } }
addEventListener('popstate', () => {
  if (!joined || solo) return;
  needGuard = true;   // 다음에 화면을 누를 때 다시 막아 둬요 (브라우저가 손댄 뒤에만 막게 해서)
  toast(G ? '게임 중이에요. 나가려면 위쪽 나가기를 눌러요.' : '나가려면 위쪽 나가기를 눌러요.');
});
addEventListener('pointerdown', () => { if (needGuard || (joined && !(history.state && history.state.cg))) guard(); }, true);
function toast(t) { let d = document.getElementById('toast'); if (!d) { d = document.createElement('div'); d.id = 'toast'; d.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 200px);transform:translateX(-50%);z-index:60;background:rgba(0,0,0,.78);color:#fff;font-size:15px;font-weight:700;padding:10px 16px;border-radius:14px;max-width:86vw;text-align:center;pointer-events:none;transition:opacity .3s'; document.body.appendChild(d); } d.textContent = t; d.style.opacity = '1'; clearTimeout(d._t); d._t = setTimeout(() => (d.style.opacity = '0'), 2200); }

$('#exit').onclick = () => {
  if (G) { stopGame(); if (solo) return joinView(); waitView(); return; }   // 게임 중이면 기다리기 화면으로
  net && net.close(); net = null; joinView();
  if (history.state && history.state.cg) history.back();   // 붙잡아 둔 칸을 정리해요
};
addEventListener('theme', () => { if (solo && G) startSolo(); });

if (me.n && (room || solo) && !Q.has('edit')) connect(); else joinView();
