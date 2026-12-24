// 학생 폰: 들어오기 → 기다리기 → 칠판이 고른 게임을 내 폰에서
import { Net, makeId, nameId } from './net.js?v=4';
import { $, esc, carSvg, CARS, themeDots, theme, setTheme, beep, fmtTime, vibrate } from './common.js';
const theme3 = () => (theme() === 'dash' ? 'minimal' : theme());   // 3D 장면은 대시보드 모양일 때 밝은 하늘로
import { TEAMS } from './games/arena.js';
import { DECK, ROLES, GOAL, cardHtml, roleHtml, twCss, twFx } from './games/town.js?v=5';

const Q = new URLSearchParams(location.search);
const view = $('#view'), gameEl = $('#game');
// 문제가 생기면 화면 아래에 작게 보여 줘요 (고칠 때 도움이 돼요)
function oops(msg) { let b = document.getElementById('oops'); if (!b) { b = document.createElement('div'); b.id = 'oops'; b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99;background:#7f1d1d;color:#fff;font-size:12px;padding:8px 10px;border-radius:10px;white-space:pre-wrap'; document.body.appendChild(b); } b.textContent = '문제가 생겼어요: ' + msg; }
addEventListener('error', (e) => oops((e.message || '') + ' ' + (e.filename || '').split('/').pop() + ':' + (e.lineno || '')));
addEventListener('unhandledrejection', (e) => oops(String(e.reason && (e.reason.stack || e.reason.message) || e.reason).slice(0, 300)));
$('#thm').innerHTML = themeDots(); setTheme(theme());

const solo = Q.has('solo') || !window.GAME_SERVER;
let room = (Q.get('r') || localStorage.getItem('cg_room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const prac = Q.has('prac');   // 봇과 혼자 연습: 반 방 코드는 그대로 둬요
if (Q.get('r') && !prac) localStorage.setItem('cg_room', room);
const me = { id: makeId(), n: localStorage.getItem('cg_name') || '', c: +(localStorage.getItem('cg_car') || 0) };

let net = null, G = null, list = [], snap = {}, game = null, gameKey = '', joined = false;
// 새 버전이 올라오면 게임 사이에 알아서 새로 고쳐요 (옛 화면 때문에 못 움직이는 일 막기)
const APPV = '101';
async function verCheck() { try { const v = (await (await fetch('ver.txt?' + Date.now(), { cache: 'no-store' })).text()).trim(); if (v && v !== APPV && (!game || ['lobby', 'end', 'bracket'].includes(game.ph))) location.reload(); } catch (e) {} }
setInterval(verCheck, 45000); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && verCheck());

function netDot(s) { const d = $('#net'); d.className = 'dot ' + ({ ok: 'ok', wait: 'wait', lost: 'lost' }[s] || ''); if (s === 'again') showMsg('다른 화면에서 다시 들어왔어요', '이 화면은 쉬고 있어요.'); if (s === 'kick') showMsg('선생님이 내보냈어요', '다시 들어오려면 QR을 찍어요.'); }

// ── 들어오기 화면 ──
function joinView(err = '') {
  stopGame();
  joined = false;
  $('#ttl').textContent = '놀이터';
  const needRoom = !room && !solo;
  view.innerHTML = `<div class="wrap"><div class="card">
    <h2>게임에 들어가요</h2>
    <p class="mut" style="margin:0 0 14px">${solo ? '혼자 연습하기예요. 컴퓨터 차 3대와 달려요.' : prac ? '봇들과 연습 경기를 해요. 내 이름을 넣고 들어가요.' : '이름과 내 색을 골라요. 나갔다 와도 같은 이름을 쓰면 하던 대로 이어져요.'}</p>
    ${needRoom ? '<input class="inp" id="room" maxlength="8" placeholder="칠판에 보이는 방 코드" autocomplete="off" style="text-transform:uppercase;margin-bottom:10px">' : ''}
    <input class="inp" id="nm" maxlength="8" placeholder="내 이름" value="${esc(me.n)}" autocomplete="off">
    <div class="cars" id="cars">${CARS.map((c, i) => `<button data-c="${i}" class="${i === me.c ? 'on' : ''}">${carSvg(i, 38)}<span>${c[0]}</span></button>`).join('')}</div>
    <button class="bt main big" id="go" style="width:100%">들어가기</button>
    <div class="err" id="err">${esc(err)}</div>
    ${solo || prac ? '' : `<p class="mut" style="margin:16px 0 6px">혼자 봇과 공놀이 연습하기</p><div id="prc" style="display:flex;gap:8px;flex-wrap:wrap">${[['soc', '축구'], ['bask', '농구'], ['volley', '배구'], ['base', '야구']].map(([k, t]) => `<button class="bt" data-k="${k}" style="flex:1">${t}</button>`).join('')}</div>`}
  </div></div>`;
  { const pr = $('#prc'); if (pr) pr.onclick = (e) => { const b = e.target.closest('button'); if (b) location.href = 'prac.html?sp=' + b.dataset.k; }; }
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
  $('#back').onclick = () => { if (game && ['race', 'count', 'fight', 'hide', 'seek', 'run', 'play', 'show', 'role', 'night', 'point', 'defend', 'day', 'vote', 'out', 'word', 'talk', 'guess'].includes(game.ph)) { gameKey = ''; setGame(game); } };
  waitInfo();
}
function waitInfo() {
  const w = $('#who'); if (!w) return;
  w.innerHTML = list.length ? list.map(([id, n, c]) => `<span class="chip">${carSvg(c, 24)}${esc(n)}</span>`).join('') : '';
  if (game && game.ph === 'end' && game.res) $('#wmsg').innerHTML = resultsHtml(game.res);
  const bk = $('#back'); if (bk) bk.classList.toggle('hide', !(game && ['race', 'count', 'fight', 'hide', 'seek', 'run', 'play', 'show', 'role', 'night', 'point', 'defend', 'day', 'vote', 'out', 'word', 'talk', 'guess'].includes(game.ph) && !solo));
}
function resultsHtml(res) {
  if (game && (game.g === 'hide3d' || game.g === 'jam' || game.g === 'soc3d' || game.g === 'paint3d')) return '<b style="font-size:20px;color:var(--tx)">이번 판 끝!</b><br>칠판에서 점수를 봐요.';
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
  if (g.g === 'soc3d') return g.ph === 'bracket' ? hockWait(g) : team3d(g, 'soc3d', './games/soccer3d.js?v=46', '우리 반 ' + ({ soc: '축구', bask: '농구', volley: '배구', base: '야구' }[g.sp] || '미식축구'));
  if (g.g === 'mafia' || g.g === 'liar') return talkGame(g);
  if (g.g === 'town') return townGame(g);
  if (g.g === 'ship') return shipGame(g);
  if (g.g === 'paint3d') return team3d(g, 'paint3d', './games/paint3d.js?v=18', '우리 반 땅따먹기');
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
const base = (key) => ({ el: gameEl, me, theme: theme3(), send: saver(key, (d) => net && net.state(d)), ev: (d) => net && net.send({ t: 'ev', d }), others: () => snap });

async function hide(g) {
  const key = 'hide3d:' + g.round;
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  const teams = g.teams || {}, t = teams[me.id], role = t == null ? 'watch' : t === g.hideTeam ? 'hide' : 'seek';
  await open(key, './games/hide3d.js?v=18', '우리 반 숨바꼭질', () => ({ ...base(key), role, hideTeam: g.hideTeam, seekTeam: 1 - g.hideTeam, teams, caught: (g.caught || []).includes(me.id), resume: g.ph !== 'count' ? saved(key) : null,
    slot: Math.max(0, Object.keys(teams).filter((id) => teams[id] === t).indexOf(me.id)) }));
  if (!G || !G.setPhase || G._ph === g.ph) return;
  G._ph = g.ph;
  if (g.ph === 'count') { G.setPhase('count', 3000); G.message(role === 'hide' ? '숨는 팀이에요!' : role === 'seek' ? '찾는 팀이에요!' : ''); setTimeout(() => G && G.message && G.message(''), 2500); }
  else if (g.ph === 'hide') G.setPhase('hide', g.hideSec * 1000 - Math.max(0, Date.now() - g.tHide));
  else if (g.ph === 'seek') G.setPhase('seek', g.dur * 1000 - Math.max(0, Date.now() - g.tSeek));
}

// 축구·땅따먹기: 팀 나누고 3초 세고 시작
async function team3d(g, name, file, title) {
  const teams = g.teams || {}, t = teams[me.id] != null ? teams[me.id] : -1, key = name + ':' + g.round + (t < 0 ? ':w' : '');
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  await open(key, file, title, () => ({ ...base(key), team: t, teams, nt: g.nt || 2, pair: g.pair, kind: name, lv: g.lv, sp: g.sp, ko: g.ko, bench: (g.bench || []).includes(me.id), resume: g.ph === 'play' ? saved(key) : null,
    slot: Math.max(0, Object.keys(teams).filter((id) => teams[id] === t).indexOf(me.id)) }));
  if (G && G.setTeams && g.teams) G.setTeams(g.teams);
  if (!G || !G.play || G._ph === g.ph) return;
  G._ph = g.ph;
  if (g.ph === 'count') G.countdown(3000);
  else if (g.ph === 'play') G.play(g.dur * 1000 - Math.max(0, Date.now() - (g.t0 || Date.now())));
}

// 축구 토너먼트: 경기 사이엔 대진표를 보여 줘요
function hockWait(g) {
  stopGame();
  const t = (g.teams || {})[me.id], nm = (x) => x == null ? '?' : `<b style="color:${TEAMS[x][1]}">${TEAMS[x][0]}</b>`;
  $('#ttl').textContent = '미식축구 토너먼트';
  view.innerHTML = `<div class="wrap"><div class="card" style="text-align:center">
    <h2>${t == null ? '이번엔 구경해요' : '우리 팀은 ' + nm(t)}</h2>
    <p class="mut" style="margin:8px 0 12px">선생님이 경기를 시작하면 바로 바뀌어요.</p>
    ${(g.br || []).map((p, i, a) => `<p style="margin:6px 0;font-size:18px">${i === a.length - 1 ? '결승' : i + 1 + '경기'} : ${nm(p[0])} vs ${nm(p[1])}</p>`).join('')}
  </div></div>`;
}

async function jam(g) {
  const key = 'jam:' + g.round;
  if (g.ph === 'end') { if (G && G.end) G.end(g.res); else waitInfo(); return; }
  const teams = g.teams || {}, t = teams[me.id] != null ? teams[me.id] : -1, runner = t >= 0 && (g.runners || {})[t] === me.id;
  await open(key, './games/jam.js?v=3', '대표 방해하기', () => ({ ...base(key), team: t, runner, runners: g.runners || {}, names: g.names || {}, nt: g.nt || 2, seed: g.round || 1, resume: g.ph === 'run' ? saved(key) : null }));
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
    const mod = await import('./games/br3d.js?v=16');
    if (gameKey !== key) return;
    view.innerHTML = '';
    const teams = g.teams || {}, team = teams[me.id] != null ? teams[me.id] : -1;
    const slot = Object.keys(teams).filter((id) => teams[id] === team).indexOf(me.id);
    G = mod.create({
      el: gameEl, me, team, nTeams: g.nt || 2, slot: Math.max(0, slot), dur: g.dur || 180, seed: g.round || 1, teams, heal: g.heal || [], theme: theme3(), dead: (g.dead || []).includes(me.id),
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
    const mod = await import('./games/race3d.js?v=19');
    if (gameKey !== key) return;
    view.innerHTML = '';
    G = mod.create({
      el: gameEl, me: g.tc && g.tc[me.id] != null ? { ...me, c: g.tc[me.id] } : me, teamC: g.tc || null, course: g.course || 0, laps: g.laps || 3, order: g.order || [], theme: theme3(), solo: false,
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
  import('./games/race3d.js?v=19').then((mod) => {
    view.innerHTML = '';
    $('#ttl').textContent = '혼자 연습하기';
    G = mod.create({ el: gameEl, me, laps: 2, order: [me.id, 'bot1', 'bot2', 'bot3'], theme: theme3(), solo: true, ev: (d) => { if (d.fin) setTimeout(() => G && G.message('도착! ' + fmtTime(d.fin) + '\n나가기를 누르면 다시 해요.'), 1200); } });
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
  if (prac) { top.location.href = './'; return; }   // 연습은 나가면 첫 화면으로
  if (G) { stopGame(); if (solo) return joinView(); waitView(); return; }   // 게임 중이면 기다리기 화면으로
  net && net.close(); net = null; joinView();
  if (history.state && history.state.cg) history.back();   // 붙잡아 둔 칸을 정리해요
};
addEventListener('theme', () => { if (solo && G) startSolo(); });

if (me.n && (room || solo) && !Q.has('edit')) connect(); else joinView();

// ── 말로 하는 게임: 마피아·라이어. 폰엔 내 비밀과 투표만 나와요 ──
const MF_ROLE = { m: ['마피아', '#ef4444', '밤마다 동료와 함께 잡을 친구를 골라요. 들키지 않게 시민인 척해요.'], p: ['경찰', '#3b82f6', '밤마다 한 명을 골라 마피아인지 알아봐요.'], d: ['의사', '#22c55e', '밤마다 한 명을 골라 지켜요. 나를 골라도 돼요.'], c: ['시민', '#eab308', '낮에 이야기를 잘 듣고 마피아를 찾아 투표해요.'] };
let TK = null;   // { key, sec: 내 비밀, pick: {단계: 고른 친구}, show }
function talkGame(g) {
  const key = g.g + ':' + g.round;
  if (!TK || TK.key !== key) {
    stopGame(); gameKey = key; TK = { key, sec: null, pick: {}, show: false, notes: [] };
    G = { destroy() { if (TK) clearInterval(TK.iv); TK = null; }, message() {}, onTo(d) { if (!TK) return; if (d.role || d.w || d.liar) TK.sec = d; if (d.chk) TK.notes.push(`${d.chk[0]}은(는) ${d.chk[1] ? '마피아예요!' : '마피아가 아니에요.'}`); if (d.mk) TK.notes.push(`${d.mk[0]}이(가) ${d.mk[1]}을(를) 골랐어요.`); if (d.role || d.w || d.liar) vibrate(40); talkDraw(game); } };
    $('#ttl').textContent = g.g === 'mafia' ? '마피아' : '라이어 게임';
  }
  if (!TK.sec) net && net.send({ t: 'ev', d: { need: 1 } });
  talkDraw(g);
}
function talkDraw(g) {
  if (!TK || !g) return;
  const S = TK.sec, nm = (id) => esc((g.names || {})[id] || '친구'), stepKey = g.ph + (g.day || '');
  const secret = () => {
    if (!S) return '<p class="mut">내 비밀을 받는 중이에요…</p>';
    const once = g.g === 'mafia', seen = once && sessionStorage.getItem('tk1:' + room + TK.key);
    if (!TK.show) return seen ? '<p class="mut">역할은 처음 한 번만 볼 수 있어요.</p>' : `<button class="bt big tksee" id="tks">눌러서 몰래 보기${once ? ' (한 번만, 4초)' : ''}</button>`;
    let h;
    if (g.g === 'mafia') { const r = MF_ROLE[S.role]; h = `<div class="tkrole" style="--c:${r[1]}"><b>${r[0]}</b><span>${r[2]}</span>${S.mates && S.mates.length ? `<span>같은 편: ${S.mates.map(esc).join(', ')}</span>` : ''}</div>`; }
    else h = S.liar ? `<div class="tkrole" style="--c:#ef4444"><b>라이어</b><span>주제는 ${esc(S.topic)}. 제시어를 아는 척해요.</span></div>` : `<div class="tkrole" style="--c:#22d3ee"><b>${esc(S.w)}</b><span>주제: ${esc(S.topic)}</span></div>`;
    return h + (once ? '<p class="mut">곧 사라져요. 다시 볼 수 없어요.</p>' : '<button class="bt" id="tks">가리기</button>');
  };
  const pickList = (ids, label) => {
    const done = TK.pick[stepKey];
    if (done) return `<p class="tkok">${esc(label.done)}: <b>${nm(done)}</b></p>`;
    return `<p class="tkq">${label.q}</p><div class="tkpick">${ids.map((id) => `<button data-id="${esc(id)}">${nm(id)}</button>`).join('')}</div>`;
  };
  const alive = g.alive || [], amIn = g.g === 'mafia' ? alive.includes(me.id) : (g.order || []).includes(me.id);
  let body = '';
  if (g.g === 'mafia') {
    const r = S && S.role;
    if (g.ph === 'end') { const w = g.res && g.res.win; body = `<h2>${w === 'm' ? '마피아 승리!' : '시민 승리!'}</h2><p class="mut">칠판에서 모두의 역할을 봐요.</p>`; }
    else if (!amIn && g.ph !== 'role') body = '<h2>탈락했어요</h2><p class="mut">조용히 구경해요. 역할은 말하지 않아요.</p>';
    else if (g.ph === 'role') body = `<h2>내 역할을 몰래 봐요</h2><p class="mut">마피아 ${g.nm || 1}명이 숨어 있어요. 아무에게도 보여 주지 않아요.</p>`;
    else if (g.ph === 'night') {
      const q = { m: '잡을 친구를 골라요', p: '조사할 친구를 골라요', d: '지킬 친구를 골라요', c: '마피아 같은 친구를 골라요' }[r || 'c'];
      const ids = alive.filter((id) => (r === 'm' || r === 'p' ? id !== me.id : true));
      body = `<h2>밤이에요</h2>${pickList(ids, { q, done: '골랐어요' })}`;
    } else if (g.ph === 'point') body = `<h2>지목 시간</h2><p class="tkq">${g.news && g.news.dead ? esc(g.news.dead) + '이(가) 밤에 잡혔어요.' : g.news && g.news.saved ? '의사가 친구를 살렸어요.' : '밤에 아무도 잡히지 않았어요.'}</p>${pickList(alive.filter((id) => id !== me.id), { q: '가장 의심 가는 친구를 골라요', done: '지목했어요' })}`;
    else if (g.ph === 'defend') { const qs = g.dq || []; body = g.cur === me.id ? '<h2 class="tkme">지금 내 변명 차례!</h2><p class="mut">왜 내가 마피아가 아닌지 말해요.</p>' : `<h2>${nm(g.cur)} 변명 중</h2><p class="mut">잘 듣고 누가 마피아일지 생각해요.</p>`; body += `<p class="tkprog"><b>남은 시간</b><span id="tkt2"></span></p>${qs.length ? `<p class="mut">변명하는 친구: ${qs.map(esc).join(', ')}</p>` : ''}`; }
    else if (g.ph === 'day') body = `<h2>낮이에요</h2><p class="tkq">${g.news && g.news.dead ? esc(g.news.dead) + '이(가) 밤에 잡혔어요.' : g.news && g.news.saved ? '의사가 친구를 살렸어요.' : '밤에 아무도 잡히지 않았어요.'}</p><p class="mut">말로 이야기해요.</p>`;
    else if (g.ph === 'turns') body = (g.cur === me.id ? `<h2 class="tkme">지금 내 차례!</h2><p class="tkq">"나는 ○○를 의심해, 왜냐하면…" 하고 10초 동안 말해요.</p><button class="bt main big" id="tkdone" data-i="1">다 말했어요</button>` : `<h2>${nm(g.cur)} 말하는 중</h2><p class="mut">잘 듣고 누가 마피아일지 생각해요.</p>`) + '<p class="tkprog"><b>남은 시간</b><span id="tkt2"></span></p>' + (g.nxt ? `<p class="tkq">${g.nxt === me.id ? '<b>다음은 내 차례예요! 준비해요</b>' : '다음은 ' + nm(g.nxt)}</p>` : '<p class="mut">마지막 차례예요.</p>');
    else if (g.ph === 'last') body = (g.cur === me.id ? '<h2 class="tkme">마지막 변론!</h2><p class="mut">표를 가장 많이 받았어요. 20초 동안 내가 왜 마피아가 아닌지 말해요.</p>' : `<h2>${nm(g.cur)} 마지막 변론</h2><p class="mut">잘 듣고 다시 투표해요.</p>`) + '<p class="tkprog"><b>남은 시간</b><span id="tkt2"></span></p>';
    else if (g.ph === 'vote' || g.ph === 'vote2') body = `<h2>${g.ph === 'vote2' ? '다시 투표해요' : '투표해요'}</h2>${pickList(alive.filter((id) => id !== me.id), { q: '마피아 같은 친구를 골라요', done: '투표했어요' })}`;
    else if (g.ph === 'out') body = `<h2>투표 결과</h2><p class="tkq">${g.out && g.out.n ? esc(g.out.n) + ' 탈락. ' + (g.out.m ? '마피아였어요!' : '마피아가 아니었어요.') : '아무도 나가지 않아요.'}</p>`;
  } else {
    const order = g.order || [];
    if (g.ph === 'word') body = '<h2>제시어를 몰래 봐요</h2><p class="mut">칠판 순서대로 한 마디씩 말해요.</p>';
    else if (g.ph === 'talk') { const cur = order[g.idx], nx = order[g.idx + 1], tm = '<p class="tkprog"><b>남은 시간</b><span id="tkt2"></span></p>'; body = (cur === me.id ? `<h2 class="tkme">지금 내 차례!</h2><p class="mut">제시어를 한 마디로 말해요.</p><button class="bt main big" id="tkdone" data-i="${g.idx}">다 말했어요</button>` : `<h2>${nm(cur)} 차례</h2><p class="mut">잘 듣고 라이어를 찾아요.</p>`) + tm + (nx ? `<p class="tkq">${nx === me.id ? '<b>다음은 내 차례예요! 준비해요</b>' : '다음은 ' + nm(nx)}</p>` : '<p class="mut">마지막 차례예요. 다음은 투표.</p>'); }
    else if (g.ph === 'vote') body = amIn ? `<h2>투표해요</h2>${pickList(order.filter((id) => id !== me.id), { q: '라이어 같은 친구를 골라요', done: '투표했어요' })}` : '<h2>투표 중이에요</h2>';
    else if (g.ph === 'guess' && S && S.liar && (g.pk || []).includes(me.id)) body = TK.gw ? `<h2>골랐어요</h2><p class="tkq">${esc(TK.gw)}</p><p class="mut">칠판에서 결과를 봐요.</p>` : `<h2 class="tkme">라이어로 뽑혔어요!</h2><p class="tkq">제시어가 뭘까요? 하나를 골라요</p><div class="tkpick">${(g.gs || []).map((w) => `<button data-gw="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
    else if (g.ph === 'guess') body = `<h2>뽑힌 친구</h2><p class="tkq">${(g.picked || []).map(esc).join(', ')}</p><p class="mut">${S && S.liar && (g.picked || []).includes(me.n) ? '라이어로 뽑혔어요! 제시어를 말로 맞혀요.' : '라이어가 제시어를 맞히는지 들어요.'}</p>`;
    else if (g.ph === 'end') { const R = g.res || {}; body = `<h2>${R.win === 'c' ? '시민 승리!' : '라이어 승리!'}</h2><p class="tkq">제시어: <b>${esc(R.word || '')}</b></p><p class="mut">라이어: ${(R.liars || []).map(esc).join(', ')}</p>`; }
  }
  let prog = '';
  if (g.sec && TK.tk !== stepKey + (g.idx || '') + (g.cur || '') + ':' + g.sec) { TK.tk = stepKey + (g.idx || '') + (g.cur || '') + ':' + g.sec; TK.tEnd = Date.now() + g.sec * 1000; }
  if (!g.sec || g.ph === 'end') TK.tEnd = 0;
  if (g.g === 'mafia') {
    const ph = { role: '역할 보기', night: (g.day || 1) + '번째 밤', point: (g.day || 1) + '번째 낮 · 지목', defend: '변명', turns: '한 명씩 말하기', last: '마지막 변론', vote2: '다시 투표', day: (g.day || 1) + '번째 낮', vote: '투표', out: '투표 결과', end: '끝' }[g.ph] || '';
    const names = g.names || {}, all = Object.keys(names), roles = g.res && g.res.roles;
    const cnt = g.ph === 'night' || g.ph === 'vote' || g.ph === 'vote2' || g.ph === 'point' ? `<p class="mut">${g.ph === 'vote' || g.ph === 'vote2' ? '투표한' : '고른'} 친구 ${g.cnt || 0} / ${alive.length}</p>` : '';
    prog = `<div class="tkprog"><b>${ph}</b><span id="tkt2"></span></div>${cnt}<div class="tkwho">${all.map((id) => { const off = !alive.includes(id), r = roles && MF_ROLE[roles[id]]; return `<span class="${off ? 'off' : ''}"${r ? ` style="border-color:${r[1]};color:${r[1]}"` : ''}>${nm(id)}${r ? ' · ' + r[0] : ''}</span>`; }).join('')}</div>`;
  }
  const notes = g.g === 'mafia' && TK.notes.length && g.ph === 'night' ? `<div class="tknote">${TK.notes.slice(-4).map(esc).join('<br>')}</div>` : '';
  view.innerHTML = `<div class="wrap"><div class="card tkcard">${body}<div class="tksec">${secret()}${notes}</div>${prog}</div></div>`;
  clearInterval(TK.iv); const tt = $('#tkt2'); if (tt && TK.tEnd) { const f = () => { const l = Math.max(0, Math.ceil((TK.tEnd - Date.now()) / 1000)); tt.textContent = Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0'); }; f(); TK.iv = setInterval(f, 500); }
  view.querySelectorAll('[data-gw]').forEach((b) => (b.onclick = () => { if (TK.gw) return; TK.gw = b.dataset.gw; beep(760, 0.06); vibrate(20); net && net.send({ t: 'ev', d: { guess: TK.gw } }); talkDraw(game); }));
  const db = $('#tkdone'); if (db) db.onclick = () => { db.disabled = true; beep(760, 0.06); net && net.send({ t: 'ev', d: { done: +db.dataset.i } }); };
  const sb = $('#tks'); if (sb) sb.onclick = () => {
    if (g.g === 'mafia') { if (sessionStorage.getItem('tk1:' + room + TK.key)) return; sessionStorage.setItem('tk1:' + room + TK.key, 1); TK.show = true; const k = TK.key; setTimeout(() => { if (TK && TK.key === k) { TK.show = false; talkDraw(game); } }, 4000); }
    else TK.show = !TK.show;
    beep(600, 0.04); talkDraw(game);
  };
  view.querySelectorAll('.tkpick button').forEach((b) => (b.onclick = () => {
    if (TK.pick[stepKey]) return; TK.pick[stepKey] = b.dataset.id; beep(760, 0.06); vibrate(20);
    net && net.send({ t: 'ev', d: g.ph === 'vote' || g.ph === 'vote2' ? { vote: b.dataset.id } : { pick: b.dataset.id } }); talkDraw(game);
  }));
}

// ── 우리 마을 짓기: 우리 자리 카드는 이 폰에서만 봐요. 정하는 건 말로 의논하고, 누구든 눌러요 ──
let TW = null;
function townGame(g) {
  const key = 'town:' + g.round;
  if (!TW || TW.key !== key) {
    stopGame(); gameKey = key; twCss(); document.documentElement.dataset.twd = 1;
    TW = { key, sec: null, show: false, sel: null, re: [], mode: '', fresh: new Set(), last: null, pickKey: '' };
    G = { destroy() { TW = null; delete document.documentElement.dataset.twd; }, message() {}, onTo(d) {
      if (!TW || !d.tw) return; const old = TW.sec; TW.sec = d.tw;
      if (old) for (const c of d.tw.hand) if (!old.hand.includes(c)) TW.fresh.add(c);
      if (!d.tw.st || d.tw.st.ab) TW.mode = '';
      if (typeof TW.sel === 'number' && !d.tw.hand.includes(TW.sel)) TW.sel = null;   // 고른 역할('r3')은 그대로 둬요
      townDraw(game);
    } };
    $('#ttl').textContent = '우리 마을 짓기';
  }
  if (!TW.sec && g.ph !== 'rules' && (g.tm || {})[me.id]) net && net.send({ t: 'ev', d: { need: 1 } });
  townDraw(g);
}
function twSend(d) { beep(700, 0.05); vibrate(15); net && net.send({ t: 'ev', d }); }
function townDraw(g) {
  if (!TW || !g || g.g !== 'town') return;
  if (g.ph === 'rules') {
    const j = (g.join || {})[me.id], tn = (t) => t + 1 + '모둠', TC = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#14b8a6', '#ec4899'];
    view.innerHTML = `<div class="wrap"><div class="card tkcard twp"><h2>우리 마을 짓기</h2>
      <ol class="twrl2"><li>판마다 역할 카드를 몰래 하나 골라요.</li><li>칠판이 역할을 부르면 동전이나 카드를 받고 건물을 지어요.</li><li>건물 ${GOAL}개를 먼저 지으면 끝. 건물 값 합이 점수예요.</li><li>우리 카드는 폰에서만 봐요. 말은 머리를 맞대고 <b>조용히</b>!</li></ol>
      ${g.mode ? '<p class="tkq">칠판이 판을 나눠 줘요. 잠깐 기다려요.</p>' : `<p class="tkq">선생님이 칠판에서 모둠을 정해요. 잠깐 기다려요.</p>${j != null ? `<p class="mut">지금 ${esc(tn(j))}이에요.</p>` : ''}`}
    </div></div>`;
    view.querySelectorAll('[data-team]').forEach((b) => (b.onclick = () => twSend({ team: +b.dataset.team })));
    return;
  }
  const at = (g.tm || {})[me.id];
  if (!at) { view.innerHTML = '<div class="wrap"><div class="card tkcard"><h2>구경해요</h2><p class="mut">칠판을 봐요. 다음 판에 같이 해요.</p></div></div>'; return; }
  const T = g.tabs[at[0]], si = at[1], S = T.S[si], P = TW.sec && TW.sec.t === at[0] && TW.sec.s === si ? TW.sec : null;
  const myTurn = T.cur === si && T.ph !== 'end', st = P && P.st;
  const isLd = !S.ld || S.ld === me.id || !list.some((p) => p[0] === S.ld), ldTxt = `대표 <b>${esc(S.ln || '')}</b>`;
  const others = T.S.map((x, i) => [x, i]).filter(([, i]) => i !== si);
  let act = '';
  if (T.ph === 'end') act = `<h2 class="twbig">${(T.win || []).length ? esc(T.msg) : '끝!'}</h2><p class="mut">우리 점수 <b>${S.sc}</b>점 · 칠판에서 모두 봐요.</p>`;
  else if (T.ph === 'pick') {
    if (myTurn && P && P.avail) {
      const k = T.rd + ':' + P.avail.join(''), first = TW.pickKey !== k; TW.pickKey = k; if (first) TW.vote = null;
      const vs = P.votes || {};
      act = `<h2 class="twbig">우리 차례! 역할을 골라요</h2><p><span class="twsh2">쉿! 조용히 상의</span></p><p class="mut">${isLd ? '표를 보고 대표인 내가 정해요.' : `마음에 드는 역할에 표를 내요. ${ldTxt}가 정해요.`}</p>
        <div class="twrow pick" style="--w:min(40vw,150px)">${P.avail.map((r, i) => `<div class="twvw">${roleHtml(r, (first ? 'tw-in ' : '') + (TW.sel === 'r' + r ? 'sel ' : '') + (TW.vote === r ? 'myv' : ''), `style="animation-delay:${first ? i * 0.08 : 0}s"`)}${vs[r] ? `<i class="twvc">${vs[r]}</i>` : ''}</div>`).join('')}</div>
        ${isLd && TW.sel && String(TW.sel)[0] === 'r' ? `<button class="bt main big" id="twgo">${ROLES[+String(TW.sel).slice(1)][0]}(으)로 정하기</button>` : ''}`;
    } else act = `<h2>${esc(T.S[T.cur] ? T.S[T.cur].n : '')} 고르는 중</h2><p class="mut">누가 무슨 역할을 골랐을지 말로 떠봐요.</p>`;
  } else if (!myTurn) act = `<h2>${T.call >= 0 ? (T.call + 1) + '번 ' + ROLES[T.call][0] : '역할 부르는 중'}</h2><p class="mut">${esc(T.msg)}</p>`;
  else if (st && !isLd) act = `<h2 class="twbig">우리 차례! ${P.role >= 0 ? ROLES[P.role][0] : ''}</h2><p><span class="twsh2">쉿! 조용히 상의</span></p><p class="mut">${ldTxt}가 눌러요. 귓속말로 의견을 말해요.</p>`;
  else if (st) {
    const r = P.role, parts = [`<h2 class="twbig">우리 차례! ${r >= 0 ? ROLES[r][0] : ''}</h2>`];
    if (!st.got) parts.push(`<p class="tkq">먼저 하나를 받아요</p><div class="twbtns"><button class="bt main big" data-get="coin">동전 2개</button><button class="bt big" data-get="card">카드 2장 보고 1장</button></div>`);
    else if (st.draw) parts.push(`<p class="tkq">한 장을 가져요</p><div class="twrow" style="--w:min(36vw,140px)">${st.draw.map((c, i) => cardHtml(c, 'tw-in', `data-keep="${c}" style="animation-delay:${i * 0.12}s"`)).join('')}</div>`);
    if (st.got && !st.draw) {
      if (!st.ab) {
        if (r === 0 || r === 1) { const opts = [1, 2, 3, 4, 5, 6].filter((x) => (r === 0 ? x >= 1 : x >= 2 && x !== T.skip)); parts.push(`<p class="tkq">${r === 0 ? '쉬게 할 역할' : '동전을 노릴 역할'}을 골라요</p><div class="twbtns">${opts.map((x) => `<button class="bt" data-ab="${x}" style="border-color:${ROLES[x][1]}">${x + 1}번 ${ROLES[x][0]}</button>`).join('')}</div>`); }
        else if (r === 2) {
          if (TW.mode === 'swap') parts.push(`<p class="tkq">누구와 카드를 바꿀까요?</p><div class="twbtns">${others.map(([x, i]) => `<button class="bt" data-swap="${i}">${esc(x.n)} (${x.hn}장)</button>`).join('')}<button class="bt" data-mode="">취소</button></div>`);
          else if (TW.mode === 're') parts.push(`<p class="tkq">버릴 카드를 눌러요 (${TW.re.length}장)</p><div class="twbtns"><button class="bt main" id="twre" ${TW.re.length ? '' : 'disabled'}>새로 받기</button><button class="bt" data-mode="">취소</button></div>`);
          else parts.push(`<div class="twbtns"><button class="bt" data-mode="swap">다른 팀과 카드 바꾸기</button><button class="bt" data-mode="re">카드 버리고 새로 받기</button></div>`);
        } else if (r === 6) {
          const w = []; for (const [x, i] of others) if (x.city.length < GOAL) for (const c of x.city) if (DECK[c].c - 1 <= S.co) w.push(`<button class="bt" data-wreck="${i},${c}">${esc(x.n)} ${DECK[c].n} (동전 ${DECK[c].c - 1})</button>`);
          parts.push(w.length ? `<p class="tkq">부술 건물 (안 해도 돼요)</p><div class="twbtns">${w.join('')}</div>` : '<p class="mut">지금 부술 수 있는 건물이 없어요.</p>');
        }
      }
      const left = st.max - st.built;
      if (TW.mode !== 're') parts.push(left > 0 ? `<p class="tkq">지을 카드를 눌러요 (${left}개 더)</p>` : '<p class="mut">이번엔 다 지었어요.</p>');
      if (TW.sel != null && typeof TW.sel === 'number' && TW.mode !== 're') { const D = DECK[TW.sel], dup = S.city.some((x) => DECK[x].n === D.n), ok = left > 0 && S.co >= D.c && !dup; parts.push(`<button class="bt main big" id="twbuild" ${ok ? '' : 'disabled'}>${ok ? `${D.n} 짓기 (동전 ${D.c})` : dup ? '이미 있는 건물이에요' : S.co < D.c ? '동전이 모자라요' : '더 못 지어요'}</button>`); }
      parts.push('<button class="bt big" id="twend">차례 끝</button>');
    }
    act = parts.join('');
  }
  const show = TW.show || myTurn;
  const hand = P ? P.hand.map((c) => cardHtml(c, (TW.fresh.has(c) ? 'tw-in ' : '') + (TW.sel === c || TW.re.includes(c) ? 'sel ' : '') + (myTurn && st && st.got && (S.co < DECK[c].c || S.city.some((x) => DECK[x].n === DECK[c].n)) ? 'dim' : ''), `data-h="${c}"`)).join('') : '';
  const sec = !P ? '<p class="mut">카드를 받는 중이에요…</p>' : !show ? '<button class="bt big tksee" id="twsee">눌러서 우리 카드 몰래 보기</button>'
    : `<div class="twrow">${P.role >= 0 ? roleHtml(P.role, 'mine') : ''}</div><div class="twhand">${hand || '<p class="mut">카드가 없어요</p>'}</div>${myTurn ? '' : '<button class="bt" id="twsee">가리기</button>'}`;
  view.innerHTML = `<div class="wrap"><div class="card tkcard twp" style="--s:${S.col}">
    <div class="twme"><b>${esc(S.n)}</b><span class="coin">${S.co}</span><span>건물 ${S.city.length}/${GOAL}</span><span>점수 ${S.sc}</span></div>
    ${act}<div class="tksec">${sec}</div>
    <div class="twcity">${S.city.map((c) => cardHtml(c)).join('')}</div></div></div>`;
  TW.fresh.clear();
  // 효과: 동전·건물이 늘면 반짝
  const L = TW.last, me2 = view.querySelector('.twme');
  if (L && L.rd === T.rd + T.ph) { if (S.city.length > L.city) { const cs = view.querySelectorAll('.twcity .twc'); const c = cs[cs.length - 1]; if (c) { c.classList.add('tw-pop'); twFx(c, '완성!', '#fde047', 20); } vibrate([30, 30, 60]); } else if (S.city.length < L.city) { me2.classList.add('tw-shake'); twFx(me2, '쾅!', '#f87171', 20); vibrate([80, 40, 80]); }
    if (S.co > L.co) twFx(me2.querySelector('.coin'), '+' + (S.co - L.co), '#fbbf24', 10); else if (S.co < L.co && S.city.length === L.city) twFx(me2.querySelector('.coin'), '-' + (L.co - S.co), '#f87171', 6); }
  TW.last = { rd: T.rd + T.ph, city: S.city.length, co: S.co };
  const on = (sel, f) => view.querySelectorAll(sel).forEach((b) => (b.onclick = () => f(b)));
  on('#twsee', () => { TW.show = !TW.show; beep(600, 0.04); townDraw(game); });
  on('.twrow.pick .twr', (b) => { const r = +b.dataset.r; TW.vote = r; twSend({ vote: r }); if (isLd) TW.sel = 'r' + r; townDraw(game); });
  on('#twgo', () => { const r = +String(TW.sel).slice(1); TW.sel = null; twSend({ pick: r }); });
  on('[data-get]', (b) => twSend({ get: b.dataset.get }));
  on('[data-keep]', (b) => twSend({ keep: +b.dataset.keep }));
  on('[data-ab]', (b) => twSend({ ab: { r: +b.dataset.ab } }));
  on('[data-swap]', (b) => twSend({ ab: { swap: +b.dataset.swap } }));
  on('[data-wreck]', (b) => { const [i, c] = b.dataset.wreck.split(',').map(Number); twSend({ ab: { wreck: [i, c] } }); });
  on('[data-mode]', (b) => { TW.mode = b.dataset.mode; TW.re = []; TW.sel = null; townDraw(game); });
  on('#twre', () => { const re = TW.re; TW.re = []; TW.mode = ''; twSend({ ab: { re } }); });
  on('[data-h]', (b) => { if (!myTurn || !isLd || !st || !st.got || st.draw) return; const c = +b.dataset.h; if (TW.mode === 're') { TW.re = TW.re.includes(c) ? TW.re.filter((x) => x !== c) : [...TW.re, c]; } else TW.sel = TW.sel === c ? null : c; beep(800, 0.04); townDraw(game); });
  on('#twbuild', () => { const c = TW.sel; TW.sel = null; twSend({ build: c }); });
  on('#twend', () => { TW.sel = null; TW.mode = ''; twSend({ end: 1 }); });
}

// ── 우주선 협동 조종: 내 단추 3개 + 친구에게 외칠 명령 ──
let SP = null;
function shipGame(g) {
  const key = 'ship:' + g.round;
  if (!SP || SP.key !== key) {
    stopGame(); gameKey = key; SP = { key, s: null, end: 0 };
    view.innerHTML = '<div class="sp3d" id="sp3d"></div><div id="spui"></div>';
    const sp = SP;
    import('./games/ship.js?v=4').then((m) => { if (SP !== sp) return; const el = document.getElementById('sp3d'), nt = (game.pr || []).length || 2; sp.sc = m.shipScene(el, nt, Array.from({ length: nt }, (_, t) => TEAMS[t][1])); if (!sp.sc) { el.remove(); return; } const f = () => { if (SP !== sp) return; sp.raf = requestAnimationFrame(f); const g = game || {}; sp.sc.frame((g.pr || []).map((p, t) => ({ p, v: 1, fix: !!(g.fix || [])[t] }))); }; f(); }).catch(() => {});
    G = { destroy() { if (SP) { clearInterval(SP.iv); cancelAnimationFrame(SP.raf); SP.sc && SP.sc.destroy(); } SP = null; }, message() {}, onTo(d) {
      if (!SP || !d.sp) return; const o = SP.s; SP.s = d.sp; if (d.sp.c && (!o || o.c !== d.sp.c || d.sp.fb === 'ok' || d.sp.fb === 'hit')) SP.end = Date.now() + d.sp.e;
      const fb = d.sp.fb; if (fb === 'ok') { vibrate(30); beep(980, 0.06, 'triangle'); } else if (fb === 'no') { vibrate([40, 40, 40]); beep(200, 0.1); } else if (fb === 'hit' || fb === 'fix') { vibrate(200); beep(140, 0.2, 'sawtooth'); } else if (fb === 'go') { vibrate(60); beep(1100, 0.15, 'triangle'); }
      const mt = (game.teams || {})[me.id]; if (SP.sc && mt != null) { if ((d.sp.bn || 0) > (SP.bn || 0)) SP.sc.boost(mt, d.sp.bl); if (fb === 'hit' || fb === 'fix' || fb === 'no') SP.sc.hit(mt); }
      SP.bn = d.sp.bn || 0;
      if (fb) { SP.fx = fb === 'ok' || fb === 'go' ? 'f-ok' : fb === 'no' ? 'f-no' : 'f-hit'; SP.fxT = Date.now(); }
      shipDraw(game);
    } };
    SP.iv = setInterval(() => { const b = document.getElementById('spbar'); if (b && SP.s && SP.s.c) b.style.width = Math.max(0, Math.min(100, ((SP.end - Date.now()) / 8000) * 100)) + '%'; }, 100);
    $('#ttl').textContent = '우주선 협동 조종';
  }
  if (!SP.s) net && net.send({ t: 'ev', d: { need: 1 } });
  shipDraw(g);
}
function shipDraw(g) {
  if (!SP || !g) return;
  const S = SP.s, mine = (g.teams || {})[me.id];
  const tip = SP.fx && Date.now() - SP.fxT < 2500 ? { 'f-ok': '맞았어요! 빨라져요', 'f-no': '그 단추가 아니에요', 'f-hit': '운석에 맞았어요!' }[SP.fx] : '';
  const bars = (g.ph === 'play' ? `<div class="sptop"><span>남은 시간 ${Math.floor((g.sec || 0) / 60)}:${String((g.sec || 0) % 60).padStart(2, '0')}</span><b>${esc(tip)}</b></div>` : '') + (g.pr || []).map((p, t) => `<div class="spbar2 ${t === mine ? 'me' : ''}" style="--c:${TEAMS[t][1]}"><b>${t === mine ? '우리' : TEAMS[t][0]}</b><i><u style="width:${Math.round(p * 100)}%"></u></i></div>`).join('');
  let body;
  if (g.ph === 'end') { const w = g.res && g.res.win; body = `<div class="spcmd"><small>경기 끝</small><b>${w >= 0 ? TEAMS[w][0] + '팀 승리!' : '비겼어요'}</b></div>`; }
  else if (mine == null) body = '<div class="spcmd"><small>이번 판은 구경해요</small><b>다음 판부터 같이 해요</b></div>';
  else if (!S) body = '<p class="mut">단추를 받는 중이에요…</p>';
  else if (S.fix) body = `<div class="spcmd fix"><small>우주선이 멈췄어요! 모두 수리 단추를 눌러요</small><b>수리 ${S.fn}/${S.fm}</b></div><button class="spbtn big" id="spfx" ${S.fxd ? 'disabled' : ''}>${S.fxd ? '눌렀어요! 친구를 기다려요' : '수리!'}</button>`;
  else body = `<div class="spcmd"><small>${g.ph !== 'play' ? '곧 출발해요' : S.w ? esc(S.w) + '에게 크게 외쳐요' : '친구에게 크게 외쳐요'}</small><b>${S.c ? '「' + esc(S.c) + '」 눌러!' : '준비!'}</b><i><u id="spbar"></u></i></div>
    <div class="sphp"><span>우주선 체력</span><i><u style="width:${S.hp}%;background:${S.hp > 40 ? '#22c55e' : '#ef4444'}"></u></i></div>
    <div class="spgap"></div><div class="mut" style="text-align:center;font-size:14px">아래는 내 단추예요. 친구가 외치면 눌러요</div>
    <div class="spbtns">${S.b.map((b) => `<button class="spbtn" data-b="${esc(b)}">${esc(b)}</button>`).join('')}</div>`;
  const ui = document.getElementById('spui'); if (!ui) return;
  ui.innerHTML = `<div class="wrap spwrap ${SP.fx && Date.now() - SP.fxT < 400 ? SP.fx : ''}" style="--c:${mine != null ? TEAMS[mine][1] : 'var(--ac)'}"><div class="spteams">${bars}</div>${body}</div>`;
  ui.querySelectorAll('.spbtn[data-b]').forEach((el) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 150); net && net.send({ t: 'ev', d: { b: el.dataset.b } }); }));
  const fx = document.getElementById('spfx'); if (fx) fx.onclick = () => net && net.send({ t: 'ev', d: { fx: 1 } });
  const b = document.getElementById('spbar'); if (b) b.style.width = Math.max(0, Math.min(100, ((SP.end - Date.now()) / 8000) * 100)) + '%';
}
