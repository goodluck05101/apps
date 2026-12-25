// 칠판: QR로 반 친구들 모으기 → 게임 시작 → 순위·지도 → 결과
import { Net } from './net.js?v=4';
import { $, esc, carSvg, carColor, themeDots, theme, setTheme, beep, fmtTime } from './common.js';
import { track, N, setCourse, COURSES } from './games/track.js?v=4';
import { R as AR, HP, RANGE, DMG, GUNS, obstacles, zone, TEAMS, teamName, teamColor } from './games/arena.js?v=4';
import { LEN as JLEN, course } from './games/jam.js?v=3';
import { DECK, ROLES, GOAL, cardHtml, roleHtml, backHtml, twCss, twFx as twFx2 } from './games/town.js?v=5';
import { SHIP_BTN, shipScene } from './games/ship.js?v=4';
import { FX, FZ, GW, BR, REACH, BAR, KICK, PS, PG, BOMB_CD, cellOf, bombCells, homePos } from './games/fields.js?v=6';

const Q = new URLSearchParams(location.search);
const view = $('#view');
$('#thm').innerHTML = themeDots(); setTheme(theme());
const demo = Q.has('demo'), prac = Q.get('prac');   // prac: 폰에서 봇과 혼자 연습할 때 숨은 칠판

// 반 방 코드 — 이 칠판에서 한 번 정하면 계속 같아요 (QR도 그대로)
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
let room = (Q.get('r') || sessionStorage.getItem('cg_board_room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (room.length < 4) room = newCode();
sessionStorage.setItem('cg_board_room', room);   // 칠판을 끄고 다시 열면 새 방
const bid = 'b' + Math.random().toString(36).slice(2, 8);

const APPV = '116';   // 새 버전이 올라오면 처음 화면에서 알아서 새로 고쳐요 (방은 그대로)
setInterval(async () => { try { const v = (await (await fetch('ver.txt?' + Date.now(), { cache: 'no-store' })).text()).trim(); if (v && v !== APPV && (page === 'lobby' || page === 'res')) location.reload(); } catch (e) {} }, 60000);
let list = [], snap = {}, fins = [], fps = {}, game = { g: 'race3d', ph: 'lobby', round: 0 }, laps = +(localStorage.getItem('cg_laps') || 3);
let nTeams = +(localStorage.getItem('cg_nt') || 2), brMin = +(localStorage.getItem('cg_brmin') || 3), hsSec = +(localStorage.getItem('cg_hssec3') || 60), jNt = +(localStorage.getItem('cg_jnt') || 2);
let scTour = +(localStorage.getItem('cg_sctour') || 1), scMin = +(localStorage.getItem('cg_scmin2') || 2), pNt = +(localStorage.getItem('cg_pnt') || 2), pMin = +(localStorage.getItem('cg_pmin') || 2), scLv = 1;
const SC_LV = [[2, 600], [1, 700], [0.3, 1400]];   // 뺏기 쉬움·보통·어려움: 닿는 거리 더하기, 잡은 뒤 보호(ms)
const HIDE_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#0f2a2a"/><circle cx="62" cy="18" r="9" fill="#fde68a"/><path d="M10 70 Q24 40 38 70Z" fill="#1fd1a5"/><path d="M30 70 Q46 30 62 70Z" fill="#16a37f"/><circle cx="44" cy="58" r="6" fill="#3b82f6"/><circle cx="42" cy="57" r="1.4" fill="#fff"/><circle cx="46.5" cy="57" r="1.4" fill="#fff"/><rect x="0" y="70" width="84" height="14" fill="#123b33"/><path d="M66 40l10-6v14z" fill="#fff3b0" opacity=".7"/><circle cx="66" cy="46" r="6" fill="#ef4444"/></svg>`;
const JAM_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#24123d"/><path d="M30 84 L40 20 h4 L54 84Z" fill="#3a2a5e"/><path d="M10 84 L38 20 h8 L74 84Z" fill="none" stroke="#22d3ee" stroke-width="2"/><rect x="36" y="38" width="12" height="6" fill="#facc15"/><rect x="50" y="50" width="8" height="14" fill="#ef4444"/><circle cx="38" cy="62" r="5" fill="#3b82f6"/><rect x="33" y="66" width="10" height="12" rx="5" fill="#3b82f6"/><path d="M62 20l8 8M70 20l-8 8" stroke="#ff3df2" stroke-width="3" stroke-linecap="round"/></svg>`;
const BR_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0f3d"/><stop offset="1" stop-color="#3a1d6e"/></linearGradient></defs><rect width="84" height="84" fill="url(#bg1)"/><circle cx="42" cy="50" r="30" fill="none" stroke="#ff3df2" stroke-width="3" stroke-dasharray="5 4"/><ellipse cx="42" cy="62" rx="34" ry="10" fill="#22d3ee" opacity=".25"/><g transform="translate(24 26)"><circle cx="8" cy="6" r="6" fill="#ef4444"/><rect x="2" y="12" width="12" height="16" rx="6" fill="#ef4444"/><rect x="12" y="16" width="9" height="4" rx="1" fill="#1a1d29"/></g><g transform="translate(46 26)"><circle cx="8" cy="6" r="6" fill="#3b82f6"/><rect x="2" y="12" width="12" height="16" rx="6" fill="#3b82f6"/><rect x="-5" y="16" width="9" height="4" rx="1" fill="#1a1d29"/></g><path d="M36 44h12" stroke="#ffe14d" stroke-width="3" stroke-linecap="round"/></svg>`;
const SOC_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#14532d"/><rect x="0" y="0" width="14" height="84" fill="#166534"/><rect x="28" y="0" width="14" height="84" fill="#166534"/><rect x="56" y="0" width="14" height="84" fill="#166534"/><rect x="6" y="14" width="72" height="56" fill="none" stroke="#fff" stroke-width="2"/><path d="M42 14v56" stroke="#fff" stroke-width="2"/><circle cx="42" cy="42" r="9" fill="none" stroke="#fff" stroke-width="2"/><rect x="2" y="32" width="4" height="20" fill="#ef4444"/><rect x="78" y="32" width="4" height="20" fill="#3b82f6"/><circle cx="54" cy="46" r="6" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M51 43l3 2 3-2M54 45v4" stroke="#111" stroke-width="1.2" fill="none"/></svg>`;
const PAINT_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#1e1b4b"/><g opacity=".95"><rect x="6" y="6" width="18" height="18" fill="#ef4444"/><rect x="24" y="6" width="18" height="18" fill="#ef4444"/><rect x="6" y="24" width="18" height="18" fill="#ef4444"/><rect x="42" y="42" width="18" height="18" fill="#3b82f6"/><rect x="60" y="42" width="18" height="18" fill="#3b82f6"/><rect x="60" y="60" width="18" height="18" fill="#3b82f6"/><rect x="42" y="60" width="18" height="18" fill="#3b82f6"/><rect x="60" y="24" width="18" height="18" fill="#22c55e"/><rect x="6" y="60" width="18" height="18" fill="#facc15"/></g><circle cx="38" cy="38" r="12" fill="#ef4444" opacity=".55"/><circle cx="38" cy="38" r="6" fill="#fff"/></svg>`;
const TW_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#1e1b4b"/><rect x="10" y="40" width="20" height="30" fill="#facc15"/><path d="M8 42l12-12 12 12z" fill="#fde68a"/><rect x="34" y="30" width="18" height="40" fill="#38bdf8"/><path d="M32 32l11-11 11 11z" fill="#bae6fd"/><rect x="56" y="44" width="18" height="26" fill="#f43f5e"/><path d="M54 46l11-10 11 10z" fill="#fecdd3"/><rect x="4" y="70" width="76" height="4" fill="#22c55e"/><g transform="rotate(-14 60 18)"><rect x="50" y="6" width="20" height="26" rx="3" fill="#a855f7" stroke="#fff" stroke-width="2"/><text x="60" y="24" font-size="14" font-weight="900" fill="#fff" text-anchor="middle">?</text></g></svg>`;
const MF_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#111827"/><circle cx="62" cy="20" r="10" fill="#fde68a"/><circle cx="66" cy="17" r="9" fill="#111827"/><path d="M14 74c0-16 12-26 28-26s28 10 28 26z" fill="#1f2937"/><circle cx="42" cy="36" r="13" fill="#374151"/><path d="M24 32h36l-5-12H29z" fill="#0b0f19"/><rect x="20" y="31" width="44" height="4" rx="2" fill="#0b0f19"/><rect x="33" y="37" width="7" height="3" rx="1.5" fill="#ef4444"/><rect x="45" y="37" width="7" height="3" rx="1.5" fill="#ef4444"/></svg>`;
const LR_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#1e1b4b"/><rect x="10" y="16" width="40" height="28" rx="10" fill="#22d3ee"/><path d="M20 44l-4 10 12-10z" fill="#22d3ee"/><rect x="34" y="34" width="40" height="28" rx="10" fill="#facc15"/><path d="M64 62l4 10-12-10z" fill="#facc15"/><text x="30" y="36" font-size="18" font-weight="900" text-anchor="middle" fill="#0b1020">?</text><text x="54" y="54" font-size="16" font-weight="900" text-anchor="middle" fill="#0b1020">!</text></svg>`;
const LR_WORDS = {
  음식: '김밥 떡볶이 라면 피자 치킨 짜장면 비빔밥 햄버거 불고기 김치찌개 삼겹살 돈가스 초밥 만두 냉면 떡국 핫도그 붕어빵 아이스크림 케이크',
  동물: '사자 호랑이 코끼리 기린 펭귄 토끼 고양이 강아지 판다 원숭이 돌고래 상어 거북이 개구리 독수리 다람쥐 하마 캥거루 낙타 부엉이',
  장소: '학교 병원 도서관 놀이공원 수영장 바닷가 영화관 편의점 공항 지하철 캠핑장 미용실 박물관 동물원 체육관 식당 경찰서 우체국 마트 빵집',
  직업: '선생님 의사 소방관 경찰관 요리사 가수 운동선수 유튜버 과학자 비행기 조종사 간호사 농부 화가 우주비행사 미용사 택배 기사 수의사 프로게이머 제빵사 마술사',
  운동: '축구 농구 야구 배구 수영 태권도 줄넘기 피구 배드민턴 탁구 스키 스케이트 달리기 자전거 볼링 골프 씨름 발야구 테니스 체조',
  물건: '연필 지우개 우산 시계 안경 가위 휴대폰 냉장고 칫솔 거울 의자 가방 운동화 모자 책상 리모컨 선풍기 이어폰 공책 자',
};
function lrTopics() { const my = (localStorage.getItem('cg_lrw') || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean); const t = { ...LR_WORDS }; if (my.length >= 2) t['선생님 단어'] = my; return t; }
let seat = {}, seatN = +(localStorage.getItem('cg_seatn') || 6), drg = 0;   // 모둠 정하기(이 방에서만)
let twMode = +(localStorage.getItem('cg_twm') || 0), twNt = Math.max(4, +(localStorage.getItem('cg_twnt') || 6));
let mfTalk = +(localStorage.getItem('cg_mft2') || 60), lrTopic = localStorage.getItem('cg_lrt') || '랜덤';
let bSp = localStorage.getItem('cg_bsp') || 'bask', bInn = +(localStorage.getItem('cg_binn') || 2), scFull = +(localStorage.getItem('cg_sfull') ?? 1);
let rcTeam = +(localStorage.getItem('cg_rct') || 0), rcKeep = null, rcCourse = +(localStorage.getItem('cg_rcc') || 0);
let sh = null, shKeep = null, shNt = +(localStorage.getItem('cg_snt') || 2);
let net = null, page = '', raceT0 = 0, raf = 0, endTimer = 0;

function netDot(s) { $('#net').className = 'dot ' + ({ ok: 'ok', wait: 'wait', lost: 'lost' }[s] || ''); }
function send(m) { net && net.send(m); }
function setG(g, reset) { game = g; send({ t: 'g', d: g, reset: !!reset }); }

if (!demo && window.GAME_SERVER) {
  net = new Net({ room, role: 'board', id: bid, on: onMsg, status: (s) => { netDot(s); if (s === 'ok' && game) send({ t: 'g', d: game }); } });
} else if (demo) startDemo();

function onMsg(m) {
  if (m.t === 'list' || m.t === 'hi') { list = m.list || []; if (prac) pracGo(); if (page === 'sc') scLate(); if (page === 'lobby') lobbyWho(); else if (!drg && page === 'seat') seatDraw(); else if (!drg && page === 'tw' && tw && tw.setup) twRules(); }
  else if (m.t === 'snap') { snap = m.p || {}; for (const id in snap) { const d = snap[id][2]; if (d && d.q) fps[id] = d.q; } }
  else if (m.t === 'ev') onEv(m);
}
function onEv(m) {
  if (game.g === 'br3d') return brEv(m);
  if (game.g === 'hide3d') return hsEv(m);
  if (game.g === 'jam') return jmEv(m);
  if (game.g === 'soc3d') return scEv(m);
  if (game.g === 'paint3d') return ptEv(m);
  if (game.g === 'mafia') return mfEv(m);
  if (game.g === 'liar') return lrEv(m);
  if (game.g === 'town') return twEv(m);
  if (game.g === 'ship') return shEv(m);
  if (m.d && m.d.fin && game.ph === 'race' && !fins.find((f) => f[0] === m.id)) {
    fins.push([m.id, m.n, m.c, m.d.fin]);
    if (fins.length === 1) [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => beep(f, i === 3 ? 0.5 : 0.14, 'triangle', 0.08), i * 130));   // 1등은 빰빠밤!
    else beep(1000 + fins.length * 40, 0.12, 'triangle');
    if (fins.length === 1) { clearTimeout(endTimer); endTimer = setTimeout(endRace, 45000); }   // 1등 들어오고 45초 뒤엔 끝나요
    if (fins.length >= racers().length) setTimeout(endRace, 1500);
  }
}
function racers() { return (game.order || []).filter((id) => list.some((p) => p[0] === id) || snap[id]); }

// ── 대기실 ──
let rjq = null;
function rejoinQR() {
  if (rjq) return;
  let svg = '';
  try { const q = qrcode(0, 'M'); q.addData(new URL('./?r=' + room, location.href).href); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { return; }
  rjq = document.createElement('div'); rjq.className = 'rjq'; rjq.title = '눌러서 크게 보기';
  rjq.innerHTML = svg + '<span>나갔으면 다시 찍어요</span>';
  rjq.onclick = () => rjq.classList.toggle('big');
  document.body.appendChild(rjq);
  setInterval(() => { rjq.hidden = page === 'lobby' || page === 'seat'; }, 400);
}
function lobby() {
  if (sh) { sh.ph = 'end'; if (sh.scene) { sh.scene.destroy(); sh.scene = null; } }
  delete document.documentElement.dataset.twd;
  rejoinQR(); crowdOff();
  page = 'lobby'; cancelAnimationFrame(raf);
  $('#ttl').textContent = '놀이터';
  const url = new URL('./?r=' + room, location.href).href;
  let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) {}
  const noServer = !window.GAME_SERVER && !demo;
  view.innerHTML = `<div class="bwrap lobby">
    <div class="panel hero">
      <div class="qr">${qr}</div>
      <div class="hinfo">
        <h2>폰 카메라로 QR을 찍어요</h2>
        <div class="code">방 코드 <b>${room}</b></div>
        <div class="cnt">들어온 친구 <b id="cnt">0</b>명</div>
        <div class="chips who" id="who"></div>
        <button class="bt" id="seatB">모둠 정하기 (이름 끌어 놓기)</button>
        ${noServer ? '<div class="warn">게임 서버가 아직 연결되지 않았어요. 연결되면 바로 쓸 수 있어요.</div>' : ''}
      </div>
    </div>
      <div class="glist">
      <div class="gcard">
        <div class="ic"><img src="icon-192.png" alt=""></div>
        <div style="flex:1">
          <h3>3D 레이싱</h3>
          <div class="mut">내 폰에서 내 차를 몰아요. 칠판엔 지도와 순위가 나와요.</div>
          <div class="seg" id="rcc">${COURSES.map((t, n) => `<button data-n="${n}" class="${n === rcCourse ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="seg" id="rct">${['개인전', '팀전'].map((t, n) => `<button data-n="${n}" class="${n === rcTeam ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="seg" id="laps">${[2, 3, 5].map((n) => `<button data-n="${n}" class="${n === laps ? 'on' : ''}">${n}바퀴</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="start">시작</button>
      </div>
      <div class="gcard br">
        <div class="ic">${BR_SVG}</div>
        <div style="flex:1">
          <h3>3D 배틀로얄 <small>팀전</small></h3>
          <div class="mut">팀끼리 섬에서 겨뤄요. 줄어드는 원 안에서 마지막까지 남는 팀이 이겨요.</div>
          <div class="seg" id="nt">${[2, 3, 4].map((n) => `<button data-n="${n}" class="${n === nTeams ? 'on' : ''}">${n}팀</button>`).join('')}</div>
          <div class="seg" id="brmin">${[3, 5].map((n) => `<button data-n="${n}" class="${n === brMin ? 'on' : ''}">${n}분</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startBr">시작</button>
      </div>
      <div class="gcard hs">
        <div class="ic">${HIDE_SVG}</div>
        <div style="flex:1">
          <h3>3D 숨바꼭질 <small>팀전</small></h3>
          <div class="mut">숨는 팀은 바위·상자·덤불로 변신하거나 풀숲·텐트·통 속에 숨어요. 한 명이라도 끝까지 숨으면 숨는 팀, 다 찾으면 찾는 팀이 이겨요.</div>
          <div class="seg" id="hsmin">${[60, 90].map((n) => `<button data-n="${n}" class="${n === hsSec ? 'on' : ''}">찾기 ${n === 60 ? '1분' : '1분 30초'}</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startHs">시작</button>
      </div>
      <div class="gcard jm">
        <div class="ic">${JAM_SVG}</div>
        <div style="flex:1">
          <h3>대표 방해하기 <small>팀전</small></h3>
          <div class="mut">팀마다 대표 한 명이 달리고, 다른 팀은 폰으로 장애물을 던져요. 판마다 대표가 바뀌어요.</div>
          <div class="seg" id="jnt">${[2, 3, 4].map((n) => `<button data-n="${n}" class="${n === jNt ? 'on' : ''}">${n}팀</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startJm">시작</button>
      </div>
      <div class="gcard sc">
        <div class="ic">${SOC_SVG}</div>
        <div style="flex:1">
          <h3>3D 공놀이 <small>팀전</small></h3>
          <div class="mut">실제 경기 규칙대로 팀끼리 겨뤄요. 모자란 자리는 봇이 채워요.</div>
          <div class="seg" id="bsp">${[['soc', '축구'], ['foot', '미식축구'], ['bask', '농구'], ['volley', '배구'], ['base', '야구']].map(([k, t]) => `<button data-k="${k}" class="${k === bSp ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="segrow">
          <div class="seg" id="sctour" style="${bSp !== 'base' ? '' : 'display:none'}">${[[1, '한 판'], [4, '토너먼트']].map(([n, t]) => `<button data-n="${n}" class="${n === scTour ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="seg" id="bfull">${[[1, '정식 인원'], [0, '모두 뛰기']].map(([n, t]) => `<button data-n="${n}" class="${n === scFull ? 'on' : ''}">${t}</button>`).join('')}</div>
          </div>
          <div class="seg" id="binn" style="${bSp === 'base' ? '' : 'display:none'}">${[1, 2, 3].map((n) => `<button data-n="${n}" class="${n === bInn ? 'on' : ''}">${n}회</button>`).join('')}</div>
          <div class="seg" id="bmin" style="${bSp === 'base' ? 'display:none' : ''}">${[[1.5, '1분 30초'], [2, '2분'], [3, '3분']].map(([n, t]) => `<button data-n="${n}" class="${n === scMin ? 'on' : ''}">${t}</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startBs">시작</button>
      </div>
      <div class="gcard pt">
        <div class="ic">${PAINT_SVG}</div>
        <div style="flex:1">
          <h3>3D 땅따먹기 <small>팀전</small></h3>
          <div class="mut">걸어 다니면 땅이 우리 팀 색으로 칠해져요. 물감 폭탄으로 넓게 칠해요.</div>
          <div class="seg" id="pnt">${[2, 3, 4].map((n) => `<button data-n="${n}" class="${n === pNt ? 'on' : ''}">${n}팀</button>`).join('')}</div>
          <div class="seg" id="pmin">${[2, 3].map((n) => `<button data-n="${n}" class="${n === pMin ? 'on' : ''}">${n}분</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startPt">시작</button>
      </div>
      <div class="gcard tw">
        <div class="ic">${TW_SVG}</div>
        <div style="flex:1">
          <h3>우리 마을 짓기 <small>말하기 보드게임</small></h3>
          <div class="mut">판마다 역할을 몰래 골라 동전을 모으고 건물을 지어요. 서로 말로 떠보며 정하고, 내 카드는 폰에서만 봐요.</div>
          <div class="seg" id="twm">${[[0, '모둠 대항'], [1, '여러 판 동시에']].map(([n, t]) => `<button data-n="${n}" class="${n === twMode ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="seg" id="twnt">${[4, 5, 6, 7].map((n) => `<button data-n="${n}" class="${n === twNt ? 'on' : ''}">${n}모둠</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startTw">시작</button>
      </div>
      <div class="gcard mf">
        <div class="ic">${MF_SVG}</div>
        <div style="flex:1">
          <h3>마피아 <small>반 전체</small></h3>
          <div class="mut">폰에 내 역할만 몰래 나와요. 칠판이 밤과 낮을 진행하고, 토론은 말로, 투표는 폰으로 해요.</div>
          <div class="seg" id="mft">${[[60, '토론 1분'], [120, '토론 2분'], [180, '토론 3분']].map(([n, t]) => `<button data-n="${n}" class="${n === mfTalk ? 'on' : ''}">${t}</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startMf">시작</button>
      </div>
      <div class="gcard lr">
        <div class="ic">${LR_SVG}</div>
        <div style="flex:1">
          <h3>라이어 게임 <small>반 전체</small></h3>
          <div class="mut">폰에 제시어가 나오고 라이어만 몰라요. 칠판 순서대로 한 마디씩 말하고, 투표는 폰으로 해요.</div>
          <div class="seg" id="lrt">${['랜덤', ...Object.keys(lrTopics())].map((t) => `<button data-t="${esc(t)}" class="${t === lrTopic ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
          <button class="bt" id="lrw" style="margin-top:6px">단어 넣기</button>
        </div>
        <button class="bt main big" id="startLr">시작</button>
      </div>
      <div class="gcard sp">
        <div class="ic"><svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#05061a"/><g fill="#fff"><circle cx="12" cy="14" r="1.2"/><circle cx="70" cy="10" r="1"/><circle cx="64" cy="70" r="1.2"/><circle cx="16" cy="66" r="1"/></g><path d="M42 12 L52 50 L42 46 L32 50 Z" fill="#ef4444"/><path d="M24 54 L42 40 L60 54 L42 50 Z" fill="#3b82f6"/><circle cx="42" cy="32" r="4" fill="#9be7ff"/><path d="M38 52 L42 72 L46 52 Z" fill="#ffa23a"/><circle cx="66" cy="34" r="6" fill="#8b6b52"/></svg></div>
        <div style="flex:1">
          <h3>우주선 협동 조종 <small>팀전</small></h3>
          <div class="mut">내 폰에 뜬 명령은 친구 폰에 있는 단추예요. 크게 외쳐 알려 주고, 먼저 결승선에 닿는 팀이 이겨요.</div>
          <div class="seg" id="snt">${[2, 3, 4].map((n) => `<button data-n="${n}" class="${n === shNt ? 'on' : ''}">${n}팀</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startSh">시작</button>
      </div>
      </div>
  </div>`;
  $('#laps').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; laps = +b.dataset.n; localStorage.setItem('cg_laps', laps); [...$('#laps').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#start').onclick = startRace; $('#seatB').onclick = seatView;
  const seg = (sel, key, set) => { $(sel).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; set(+b.dataset.n); localStorage.setItem(key, b.dataset.n); [...$(sel).children].forEach((x) => x.classList.toggle('on', x === b)); }; };
  seg('#nt', 'cg_nt', (n) => (nTeams = n)); seg('#brmin', 'cg_brmin', (n) => (brMin = n));
  seg('#hsmin', 'cg_hssec3', (n) => (hsSec = n)); seg('#jnt', 'cg_jnt', (n) => (jNt = n));
  seg('#pnt', 'cg_pnt', (n) => (pNt = n)); seg('#pmin', 'cg_pmin', (n) => (pMin = n));
  $('#startBr').onclick = startBr; $('#startHs').onclick = startHs; $('#startJm').onclick = startJm; seg('#sctour', 'cg_sctour', (n) => (scTour = n)); $('#startPt').onclick = startPt; $('#startBs').onclick = () => (bSp !== 'base' && scTour === 4 ? startHk(bSp) : startSc(bSp)); seg('#bmin', 'cg_scmin2', (n) => (scMin = n)); seg('#binn', 'cg_binn', (n) => (bInn = n)); seg('#bfull', 'cg_sfull', (n) => (scFull = n)); $('#bsp').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; bSp = b.dataset.k; localStorage.setItem('cg_bsp', bSp); $('#sctour').style.display = $('#bmin').style.display = bSp !== 'base' ? '' : 'none'; $('#binn').style.display = bSp === 'base' ? '' : 'none'; [...$('#bsp').children].forEach((x) => x.classList.toggle('on', x === b)); }; seg('#mft', 'cg_mft2', (n) => (mfTalk = n));
  $('#startMf').onclick = startMf; $('#startLr').onclick = startLr; $('#startTw').onclick = startTw; $('#startSh').onclick = startSh; seg('#rct', 'cg_rct', (n) => (rcTeam = n)); seg('#rcc', 'cg_rcc', (n) => (rcCourse = n)); seg('#snt', 'cg_snt', (n) => (shNt = n));
  seg('#twm', 'cg_twm', (n) => { twMode = n; $('#twnt').style.display = n ? 'none' : ''; }); seg('#twnt', 'cg_twnt', (n) => (twNt = n)); if (twMode) $('#twnt').style.display = 'none';
  $('#lrt').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; lrTopic = b.dataset.t; localStorage.setItem('cg_lrt', lrTopic); [...$('#lrt').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#lrw').onclick = () => { const v = prompt('라이어 게임에 쓸 단어를 쉼표로 나눠 넣어요. (예: 무지개, 눈사람, 운동회)', localStorage.getItem('cg_lrw') || ''); if (v == null) return; localStorage.setItem('cg_lrw', v); if (v.trim()) lrTopic = '선생님 단어', localStorage.setItem('cg_lrt', lrTopic); lobby(); };
  const pick = { br: '.gcard.br', hide: '.gcard.hs', jam: '.gcard.jm', soc: '.gcard.sc', paint: '.gcard.pt', tour: '.gcard.sc', mafia: '.gcard.mf', town: '.gcard.tw', liar: '.gcard.lr', ship: '.gcard.sp' }[Q.get('g')];
  if (pick) $('.glist').insertBefore($(pick), $('.glist').firstChild);
  lobbyWho();
  if (game.ph !== 'lobby') setG({ g: game.g || 'race3d', ph: 'lobby', round: game.round }, true);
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
  let tc = null;   // 팀전: 빨강팀·파랑팀 차 색으로 달리고, 순위 점수를 팀끼리 더해요
  if (rcTeam && list.length >= 2) { const teams = keepTeams(rcKeep && rcKeep.teams, 2); rcKeep = { teams }; tc = {}; for (const id in teams) tc[id] = teams[id] ? 5 : 0; }
  setCourse(rcCourse);
  setG({ g: 'race3d', ph: 'count', round: (game.round || 0) + 1, laps, order, tc, course: rcCourse }, true);
  beep(520, 0.12);
  raceView();
  raceT0 = performance.now() + 3000;
  setTimeout(() => beep(520, 0.12), 1000); setTimeout(() => beep(520, 0.12), 2000);   // 3, 2, 1, 출발!
  setTimeout(() => { if (game.ph === 'count') { setG({ ...game, ph: 'race', t0: Date.now() }); beep(880, 0.6, 'square', 0.07); } }, 3000);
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
  let rkT = 0, rbursts = []; const rfx = {};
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
    const R0 = 10 * dpr;
    for (const r of rows) {   // 아이템 효과: 쓴 순간 고리가 퍼져요
      if (r.x == null) continue; const o = rfx[r.id] || (rfx[r.id] = { zp: r.zp, ik: r.ik, b: 0 });
      if (r.zp > o.zp) rbursts.push([r.x, r.z, '#ffe14d', now]); if (r.ik > o.ik) rbursts.push([r.x, r.z, '#8b5cf6', now]);
      if ((r.e & 1) && !o.b) rbursts.push([r.x, r.z, '#ff8a00', now]);
      o.zp = r.zp; o.ik = r.ik; o.b = r.e & 1;
    }
    rbursts = rbursts.filter((b) => now - b[3] < 800);
    for (const b of rbursts) { const k = (now - b[3]) / 800; g.globalAlpha = 1 - k; g.strokeStyle = b[2]; g.lineWidth = 5 * dpr; g.beginPath(); g.arc(X(b[0]), Z(b[1]), R0 + k * 50 * dpr, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    for (const r of rows.slice().reverse()) {
      if (r.x == null) continue;
      const px = X(r.x), pz = Z(r.z);
      if (r.e & 1) { const L = (26 + Math.random() * 10) * dpr, bx = px - Math.sin(r.h) * L, bz = pz - Math.cos(r.h) * L, gr = g.createLinearGradient(px, pz, bx, bz); gr.addColorStop(0, 'rgba(255,230,120,.95)'); gr.addColorStop(0.4, 'rgba(255,110,0,.8)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.strokeStyle = gr; g.lineWidth = 9 * dpr; g.beginPath(); g.moveTo(px, pz); g.lineTo(bx, bz); g.stroke(); }
      if (r.e & 2) { g.strokeStyle = 'rgba(56,232,255,.85)'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(px, pz, R0 + (6 + Math.sin(now / 150) * 2) * dpr, 0, 7); g.stroke(); }
      if (r.e & 8) { g.fillStyle = 'rgba(20,16,30,.85)'; for (const [a, b2] of [[-6, -4], [5, -6], [2, 5]]) { g.beginPath(); g.arc(px + a * dpr, pz + b2 * dpr, 6 * dpr, 0, 7); g.fill(); } }
      g.fillStyle = carColor(r.c); g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr;
      g.beginPath(); g.arc(px, pz, (r.place <= 3 ? 10 : 8) * dpr, 0, 7); g.fill(); g.stroke();
      g.fillStyle = css.getPropertyValue('--tx'); g.fillText(r.n, px, pz - 14 * dpr);
      if ((r.e & 4) && (now / 90 | 0) % 3) { g.fillStyle = '#ffe14d'; g.strokeStyle = '#000'; g.lineWidth = 1.5 * dpr; const u = dpr * 1.3, bx = px + 12 * dpr, by = pz - 30 * dpr; g.beginPath(); [[2, -8], [-4, 1], [0, 1], [-3, 9], [5, -1], [1, -1], [4, -8]].forEach(([a, b2], i) => (i ? g.lineTo(bx + a * u, by + b2 * u) : g.moveTo(bx + a * u, by + b2 * u))); g.closePath(); g.fill(); g.stroke(); }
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
    rows.push({ id, n: s ? s[0] : p[1], c: s ? s[1] : p[2], x: d.x, z: d.z, h: d.h || 0, e: d.e || 0, zp: d.zp || 0, ik: d.ik || 0, lap: d.l || 0, prog: (d.l || 0) * N + (d.i || 0), fin: f >= 0 ? fins[f][3] : 0, fo: f >= 0 ? f : 999 });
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
  const tc = game.tc; let team = '';
  if (tc) {
    rows.forEach((r) => { if (tc[r.id] != null) r.c = tc[r.id]; });
    const sum = [0, 0], cnt = [0, 0], n = rows.length;
    rows.forEach((r) => { if (tc[r.id] == null) return; const t = tc[r.id] ? 1 : 0; cnt[t]++; if (r.fin) sum[t] += n - r.place + 1; });
    const avg = sum.map((v, t) => (cnt[t] ? Math.round((v / cnt[t]) * 10) / 10 : 0)), w = avg[0] === avg[1] ? -1 : avg[0] > avg[1] ? 0 : 1;
    team = `<div class="winban" style="--c:${w >= 0 ? teamColor(w) : 'var(--mut)'}">${w >= 0 ? teamName(w) + ' 승리!' : '비겼어요'}</div><p class="mut" style="text-align:center">순위 점수(1등이 가장 높아요)를 팀 인원으로 나눈 평균이에요</p>${scoreBoard(avg, '점')}`;
  }
  const pod = [1, 0, 2].map((i) => rows[i] ? `<div class="pod" style="animation-delay:${[0.3, 0, 0.6][i]}s">${carSvg(rows[i].c, 56)}<span>${esc(rows[i].n)}</span><span class="mut" style="font-size:14px">${rows[i].fin ? fmtTime(rows[i].fin) : ''}</span><div class="blk" style="height:${[160, 120, 90][i]}px">${i + 1}</div></div>` : '').join('');
  const slow = Object.entries(fps).filter(([, f]) => f < 30).map(([id, f]) => { const r = rows.find((x) => x.id === id); return r ? `${esc(r.n)}(${f})` : ''; }).filter(Boolean);
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    ${team}<div class="podium">${pod}</div>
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
    if (sc && sc.ph === 'play' && sc.teams && game.g === 'soc3d') return demoSc();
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

// 시험용 공놀이 친구들: 종목 규칙대로 움직이고 버튼을 눌러요
const dmB = {}, DM_POS = [[-10, 0], [-13, -11], [1, -5], [1, 5], [-13, 11], [16, -12], [22, 0], [16, 12], [7, -15], [7, 15], [28, -8], [28, 8]];
// 시험 화면: 모두 가짜 친구가 움직여요
function demoSc() { const p = scAI(Object.keys(sc.teams)); for (const id in p) if (sc.bots && sc.bots[id]) sc.bots[id] = p[id][2]; onMsg({ t: 'snap', p }); }
// 봇·가짜 친구: 종목 규칙대로 움직이고 버튼을 눌러요. ids에 든 친구만 움직이고, 나머지는 실제 학생 위치를 봐요
function scAI(ids) {
  const B = sc.b, p = {}, sp = sc.sp, ev = (id, d) => onEv({ id, n: nameOf(id), d });
  const all = Object.keys(sc.teams), mates = (t) => all.filter((x) => sc.teams[x] === t);
  const pos = (x) => dmB[x] || scPos(x) || { x: 0, z: 0 };
  if (scAI.r !== game.round) { scAI.r = game.round; for (const x in dmB) delete dmB[x]; }
  for (const id of ids) if (!dmB[id]) { const t = sc.teams[id], h = homePos(sp, t, mates(t).indexOf(id), sc.ko, 0) || [(t ? 1 : -1) * 20, 0, 0]; dmB[id] = { x: h[0], z: h[1], h: h[2] }; }
  for (const id of ids) {
    const t = sc.teams[id], k = mates(t).indexOf(id), q = dmB[id], goX = t ? -FX : FX;
    let tx = q.x, tz = q.z, v = 0.84;   // 봇은 보통 빠르기
    if (sc.pause > 0 && (sp === 'soc' || sp === 'foot')) { const hp = homePos(sp, t, k, sc.ko, sc.sv === id); if (hp) { q.x = hp[0]; q.z = hp[1]; q.h = hp[2]; } p[id] = [nameOf(id), 0, { x: q.x, z: q.z, h: q.h }]; continue; }
    const nearBall = Math.hypot(B.x - q.x, B.z - q.z), dist = (x, X, Z) => Math.hypot(pos(x).x - X, pos(x).z - Z);
    if (sp === 'volley') {
      const V = sc.vb, my = V && V.side === t, near = (L) => L.reduce((a, x) => (dist(x, V.tx, V.tz) < dist(a, V.tx, V.tz) ? x : a), L[0]); let who = my && near(mates(t)); v = 1.35;   // 배구 봇은 떨어질 자리까지 따라가요
      if (my && who && !(who in sc.bots) && dist(who, V.tx, V.tz) > 3.5) who = near(mates(t).filter((x) => x in sc.bots));   // 친구가 멀면 가까운 봇이 받으러 가요
      if (my && V.spike && k === 0 && V.t < V.dur * 0.4) { tx = (t ? 1 : -1) * 1.5; tz = B.z; if (Math.abs(q.x) < 4 && Math.random() < 0.35) ev(id, { hit: 1 }); }   // 봇도 네트 앞에서 블로킹
      else if (my && who === id) { tx = V.tx; tz = V.tz; if (Math.hypot(q.x - tx, q.z - tz) < 3 && V.t > V.dur * 0.45 && Math.random() < 0.6) ev(id, { hit: 1, p: Math.random() < 0.25 ? 0.25 : 0.45 + Math.random() * 0.45 }); }
      else { const hp = homePos(sp, t, k, -1, 0); tx = hp[0]; tz = hp[1]; }
      tx = t ? Math.max(1, tx) : Math.min(-1, tx);
    } else if (sp === 'base') {
      const b = sc.bb; if (!b) continue;
      if (t === b.bt) { const ob = b.bases.indexOf(id); [tx, tz] = b.batter === id ? [BB_PL - 1.5, -1.5] : ob >= 0 ? [[BB_PL + 14, -10], [BB_PL + 28, 0], [BB_PL + 14, 10]][ob] : b.next === id ? [BB_PL - 5, -7] : [BB_PL - 3 + (k % 8) * 2.2, -(FZ - 2)]; v = 9;
        if (b.batter === id && b.pitch && b.pitch.t < 0.1 && b.bases.some(Boolean) && Math.random() < 0.15) ev(id, { bunt: 1 });
        if (b.batter === id && b.bunt !== id && b.pitch && !b.pitch.ball && b.pitch.t / b.pitch.dur > 1 + Math.random() * 0.35) ev(id, { swing: 1 }); }
      else { [tx, tz] = DM_POS[k % DM_POS.length]; if (b.fly && sc.ld) { const near = mates(t).reduce((a, x) => (dist(x, sc.ld[0], sc.ld[1]) < dist(a, sc.ld[0], sc.ld[1]) ? x : a), id); if (near === id) [tx, tz] = sc.ld; } }
    } else {
      const own = sc.own, mine = own === id, foe = own && sc.teams[own] !== t, hum = mates(t).filter((x) => x !== id && !(sc.bots && x in sc.bots)), hNear = sc.bots && id in sc.bots && hum.some((x) => dist(x, B.x, B.z) < 5);   // 같은 편 친구가 공 가까이 있으면 봇은 양보해요
      const bh = (scAI.bh = scAI.bh || {}); if (!mine) delete bh[id]; else bh[id] = bh[id] || performance.now();
      if (mine && hum.length && sc.bots && id in sc.bots && performance.now() - bh[id] > 2000) { const to = hum.reduce((a, x) => (dist(x, q.x, q.z) < dist(a, q.x, q.z) ? x : a)); delete bh[id]; ev(id, { kick: 0, pass: 1, to }); }   // 봇이 공을 잡으면 곧 친구에게 패스
      if (mine) { tx = goX; tz = q.z * 0.9; v = 0.6; if (sp === 'bask') { const L = Math.hypot((t ? -(FX - 3) : FX - 3) - q.x, q.z); if (L < 13 && Math.random() < 0.2) ev(id, { shoot: 1, p: Math.max(0.25, Math.min(1, L / 20)) + (Math.random() - 0.5) * 0.2 }); } }
      else if (hNear || !mates(t).filter((x) => x !== own).sort((a, b) => dist(a, B.x, B.z) - dist(b, B.x, B.z)).slice(0, 2).includes(id)) { const hp = homePos(sp === 'foot' ? 'bask' : sp, t, k, -1) || [0, 0], wob = Math.sin(performance.now() / 1300 + k * 1.7) * 4; tx = hp[0] * 0.5 + B.x * 0.5 + wob; tz = hp[1] * 0.6 + B.z * 0.4 + Math.cos(performance.now() / 1700 + k) * 3; }   // 자리를 지키되 공 쪽으로 따라 움직여요   // 가까운 두 명만 공을 쫓고, 나머지는 자리를 잡아요
      else { tx = B.x; tz = B.z; if (sp === 'bask' && sc.shot && sc.shot.t !== t && nearBall < 4.5 && Math.random() < 0.2) ev(id, { kick: +q.h.toFixed(2) });
        if (sp === 'soc' && nearBall >= 2.6 && nearBall < 4.5 && Math.random() < 0.035) { q.h = Math.atan2(B.x - q.x, B.z - q.z); ev(id, { tackle: 1, h: +q.h.toFixed(2) }); }
        if (sp === 'soc' && nearBall < 2.6 && Math.random() < 0.22) { const hf = hum.filter((x) => dist(x, q.x, q.z) < 22); if (hf.length && Math.random() < 0.45) ev(id, { kick: 0, pass: 1, to: hf[Math.floor(Math.random() * hf.length)] }); else { q.h = Math.atan2(goX - q.x, -q.z); ev(id, { kick: +q.h.toFixed(2), p: 0.4 + Math.random() * 0.4 }); } } else if (sp !== 'soc' && foe && nearBall < 3.5 && Math.random() < (sp === 'foot' ? 0.018 : 0.05)) ev(id, { kick: +q.h.toFixed(2) }); }
    }
    const dx = tx - q.x, dz = tz - q.z, L = Math.hypot(dx, dz);
    if (L > 0.3) { const m = Math.min(L, v * (0.8 + (k % 3) * 0.1)); q.x += dx / L * m; q.z += dz / L * m; if (sp !== 'soc' || nearBall > 2.6) q.h = Math.atan2(dx, dz); }
    q.x = Math.max(-FX + 0.6, Math.min(FX - 0.6, q.x)); q.z = Math.max(-FZ + 0.6, Math.min(FZ - 0.6, q.z));
    p[id] = [nameOf(id), 0, { x: +q.x.toFixed(1), z: +q.z.toFixed(1), h: +q.h.toFixed(2) }];
  }
  return p;
}
// 교체: 오래 뛴 친구가 나가고 오래 기다린 친구가 들어가요
function scSub(sides, why) {
  if (!sc || !sc.bench) return; let ch = 0; const now = performance.now();
  for (const side of sides) {
    const wait = Object.keys(sc.bench).filter((x) => sc.bench[x].side === side).sort((a, b) => sc.bench[a].since - sc.bench[b].since);
    if (!wait.length) continue;
    const on = Object.keys(sc.teams).filter((x) => sc.teams[x] === side && !(x in sc.bots)).sort((a, b) => (sc.pt[b] || 0) - (sc.pt[a] || 0));
    const n = Math.min(wait.length, on.length, Math.max(1, Math.ceil(on.length / 3)));
    for (let i = 0; i < n; i++) { const out = on[i], inn = wait[i]; delete sc.teams[out]; sc.bench[out] = { side, since: now }; delete sc.bench[inn]; sc.teams[inn] = side; ch = 1; }
  }
  sc.subT = now; if (!ch) return;
  if (sc.bb && sc.bb.batter && !(sc.bb.batter in sc.teams)) sc.bb.batter = null;
  const mt = {}; for (const id in sc.teams) mt[id] = sc.pair ? sc.pair[sc.teams[id]] : sc.teams[id];
  setG({ ...game, teams: mt, bench: Object.keys(sc.bench) }); bbMsg('선수 교체' + (why ? ' · ' + why : '')); beep(660, 0.15, 'triangle');
}
// 실제 수업: 정식 인원보다 적으면 빈자리를 봇이 채워요 (늦게 온 친구가 들어오면 봇이 빠져요)
const SC_FULL = { soc: 11, foot: 11, bask: 5, volley: 6, base: 9 };
function scAddBots() {
  sc.bots = {}; sc.bench = {}; sc.pt = {}; sc.subT = performance.now(); const n = SC_FULL[sc.sp] || 0;
  for (const side of [0, 1]) { const H = Object.keys(sc.teams).filter((x) => sc.teams[x] === side).sort(() => Math.random() - 0.5); for (const id of H.slice(scFull ? n : 99)) { delete sc.teams[id]; sc.bench[id] = { side, since: performance.now() }; } }   // 넘치면 교체 선수로
  for (const side of [0, 1]) { const have = Object.values(sc.teams).filter((v) => v === side).length; for (let i = have; i < n; i++) { const id = 'b~' + side + '~' + i; sc.teams[id] = side; sc.bots[id] = null; } }
}
setInterval(() => { if (demo || !sc || sc.ph !== 'play' || game.g !== 'soc3d' || !sc.bots) return; const ids = Object.keys(sc.bots); if (!ids.length) return; const p = scAI(ids); for (const id in p) sc.bots[id] = p[id][2]; }, 100);

$('#exit').onclick = () => { if (page === 'race') { if (confirm('경기를 끝내고 나갈까요?')) { endRace(); lobby(); } } else if (page === 'br') { if (confirm('경기를 끝내고 나갈까요?')) { endBr(-1); lobby(); } } else if (page === 'hs' || page === 'jm') { if (confirm('지금 판을 끝내고 나갈까요?')) { clearTimeout(phaseT); cancelAnimationFrame(raf); setG({ ...game, ph: 'end', res: null }); lobby(); } } else if (page === 'res' || page === 'seat' || page === 'hk' && !(sc && sc.ph === 'play')) lobby(); else if (page && page !== 'lobby') { if (confirm('지금 게임을 끝내고 처음 화면으로 갈까요?')) { clearTimeout(phaseT); clearInterval(twT); cancelAnimationFrame(raf); tw = null; lobby(); } } else history.length > 1 ? history.back() : window.close(); };
$('#fs').onclick = () => { const d = document; if (!d.fullscreenElement) d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(() => {}); else d.exitFullscreen(); };
const muteB = $('#mute'); const mm = () => (muteB.textContent = localStorage.getItem('cg_mute') === '1' ? '🔇' : '🔊'); mm();
muteB.onclick = () => { localStorage.setItem('cg_mute', localStorage.getItem('cg_mute') === '1' ? '0' : '1'); mm(); };

lobby();

// ───────── 3D 배틀로얄 (팀전) ─────────
let br = null;   // {teams, dead:Set, kills, hits, feed, t0, dur}
function startBr() {
  if (list.length < 2 && !Q.has('demo')) { alert('두 명 넘게 들어와야 팀을 나눌 수 있어요.'); return; }
  const nt = Math.min(nTeams, Math.max(2, list.length)), teams = keepTeams(null, nt);
  const heal = [...Array(nt).keys()].map((t) => { const m = Object.keys(teams).filter((id) => teams[id] === t); return m[Math.floor(Math.random() * m.length)]; }).filter(Boolean);   // 팀마다 힐러 한 명
  br = { teams, nt, heal, hcd: {}, dead: new Set(), kills: {}, hits: {}, feed: [], t0: 0, dur: brMin * 60, names: Object.fromEntries(list.map((p) => [p[0], p[1]])) };
  snap = {}; fps = {};
  setG({ g: 'br3d', ph: 'count', round: (game.round || 0) + 1, teams, nt, dur: br.dur, dead: [], heal }, true);
  beep(520, 0.12);
  brView();
  setTimeout(() => { if (game.g === 'br3d' && game.ph === 'count') { br.t0 = performance.now(); setG({ ...game, ph: 'fight', t0: Date.now() }); } }, 3000);
}
function nameOf(id) { if (typeof id === 'string' && id.startsWith('b~')) return '봇 ' + (+id.split('~')[2] + 1); const s = snap[id], p = list.find((x) => x[0] === id); return (s && s[0]) || (p && p[1]) || (br && br.names[id]) || '친구'; }
function brAlive(id) {
  if (br.dead.has(id)) return false;
  const s = snap[id], d = s && s[2];   // 배틀로얄 화면을 켜고 체력을 보내 온 친구만 살아 있는 걸로 쳐요 (화면을 안 켰거나 다른 게임 정보면 빼요)
  if (!d || d.hp == null || d.x == null) return performance.now() - br.t0 < 15000 && list.some((p) => p[0] === id);   // 처음 15초는 화면을 켜는 중일 수 있어요
  return d.hp > 0;
}
function brEv(m) {
  if (!br || game.ph !== 'fight') return;
  const d = m.d || {}, id = m.id, T = br.teams;
  if (d.hit) {
    const tg = d.hit;
    if (T[id] == null || T[tg] == null || T[id] === T[tg] || !brAlive(id) || !brAlive(tg)) return;
    const now = performance.now(), h = (br.hits[id] = (br.hits[id] || []).filter((t) => now - t < 1000)); if (h.length >= 10) return; h.push(now);
    const gw = GUNS[d.w] || GUNS.p;
    const a = snap[id] && snap[id][2], b = snap[tg] && snap[tg][2];
    if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > RANGE * gw.rng + 8) return;
    send({ t: 'to', id: tg, d: { hit: 1, dmg: DMG * gw.dmg, by: id, bn: nameOf(id) } });
  } else if (d.heal) {   // 힐러: 가까운 우리 팀 체력 +40, 8초에 한 번, 자기는 빼고
    const now = performance.now(), a = snap[id] && snap[id][2];
    if (!br.heal.includes(id) || !brAlive(id) || !a || now - (br.hcd[id] || -1e9) < 7500) return;
    br.hcd[id] = now; let n = 0;
    for (const x in T) { if (x === id || T[x] !== T[id] || !brAlive(x)) continue; const b = snap[x] && snap[x][2]; if (b && Math.hypot(a.x - b.x, a.z - b.z) < 10) { send({ t: 'to', id: x, d: { heal: 40, bn: nameOf(id) } }); n++; } }
    send({ t: 'to', id, d: { hd: n } }); beep(880, 0.12, 'sine');
  } else if (d.dead) {
    if (T[id] == null || br.dead.has(id)) return;
    br.dead.add(id);
    const by = d.by && T[d.by] != null && T[d.by] !== T[id] ? d.by : '';
    if (by) { br.kills[by] = (br.kills[by] || 0) + 1; send({ t: 'to', id: by, d: { kill: nameOf(id) } }); }
    br.feed.unshift([by ? nameOf(by) : '', by ? T[by] : -1, nameOf(id), T[id]]); br.feed.length = Math.min(br.feed.length, 8);
    beep(300, 0.15, 'sawtooth');
    setG({ ...game, dead: [...br.dead] });
    brCheck();
  }
}
function brTeamAlive() { const a = new Array(br.nt).fill(0), all = new Array(br.nt).fill(0); for (const id in br.teams) { all[br.teams[id]]++; if (brAlive(id)) a[br.teams[id]]++; } return [a, all]; }
function brTeamKills() { const k = new Array(br.nt).fill(0); for (const id in br.kills) if (br.teams[id] != null) k[br.teams[id]] += br.kills[id]; return k; }
function brCheck(force) {
  if (!br || page !== 'br' || (!force && game.ph !== 'fight')) return;
  const [a] = brTeamAlive(), live = a.map((n, t) => [n, t]).filter((x) => x[0] > 0);
  const tSec = (performance.now() - br.t0) / 1000;
  if (live.length <= 1 && tSec > 3) return endBr(live.length ? live[0][1] : -1);
  if (force || tSec > br.dur + 25) {
    const k = brTeamKills(), rank = a.map((n, t) => [n, k[t], t]).sort((x, y) => (y[0] - x[0]) || (y[1] - x[1]));
    endBr(rank[0][0] === rank[1][0] && rank[0][1] === rank[1][1] ? -1 : rank[0][2]);
  }
}
function brView() {
  page = 'br';
  $('#ttl').textContent = '3D 배틀로얄 · ' + br.nt + '팀';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div></div>
    <div class="panel rank"><h3>팀 현황</h3><div id="tmx" style="display:flex;flex-direction:column;gap:8px"></div>
      <h3 style="margin-top:12px">소식</h3><div id="feed" class="feed"></div>
      <div class="btns"><button class="bt" id="stop">경기 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 경기를 끝낼까요? 남은 사람이 많은 팀이 이겨요.')) brCheck(true); };
  const cv = $('#map'), g = cv.getContext('2d'), obs = obstacles();
  let uiT = 0, chkT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, sc = (Math.min(W, H) / 2 - 16 * dpr) / (AR + 4), cx = W / 2, cz = H / 2;
    const X = (x) => cx + x * sc, Z = (z) => cz + z * sc;
    const css = getComputedStyle(document.documentElement);
    g.clearRect(0, 0, W, H);
    g.fillStyle = css.getPropertyValue('--line'); g.beginPath(); g.arc(cx, cz, AR * sc, 0, 7); g.fill();
    g.fillStyle = css.getPropertyValue('--mut'); g.globalAlpha = 0.45;
    for (const o of obs) { g.beginPath(); g.arc(X(o[0]), Z(o[1]), Math.max(2, o[2] * sc), 0, 7); g.fill(); }
    g.globalAlpha = 1;
    const tSec = br.t0 ? (now - br.t0) / 1000 : 0, zn = zone(tSec, br.dur, game.round || 1);
    g.strokeStyle = '#ff3df2'; g.lineWidth = 4 * dpr; g.setLineDash([12 * dpr, 8 * dpr]); g.beginPath(); g.arc(X(zn.x), Z(zn.z), zn.r * sc, 0, 7); g.stroke(); g.setLineDash([]);
    g.font = `700 ${13 * dpr}px "Noto Sans KR",sans-serif`; g.textAlign = 'center';
    for (const id in br.teams) {
      const s = snap[id], d = s && s[2]; if (!d || d.x == null) continue;
      const px = X(d.x), pz = Z(d.z), al = brAlive(id), col = teamColor(br.teams[id]);
      if (!al) { g.strokeStyle = col; g.lineWidth = 3 * dpr; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(px - 6 * dpr, pz - 6 * dpr); g.lineTo(px + 6 * dpr, pz + 6 * dpr); g.moveTo(px + 6 * dpr, pz - 6 * dpr); g.lineTo(px - 6 * dpr, pz + 6 * dpr); g.stroke(); g.globalAlpha = 1; continue; }
      g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(px, pz, 8 * dpr, 0, 7); g.fill(); g.stroke();
      if (br.heal.includes(id)) { g.fillStyle = '#fff'; g.fillRect(px - 5 * dpr, pz - 1.5 * dpr, 10 * dpr, 3 * dpr); g.fillRect(px - 1.5 * dpr, pz - 5 * dpr, 3 * dpr, 10 * dpr); }
      g.fillStyle = css.getPropertyValue('--tx'); g.fillText((br.heal.includes(id) ? '✚ ' : '') + s[0], px, pz - 13 * dpr);
    }
    $('#tm').textContent = br.t0 ? '남은 시간 ' + fmtClock(Math.max(0, br.dur - tSec)) : Math.max(1, 3 - Math.floor((now - (br.cT || (br.cT = now))) / 1000));
    if (now - uiT > 300) { uiT = now; brSide(); }
    if (now - chkT > 1000) { chkT = now; brCheck(); }
  };
  raf = requestAnimationFrame(draw);
}
function fmtClock(s) { s = Math.ceil(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function brSide() {
  const [a, all] = brTeamAlive(), k = brTeamKills();
  $('#tmx').innerHTML = a.map((n, t) => `<div class="tcard ${n ? '' : 'out'}" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span class="bar"><i style="width:${all[t] ? (n / all[t]) * 100 : 0}%"></i></span><span>${n}/${all[t]}명 · ${k[t]}명 물리침</span></div>`).join('');
  $('#feed').innerHTML = br.feed.map(([a1, t1, b1, t2]) => `<div>${a1 ? `<b style="color:${teamColor(t1)}">${esc(a1)}</b> → ` : ''}<b style="color:${teamColor(t2)}">${esc(b1)}</b> 탈락</div>`).join('') || '<div class="mut">아직 소식이 없어요.</div>';
}
function endBr(win) {
  if (page !== 'br') return;
  cancelAnimationFrame(raf);
  const [a, all] = brTeamAlive(), k = brTeamKills();
  const top = Object.entries(br.kills).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id, n]) => [id, nameOf(id), n]);
  const res = { win, alive: a, kills: k, top };
  setG({ ...game, ph: 'end', res });
  beep(1200, 0.3, 'triangle');
  page = 'res';
  $('#ttl').textContent = '경기 결과';
  const members = (t) => Object.keys(br.teams).filter((id) => br.teams[id] === t).map((id) => `<span class="chip" style="${br.dead.has(id) ? 'opacity:.5' : ''}">${esc(nameOf(id))}${br.kills[id] ? ` <small>${br.kills[id]}</small>` : ''}</span>`).join('');
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 승리!' : '비겼어요!'}</div>
    ${top.length ? `<div class="mvp">가장 많이 물리친 친구: ${top.map((x, i) => `<b>${i + 1}. ${esc(x[1])} (${x[2]}명)</b>`).join(' ')}</div>` : ''}
    <div class="reslist">${a.map((n, t) => `<div class="tcard ${t === win ? 'win' : ''}" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>남은 ${n}/${all[t]}명 · ${k[t]}명 물리침</span><div class="chips" style="justify-content:flex-start;margin-top:6px">${members(t)}</div></div>`).join('')}</div>
    <div class="btns"><button class="bt main big" id="again">한 번 더</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startBr(); };
  $('#home').onclick = lobby;
}

// 팀 나누기: 이미 팀이 있으면 그대로 두고, 새로 온 친구만 사람이 적은 팀에
let phaseT = 0;
function mixTeams(old, nt) {
  const teams = {}, cnt = new Array(nt).fill(0), here = list.map((p) => p[0]);
  if (old) for (const id of here) if (old[id] != null && old[id] < nt) { teams[id] = old[id]; cnt[old[id]]++; }
  for (const id of here.filter((x) => teams[x] == null).sort(() => Math.random() - 0.5)) { const t = cnt.indexOf(Math.min(...cnt)); teams[id] = t; cnt[t]++; }
  return teams;
}
function keepTeams(old, nt) {
  const teams = seatTeams(nt), cnt = new Array(nt).fill(0);
  const here = list.map((p) => p[0]);
  for (const id in teams) cnt[teams[id]]++;
  for (const id of here.filter((x) => teams[x] == null)) if (old && old[id] != null && old[id] < nt) { teams[id] = old[id]; cnt[old[id]]++; }
  for (const id of here.filter((x) => teams[x] == null).sort(() => Math.random() - 0.5)) { const t = cnt.indexOf(Math.min(...cnt)); teams[id] = t; cnt[t]++; }
  return teams;
}
// 모둠 정하기: 칠판에서 이름을 끌어 모둠에 놓아요. 이 방에서만 쓰고 저장하지 않아요.
function seatTeams(nt) {   // 모둠을 그대로, 또는 모둠끼리 묶어 nt팀으로
  const here = list.filter((p) => seat[p[0]] != null && seat[p[0]] < seatN), out = {};
  if (nt === seatN) { here.forEach((p) => (out[p[0]] = seat[p[0]])); return out; }
  const sz = new Array(seatN).fill(0), map = {}, cnt = new Array(nt).fill(0); here.forEach((p) => sz[seat[p[0]]]++);
  [...sz.keys()].filter((g) => sz[g]).sort((a, b) => sz[b] - sz[a]).forEach((g) => { const t = cnt.indexOf(Math.min(...cnt)); map[g] = t; cnt[t] += sz[g]; });
  here.forEach((p) => (out[p[0]] = map[seat[p[0]]]));
  return out;
}
function dragBoard(el, nt, cur, move) {
  const box = (g, lab, col) => { const m = list.filter((p) => (cur[p[0]] ?? -1) === g); return `<div class="dgb${g < 0 ? ' none' : ''}" data-g="${g}" style="--s:${col}"><b>${lab} <small>${m.length}명</small></b>${m.map((p) => `<span class="dgc" data-id="${esc(p[0])}">${esc(p[1])}</span>`).join('')}</div>`; };
  el.innerHTML = `<div class="dgw">${[...Array(nt)].map((_, t) => box(t, t + 1 + '모둠', TW_COL[t])).join('')}</div>${box(-1, '아직 안 정한 친구', '#94a3b8')}`;
  let sel = null, st = null, gh = null;
  const end = () => { if (gh) gh.remove(); gh = null; st = null; drg = 0; };
  el.onpointerdown = (e) => { const c = e.target.closest('.dgc'); if (!c) return; st = { c, x: e.clientX, y: e.clientY }; try { c.setPointerCapture(e.pointerId); } catch (x) {} };
  el.onpointermove = (e) => { if (!st) return; if (!gh && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8) { drg = 1; gh = st.c.cloneNode(true); gh.className = 'dgc ghost'; document.body.appendChild(gh); st.c.classList.add('lift'); } if (gh) gh.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`; };
  el.onpointerup = (e) => {
    if (!st) return; const c = st.c, was = !!gh; end();
    if (was) { const b = document.elementFromPoint(e.clientX, e.clientY); const d = b && b.closest('.dgb'); move(c.dataset.id, d ? +d.dataset.g : cur[c.dataset.id] ?? -1); return; }
    if (sel === c) { c.classList.remove('sel'); sel = null; } else { if (sel) sel.classList.remove('sel'); sel = c; c.classList.add('sel'); }
  };
  el.onpointercancel = () => { if (st) st.c.classList.remove('lift'); end(); };
  el.onclick = (e) => { if (e.target.closest('.dgc')) return; const d = e.target.closest('.dgb'); if (d && sel) move(sel.dataset.id, +d.dataset.g); };
}
function seatDraw() { const el = $('#dg'); if (el) dragBoard(el, seatN, seat, (id, g) => { if (g < 0 || g >= seatN) delete seat[id]; else seat[id] = g; seatDraw(); }); }
function seatView() {
  page = 'seat'; $('#ttl').textContent = '모둠 정하기';
  view.innerHTML = `<div class="bwrap res"><div class="panel tk seatp"><h2 class="tkh">모둠 정하기</h2>
    <p class="tkp">들어온 친구 이름을 끌어서 앉은 모둠에 놓아요. 이름을 누르고 모둠을 눌러도 돼요. 팀 게임은 모둠끼리 묶어서 팀을 나눠요.</p>
    <div class="seg" id="seatn">${[2, 3, 4, 5, 6, 7].map((n) => `<button data-n="${n}" class="${n === seatN ? 'on' : ''}">${n}모둠</button>`).join('')}</div>
    <div id="dg" class="dg"></div>
    <div class="btns"><button class="bt" id="seatR">남은 친구 채우기</button><button class="bt" id="seatC">모두 비우기</button><button class="bt main big" id="seatOk">다 됐어요</button></div></div></div>`;
  $('#seatn').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; seatN = +b.dataset.n; localStorage.setItem('cg_seatn', seatN); [...$('#seatn').children].forEach((x) => x.classList.toggle('on', x === b)); seatDraw(); };
  $('#seatR').onclick = () => { const cnt = new Array(seatN).fill(0); list.forEach((p) => { if (seat[p[0]] < seatN) cnt[seat[p[0]]]++; }); shuffle(list.filter((p) => !(seat[p[0]] < seatN)).map((p) => p[0])).forEach((id) => { const g = cnt.indexOf(Math.min(...cnt)); seat[id] = g; cnt[g]++; }); seatDraw(); };
  $('#seatC').onclick = () => { seat = {}; seatDraw(); };
  $('#seatOk').onclick = lobby;
  seatDraw();
}
function scoreBoard(score, unit = '점') { return `<div class="score">${score.map((v, t) => `<span style="--c:${teamColor(t)}"><b>${TEAMS[t][0]}</b>${v}${unit}</span>`).join('')}</div>`; }

// ───────── 3D 숨바꼭질 (팀전) ─────────
let hs = null, hsKeep = null;   // hsKeep: 판이 바뀌어도 남는 팀·점수
function startHs() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const teams = mixTeams(hsKeep && hsKeep.teams, 2);   // 모둠과 상관없이 한 명씩 무작위로 섞어요
  hsKeep = hsKeep || { score: [0, 0], n: 0 }; hsKeep.teams = teams;
  const hideTeam = hsKeep.n % 2; hsKeep.n++;
  hs = { teams, hideTeam, caught: new Set(), feed: [], got: {}, dur: hsSec, hideSec: 30, ph: 'count', tEnd: 0, names: Object.fromEntries(list.map((p) => [p[0], p[1]])) };
  snap = {};
  setG({ g: 'hide3d', ph: 'count', round: (game.round || 0) + 1, teams, hideTeam, hideSec: hs.hideSec, dur: hs.dur, caught: [] }, true);
  beep(520, 0.12);
  hsView();
  clearTimeout(phaseT);
  phaseT = setTimeout(() => {
    setG({ ...game, ph: 'hide', tHide: Date.now() }); hs.ph = 'hide'; hs.tEnd = performance.now() + hs.hideSec * 1000; beep(700, 0.2);
    phaseT = setTimeout(() => { setG({ ...game, ph: 'seek', tSeek: Date.now() }); hs.ph = 'seek'; hs.tEnd = performance.now() + hs.dur * 1000; beep(900, 0.25); }, hs.hideSec * 1000);
  }, 3000);
}
function hsHiders() { return Object.keys(hs.teams).filter((id) => hs.teams[id] === hs.hideTeam); }
function hsLeft() { return hsHiders().filter((id) => !hs.caught.has(id) && (snap[id] || list.some((p) => p[0] === id))).length; }
function hsEv(m) {
  if (!hs || game.ph !== 'seek' || !m.d || !m.d.catch) return;
  const id = m.id, tg = m.d.catch;
  if (hs.teams[id] !== 1 - hs.hideTeam || hs.teams[tg] !== hs.hideTeam || hs.caught.has(tg)) return;
  const a = snap[id] && snap[id][2], b = snap[tg] && snap[tg][2];
  if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > 10) return;
  hs.caught.add(tg); hs.got[id] = (hs.got[id] || 0) + 1;
  hs.feed.unshift([nameOf(id), nameOf(tg)]); hs.feed.length = Math.min(hs.feed.length, 8);
  send({ t: 'to', id: tg, d: { caught: 1, bn: nameOf(id) } }); send({ t: 'to', id, d: { got: 1 } });
  setG({ ...game, caught: [...hs.caught] });
  beep(1100, 0.15, 'triangle');
  if (hsLeft() === 0) endHs();
}
function hsView() {
  page = 'hs';
  $('#ttl').textContent = '3D 숨바꼭질';
  view.innerHTML = `<div class="bwrap res"><div class="panel hsb">
    <div class="hsph" id="hsph">준비</div><div class="hstm" id="hstm"></div>
    <div class="hsteams">
      <div class="tcard" style="--c:${teamColor(hs.hideTeam)}"><b>${teamName(hs.hideTeam)} · 숨는 팀</b><div class="big" id="hsl">0</div><span>명 숨어 있어요</span></div>
      <div class="tcard" style="--c:${teamColor(1 - hs.hideTeam)}"><b>${teamName(1 - hs.hideTeam)} · 찾는 팀</b><div class="big" id="hsg">0</div><span>명 찾았어요</span></div>
    </div>
    <div id="hsfeed" class="feed" style="align-items:center"></div>
    <div id="hssc"></div>
    <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div>
  </div></div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요?')) endHs(); };
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const left = Math.max(0, (hs.tEnd - now) / 1000);
    $('#hsph').textContent = { count: '곧 시작해요', hide: '숨는 시간', seek: '찾는 시간' }[hs.ph] || '';
    $('#hstm').textContent = hs.ph === 'count' ? '' : fmtClock(left);
    $('#hsl').textContent = hsLeft(); $('#hsg').textContent = hs.caught.size;
    $('#hsfeed').innerHTML = hs.feed.map(([a, b]) => `<div><b style="color:${teamColor(1 - hs.hideTeam)}">${esc(a)}</b>이(가) <b style="color:${teamColor(hs.hideTeam)}">${esc(b)}</b>을(를) 찾았어요</div>`).join('');
    $('#hssc').innerHTML = scoreBoard(hsKeep.score, "승");
    if (hs.ph === 'seek' && left <= 0) endHs();
  };
  raf = requestAnimationFrame(tick);
}
function endHs() {
  if (page !== 'hs') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  // 한 명이라도 끝까지 숨으면 숨는 팀, 다 잡으면 찾는 팀이 이겨요
  const left = hsLeft(), got = hs.caught.size, win = left > 0 ? hs.hideTeam : 1 - hs.hideTeam, pts = [0, 0];
  pts[win] = 1; hsKeep.score[win]++;
  setG({ ...game, ph: 'end', res: { win, hidLeft: left, got, pts } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '숨바꼭질 결과';
  const best = Object.entries(hs.got).sort((a, b) => b[1] - a[1])[0];
  const survivors = hsHiders().filter((id) => !hs.caught.has(id)).map(nameOf);
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 이번 판 승리!' : '이번 판은 비겼어요'}</div>
    <div class="mvp">${left ? `${teamName(hs.hideTeam)} ${left}명이 끝까지 숨었어요` : `${teamName(1 - hs.hideTeam)}이 모두 찾았어요`} · 찾은 친구 ${got}명</div>
    ${survivors.length ? `<div class="mvp">끝까지 숨은 친구: ${survivors.map((n) => `<b>${esc(n)}</b>`).join(' ')}</div>` : ''}
    ${best ? `<div class="mvp">가장 많이 찾은 친구: <b>${esc(nameOf(best[0]))} (${best[1]}명)</b></div>` : ''}
    <h3 style="text-align:center;margin:14px 0 6px">전체 점수</h3>${scoreBoard(hsKeep.score, "승")}
    <div class="btns"><button class="bt main big" id="again">역할 바꿔 다음 판</button><button class="bt big" id="mix">팀 다시 섞기</button><button class="bt big" id="reset">점수 처음부터</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startHs(); };
  $('#mix').onclick = () => { hsKeep = null; lobby(); startHs(); };
  $('#reset').onclick = () => { if (confirm('팀과 점수를 처음부터 다시 할까요?')) { hsKeep = null; lobby(); } };
  $('#home').onclick = lobby;
}

// ───────── 상대 팀 대표 방해하기 ─────────
let jm = null, jmKeep = null;   // jmKeep: 팀, 점수, 대표 순서
function startJm() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const nt = Math.min(jNt, list.length);
  if (!jmKeep || jmKeep.nt !== nt) jmKeep = { nt, score: new Array(nt).fill(0), heat: 0, teams: null };
  const teams = keepTeams(jmKeep.teams, nt); jmKeep.teams = teams;
  const runners = {};
  for (let t = 0; t < nt; t++) { const mem = Object.keys(teams).filter((id) => teams[id] === t).sort(); if (mem.length) runners[t] = mem[jmKeep.heat % mem.length]; }
  jmKeep.heat++;
  const names = Object.fromEntries(list.map((p) => [p[0], p[1]]));
  jm = { teams, nt, runners, names, fins: [], cd: {}, ch: {}, flash: [], t0: 0, ph: 'count' };
  snap = {};
  setG({ g: 'jam', ph: 'count', round: (game.round || 0) + 1, teams, nt, runners, names }, true);
  beep(520, 0.12);
  jmView();
  clearTimeout(phaseT);
  phaseT = setTimeout(() => { jm.ph = 'run'; jm.t0 = performance.now(); setG({ ...game, ph: 'run', t0: Date.now() }); beep(880, 0.25); }, 3000);
}
function jmEv(m) {
  if (!jm || game.ph !== 'run') return;
  const d = m.d || {}, id = m.id, my = jm.teams[id], now = performance.now();
  if (d.fin) { const t = Object.keys(jm.runners).find((k) => jm.runners[k] === id); if (t != null && !jm.fins.some((f) => f[0] == t)) { jm.fins.push([+t, d.fin]); beep(1000 + jm.fins.length * 60, 0.15, 'triangle'); if (jm.fins.length === 1) { clearTimeout(phaseT); phaseT = setTimeout(endJm, 25000); } if (jm.fins.length >= Object.keys(jm.runners).length) setTimeout(endJm, 1200); } return; }
  if (my == null || Object.values(jm.runners).includes(id)) return;
  if (d.cheer) { if (now - (jm.ch[id] || 0) < 4500) return; jm.ch[id] = now; const r = jm.runners[my]; if (r) send({ t: 'to', id: r, d: { boost: 1 } }); return; }
  if (d.thr != null) {
    const t = +d.thr, r = jm.runners[t]; if (!r || t === my || now - (jm.cd[id] || 0) < 2300) return;
    jm.cd[id] = now;
    const p = (snap[r] && snap[r][2] && snap[r][2].p) || 0; if (p > JLEN - 50 || jm.fins.some((f) => f[0] === t)) return;
    const lane = Math.max(0, Math.min(2, d.lane | 0)), kind = Math.random() < 0.5 ? 0 : 1;
    send({ t: 'to', id: r, d: { obs: [lane, Math.round(p + 45), kind], bn: nameOf(id) } });
    jm.flash.push([t, p + 45, lane, now, nameOf(id), my]);
  }
}
function jmView() {
  page = 'jm';
  $('#ttl').textContent = '대표 방해하기';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div></div>
    <div class="panel rank"><h3>이번 판 대표</h3><div id="jrun" style="display:flex;flex-direction:column;gap:8px"></div>
      <h3 style="margin-top:12px">전체 점수</h3><div id="jsc"></div>
      <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요?')) endJm(); };
  const cv = $('#map'), g = cv.getContext('2d'), fixed = course(game.round || 1);
  let uiT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, css = getComputedStyle(document.documentElement);
    g.clearRect(0, 0, W, H);
    const ts = Object.keys(jm.runners).map(Number), rowH = (H - 60 * dpr) / Math.max(1, ts.length), x0 = 70 * dpr, x1 = W - 30 * dpr;
    const X = (d) => x0 + (x1 - x0) * Math.min(1, d / JLEN);
    ts.forEach((t, k) => {
      const y = 50 * dpr + k * rowH, lh = (rowH - 18 * dpr) / 3, col = teamColor(t);
      g.fillStyle = css.getPropertyValue('--bg'); g.fillRect(x0, y, x1 - x0, lh * 3);
      g.strokeStyle = col; g.lineWidth = 3 * dpr; g.strokeRect(x0, y, x1 - x0, lh * 3);
      g.fillStyle = css.getPropertyValue('--line'); for (const l of [1, 2]) g.fillRect(x0, y + lh * l - 1, x1 - x0, 2);
      for (const o of fixed) { g.fillStyle = o[2] ? '#64748b' : '#facc15'; g.fillRect(X(o[0]) - 3 * dpr, y + lh * o[1] + lh * 0.2, 6 * dpr, lh * 0.6); }
      for (const f of jm.flash) if (f[0] === t) { const age = (now - f[3]) / 1000; g.fillStyle = teamColor(f[5]); g.globalAlpha = Math.max(0.35, 1 - age / 4); g.fillRect(X(f[1]) - 5 * dpr, y + lh * f[2] + lh * 0.1, 10 * dpr, lh * 0.8); g.globalAlpha = 1; }
      g.fillStyle = '#fff'; g.fillRect(x1 - 4 * dpr, y, 4 * dpr, lh * 3);
      const rid = jm.runners[t], d = (snap[rid] && snap[rid][2]) || {};
      const px = X(d.p || 0), py = y + lh * ((d.ln != null ? d.ln : 1) + 0.5) - (d.j ? lh * 0.4 : 0);
      g.fillStyle = col; g.strokeStyle = d.st ? '#f87171' : '#fff'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(px, py, Math.min(16 * dpr, lh * 0.42), 0, 7); g.fill(); g.stroke();
      g.font = `800 ${15 * dpr}px "Noto Sans KR",sans-serif`; g.textAlign = 'right'; g.fillStyle = col; g.fillText(TEAMS[t][0], x0 - 10 * dpr, y + lh * 1.6);
      g.textAlign = 'center'; g.fillStyle = css.getPropertyValue('--tx'); g.fillText(nameOf(rid), px, py - 20 * dpr);
    });
    jm.flash = jm.flash.filter((f) => now - f[3] < 8000);
    $('#tm').textContent = jm.t0 ? fmtTime(now - jm.t0) : Math.max(1, 3 - Math.floor((now - (jm.cT || (jm.cT = now))) / 1000));
    if (jm.t0 && now - jm.t0 > 120000) endJm();
    if (now - uiT > 300) {
      uiT = now;
      $('#jrun').innerHTML = ts.map((t) => { const f = jm.fins.findIndex((x) => x[0] === t); return `<div class="tcard" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>${esc(nameOf(jm.runners[t]))} ${f >= 0 ? `· ${f + 1}등 도착 (${fmtTime(jm.fins[f][1])})` : ''}</span></div>`; }).join('');
      $('#jsc').innerHTML = scoreBoard(jmKeep.score);
    }
  };
  raf = requestAnimationFrame(draw);
}
function endJm() {
  if (page !== 'jm') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  const ts = Object.keys(jm.runners).map(Number);
  const rest = ts.filter((t) => !jm.fins.some((f) => f[0] === t)).sort((a, b) => ((snap[jm.runners[b]] || [])[2] || {}).p - ((snap[jm.runners[a]] || [])[2] || {}).p || 0);
  const order = jm.fins.map((f) => f[0]).concat(rest), pts = new Array(jm.nt).fill(0);
  order.forEach((t, i) => { pts[t] = jm.fins.some((f) => f[0] === t) ? ts.length - i : Math.max(0, ts.length - i - 1); jmKeep.score[t] += pts[t]; });
  setG({ ...game, ph: 'end', res: { order, pts } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '대표 방해하기 결과';
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${teamColor(order[0])}">${teamName(order[0])} 1등!</div>
    <div class="reslist">${order.map((t, i) => `<div class="tcard ${i === 0 ? 'win' : ''}" style="--c:${teamColor(t)}"><b>${i + 1}등 ${teamName(t)}</b><span>${esc(nameOf(jm.runners[t]))} · +${pts[t]}점</span></div>`).join('')}</div>
    <h3 style="text-align:center;margin:14px 0 6px">전체 점수</h3>${scoreBoard(jmKeep.score)}
    <div class="btns"><button class="bt main big" id="again">다음 대표로 한 판 더</button><button class="bt big" id="reset">점수 처음부터</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startJm(); };
  $('#reset').onclick = () => { if (confirm('팀과 점수를 처음부터 다시 할까요?')) { jmKeep = null; lobby(); } };
  $('#home').onclick = lobby;
}

// ───────── 3D 축구 (팀전) — 공은 칠판이 굴려요 ─────────
let sc = null, scKeep = null;
function scLate() {   // 경기 중에 늦게 들어오거나 다시 들어온 친구도 적은 쪽 팀에 넣어요
  if (!sc || game.g !== 'soc3d' || game.ph === 'end') return;
  const cnt = [0, 0]; let ch = 0;
  for (const id in sc.teams) cnt[sc.teams[id]]++;
  const humans = (k) => Object.keys(sc.teams).filter((x) => sc.teams[x] === k && !(sc.bots && x in sc.bots)).length;
  for (const p of list) if (sc.teams[p[0]] == null && !(sc.bench && p[0] in sc.bench)) { const k = humans(0) <= humans(1) ? 0 : 1; ch = 1; if (sc.bench && scFull && humans(k) >= (SC_FULL[sc.sp] || 99)) { sc.bench[p[0]] = { side: k, since: performance.now() }; continue; } sc.teams[p[0]] = k; cnt[k]++; const bot = sc.bots && Object.keys(sc.bots).find((x) => sc.teams[x] === k); if (bot) { delete sc.teams[bot]; delete sc.bots[bot]; } }
  if (!ch) return;
  const mt = { ...game.teams }; for (const id in sc.teams) mt[id] = sc.pair ? sc.pair[sc.teams[id]] : sc.teams[id];
  if (sc.bench) for (const id in mt) if (!(id in sc.teams)) delete mt[id];
  setG({ ...game, teams: mt, bench: sc.bench ? Object.keys(sc.bench) : [] });
}
const SP_NAME = { soc: '3D 축구', foot: '3D 미식축구', bask: '3D 농구', volley: '3D 배구', base: '3D 야구' };
function pracGo() { if (!list.length || page === 'sc' || pracGo.t) return; pracGo.t = setTimeout(() => { pracGo.t = 0; if (page !== 'sc' && list.length) startSc(prac); }, page === 'lobby' ? 600 : 9000); }
if (prac) setInterval(pracGo, 2000);
function startSc(sp = 'foot') {
  actx();
  if (list.length < 2 && !prac) { alert('두 명 넘게 들어와야 해요.'); return; }
  const teams = keepTeams(scKeep && scKeep.teams, 2);
  for (;;) {   // 두 팀 인원 차이가 2명 이상이면 많은 쪽에서 한 명씩 옮겨요
    const ids = Object.keys(teams), a = ids.filter((id) => teams[id] === 0), b = ids.filter((id) => teams[id] === 1);
    if (Math.abs(a.length - b.length) < 2) break;
    const big = a.length > b.length ? a : b; teams[big[Math.floor(Math.random() * big.length)]] = a.length > b.length ? 1 : 0;
  }
  if (scKeep && scKeep.sp !== sp) scKeep = null;
  scKeep = scKeep || { wins: [0, 0], sp }; scKeep.teams = teams;
  sc = { sp, teams: { ...teams }, sc: [0, 0], n: 0, gl: null, b: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }, last: null, goals: {}, feed: [], pause: 0, cd: {}, dur: scMin * 60, tEnd: 0, ph: 'count', pubT: 0 };
  snap = {};
  if (sp === 'base') { const f = Math.random() < 0.5 ? 0 : 1; sc.bb = { bt: f, first: f, inn: bInn, outs: 0, st: 0, idx: [0, 0], done: [0, 0], next: 0, bases: [0, 0, 0], bm: '', bmN: 0 }; sc.dur = 3600; }
  sc.ko = sp === 'bask' ? -1 : Math.random() < 0.5 ? 0 : 1; sc.srv = sc.ko; scAddBots();
  setG({ g: 'soc3d', ph: 'count', round: (game.round || 0) + 1, teams: sc.teams, bench: Object.keys(sc.bench), dur: sc.dur, lv: scLv, sp, ko: sc.ko }, true);
  beep(520, 0.12);
  scView();
  clearTimeout(phaseT);
  phaseT = setTimeout(() => { sc.ph = 'play'; scReset(sc.ko); sc.tEnd = performance.now() + sc.dur * 1000; setG({ ...game, ph: 'play', t0: Date.now() }); beep(880, 0.25); whistle(1); crowdOn(); }, 3000);
}
function scPos(id) { if (sc && sc.bots && sc.bots[id]) return sc.bots[id]; const d = snap[id] && snap[id][2]; return d && d.x != null ? d : null; }
function scEv(m) {
  if (!sc || sc.ph !== 'play' || !m.d || sc.pause) return;
  const id = m.id, t = sc.teams[id], d = scPos(id), now = performance.now(), B = sc.b;
  { const D = m.d, V = sc.vb, c = D.pass ? (sc.sp === 'soc' ? 'k' : 'u') : sc.sp === 'base' ? (D.pitch ? 'p' : D.bunt ? 0 : 's') : sc.sp === 'volley' ? (V && V.spike && d && Math.abs(d.x) < 4 ? 'j' : !V || !V.n ? 'd' : V.n === 1 ? 'u' : 'j') : sc.sp === 'bask' ? (D.shoot || sc.shot ? 'j' : 'r') : D.tackle ? 'd' : sc.sp === 'foot' ? 'r' : 'k';   // 폰에 보여 줄 몸 동작
    if (c && t != null) { sc.act = sc.act || {}; sc.actN = (sc.actN || 0) + 1; sc.act[id] = [c, sc.actN, now]; } }
  if (sc.sp === 'volley') return vbHit(id, t, d, m);
  if (sc.sp === 'base') return bbSwing(id, m.d);
  if (sc.sp === 'soc') {   // 축구: 공 가까이서 슛·패스
    if (m.d.tackle && d && Math.hypot(B.x - d.x, B.z - d.z) < 4.6 && now - (sc.cd[id] || 0) > 700 && !(sc.rest && now < sc.rest.until)) {   // 태클: 몸을 날려 공을 쳐내요
      { let op = null, od2 = 1.8; for (const q in sc.teams) { if (sc.teams[q] === t) continue; const pq = scPos(q); if (pq) { const L = Math.hypot(B.x - pq.x, B.z - pq.z); if (L < od2) { od2 = L; op = q; } } }   // 공 대신 사람을 걸면 반칙
        const pq = op && scPos(op); if (op && !(sc.bots && id in sc.bots) && Math.hypot(B.x - d.x, B.z - d.z) > 3.4 && od2 < 1.3 && Math.hypot(pq.x - d.x, pq.z - d.z) < 1.8 && Math.random() < 0.35) { sc.cd[id] = now; const dg = t === 0 ? -FX : FX, box = Math.abs(B.x - dg) < 16 && Math.abs(B.z) < Math.min(FZ - 2, 20); Object.assign(B, { x: box ? dg + (t === 0 ? 11 : -11) : B.x, z: box ? 0 : B.z, vx: 0, vz: 0 }); sc.lob = null; sc.rest = { t: 1 - t, until: now + 2500 }; sc.last = null; bbMsg(box ? '반칙! 페널티킥' : '반칙! 프리킥'); whistle(2); return; } }
      sc.cd[id] = now; const a = +m.d.h || 0; B.vx = Math.sin(a) * 11 + (Math.random() - 0.5) * 4; B.vz = Math.cos(a) * 11 + (Math.random() - 0.5) * 4; sc.last = id; sc.lastLock = now + 450; sc.lob = null; bbMsg('태클!'); beep(160, 0.12, 'square'); return;
    }
    if (!d || Math.hypot(B.x - d.x, B.z - d.z) > 2.8 || now - (sc.cd[id] || 0) < 300) return; sc.cd[id] = now;
    if (sc.rest && performance.now() < sc.rest.until && sc.rest.t >= 0 && t !== sc.rest.t) return;   // 스로인·코너킥·골킥은 받은 팀만
    sc.rest = null;
    const pp = Math.max(0.2, Math.min(1, m.d.p == null ? 0.7 : +m.d.p));
    let a = +d.h || 0; { const gx = t === 0 ? FX : -FX; let df = a - Math.atan2(gx - B.x, -B.z); while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; if (Math.abs(df) < 0.3 && Math.abs(gx - B.x) < 30) a -= df * 0.35; }   // 골대를 꽤 바르게 보고 찼을 때만 살짝 도와줘요
    a += (Math.random() - 0.5) * 0.25 * pp; let v = 16 + 26 * pp;   // 세게 찰수록 방향이 조금씩 흔들려요
    if (m.d.pass) { const q = scPos(m.d.to); if (!q || sc.teams[m.d.to] !== t) return; a = Math.atan2(q.x - B.x, q.z - B.z); const L = Math.hypot(q.x - B.x, q.z - B.z); v = Math.min(30, L * 1.6 + 8);
      if (m.d.lob) { sc.lob = { t: 0, dur: Math.max(0.6, L / 20), fx: B.x, fz: B.z, tx: q.x, tz: q.z }; B.vx = B.vz = 0; sc.last = id; sc.lastLock = now + 450; bbMsg('로빙 패스'); beep(700, 0.08, 'triangle'); return; } }   // 길게 누르면 친구 머리 위로 띄워요
    sc.lob = null; B.vx = Math.sin(a) * v; B.vz = Math.cos(a) * v; sc.last = id; sc.lastLock = now + 450; beep(m.d.pass ? 640 : 300, 0.08, 'triangle'); return;
  }
  if (sc.sp === 'bask' && m.d.shoot && sc.own === id && d && !sc.shot) {   // 농구 슛: 가까울수록 잘 들어가고, 멀면 3점
    const hx = t === 0 ? FX - 3 : -(FX - 3), L = Math.hypot(hx - d.x, d.z), pw = m.d.p == null ? Math.min(1, L / 20) : +m.d.p, need = Math.max(0.25, Math.min(1, L / 20)), aim = Math.max(0.15, 1 - Math.abs(pw - need) * 2.2), ok = Math.random() < (L > 17 ? 0 : L > 13 ? 0.28 - (L - 13) * 0.06 : Math.max(0.3, Math.min(0.95, 1.05 - L / 18))) * aim;   // 거리에 맞는 세기로 던져야 잘 들어가요
    if (L > 17) bbMsg('너무 멀어요! 골대 가까이 가서 쏴요');
    sc.shot = { t, who: id, ok, pts: L > 13 ? 3 : 2, fx: B.x, fz: B.z, hx, tt: 0, dur: 0.7 + L / 22 }; sc.own = null; sc.nog[id] = now + 800; beep(700, 0.08, 'triangle'); return;
  }
  if (sc.sp === 'bask' && sc.shot && m.d.kick != null && d && t !== sc.shot.t && sc.shot.tt < sc.shot.dur * 0.45 && Math.hypot(B.x - d.x, B.z - d.z) < 4.5 && now - (sc.cd[id] || 0) > 600) {   // 블록: 날아가는 슛을 쳐내요
    sc.cd[id] = now; if (Math.random() < 0.5) { sc.shot = null; B.y = 0; sc.reb = { t: 0, dur: 0.6, fx: B.x, fz: B.z, tx: B.x - Math.sign(B.x) * (2 + Math.random() * 3), tz: B.z + (Math.random() - 0.5) * 5 }; sc.last = id; bbMsg('블록!'); beep(1200, 0.12, 'square'); } return;
  }
  if (m.d.kick == null) return;
  if (t == null || !d || now - (sc.cd[id] || 0) < 300) return;
  sc.cd[id] = now; sc.nog = sc.nog || {}; sc.fx = sc.fx || [];
  const o = sc.own;
  if (m.d.pass != null) {   // 패스: 고른 친구에게 정확히 날아가 바로 잡혀요
    const to = m.d.to, q = to && scPos(to);
    if (o !== id || !q || to === id || sc.teams[to] !== t) return;
    sc.own = null; sc.nog[id] = now + 600; sc.last = id;
    sc.fly = { to, t: 0, dur: Math.max(0.4, Math.hypot(q.x - B.x, q.z - B.z) / 20) };
    beep(640, 0.05, 'triangle', 0.03); return;
  }
  if (sc.fly || Math.hypot(B.x - d.x, B.z - d.z) > REACH + SC_LV[scLv][0] + 0.5) return;
  if (o && o !== id) {   // 태클: 상대 공을 뺏어요
    if (sc.teams[o] === t || now < (sc.safe || 0)) return;   // 공을 잡은 뒤 1초는 못 뺏어요
    sc.safe = now + SC_LV[scLv][1]; sc.own = id; sc.last = id; sc.nog[o] = now + 900; sc.cd[o] = now + 600;
    sc.fx.push([B.x, B.z, '#ffe14d', now]); beep(140, 0.18, 'square', 0.07); return;
  }
  if (!o && now > (sc.nog[id] || 0)) { sc.safe = now + SC_LV[scLv][1]; sc.own = id; sc.last = id; beep(760, 0.05, 'triangle', 0.03); }
}
const ZONE = 5;   // 끝 구역 깊이: 공을 든 채 여기 들어가면 득점
// ── 배구: 공이 떨어질 자리(노란 고리)에 서서 받기를 누르면 네트 너머로 넘어가요. 우리 쪽에 떨어지면 상대 점수 ──
const rnd = (a, b) => a + Math.random() * (b - a);
function vbSpot(side, near) { return near ? [side ? rnd(3, 10) : rnd(-10, -3), rnd(-(FZ - 7), FZ - 7)] : [side ? rnd(4, FX - 4) : rnd(-(FX - 4), -4), rnd(-(FZ - 4), FZ - 4)]; }
function vbFly(fx, fz, side, dur, n = 0, h = 8, y0 = 1) { const [tx, tz] = vbSpot(side, n > 0); sc.vb = { fx, fz, tx, tz, side, t: 0, dur, n, h, y0 }; sc.ld = [tx, tz]; }
function vbServe(s) { s = s == null ? (Math.random() < 0.5 ? 0 : 1) : s; const [x, z] = vbSpot(s); vbFly(x, z, 1 - s, 1.7, 0, 7, 2.2); }
function vbStep(dt) {
  const B = sc.b, V = sc.vb; if (!V) return scReset(sc.srv);
  V.t += dt; const k = Math.min(1, V.t / V.dur);
  if (sc.vbq && V.t >= V.dur * 0.25) { const q = sc.vbq; sc.vbq = null; for (const id in q) if (performance.now() - q[id][0] < 1000 && sc.vb === V) vbHit(id, sc.teams[id], scPos(id), q[id][1]); if (sc.vb !== V) return; }
  if (k >= 1) { const sv = Object.keys(sc.teams).find((x) => sc.teams[x] === V.side && x !== V.lt && !(sc.bots && x in sc.bots) && (() => { const q = scPos(x); return q && Math.hypot(q.x - V.tx, q.z - V.tz) < 2.4; })()); if (sv) { vbHit(sv, V.side, scPos(sv), { d: { p: 0.6 } }); if (sc.vb !== V) return; } }   // 떨어질 자리에 서 있으면 저절로 받아요
  B.x = V.fx + (V.tx - V.fx) * k; B.z = V.fz + (V.tz - V.fz) * k; B.y = Math.max(0, (V.y0 == null ? 1 : V.y0) * (1 - k) + 4 * (V.h || 8) * k * (1 - k)); B.vx = (V.tx - V.fx) / V.dur; B.vz = (V.tz - V.fz) / V.dur;
  if (k >= 1) { sc.bnc = { t: 0, vx: (V.tx - V.fx) / V.dur * 0.3, vz: (V.tz - V.fz) / V.dur * 0.3 }; sc.vb = null; sc.ld = 0; sc.srv = 1 - V.side; scScore(1 - V.side, sc.last || null); }   // 받지 못하면 넘긴 팀 점수
}
function vbHit(id, t, d, m) {
  const V = sc.vb; if (!V || !d || t !== V.side) return;
  const pw = Math.max(0.2, Math.min(1, m && m.d && m.d.p != null ? +m.d.p : 0.6));
  if (V.spike && V.t < V.dur * 0.4 && Math.abs(d.x) < 4 && Math.abs(d.z - sc.b.z) < 5) {   // 블로킹: 네트 앞에서 상대 스파이크를 막아요
    if (Math.random() < 0.55) { sc.last = id; vbFly(sc.b.x, sc.b.z, 1 - t, 0.65, 0, 1.2, 3); sc.vb.spike = 0; bbMsg('블로킹!'); beep(1200, 0.12, 'square'); }
    else { bbMsg('블로킹 실패'); V.blk = 1; }
    return;
  }
  if (Math.hypot(d.x - V.tx, d.z - V.tz) > 5) return;
  if (V.t < V.dur * 0.25) { (sc.vbq = sc.vbq || {})[id] = [performance.now(), m]; return; }   // 미리 누르면 기억했다가 받을 수 있을 때 받아요
  const n = V.n || 0;
  if (n > 0 && V.lt === id && !(sc.bots && id in sc.bots)) { sc.vb = null; sc.ld = 0; sc.srv = 1 - t; bbMsg('한 사람이 두 번 연속 쳤어요. 반칙!'); return scScore(1 - t, null); }   // 같은 사람이 연달아 칠 수 없어요
  sc.last = id;   // 리시브 → 토스 → 공격, 세 번 안에 넘겨요
  if (n === 0) { vbFly(sc.b.x, sc.b.z, t, 1.1 + Math.random() * 0.2, 1, 7 + Math.random() * 2); sc.vb.lt = id; bbMsg('리시브 · 1번째'); beep(660, 0.06, 'triangle'); }
  else if (n === 1) { const quick = pw < 0.4; vbFly(sc.b.x, sc.b.z, t, quick ? 0.6 : 1.05, 2, quick ? 3 : 7.5, 1.8); sc.vb.quick = quick; sc.vb.lt = id; bbMsg(quick ? '빠른 토스 · 2번째' : '높은 토스 · 2번째'); beep(760, 0.06, 'triangle'); }   // 짧게: 빠른 토스, 길게: 높은 토스
  else if (pw < 0.35) {   // 짧게 누르면 페인트: 네트 너머로 살짝
    const am = m && m.d && m.d.aim != null ? +m.d.aim : null, tx = (t ? -1 : 1) * (2 + Math.random() * 4), tz = am != null ? am * (FZ - 7) + (Math.random() - 0.5) * 6 : Math.max(-(FZ - 3), Math.min(FZ - 3, sc.b.z + (Math.random() - 0.5) * 10));
    sc.vb = { fx: sc.b.x, fz: sc.b.z, tx, tz, side: 1 - t, t: 0, dur: 1.1, n: 0, h: 1.6, y0: 3 }; sc.ld = [tx, tz]; bbMsg('페인트!'); beep(900, 0.06, 'triangle');
  } else {
    if (pw > 0.9 && Math.random() < 0.4) { sc.vb = null; sc.ld = 0; sc.srv = 1 - t; bbMsg('너무 세서 아웃!'); return scScore(1 - t, null); }   // 너무 세면 밖으로
    const quick = V.quick; vbFly(sc.b.x, sc.b.z, 1 - t, (1.05 - 0.45 * pw) * (quick ? 0.85 : 1), 0, 0.8, 3.8); sc.vb.spike = 1;
    if (m && m.d && m.d.aim != null) { sc.vb.tz = Math.max(-(FZ - 3), Math.min(FZ - 3, +m.d.aim * (FZ - 6) + (Math.random() - 0.5) * 6)); sc.ld = [sc.vb.tx, sc.vb.tz]; }   // 조이스틱 쪽으로
    bbMsg(quick ? '속공!' : pw > 0.7 ? '강스파이크!' : '스파이크!'); beep(800 + pw * 400, 0.1, 'square');
  }
}
// ── 야구: 공격 팀은 차례로 타자가 되어 '치기'로 공을 쳐요. 수비는 떨어질 자리에 먼저 가면 잡아요 ──
const BB_PL = -(FX - 7), BB_MD = -(FX - 24);
function bbMsg(t) { sc.bm = t; sc.bmN = (sc.bmN || 0) + 1; }
function bbBatters(side) { return Object.keys(sc.teams).filter((id) => sc.teams[id] === side && scPos(id)); }
function bbNextBatter() { const b = sc.bb; b.bl = 0; const A = bbBatters(b.bt), F = A.filter((x) => !b.bases.includes(x)), L = F.length ? F : A; b.batter = L.length ? L[b.idx[b.bt]++ % L.length] : null; b.next = L.length > 1 ? L[b.idx[b.bt] % L.length] : 0; b.bases = b.bases.map((x) => x === b.batter ? 0 : x); b.st = 0; b.pitch = null; b.wait = 1.6; }
function bbOut(why) {
  const b = sc.bb; b.outs++; bbMsg(why);
  if (b.outs >= 3) { b.bases = [0, 0, 0]; scSub([0, 1], '공수 교대'); b.done[b.bt]++; b.bt = 1 - b.bt; b.outs = 0; bbMsg(why + ' 공수 교대!'); if (b.done[0] >= b.inn && b.done[1] >= b.inn) { sc.bbEnd = 1; return; } }   // 정한 회를 두 팀 모두 마치면 끝나요
  bbNextBatter();
}
function bbStep(dt) {
  const B = sc.b, b = sc.bb;
  if (!b.batter || !scPos(b.batter)) bbNextBatter();
  if (b.fly) {
    const F = b.fly; F.t += dt; const k = Math.min(1, F.t / F.dur);
    B.x = BB_PL + (F.tx - BB_PL) * k; B.z = F.tz * k; B.y = F.gr ? 0.4 + Math.abs(Math.sin(k * Math.PI * 3)) * 0.8 : 1 + Math.sin(k * Math.PI) * (6 + F.D / 6); B.vx = B.vz = 0;
    if (k >= 1) {
      b.fly = null; sc.ld = 0;
      if (F.hr) { const n = 1 + b.bases.filter(Boolean).length; b.bases = [0, 0, 0]; scScore(b.bt, b.batter, n); bbMsg(`홈런! ${n}점`); bbNextBatter(); return; }
      const nd = Object.keys(sc.teams).filter((id) => sc.teams[id] === 1 - b.bt && scPos(id)).length, cr = (3.2 + Math.max(0, 6 - nd) * 0.5) * (F.gr ? 1.6 : 1);   // 수비가 적으면 잡는 범위가 넓어져요
      const catcher = Object.keys(sc.teams).find((id) => sc.teams[id] === 1 - b.bt && (() => { const q = scPos(id); return q && Math.hypot(q.x - F.tx, q.z - F.tz) < cr; })());
      if (catcher) { sc.last = catcher; bbOut(nameOf(catcher) + (F.gr ? ' 땅볼 잡아 1루 아웃' : ' 잡았다! 아웃')); } else {   // 안타: 주자가 한 루(멀리 가면 두 루)씩 가고, 홈에 오면 점수
        const nb = F.D > 64 ? 3 : F.D > 52 ? 2 : 1, nw = [0, 0, 0]; let runs = 0;
        for (let i = 2; i >= 0; i--) if (b.bases[i]) { if (i + nb >= 3) runs++; else nw[i + nb] = b.bases[i]; }
        nw[nb - 1] = b.batter; b.bases = nw;
        if (runs) scScore(b.bt, b.batter, runs); bbMsg((nb > 2 ? '3루타!' : nb > 1 ? '2루타!' : '안타!') + (runs ? ` ${runs}점` : '')); if (CR) CR.boost = Math.max(CR.boost, 0.6); bbNextBatter();
      }
    }
    return;
  }
  if (b.wait > 0) { b.wait -= dt; Object.assign(B, { x: BB_MD, z: 0, y: 1.2 }); return; }
  if (!b.pitch) {   // 투수가 고를 때까지 3초 기다려요 (짧게: 직구, 길게: 변화구). 봇이나 안 고르면 저절로
    const pt = bbPitcher(); b.pt = pt; b.pw = (b.pw || 0) + dt;
    if (!b.pk && pt && !(pt in (sc.bots || {})) && b.pw < 3) { Object.assign(B, { x: BB_MD, z: 0, y: 1.2 }); return; }
    const kind = b.pk || (Math.random() < 0.5 ? 'f' : 'c'); b.pk = null; b.pw = 0;
    b.pitch = { t: 0, kind, dur: kind === 'f' ? 0.8 + Math.random() * 0.15 : 1.2 + Math.random() * 0.2, ball: Math.random() < 0.3, side: Math.random() < 0.5 ? -1 : 1, curve: kind === 'c' ? (Math.random() < 0.5 ? -1 : 1) : 0 };
    bbMsg(kind === 'f' ? '직구!' : '변화구!');
  }
  const P = b.pitch; P.t += dt; const k = P.t / P.dur;
  if (b.bunt === b.batter && !P.ball && k >= 0.95 && k < 1.05) return bbBunt();
  B.x = BB_MD + (BB_PL - BB_MD) * Math.min(1.2, k); B.z = (P.ball ? P.side * 2.6 * Math.min(1, k) : 0) + P.curve * Math.max(0, k - 0.5) * 2.4 * (P.ball ? 0 : 1) * (1 - Math.max(0, k - 0.9) * 5); B.y = 1.2 - (P.kind === 'c' ? Math.max(0, k - 0.6) * 0.8 : 0);
  if (k > 1.5) { b.pitch = null; b.wait = 1.2;
    if (P.ball) { b.bl = (b.bl || 0) + 1; if (b.bl >= 4) bbWalk(); else bbMsg('볼 ' + b.bl); }
    else { b.st++; if (b.st >= 3) bbOut('삼진 아웃'); else bbMsg('스트라이크 ' + b.st); } }
}
function bbPitcher() { const M = Object.keys(sc.teams).filter((x) => sc.teams[x] === 1 - sc.bb.bt).sort(); return M[0] || null; }   // 폰의 수비 자리 순서와 같게: 첫 번째가 투수
function bbBunt() {   // 번트: 공이 짧게 굴러가요. 주자는 한 루씩, 타자는 대개 아웃
  const b = sc.bb; b.pitch = null; b.bunt = null; const q = b.bases, nw = [0, 0, 0]; let runs = 0;
  for (let i = 2; i >= 0; i--) if (q[i]) { if (i + 1 >= 3) runs++; else nw[i + 1] = q[i]; }
  b.bases = nw; if (runs) scScore(b.bt, b.batter, runs);
  const safe = Math.random() < 0.3; if (safe) { b.bases[0] = b.batter; bbMsg('번트 안타!' + (runs ? ` ${runs}점` : '')); bbNextBatter(); } else bbOut('번트! 주자는 진루, 타자는 아웃');
}
function bbWalk() {   // 볼넷: 타자는 1루로, 밀려나는 주자만 한 루씩
  const b = sc.bb, q = b.bases; let runs = 0;
  if (q[0]) { if (q[1]) { if (q[2]) runs++; q[2] = q[1]; } q[1] = q[0]; }
  q[0] = b.batter; if (runs) scScore(b.bt, b.batter, runs); bbMsg('볼넷! 1루로' + (runs ? ' · 1점' : '')); bbNextBatter();
}
function bbSwing(id, d) {
  const b = sc.bb; if (!b) return;
  if (d && d.pitch && id === b.pt && !b.pitch) { b.pk = d.pitch === 'c' ? 'c' : 'f'; return; }
  if (d && d.bunt && id === b.batter) { b.bunt = id; bbMsg('번트 자세'); return; }
  if (id !== b.batter || !b.pitch || b.fly) return;
  const am = d && d.aim != null ? +d.aim : null;
  const k = (b.pitch.t - 0.29) / b.pitch.dur, wasBall = b.pitch.ball; b.pitch = null;   // 폰 화면과 전송이 늦는 만큼(약 0.25초) 앞당겨 판정해요
  if (wasBall) { b.wait = 1.2; b.st++; if (b.st >= 3) bbOut('볼에 헛스윙 삼진'); else bbMsg('볼에 헛스윙! 스트라이크 ' + b.st); return; }
  if (k < 0.6 || k > 1.3) { b.wait = 1.2; b.st++; const tip = k < 0.6 ? ' (조금 빨랐어요)' : ' (조금 늦었어요)'; if (b.st >= 3) bbOut('헛스윙 삼진' + tip); else bbMsg('헛스윙! 스트라이크 ' + b.st + tip); return; }   // 넉넉한 타이밍
  const q = 1 - Math.min(1, Math.abs(k - 0.95) / 0.32), gr = q < 0.22, D = gr ? 12 + q * 30 : 22 + q * 52, a = am != null ? Math.max(-0.75, Math.min(0.75, am * 0.5 + rnd(-0.18, 0.18) * (1.6 - q))) : rnd(-0.75, 0.75);   // 조이스틱 쪽으로, 빗맞을수록 흔들려요   // 빗맞으면 땅볼
  const tx = Math.min(FX + 6, BB_PL + Math.cos(a) * D), tz = Math.max(-(FZ - 2), Math.min(FZ - 2, Math.sin(a) * D));
  b.fly = { tx, tz, D, gr, hr: !gr && tx > FX - 1, t: 0, dur: gr ? 0.9 + D / 40 : 1.4 + D / 45 }; sc.ld = b.fly.hr ? 0 : [tx, tz]; beep(1100, 0.1, 'square'); bbMsg(gr ? '땅볼!' : q > 0.8 ? '딱! 잘 맞았어요' : '딱!');
}
function scReset(ko) {
  if ((sc.sp === 'soc' || sc.sp === 'foot' || sc.sp === 'bask') && sc.subT && performance.now() - sc.subT > 120000) scSub([0, 1], '득점 뒤');   // 2분이 지났으면 득점 뒤 쉬는 틈에 교체   // 종목마다 다시 시작: 축구는 먹힌 팀 킥오프, 농구·미식축구는 먹힌 팀 공, 배구는 점수 낸 팀이 돌아가며 서브
  const B = sc.b; Object.assign(B, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }); sc.last = null; sc.own = null; sc.fly = null; sc.ko = ko; sc.posT = -1; sc.bnc = null;
  if (sc.sp === 'base' || ko == null || ko < 0) return;
  const M = Object.keys(sc.teams).filter((x) => sc.teams[x] === ko), d = ko ? 1 : -1;
  if ((sc.sp === 'bask' || sc.sp === 'foot') && M[0]) { const q = homePos(sc.sp, ko, 0, ko); B.x = q[0] - d * (sc.sp === 'bask' ? -0.8 : 0); sc.own = M[0]; sc.safe = performance.now() + 1500; }
  if (sc.sp === 'volley') {
    const R = sc.rot || (sc.rot = [0, 0]); if (sc.prevSrv != null && sc.prevSrv !== ko) { R[ko]++; scSub([ko], '서브권 교대'); } sc.prevSrv = ko;
    sc.sv = M.length ? M[R[ko] % M.length] : 0; B.x = d * (FX - 1.5); B.y = 2; vbFly(B.x, 0, 1 - ko, 1.7, 0, 7, 2.2); bbMsg(nameOf(sc.sv) + ' 서브!');
  }
}
// ── 경기장 소리: 호루라기·관중 함성·중계 목소리 ──
var AC = null, CR = null;
function actx() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; }
function whistle(n = 1) { const a = actx(); if (!a) return; const t0 = a.currentTime; for (let i = 0; i < n; i++) { const st = t0 + i * 0.32, len = n > 1 ? 0.22 : 0.5, o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain(); o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 160; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.08, st + 0.02); g.gain.setValueAtTime(0.08, st + len); g.gain.linearRampToValueAtTime(0, st + len + 0.06); o.connect(g); g.connect(a.destination); o.start(st); l.start(st); o.stop(st + len + 0.1); l.stop(st + len + 0.1); } }
function crowdOn() { const a = actx(); if (!a || CR) return; const n = a.sampleRate * 2, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const src = a.createBufferSource(); src.buffer = buf; src.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; const g = a.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(a.destination); src.start(); CR = { src, g, boost: 0 }; }
function crowdOff() { if (!CR) return; try { CR.src.stop(); } catch (e) {} CR = null; }
function say(t) { try { if (!window.speechSynthesis || !t || prac) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 1.1; u.pitch = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
function scScore(t, who, pts = 1) {
  whistle(sc.sp === 'bask' || sc.sp === 'base' ? 0 : 1); if (CR) CR.boost = 1;
  say({ soc: '골! ', foot: '터치다운! ', bask: pts === 3 ? '3점 슛! ' : '골! ', volley: '득점! ', base: pts > 1 ? pts + '점! ' : '득점! ' }[sc.sp] + (who && !(sc.bots && who in sc.bots) ? nameOf(who) : ''));
  if (sc.rb && sc.rb.length > 4) sc.rp = { fr: sc.rb.slice(), t0: performance.now() };   // 방금 장면 다시 보기
  const B = sc.b; sc.sc[t] += pts; sc.n++;
  if (who) sc.goals[who] = (sc.goals[who] || 0) + 1;
  sc.gl = [t, who ? nameOf(who) : '']; sc.ko = 1 - t;
  sc.feed.unshift([t, who ? nameOf(who) : '']); sc.feed.length = Math.min(sc.feed.length, 6);
  (sc.fx = sc.fx || []).push([B.x, B.z, teamColor(sc.pair ? sc.pair[t] : t), performance.now(), 1]);
  B.vx = B.vz = 0; sc.pause = sc.sp === 'bask' ? 1 : sc.sp === 'volley' ? 1.5 : 2.2; sc.pubT = 1; sc.own = null; sc.fly = null;
  if (sc.gold) sc.tEnd = performance.now() + 1800;
  beep(1300, 0.35, 'triangle', 0.08);
}
function scStep(dt) {
  const B = sc.b;
  if (sc.pause && sc.sp === 'volley' && sc.bnc) { const Q = sc.bnc; Q.t += dt; const f = Math.exp(-Q.t * 2.2); B.y = Math.abs(Math.sin(Q.t * 7)) * 1.8 * f; B.x += Q.vx * f * dt; B.z += Q.vz * f * dt; }   // 바닥에 떨어진 공이 통통 튀어요
  if (sc.pause) { sc.pause -= dt; if (sc.pause <= 0) { sc.pause = 0; scReset(sc.sp === 'volley' ? sc.srv : sc.ko); } return; }
  if (sc.sp === 'volley') return vbStep(dt);
  if (sc.sp === 'base') return bbStep(dt);
  if (sc.sp === 'soc' && sc.lob) {   // 로빙 패스: 하늘로 날아가 받을 자리에 떨어져요
    const L = sc.lob; L.t += dt; const k = Math.min(1, L.t / L.dur);
    B.x = L.fx + (L.tx - L.fx) * k; B.z = L.fz + (L.tz - L.fz) * k; B.y = Math.sin(k * Math.PI) * (3 + L.dur * 3); B.vx = (L.tx - L.fx) / L.dur; B.vz = (L.tz - L.fz) / L.dur;
    if (k >= 1) { sc.lob = null; B.y = 0; B.vx *= 0.2; B.vz *= 0.2; }
    return;
  }
  if (sc.sp === 'soc') {   // 축구공: 굴러가고, 발에 닿으면 몰고 가요
    B.x += B.vx * dt; B.z += B.vz * dt; const f = Math.exp(-1.5 * dt); B.vx *= f; B.vz *= f; B.y = 0;
    const lt = sc.last != null && sc.teams[sc.last] != null ? sc.teams[sc.last] : -1, rest = (t, x, z, msg) => { Object.assign(B, { x, z, vx: 0, vz: 0 }); sc.rest = { t, until: performance.now() + 2500 }; sc.last = null; bbMsg((t >= 0 ? TEAMS[sc.pair ? sc.pair[t] : t][0] + ' ' : '') + msg); whistle(1); };
    if (Math.abs(B.z) > FZ - 0.7) return rest(lt < 0 ? -1 : 1 - lt, Math.max(-FX + 2, Math.min(FX - 2, B.x)), Math.sign(B.z) * (FZ - 1.5), '스로인');   // 옆줄 밖: 상대 팀 스로인
    if (Math.abs(B.x) > FX - 0.7) {
      if (Math.abs(B.z) < GW - 0.5) return scScore(B.x > 0 ? 0 : 1, sc.last);
      const def = B.x < 0 ? 0 : 1, sx = Math.sign(B.x);   // 끝줄 밖: 수비가 마지막이면 코너킥, 공격이면 골킥
      if (lt === def) return rest(1 - def, sx * (FX - 1.5), Math.sign(B.z) * (FZ - 1.5), '코너킥');
      return rest(def, sx * (FX - 6), 0, '골킥');
    }
    let lastNear = null, lastL = 1.5;   // 공에 가장 가까이 닿은 사람이 마지막으로 건드린 사람
    for (const id in sc.teams) {
      const d = scPos(id); if (!d) continue; const dx = B.x - d.x, dz = B.z - d.z, L = Math.hypot(dx, dz);
      const pv = (sc.pv = sc.pv || {}), tn = performance.now(); let Q = pv[id];
      if (!Q) Q = pv[id] = { x: d.x, z: d.z, t: tn, v: 0 };
      else if (Q.x !== d.x || Q.z !== d.z) { const dd = (tn - Q.t) / 1000; Q.v = dd > 0 ? Math.min(20, Math.hypot(d.x - Q.x, d.z - Q.z) / dd) : 0; Q.x = d.x; Q.z = d.z; Q.t = tn; }
      if (L < 1.5) {   // 달리는 친구만 공을 몰고 가요. 서 있으면 공이 살짝 튕겨요
        if (sc.rest && tn < sc.rest.until && sc.rest.t >= 0 && sc.teams[id] !== sc.rest.t) { const nx = dx / (L || 1), nz = dz / (L || 1); B.x = d.x + nx * 1.5; B.z = d.z + nz * 1.5; continue; }
        if (tn - Q.t < 400 && Q.v > 2) { sc.rest = null; const h = +d.h || Math.atan2(dx, dz), sp = Math.min(18, Math.max(Math.hypot(B.vx, B.vz) * 0.6, Q.v * 1.2)); B.x = d.x + Math.sin(h) * 1.5; B.z = d.z + Math.cos(h) * 1.5; B.vx = Math.sin(h) * sp; B.vz = Math.cos(h) * sp; }
        else { const nx = dx / (L || 1), nz = dz / (L || 1), dot = B.vx * nx + B.vz * nz; B.x = d.x + nx * 1.5; B.z = d.z + nz * 1.5; if (dot < 0) { B.vx -= 1.2 * dot * nx; B.vz -= 1.2 * dot * nz; } B.vx *= 0.7; B.vz *= 0.7; }   // 서 있는 친구에 닿으면 공이 멈추듯 살짝만 밀려요
        if (L < lastL && tn > (sc.lastLock || 0)) { lastL = L; lastNear = id; }   // 막 찬 공은 찬 사람의 터치로 남겨요
      }
    }
    if (lastNear) sc.last = lastNear;
    return;
  }
  const now = performance.now(); sc.nog = sc.nog || {};
  if (sc.sp === 'bask') {   // 24초 안에 슛을 해야 해요
    if (sc.shot || sc.reb) sc.posT = -1;
    else { const ot = sc.own ? sc.teams[sc.own] : null; if (ot != null && ot !== sc.posT) { sc.posT = ot; sc.clkT = now; }
      if (sc.posT >= 0 && now - sc.clkT > 24000 && !sc.fly) { const lo = sc.posT; sc.posT = -1; bbMsg('24초 반칙! 상대 공'); whistle(2); sc.pause = 1.2; sc.ko = 1 - lo; sc.own = null; return; } }
  }
  if (sc.shot) {   // 농구공이 골대로 날아가요
    const S = sc.shot; S.tt += dt; const k = Math.min(1, S.tt / S.dur);
    B.x = S.fx + (S.hx - S.fx) * k; B.z = S.fz * (1 - k); B.y = 1 + Math.sin(k * Math.PI) * 5 + k * 2.5; B.vx = B.vz = 0;
    if (k >= 1) { sc.shot = null; if (S.ok) scScore(S.t, S.who, S.pts); else { sc.reb = { t: 0, dur: 0.8, fx: B.x, fz: B.z, tx: S.hx - Math.sign(S.hx) * (1.5 + Math.random() * 3.5), tz: (Math.random() - 0.5) * 7 }; bbMsg('아깝다! 리바운드!'); } }   // 안 들어가면 림에 맞고 튀어요
    return;
  }
  if (sc.reb) {   // 리바운드: 튄 공이 떨어지는 동안은 못 잡고, 떨어지면 가까운 친구가 잡아요
    const Rb = sc.reb; Rb.t += dt; const k = Math.min(1, Rb.t / Rb.dur);
    B.x = Rb.fx + (Rb.tx - Rb.fx) * k; B.z = Rb.fz + (Rb.tz - Rb.fz) * k; B.y = 4 * (1 - k) + Math.sin(k * Math.PI) * 2; B.vx = B.vz = 0;
    if (k >= 1) { sc.reb = null; B.y = 0; let best = null, bd = 3; for (const id in sc.teams) { const q = scPos(id); if (!q) continue; const L = Math.hypot(q.x - B.x, q.z - B.z); if (L < bd) { bd = L; best = id; } } if (best) { sc.own = best; sc.last = best; sc.safe = performance.now() + 700; bbMsg(nameOf(best) + ' 리바운드!'); } }
    return;
  }
  if (sc.fly) {   // 패스 중: 받을 친구를 따라가요
    const f = sc.fly, q = scPos(f.to);
    if (!q || sc.teams[f.to] == null) { sc.fly = null; B.vx = B.vz = B.vy = 0; B.y = 0; return; }
    const dx = q.x - B.x, dz = q.z - B.z, L = Math.hypot(dx, dz) || 1, st = Math.min(L, 20 * dt); f.t += dt;
    B.x += dx / L * st; B.z += dz / L * st; B.vx = dx / L * 20; B.vz = dz / L * 20;
    B.y = 0.9 + Math.sin(Math.min(1, f.t / f.dur) * Math.PI) * 2.4;
    if (L < 1.3 || f.t > 3) { sc.fly = null; sc.safe = performance.now() + SC_LV[scLv][1]; sc.own = f.to; sc.last = f.to; B.vx = B.vz = 0; B.y = 0.9; beep(760, 0.06, 'triangle', 0.04); }
    return;
  }
  let od = sc.own && sc.teams[sc.own] != null ? scPos(sc.own) : null;
  if (sc.own && !od) { sc.own = null; B.y = 0; }
  if (od) {   // 공은 든 사람 손에 붙어 다녀요
    const h = +od.h || 0, nx = od.x + Math.sin(h) * 0.8, nz = od.z + Math.cos(h) * 0.8;
    B.vx = B.vz = 0;
    B.x = nx; B.z = nz; B.y = 0.9; B.vy = 0;
    const t = sc.teams[sc.own];
    if (sc.sp === 'foot' && (t === 0 ? od.x > FX - ZONE : od.x < -(FX - ZONE))) scScore(t, sc.own);   // 터치다운!
    return;
  }
  B.vx = B.vz = B.vy = 0; B.y = 0;   // 떨어진 공은 그 자리에 멈춰요
  for (const id in sc.teams) {
    const d = scPos(id); if (!d) continue;
    if (Math.hypot(B.x - d.x, B.z - d.z) < 1.6 && now > (sc.nog[id] || 0)) { sc.safe = performance.now() + SC_LV[scLv][1]; sc.own = id; sc.last = id; return; }
  }
}
function scVel(B) {   // 야구공은 지난번 보낸 자리에서 속도를 구해 폰이 부드럽게 이어 그려요
  if (sc.sp !== 'base') return [B.vx, B.vz];
  const tn = performance.now(), pv = sc.pubP; sc.pubP = [B.x, B.z, tn];
  if (!pv) return [0, 0]; const dd = Math.max(0.05, (tn - pv[2]) / 1000); return [(B.x - pv[0]) / dd, (B.z - pv[1]) / dd];
}
function scView() {
  page = 'sc';
  const sT = (x) => (sc.pair ? sc.pair[x] : x);
  $('#ttl').textContent = sc.tour ? SP_NAME[sc.sp] + ' · ' + sc.label : SP_NAME[sc.sp];
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div><div class="tvb" id="tvb"></div><div class="rpw" id="rpw" hidden><canvas id="rpc"></canvas><span>● 다시 보기</span></div></div>
    <div class="panel rank"><h3>점수</h3><div id="ssc" class="score big2"></div><h3 style="margin-top:12px">득점</h3><div id="sfeed" class="feed"></div>${sc.tour ? '<h3 style="margin-top:12px">대진표</h3>' + hkBracketHtml() : ''}
      <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요?')) endSc(); };
  if (!document.getElementById('tvcss')) { const st = document.createElement('style'); st.id = 'tvcss'; st.textContent = '.tvb{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:flex;align-items:stretch;border-radius:10px;overflow:hidden;background:#0b1220;color:#fff;font-weight:900;box-shadow:0 6px 18px rgba(0,0,0,.35);font-size:clamp(14px,1.6vw,24px);white-space:nowrap;z-index:3}.tvb i{width:8px}.tvb b{padding:6px 12px;background:#18243a}.tvb em{font-style:normal;padding:6px 14px;background:#fff;color:#0b1220;min-width:1.4em;text-align:center}.tvb span{padding:6px 12px;background:#c8344a}.tvb small{padding:6px 10px;background:#18243a;color:#ffe14d;font-size:.85em;display:flex;align-items:center}.rpw{position:absolute;right:18px;top:64px;width:34%;aspect-ratio:1.6;border:3px solid #fff;border-radius:10px;overflow:hidden;background:#0b1220;box-shadow:0 8px 24px rgba(0,0,0,.45);z-index:3}.rpw[hidden]{display:none}.rpw canvas{width:100%;height:100%;display:block}.rpw span{position:absolute;left:8px;top:6px;color:#fff;font-weight:900;font-size:clamp(12px,1.3vw,18px);text-shadow:0 1px 3px #000}'; document.head.appendChild(st); }
  const cv = $('#map'), g = cv.getContext('2d');
  let last = performance.now(), uiT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (sc.ph === 'play') {
      for (let k = 0; k < 4; k++) scStep(dt / 4);
      if (!sc.pause && now - (sc.rbT || 0) > 50) { sc.rbT = now; const fr = { b: [sc.b.x, sc.b.z], p: [] }; for (const id in sc.teams) { const q = scPos(id); if (q) fr.p.push([q.x, q.z, sc.teams[id]]); } (sc.rb = sc.rb || []).push(fr); if (sc.rb.length > 60) sc.rb.shift(); }   // 다시 보기용 3초 기록
      if (CR) { CR.boost = Math.max(0, CR.boost - dt * 0.35); const B0 = sc.b, ex = sc.sp === 'soc' || sc.sp === 'foot' || sc.sp === 'bask' ? Math.max(0, 1 - (FX - Math.abs(B0.x)) / 25) : sc.sp === 'volley' ? (sc.vb && sc.vb.spike ? 0.8 : 0.2) : 0.15; CR.g.gain.setTargetAtTime(0.012 + ex * 0.045 + CR.boost * 0.12, AC.currentTime, 0.25); }   // 골문 가까이 가면 함성이 커져요
      if (sc.bench) { for (const id in sc.teams) if (!(id in sc.bots)) sc.pt[id] = (sc.pt[id] || 0) + dt;
        if ((sc.sp === 'soc' || sc.sp === 'foot' || sc.sp === 'bask') && !sc.pause && now - sc.subT > 180000) scSub([0, 1], '시간'); }
      sc.pubT += dt; if (sc.pubT > 0.1) { sc.pubT = 0; const B = sc.b; send({ t: 's', d: { b: [B.x, B.z, B.y, ...scVel(B)].map((v) => Math.round(v * 10) / 10), sc: sc.sc, n: sc.n, gl: sc.gl, gg: sc.gold ? 1 : 0, o: sc.own || 0, ld: sc.ld || 0, bm: sc.bm || '', bmN: sc.bmN || 0, bt: sc.bb ? sc.bb.bt : -1, bid: sc.bb ? sc.bb.batter || 0 : 0, vn: sc.vb ? sc.vb.n || 0 : 0, vk: sc.vb && sc.vb.spike ? 1 : 0, sh: sc.shot ? 1 : 0, pt: sc.bb ? sc.bb.pt || 0 : 0, pw: sc.bb && !sc.bb.pitch && !sc.bb.fly && sc.bb.wait <= 0 ? 1 : 0, nsub: sc.bench && (sc.sp === 'soc' || sc.sp === 'foot' || sc.sp === 'bask') ? Math.max(0, Math.round((sc.subT + 120000 - performance.now()) / 1000)) : -1, sk: sc.sp === 'bask' && sc.posT >= 0 ? Math.max(0, Math.ceil(24 - (performance.now() - sc.clkT) / 1000)) : -1, ac: sc.act ? Object.fromEntries(Object.entries(sc.act).filter(([, a]) => performance.now() - a[2] < 1500).map(([k, a]) => [k, [a[0], a[1]]])) : 0, bots: sc.bots ? Object.fromEntries(Object.entries(sc.bots).filter(([, q]) => q).map(([id, q]) => [id, [q.x, q.z, q.h]])) : 0, ko: sc.ko == null ? -1 : sc.ko, sv: sc.sv || 0, bs: sc.bb ? sc.bb.bases : 0, nx: sc.bb ? sc.bb.next || 0 : 0, vs: sc.vb ? sc.vb.side : -1 } }); }
      if (sc.sp === 'base') {   // 야구: 마지막 회 말에 나중 공격 팀이 앞서면 바로 끝
        const b = sc.bb; if (!sc.bbEnd && b.bt !== b.first && b.done[b.first] >= b.inn && sc.sc[b.bt] > sc.sc[1 - b.bt]) sc.bbEnd = 1;
        if (sc.bbEnd) return endSc();
      } else if (now > sc.tEnd) { if (sc.tour && !sc.gold && sc.sc[0] === sc.sc[1]) { sc.gold = 1; sc.tEnd = now + 600e3; beep(900, 0.3); } else if (!sc.pause || sc.gold) return endSc(); }
    }
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, s = Math.min((W - 40 * dpr) / (FX * 2 + 6), (H - 40 * dpr) / (FZ * 2)), ox = W / 2, oy = H / 2;
    const X = (x) => ox + x * s, Y = (z) => oy + z * s;
    g.clearRect(0, 0, W, H);
    const SPc = sc.sp, fw = FX * 2 * s, fh = FZ * 2 * s;
    g.fillStyle = { bask: '#d39a5e', volley: '#2f6fb3' }[SPc] || '#1f7a3f'; g.fillRect(X(-FX), Y(-FZ), fw, fh);
    if (SPc === 'volley') { g.fillStyle = '#e8853d'; g.fillRect(X(-FX + 2.4), Y(-FZ + 2.4), fw - 4.8 * s, fh - 4.8 * s); for (const t of [0, 1]) { g.globalAlpha = 0.18; g.fillStyle = teamColor(sT(t)); g.fillRect(t ? X(0) : X(-FX + 2.4), Y(-FZ + 2.4), FX * s - 2.4 * s, fh - 4.8 * s); g.globalAlpha = 1; } }
    if (SPc === 'base') { g.fillStyle = '#c08457'; g.beginPath(); g.moveTo(X(BB_PL - 3), Y(0)); g.lineTo(X(BB_PL + 14), Y(-15)); g.lineTo(X(BB_PL + 32), Y(0)); g.lineTo(X(BB_PL + 14), Y(15)); g.closePath(); g.fill(); g.fillStyle = '#1f7a3f'; g.beginPath(); g.moveTo(X(BB_PL + 4), Y(0)); g.lineTo(X(BB_PL + 14), Y(-7)); g.lineTo(X(BB_PL + 24), Y(0)); g.lineTo(X(BB_PL + 14), Y(7)); g.closePath(); g.fill();
      g.fillStyle = '#fff'; for (const [x, z] of [[BB_PL + 14, -10], [BB_PL + 28, 0], [BB_PL + 14, 10]]) g.fillRect(X(x) - 5 * dpr, Y(z) - 5 * dpr, 10 * dpr, 10 * dpr);
      const bb = sc.bb; if (bb) bb.bases.forEach((x, i) => { if (x) { g.fillStyle = teamColor(sT(bb.bt)); g.beginPath(); g.arc(X([BB_PL + 14, BB_PL + 28, BB_PL + 14][i]), Y([-10, 0, 10][i]), 9 * dpr, 0, 7); g.fill(); } }); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2 * dpr; g.strokeRect(X(-FX), Y(-FZ), fw, fh);
    if (SPc !== 'base') { g.beginPath(); g.moveTo(X(0), Y(-FZ)); g.lineTo(X(0), Y(FZ)); g.stroke(); }
    if (SPc === 'soc' || SPc === 'foot' || SPc === 'bask') { g.beginPath(); g.arc(X(0), Y(0), (SPc === 'bask' ? 3.6 : 6) * s, 0, 7); g.stroke(); }
    if (SPc === 'bask') for (const t of [0, 1]) { const e = t ? FX : -FX, d = t ? -1 : 1; g.globalAlpha = 0.45; g.fillStyle = teamColor(sT(1 - t)); g.fillRect(t ? X(FX - 12) : X(-FX), Y(-6), 12 * s, 12 * s); g.globalAlpha = 1; g.strokeRect(t ? X(FX - 12) : X(-FX), Y(-6), 12 * s, 12 * s); g.beginPath(); g.arc(X(e + d * 3), Y(0), 13 * s, d > 0 ? -Math.PI / 2 : Math.PI / 2, d > 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke(); }
    if (SPc === 'volley') { g.beginPath(); for (const x of [-9, 9]) { g.moveTo(X(x), Y(-FZ + 2.4)); g.lineTo(X(x), Y(FZ - 2.4)); } g.stroke(); }
    if (sc.sp === 'foot') for (const t of [0, 1]) { g.globalAlpha = 0.8; g.fillStyle = teamColor(sT(t)); g.fillRect(t ? X(FX - ZONE) : X(-FX), Y(-FZ), ZONE * s, FZ * 2 * s); g.globalAlpha = 1; g.beginPath(); g.moveTo(X(t ? FX - ZONE : -FX + ZONE), Y(-FZ)); g.lineTo(X(t ? FX - ZONE : -FX + ZONE), Y(FZ)); g.stroke(); }
    if (sc.sp === 'soc') for (const t of [0, 1]) { g.fillStyle = teamColor(sT(t)); g.fillRect(t ? X(FX) : X(-FX) - 1.5 * s, Y(-GW), 1.5 * s, GW * 2 * s); }
    if (sc.sp === 'bask') for (const t of [0, 1]) { g.strokeStyle = '#f97316'; g.lineWidth = 4 * dpr; g.beginPath(); g.arc(X(t ? FX - 3 : -(FX - 3)), Y(0), 1.6 * s, 0, 7); g.stroke(); }
    if (sc.sp === 'volley') { g.fillStyle = '#fff'; g.fillRect(X(0) - 2 * dpr, Y(-FZ), 4 * dpr, FZ * 2 * s); }
    if (sc.sp === 'base') { g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.moveTo(X(BB_PL), Y(0)); g.lineTo(X(FX), Y(-FZ * 0.95)); g.moveTo(X(BB_PL), Y(0)); g.lineTo(X(FX), Y(FZ * 0.95)); g.stroke(); g.fillStyle = '#fff'; g.fillRect(X(BB_PL) - 5 * dpr, Y(0) - 5 * dpr, 10 * dpr, 10 * dpr); }
    if (sc.ld) { g.strokeStyle = '#ffe14d'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(X(sc.ld[0]), Y(sc.ld[1]), 3 * s, 0, 7); g.stroke(); }
    sc.fx = (sc.fx || []).filter((f) => now - f[3] < 900);
    for (const f of sc.fx) { const k = (now - f[3]) / 900; g.globalAlpha = 1 - k; g.strokeStyle = f[2]; g.lineWidth = (f[4] ? 8 : 5) * dpr; g.beginPath(); g.arc(X(f[0]), Y(f[1]), (1.5 + k * (f[4] ? 14 : 7)) * s, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    g.font = `800 ${13 * dpr}px "Noto Sans KR",sans-serif`; g.textAlign = 'center';
    for (const id in sc.teams) {
      const d = scPos(id); if (!d) continue;
      g.fillStyle = teamColor(sT(sc.teams[id])); g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(X(d.x), Y(d.z), 1.1 * s, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.fillText(nameOf(id), X(d.x), Y(d.z) - 1.6 * s);
    }
    const B = sc.b;
    if (sc.fly) { const q = scPos(sc.fly.to); if (q) { g.strokeStyle = '#ffe14d'; g.setLineDash([6 * dpr, 6 * dpr]); g.lineWidth = 3 * dpr; g.beginPath(); g.moveTo(X(B.x), Y(B.z)); g.lineTo(X(q.x), Y(q.z)); g.stroke(); g.setLineDash([]); } }
    if (sc.own) { const q = scPos(sc.own); if (q) { g.strokeStyle = '#ffe14d'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(X(q.x), Y(q.z), 1.9 * s, 0, 7); g.stroke(); } }
    g.save(); g.translate(X(B.x), Y(B.z)); g.rotate(now / 300); g.fillStyle = sc.sp === 'foot' ? '#8b4513' : sc.sp === 'bask' ? '#f97316' : '#ffffff'; g.strokeStyle = sc.sp === 'foot' ? '#fff' : '#111'; g.lineWidth = 1.5 * dpr; g.beginPath(); const rr = sc.sp === 'foot' ? 0.7 : 1.1; g.ellipse(0, 0, (1.1 + B.y * 0.12) * s, (rr + B.y * 0.08) * s, 0, 0, 7); g.fill(); g.stroke(); g.restore();
    { const rw = $('#rpw'), R = sc.rp, on = !!(R && now - R.t0 < 3200); if (rw && rw.hidden === on) rw.hidden = !on;
      if (on) { const c2 = $('#rpc'), g2 = c2.getContext('2d'), r2 = c2.getBoundingClientRect(); if (c2.width !== Math.round(r2.width)) { c2.width = Math.round(r2.width); c2.height = Math.round(r2.height); }
        const W2 = c2.width, H2 = c2.height, s2 = Math.min(W2 / (FX * 2 + 4), H2 / (FZ * 2 + 4)), X2 = (x) => W2 / 2 + x * s2, Y2 = (z) => H2 / 2 + z * s2, fi = Math.min(R.fr.length - 1, Math.floor((now - R.t0) / 3200 * R.fr.length)), f = R.fr[fi];
        g2.fillStyle = { bask: '#d39a5e', volley: '#e8853d' }[sc.sp] || '#1f7a3f'; g2.fillRect(0, 0, W2, H2); g2.strokeStyle = 'rgba(255,255,255,.8)'; g2.lineWidth = 2; g2.strokeRect(X2(-FX), Y2(-FZ), FX * 2 * s2, FZ * 2 * s2); if (sc.sp !== 'base') { g2.beginPath(); g2.moveTo(X2(0), Y2(-FZ)); g2.lineTo(X2(0), Y2(FZ)); g2.stroke(); }
        for (const q of f.p) { g2.fillStyle = teamColor(sT(q[2])); g2.beginPath(); g2.arc(X2(q[0]), Y2(q[1]), Math.max(3, 1.1 * s2), 0, 7); g2.fill(); }
        const i0 = Math.max(0, fi - 12); g2.strokeStyle = '#ffe14d'; g2.lineWidth = 2; g2.beginPath(); for (let i = i0; i <= fi; i++) { const q = R.fr[i].b; if (i === i0) g2.moveTo(X2(q[0]), Y2(q[1])); else g2.lineTo(X2(q[0]), Y2(q[1])); } g2.stroke();
        g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(X2(f.b[0]), Y2(f.b[1]), Math.max(3, 0.9 * s2), 0, 7); g2.fill(); } }
    $('#tm').style.visibility = sc.ph === 'play' ? 'hidden' : '';
    $('#tm').textContent = sc.bb ? `${Math.min(sc.bb.inn, sc.bb.done[sc.bb.first] + (sc.bb.bt === sc.bb.first ? 1 : 0))}회 ${sc.bb.bt === sc.bb.first ? '초' : '말'}` : sc.gold ? '연장전' : sc.ph === 'play' ? fmtClock(Math.max(0, (sc.tEnd - now) / 1000)) : Math.max(1, 3 - Math.floor((now - (sc.cT || (sc.cT = now))) / 1000));
    if (now - uiT > 300) {
      uiT = now;
      { const tv = $('#tvb'), bb = sc.bb, clk = bb ? `${Math.min(bb.inn, bb.done[bb.first] + (bb.bt === bb.first ? 1 : 0))}회${bb.bt === bb.first ? '초' : '말'}` : sc.gold ? '연장' : sc.ph === 'play' ? fmtClock(Math.max(0, (sc.tEnd - now) / 1000)) : '준비', ex = sc.sp === 'bask' && sc.posT >= 0 ? `슛 ${Math.max(0, Math.ceil(24 - (now - sc.clkT) / 1000))}초` : bb ? `볼 ${bb.bl || 0} · 스트 ${bb.st} · ${bb.outs}아웃` : '';   // TV 중계 점수판
        if (tv) tv.innerHTML = `<i style="background:${teamColor(sT(0))}"></i><b>${TEAMS[sT(0)][0]}</b><em>${sc.sc[0]}</em><em>${sc.sc[1]}</em><b>${TEAMS[sT(1)][0]}</b><i style="background:${teamColor(sT(1))}"></i><span>${clk}</span>${ex ? `<small>${ex}</small>` : ''}`; }
      $('#ssc').innerHTML = [0, 1].map((t) => `<span style="--c:${teamColor(sT(t))}"><b>${TEAMS[sT(t)][0]}</b>${sc.sc[t]}</span>`).join('');
      $('#sfeed').innerHTML = (sc.bench && Object.keys(sc.bench).length ? `<div class="mut">교체 대기 · ${Object.keys(sc.bench).map((x) => `<b style="color:${teamColor(sc.pair ? sc.pair[sc.bench[x].side] : sc.bench[x].side)}">${esc(nameOf(x))}</b>`).join(' ')}</div>` : '') + (sc.bb ? `<div><b style="color:${teamColor(sc.bb.bt)}">${teamName(sc.bb.bt)}</b> 공격 · ${sc.bb.outs}아웃 · 볼 ${sc.bb.bl || 0} · 스트라이크 ${sc.bb.st}${sc.bb.batter ? ' · 타자 ' + esc(nameOf(sc.bb.batter)) : ''}</div>` : '') + (sc.bm ? `<div><b>${esc(sc.bm)}</b></div>` : '') + sc.feed.map(([t, n]) => `<div><b style="color:${teamColor(sT(t))}">${teamName(sT(t))}</b> ${sc.sp === 'foot' ? '터치다운' : '득점'}${n ? ' · ' + esc(n) : ''}</div>`).join('');
    }
  };
  raf = requestAnimationFrame(draw);
}
function endSc() {
  whistle(3); crowdOff();
  if (page !== 'sc') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  const win = sc.sc[0] === sc.sc[1] ? -1 : sc.sc[0] > sc.sc[1] ? 0 : 1;
  if (sc.tour) return endHk(win);
  if (win >= 0) scKeep.wins[win]++;
  setG({ ...game, ph: 'end', res: { win, sc: sc.sc } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = SP_NAME[sc.sp].replace('3D ', '') + ' 결과';
  const best = Object.entries(sc.goals).sort((a, b) => b[1] - a[1])[0];
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 승리!' : '비겼어요'}</div>
    <div class="score big2">${[0, 1].map((t) => `<span style="--c:${teamColor(t)}"><b>${TEAMS[t][0]}</b>${sc.sc[t]}</span>`).join('')}</div>
    ${best ? `<div class="mvp">${sc.sp === 'foot' ? '터치다운을' : '점수를'} 가장 많이 낸 친구: <b>${esc(nameOf(best[0]))} (${best[1]}번)</b></div>` : ''}
    <h3 style="text-align:center;margin:14px 0 6px">이긴 판 수</h3>${scoreBoard(scKeep.wins, '판')}
    <div class="btns"><button class="bt main big" id="again">한 판 더</button><button class="bt big" id="reset">팀 다시 나누기</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startSc(sc.sp); };
  $('#reset').onclick = () => { scKeep = null; lobby(); };
  $('#home').onclick = lobby;
}

// ───────── 3D 축구 토너먼트 ─────────
let hk = null;
function startHk(sp = 'foot') {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const nt = list.length >= 4 ? 4 : 2, sd = [...Array(nt).keys()].sort(() => Math.random() - 0.5);
  hk = { sp, teams: keepTeams(null, nt), nt, champ: null, cur: 0,
    m: nt === 4 ? [{ p: [sd[0], sd[1]] }, { p: [sd[2], sd[3]] }, { p: [null, null], f: 1 }] : [{ p: [sd[0], sd[1]], f: 1 }] };
  hkBracket('', true);
}
const hkLabel = (i) => (hk.m[i].f ? '결승' : i + 1 + '경기');
function hkBracketHtml() {
  return `<div class="hbr">${hk.m.map((x, i) => `<div class="hm${x.f ? ' fin' : ''}"><small>${hkLabel(i)}</small>${x.p.map((t, j) => t == null ? '<span class="tb">?</span>'
    : `<span class="tb${x.w == null ? '' : x.w === t ? ' win' : ' lose'}" style="--c:${teamColor(t)}">${teamName(t)}${x.s ? ' <b>' + x.s[j] + '</b>' : ''}</span>`).join('<i>vs</i>')}</div>`).join('')}</div>`;
}
function hkBracket(note, pub) {
  cancelAnimationFrame(raf); clearTimeout(phaseT);
  page = 'hk'; $('#ttl').textContent = SP_NAME[hk.sp || 'foot'] + ' 토너먼트';
  const i = hk.m.findIndex((x) => x.w == null);
  const who = (t) => Object.keys(hk.teams).filter((id) => hk.teams[id] === t).map((id) => esc(nameOf(id))).join(', ');
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    ${hk.champ != null ? `<div class="winban" style="--c:${teamColor(hk.champ)}">${teamName(hk.champ)} 우승!</div>` : note ? `<div class="mvp">${note}</div>` : ''}
    ${hkBracketHtml()}
    <div class="reslist">${[...Array(hk.nt).keys()].map((t) => `<div class="tcard" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>${who(t)}</span></div>`).join('')}</div>
    <div class="btns">${i >= 0 ? `<button class="bt main big" id="go">${hkLabel(i)} 시작</button>` : '<button class="bt main big" id="again">새 토너먼트</button>'}<button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  if (i >= 0) $('#go').onclick = () => hkMatch(i); else $('#again').onclick = () => startHk(hk.sp);
  $('#home').onclick = lobby;
  if (pub) setG({ g: 'soc3d', ph: 'bracket', round: (game.round || 0) + 1, teams: hk.teams, br: hk.m.map((x) => x.p) }, true);
}
function hkMatch(i) {
  const x = hk.m[i], side = {}, mt = {}, cnt = [0, 0], rest = [];   // 이번 경기에 안 나오는 모둠도 반반 나눠 같이 뛰어요
  for (const p of list) { const id = p[0], k = x.p.indexOf(hk.teams[id]); if (k >= 0) { side[id] = k; cnt[k]++; } else rest.push(id); }
  for (const id of rest.sort(() => Math.random() - 0.5)) { const k = cnt[0] <= cnt[1] ? 0 : 1; side[id] = k; cnt[k]++; }
  for (const id in side) mt[id] = x.p[side[id]];
  hk.cur = i;
  sc = { sp: hk.sp || 'foot', tour: 1, pair: x.p, label: hkLabel(i), teams: side, sc: [0, 0], n: 0, gl: null, b: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }, last: null, goals: {}, feed: [], pause: 0, cd: {}, dur: scMin * 60, tEnd: 0, ph: 'count', pubT: 0 };
  snap = {};
  sc.ko = sc.sp === 'bask' ? -1 : Math.random() < 0.5 ? 0 : 1; sc.srv = sc.ko; scAddBots(); for (const id in mt) if (!(id in sc.teams)) delete mt[id]; for (const id in sc.bots) mt[id] = x.p[sc.teams[id]];
  setG({ g: 'soc3d', ph: 'count', round: (game.round || 0) + 1, teams: mt, bench: Object.keys(sc.bench), pair: x.p, dur: sc.dur, lv: scLv, sp: sc.sp, br: hk.m.map((m) => m.p), ko: sc.ko }, true);
  beep(520, 0.12);
  scView();
  phaseT = setTimeout(() => { sc.ph = 'play'; scReset(sc.ko); sc.tEnd = performance.now() + sc.dur * 1000; setG({ ...game, ph: 'play', t0: Date.now() }); beep(880, 0.25); whistle(1); crowdOn(); }, 3000);
}
function endHk(win) {
  setG({ ...game, ph: 'end', res: { win, sc: sc.sc } });
  beep(1200, 0.3, 'triangle');
  if (win < 0) return hkBracket('비겼어요. 같은 경기를 다시 해요.');
  const x = hk.m[hk.cur]; x.w = x.p[win]; x.s = sc.sc.slice();
  if (x.f) hk.champ = x.w; else hk.m[hk.m.length - 1].p[hk.cur] = x.w;
  hkBracket(`${teamName(x.w)} 이겼어요! ${sc.sc[0]} : ${sc.sc[1]}`);
}

// ───────── 3D 땅따먹기 (팀전) — 칠판이 칸을 세요 ─────────
let pt = null, ptKeep = null;
function startPt() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const nt = Math.min(pNt, list.length);
  if (!ptKeep || ptKeep.nt !== nt) ptKeep = { nt, wins: new Array(nt).fill(0), teams: null };
  const teams = keepTeams(ptKeep.teams, nt); ptKeep.teams = teams;
  pt = { teams, nt, grid: new Uint8Array(PG * PG), prev: {}, cd: {}, dur: pMin * 60, tEnd: 0, ph: 'count', pubT: 0, dirty: true };
  snap = {};
  setG({ g: 'paint3d', ph: 'count', round: (game.round || 0) + 1, teams, nt, dur: pt.dur }, true);
  beep(520, 0.12);
  ptView();
  clearTimeout(phaseT);
  phaseT = setTimeout(() => { pt.ph = 'play'; pt.tEnd = performance.now() + pt.dur * 1000; setG({ ...game, ph: 'play', t0: Date.now() }); beep(880, 0.25); }, 3000);
}
function ptSet(i, v) { if (pt.grid[i] !== v) { pt.grid[i] = v; pt.dirty = true; } }
function ptEv(m) {
  if (!pt || pt.ph !== 'play' || !m.d || !m.d.bomb) return;
  const id = m.id, t = pt.teams[id], d = scPos(id), now = performance.now(), [x, z] = m.d.bomb.map(Number);
  if (t == null || now - (pt.cd[id] || 0) < (BOMB_CD - 0.5) * 1000 || !isFinite(x) || !isFinite(z) || (d && Math.hypot(d.x - x, d.z - z) > 8)) return;
  pt.cd[id] = now;
  for (const i of bombCells(x, z)) ptSet(i, t + 1);
}
function ptCount() { const c = new Array(pt.nt).fill(0); for (const v of pt.grid) if (v) c[v - 1]++; return c; }
function ptView() {
  page = 'pt';
  $('#ttl').textContent = '3D 땅따먹기';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div></div>
    <div class="panel rank"><h3>칠한 땅</h3><div id="pbars" style="display:flex;flex-direction:column;gap:8px"></div>
      <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요?')) endPt(); };
  const cv = $('#map'), g = cv.getContext('2d');
  let last = performance.now(), uiT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (pt.ph === 'play') {
      for (const id in pt.teams) {   // 지나간 길을 칸마다 칠해요
        const d = scPos(id); if (!d) continue;
        const p0 = pt.prev[id] || d, L = Math.hypot(d.x - p0.x, d.z - p0.z), n = L > 12 ? 1 : Math.max(1, Math.ceil(L / 1));
        for (let k = 1; k <= n; k++) ptSet(cellOf(p0.x + ((d.x - p0.x) * k) / n, p0.z + ((d.z - p0.z) * k) / n), pt.teams[id] + 1);
        pt.prev[id] = { x: d.x, z: d.z };
      }
      pt.pubT += dt; if (pt.pubT > 1 && pt.dirty) { pt.pubT = 0; pt.dirty = false; send({ t: 's', d: { gr: Array.from(pt.grid).join('') } }); }
      if (now > pt.tEnd) return endPt();
    }
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, cs = Math.floor(Math.min(W - 30 * dpr, H - 30 * dpr) / PG), ox = (W - cs * PG) / 2, oy = (H - cs * PG) / 2;
    const css = getComputedStyle(document.documentElement);
    g.clearRect(0, 0, W, H);
    if (!pt.sm) { pt.sm = document.createElement('canvas'); pt.sm.width = pt.sm.height = PG; }   // 칸 없이 부드럽게
    const gs = pt.sm.getContext('2d'); for (let i = 0; i < pt.grid.length; i++) { const v = pt.grid[i]; gs.fillStyle = v ? teamColor(v - 1) : css.getPropertyValue('--line'); gs.fillRect(i % PG, Math.floor(i / PG), 1, 1); }
    if (!pt.mid) { pt.mid = document.createElement('canvas'); pt.mid.width = pt.mid.height = PG * 4; } const gm = pt.mid.getContext('2d'); gm.imageSmoothingEnabled = false; gm.drawImage(pt.sm, 0, 0, PG * 4, PG * 4);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(pt.mid, ox, oy, cs * PG, cs * PG);   // 칸 안은 진하게, 가장자리만 부드럽게
    g.font = `800 ${13 * dpr}px "Noto Sans KR",sans-serif`; g.textAlign = 'center';
    for (const id in pt.teams) {
      const d = scPos(id); if (!d) continue;
      const x = ox + ((d.x + PS) / (PS * 2)) * cs * PG, y = oy + ((d.z + PS) / (PS * 2)) * cs * PG;
      g.fillStyle = '#fff'; g.strokeStyle = teamColor(pt.teams[id]); g.lineWidth = 3 * dpr; g.beginPath(); g.arc(x, y, cs * 0.55, 0, 7); g.fill(); g.stroke();
      g.fillStyle = css.getPropertyValue('--tx'); g.fillText(nameOf(id), x, y - cs * 0.9);
    }
    $('#tm').textContent = pt.ph === 'play' ? fmtClock(Math.max(0, (pt.tEnd - now) / 1000)) : Math.max(1, 3 - Math.floor((now - (pt.cT || (pt.cT = now))) / 1000));
    if (now - uiT > 300) {
      uiT = now; const c = ptCount();
      $('#pbars').innerHTML = c.map((v, t) => { const pc = Math.round((v * 100) / pt.grid.length); return `<div class="tcard" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>${pc}%</span><div style="height:10px;border-radius:5px;background:var(--line);margin-top:4px"><div style="height:100%;width:${pc}%;background:${teamColor(t)};border-radius:5px"></div></div></div>`; }).join('');
    }
  };
  raf = requestAnimationFrame(draw);
}
function endPt() {
  if (page !== 'pt') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  const c = ptCount(), pct = c.map((v) => Math.round((v * 100) / pt.grid.length)), mx = Math.max(...c);
  const win = c.filter((v) => v === mx).length > 1 ? -1 : c.indexOf(mx);
  if (win >= 0) ptKeep.wins[win]++;
  send({ t: 's', d: { gr: Array.from(pt.grid).join('') } });
  setG({ ...game, ph: 'end', res: { win, pct } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '땅따먹기 결과';
  const order = c.map((v, t) => t).sort((a, b) => c[b] - c[a]);
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 승리!' : '비겼어요'}</div>
    <div class="reslist">${order.map((t, i) => `<div class="tcard ${i === 0 && win >= 0 ? 'win' : ''}" style="--c:${teamColor(t)}"><b>${i + 1}등 ${teamName(t)}</b><span>땅 ${pct[t]}%</span></div>`).join('')}</div>
    <h3 style="text-align:center;margin:14px 0 6px">이긴 판 수</h3>${scoreBoard(ptKeep.wins, '판')}
    <div class="btns"><button class="bt main big" id="again">한 판 더</button><button class="bt big" id="reset">팀 다시 나누기</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startPt(); };
  $('#reset').onclick = () => { ptKeep = null; lobby(); };
  $('#home').onclick = lobby;
}

// ───────── 말로 하는 게임: 마피아·라이어 (폰엔 내 비밀만, 칠판이 진행해요) ─────────
const MF_ROLE = { m: ['마피아', '#ef4444'], p: ['경찰', '#3b82f6'], d: ['의사', '#22c55e'], c: ['시민', '#eab308'] };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let tk = null, tkT = 0;   // 지금 하는 말 게임
function tkName(id) { return (tk && tk.names[id]) || nameOf(id); }
function tkTimer(sec) { tk.tEnd = sec ? performance.now() + sec * 1000 : 0; }
function tkLoop(draw) { cancelAnimationFrame(raf); clearInterval(tkT); tkT = setInterval(() => { if (!tk || (page !== 'mf' && page !== 'lr')) { tk = null; return clearInterval(tkT); } const left = tk.tEnd ? Math.max(0, (tk.tEnd - performance.now()) / 1000) : null; const el = $('#tkt'); if (el) el.textContent = left == null ? '' : fmtClock(left); if (left === 0 && tk.onTime) { const f = tk.onTime; tk.onTime = null; f(); } draw(); }, 300); }
function tkTally(votes, pool) {
  const c = {}; for (const v of Object.values(votes)) if (pool.includes(v)) c[v] = (c[v] || 0) + 1;
  return shuffle(Object.keys(c)).sort((a, b) => c[b] - c[a]).map((id) => [id, c[id]]);
}
function tkChips(ids, dead) { return `<div class="tkwho">${ids.map((id) => `<span class="${dead && dead.has(id) ? 'off' : ''}">${esc(tkName(id))}</span>`).join('')}</div>`; }
function tkShell(title, body, btns) {
  view.innerHTML = `<div class="bwrap res"><div class="panel tk"><div class="timer" id="tkt"></div><h2 class="tkh">${title}</h2><div id="tkb">${body}</div>
    <div class="btns">${btns}<button class="bt big" id="tkq">그만하기</button></div></div></div>`;
  $('#tkq').onclick = () => { if (confirm('이 게임을 그만할까요?')) { clearInterval(tkT); tk = null; lobby(); } };
}

// ── 마피아 ──
function startMf() {
  if (list.length < 4) { alert('네 명 넘게 들어와야 해요.'); return; }
  const ids = shuffle(list.map((p) => p[0])), n = ids.length, nm = Math.max(1, Math.floor((n + 1) / 6));
  const roles = {}; ids.forEach((id, i) => (roles[id] = i < nm ? 'm' : i === nm ? 'p' : i === nm + 1 && n >= 6 ? 'd' : 'c'));
  tk = { g: 'mafia', roles, names: Object.fromEntries(list.map((p) => [p[0], p[1]])), dead: new Set(), day: 0, ph: 'role', act: {}, votes: {}, news: null, out: null };
  page = 'mf'; setG({ g: 'mafia', ph: 'role', round: (game.round || 0) + 1, names: tk.names, alive: ids, nm, sec: 15 }, true);
  ids.forEach(mfTo); beep(520, 0.12);
  tkTimer(15); tk.onTime = () => mfGo('night'); mfDraw(1);
  tkLoop(() => mfDraw());
}
function mfAlive() { return Object.keys(tk.roles).filter((id) => !tk.dead.has(id)); }
function mfTo(id) {
  const r = tk.roles[id]; if (!r) return;
  send({ t: 'to', id, d: { role: r, mates: r === 'm' ? Object.keys(tk.roles).filter((x) => tk.roles[x] === 'm' && x !== id).map(tkName) : null } });
}
function mfPub(extra) { setG({ ...game, ph: tk.ph, day: tk.day, alive: mfAlive(), news: tk.news, out: tk.out, sec: tk.tEnd ? Math.max(0, Math.round((tk.tEnd - performance.now()) / 1000)) : 0, cnt: tk.ph === 'night' ? Object.keys(tk.act).length : tk.ph === 'point' ? Object.keys(tk.acc || {}).length : tk.ph === 'vote' || tk.ph === 'vote2' ? Object.keys(tk.votes).length : 0, ...extra }); }
function mfGo(ph) {
  tk.ph = ph; tk.act = {}; tk.votes = {};
  if (ph === 'night') { tk.day++; tk.news = null; tk.out = null; tkTimer(45); tk.onTime = mfDawn; beep(300, 0.3, 'sine'); }
  else if (ph === 'point') { tk.acc = {}; tkTimer(20); tk.onTime = mfDefend; beep(900, 0.2, 'triangle'); }
  else if (ph === 'defend') { tkTimer(15); tk.onTime = mfDefNext; beep(760, 0.12); }
  else if (ph === 'turns') { tk.tq = shuffle(mfAlive()); tk.ti = 0; tkTimer(10); tk.onTime = mfTurnNext; beep(820, 0.12); mfPub({ cur: tk.tq[0], nxt: tk.tq[1] || null }); return mfDraw(1); }
  else if (ph === 'last') { tkTimer(20); tk.onTime = () => mfGo('vote2'); beep(760, 0.15); mfPub({ cur: tk.lastId }); return mfDraw(1); }
  else if (ph === 'vote2') { tkTimer(30); tk.onTime = mfJudge; beep(700, 0.15); }
  else if (ph === 'day') { tkTimer(mfTalk); tk.onTime = () => mfGo('vote'); beep(900, 0.2, 'triangle'); }
  else if (ph === 'vote') { tkTimer(40); tk.onTime = mfJudge; beep(700, 0.15); }
  else if (ph === 'out') { tkTimer(8); tk.onTime = () => mfGo('night'); }
  mfPub(); mfDraw(1);
}
function mfWin() {
  const a = mfAlive(), m = a.filter((id) => tk.roles[id] === 'm').length;
  return m === 0 ? 'c' : m >= a.length - m ? 'm' : null;
}
function mfDawn() {
  if (tk.ph !== 'night') return;
  const kills = {}; for (const id in tk.act) if (tk.act[id].kill) kills[id] = tk.act[id].kill;
  const top = tkTally(kills, mfAlive())[0], save = Object.values(tk.act).find((a) => a.save);
  const victim = top && top[0];
  if (victim && !(save && save.save === victim)) { tk.dead.add(victim); tk.news = { dead: tkName(victim) }; }
  else tk.news = { dead: null, saved: !!victim };
  const w = mfWin(); if (w) return mfEnd(w);
  mfGo('point');
}
function mfTurnNext() {
  if (tk.ph !== 'turns') return;
  if (++tk.ti >= tk.tq.length) return mfGo('day');
  tkTimer(10); tk.onTime = mfTurnNext; beep(820, 0.08); mfPub({ cur: tk.tq[tk.ti], nxt: tk.tq[tk.ti + 1] || null }); mfDraw(1);
}
function mfDefend() {   // 지목을 많이 받은 2~3명이 15초씩 변명해요
  if (tk.ph !== 'point') return;
  const t = tkTally(tk.acc, mfAlive()), n = mfAlive().length >= 7 ? 3 : 2;
  tk.dq = t.slice(0, n).map((x) => x[0]); tk.di = 0;
  mfGo('day');   // 한 명씩 말하기 없이 바로 다 같이 토론해요 (최종 변론 20초는 투표 뒤에 남아요)
}
function mfDefNext() {
  if (tk.ph !== 'defend') return;
  if (++tk.di >= tk.dq.length) return mfGo('turns');
  tkTimer(15); tk.onTime = mfDefNext; beep(760, 0.12); mfPub({ cur: tk.dq[tk.di] }); mfDraw(1);
}
function mfJudge() {
  if (tk.ph !== 'vote' && tk.ph !== 'vote2') return;
  const t = tkTally(tk.votes, mfAlive());
  if (tk.ph === 'vote' && t.length && !(t[1] && t[1][1] === t[0][1])) { tk.lastId = t[0][0]; return mfGo('last'); }   // 1등에게 20초 변론, 그리고 다시 투표
  if (!t.length || (t[1] && t[1][1] === t[0][1])) tk.out = { id: null };
  else { const id = t[0][0]; tk.dead.add(id); tk.out = { n: tkName(id), m: tk.roles[id] === 'm' ? 1 : 0, v: t[0][1] }; }
  const w = mfWin(); if (w) return mfEnd(w);
  mfGo('out');
}
function mfEnd(w) {
  tk.ph = 'end'; tkTimer(0);
  setG({ ...game, ph: 'end', alive: mfAlive(), news: tk.news, out: tk.out, res: { win: w, roles: tk.roles } });
  beep(1200, 0.4, 'triangle'); mfDraw(1);
}
function mfEv(m) {
  if (!tk || tk.g !== 'mafia') return;
  const id = m.id, d = m.d || {}, alive = mfAlive();
  if (d.need) return mfTo(id);
  if (!alive.includes(id)) return;
  if (tk.ph === 'turns' && d.done != null && id === tk.tq[tk.ti]) return mfTurnNext();
  if (tk.ph === 'night' && d.pick && alive.includes(d.pick)) {
    const r = tk.roles[id], a = (tk.act[id] = {});
    if (r === 'm' && tk.roles[d.pick] !== 'm') { a.kill = d.pick; for (const x of alive) if (x !== id && tk.roles[x] === 'm') send({ t: 'to', id: x, d: { mk: [tkName(id), tkName(d.pick)] } }); }
    else if (r === 'd') a.save = d.pick;
    else if (r === 'p' && d.pick !== id) send({ t: 'to', id, d: { chk: [tkName(d.pick), tk.roles[d.pick] === 'm' ? 1 : 0] } });
    if (alive.every((x) => tk.act[x])) { tkTimer(2); tk.onTime = mfDawn; }
    mfPub();
  } else if (tk.ph === 'point' && d.pick && alive.includes(d.pick) && d.pick !== id) {
    tk.acc[id] = d.pick;
    if (alive.every((x) => tk.acc[x])) { tkTimer(2); tk.onTime = mfDefend; }
    mfPub(); mfDraw(1);
  } else if ((tk.ph === 'vote' || tk.ph === 'vote2') && d.vote && alive.includes(d.vote)) {
    tk.votes[id] = d.vote;
    if (alive.every((x) => tk.votes[x])) { tkTimer(2); tk.onTime = mfJudge; }
    mfPub();
  }
}
function mfDraw(full) {
  if (!tk || tk.g !== 'mafia' || page !== 'mf') return;
  const alive = mfAlive(), all = Object.keys(tk.roles), nm = all.filter((id) => tk.roles[id] === 'm').length;
  const cnt = tk.ph === 'night' ? Object.keys(tk.act).length : tk.ph === 'point' ? Object.keys(tk.acc || {}).length : tk.ph === 'vote' || tk.ph === 'vote2' ? Object.keys(tk.votes).length : 0;
  if (!full) { const c = $('#tkc'); if (c) c.textContent = cnt + ' / ' + alive.length; return; }
  $('#ttl').textContent = '마피아';
  const B = {
    role: ['폰에서 내 역할을 몰래 봐요', `<p class="tkbig">마피아 ${nm}명이 숨어 있어요</p><p class="tkp">역할은 아무에게도 말하지 않아요.</p>`, '<button class="bt main big" id="tkn">밤으로</button>'],
    night: [`${tk.day}번째 밤`, `<p class="tkbig">모두 폰을 가리고 한 명씩 골라요</p><p class="tkp">말은 하지 않아요. 고른 친구 <b id="tkc">${cnt} / ${alive.length}</b></p>`, '<button class="bt main big" id="tkn">아침으로</button>'],
    point: [`${tk.day}번째 낮 · 지목`, `<p class="tkbig">${tk.news && tk.news.dead ? esc(tk.news.dead) + '이(가) 밤에 잡혔어요' : tk.news && tk.news.saved ? '의사가 친구를 살렸어요' : '밤에 아무도 잡히지 않았어요'}</p><p class="tkp">폰에서 가장 의심 가는 친구를 한 명 골라요. 고른 친구 <b id="tkc">${cnt} / ${alive.length}</b></p>`, '<button class="bt main big" id="tkn">변명 듣기</button>'],
    defend: ['변명 시간', `<p class="tkp">지금 변명하는 친구</p><p class="tkbig tkcur">${esc(tkName((tk.dq || [])[tk.di]))}</p><p class="tkp">다음: ${(tk.dq || []).slice(tk.di + 1).map((id) => esc(tkName(id))).join(', ') || '없음'}</p><div class="tkarrows">${Object.entries(tk.acc || {}).map(([a, b]) => `<span>${esc(tkName(a))} → <b>${esc(tkName(b))}</b></span>`).join('')}</div>`, '<button class="bt main big" id="tkn">다음 친구</button>'],
    day: [`${tk.day}번째 낮`, `<p class="tkbig">${tk.news && tk.news.dead ? esc(tk.news.dead) + '이(가) 밤에 잡혔어요' : tk.news && tk.news.saved ? '의사가 친구를 살렸어요' : '밤에 아무도 잡히지 않았어요'}</p><p class="tkp">누가 마피아일지 말로 이야기해요.</p>`, '<button class="bt main big" id="tkn">투표하기</button>'],
    turns: ['한 명씩 말하기', `<p class="tkp">지금 말하는 친구 (10초)</p><p class="tkbig tkcur">${esc(tkName((tk.tq || [])[tk.ti]))}</p><p class="tkp">"나는 ○○를 의심해, 왜냐하면…"</p><p class="tkp">다음: ${esc(tkName((tk.tq || [])[tk.ti + 1])) || '없음'}</p>`, '<button class="bt main big" id="tkn">다음 친구</button>'],
    last: ['마지막 변론', `<p class="tkp">표를 가장 많이 받은 친구</p><p class="tkbig tkcur">${esc(tkName(tk.lastId))}</p><p class="tkp">20초 동안 마지막으로 말하고, 다시 투표해요.</p>`, '<button class="bt main big" id="tkn">다시 투표</button>'],
    vote2: ['다시 투표', `<p class="tkbig">변론을 듣고 폰에서 다시 골라요</p><p class="tkp">투표한 친구 <b id="tkc">${cnt} / ${alive.length}</b></p>`, '<button class="bt main big" id="tkn">투표 마치기</button>'],
    vote: ['투표 시간', `<p class="tkbig">폰에서 마피아 같은 친구를 골라요</p><p class="tkp">투표한 친구 <b id="tkc">${cnt} / ${alive.length}</b></p>`, '<button class="bt main big" id="tkn">투표 마치기</button>'],
    out: ['투표 결과', `<p class="tkbig">${tk.out && tk.out.n ? `${esc(tk.out.n)} 탈락 · ${tk.out.m ? '<b style="color:#ef4444">마피아였어요!</b>' : '마피아가 아니었어요'}` : '표가 같아서 아무도 나가지 않아요'}</p>`, '<button class="bt main big" id="tkn">밤으로</button>'],
    end: [tk.ph === 'end' && game.res && game.res.win === 'm' ? '마피아 승리!' : '시민 승리!', `<div class="reslist">${all.map((id) => { const r = MF_ROLE[tk.roles[id]]; return `<div class="tcard" style="--c:${r[1]}"><b>${esc(tkName(id))}</b><span>${r[0]}${tk.dead.has(id) ? ' · 탈락' : ''}</span></div>`; }).join('')}</div>`, '<button class="bt main big" id="tkn">한 판 더</button><button class="bt big" id="tkh">처음으로</button>'],
  }[tk.ph];
  tkShell(B[0], B[1] + (tk.ph !== 'end' ? tkChips(all, tk.dead) : ''), B[2]);
  const nx = { role: () => mfGo('night'), night: mfDawn, point: mfDefend, defend: mfDefNext, turns: mfTurnNext, last: () => mfGo('vote2'), vote2: mfJudge, day: () => mfGo('vote'), vote: mfJudge, out: () => mfGo('night'), end: () => { lobby(); startMf(); } }[tk.ph];
  $('#tkn').onclick = nx; if ($('#tkh')) $('#tkh').onclick = () => { clearInterval(tkT); tk = null; lobby(); };
}

// ── 라이어 ──
const lrList = (v) => (Array.isArray(v) ? v : v.split(' '));
function startLr() {
  if (list.length < 3) { alert('세 명 넘게 들어와야 해요.'); return; }
  const T = lrTopics(), keys = Object.keys(T), topic = T[lrTopic] ? lrTopic : keys[Math.floor(Math.random() * keys.length)];
  const words = lrList(T[topic]), word = words[Math.floor(Math.random() * words.length)];
  const ids = shuffle(list.map((p) => p[0])), n = ids.length, nl = n < 9 ? 1 : n < 18 ? 2 : 3;
  tk = { g: 'liar', topic, word, liars: new Set(ids.slice(0, nl)), order: shuffle(ids.slice()), idx: 0, names: Object.fromEntries(list.map((p) => [p[0], p[1]])), ph: 'word', votes: {}, picked: [], ok: {} };
  page = 'lr'; setG({ g: 'liar', ph: 'word', round: (game.round || 0) + 1, topic, nl, names: tk.names, order: tk.order, idx: 0 }, true);
  ids.forEach(lrTo); beep(520, 0.12);
  tkTimer(12); tk.onTime = () => lrGo('talk'); lrDraw(1);
  tkLoop(() => lrDraw());
}
function lrTo(id) { if (tk.names[id]) send({ t: 'to', id, d: tk.liars.has(id) ? { liar: 1, topic: tk.topic } : { w: tk.word, topic: tk.topic } }); }
function lrGo(ph) {
  tk.ph = ph;
  if (ph === 'talk') { tk.idx = 0; tkTimer(15); tk.onTime = lrNext; }
  else if (ph === 'vote') { tk.votes = {}; tkTimer(45); tk.onTime = lrJudge; beep(700, 0.15); }
  else if (ph === 'guess') {   // 뽑힌 라이어는 폰에서 보기 중 제시어를 골라요. 30초가 지나면 저절로 결과로
    const ws = shuffle(lrList(lrTopics()[tk.topic] || []).filter((w) => w !== tk.word)).slice(0, 7);
    tk.gs = shuffle([tk.word, ...ws]); tk.gw = {}; tkTimer(30); tk.onTime = () => lrGo('end'); beep(900, 0.2, 'triangle');
  } else tkTimer(0);
  setG({ ...game, ph, idx: tk.idx, sec: tk.tEnd ? Math.round((tk.tEnd - performance.now()) / 1000) : 0, picked: tk.picked.map(tkName), ...(ph === 'guess' ? { gs: tk.gs, pk: tk.picked } : {}), ...(ph === 'end' ? { res: { ...lrResult(), word: tk.word, liars: [...tk.liars].map(tkName) } } : {}) }); lrDraw(1);
}
function lrNext() {
  if (tk.ph !== 'talk') return;
  tk.idx++; beep(660, 0.06);
  if (tk.idx >= tk.order.length) return lrGo('vote');
  tkTimer(15); tk.onTime = lrNext; setG({ ...game, idx: tk.idx, sec: 15 }); lrDraw(1);
}
function lrJudge() {
  if (tk.ph !== 'vote') return;
  tk.picked = tkTally(tk.votes, tk.order).slice(0, tk.liars.size).map((x) => x[0]);
  lrGo(tk.picked.some((id) => tk.liars.has(id)) ? 'guess' : 'end');
}
function lrEv(m) {
  if (!tk || tk.g !== 'liar') return;
  const id = m.id, d = m.d || {};
  if (d.need) return lrTo(id);
  if (tk.ph === 'talk' && d.done != null && +d.done === tk.idx && tk.order[tk.idx] === id) return lrNext();
  if (tk.ph === 'guess' && d.guess != null && tk.picked.includes(id) && tk.liars.has(id) && tk.ok[id] == null) {
    tk.gw[id] = String(d.guess); tk.ok[id] = tk.gw[id] === tk.word ? 1 : 0; beep(tk.ok[id] ? 1000 : 300, 0.2); lrDraw(1);
    if (tk.picked.filter((x) => tk.liars.has(x)).every((x) => tk.ok[x] != null)) { tkTimer(3); tk.onTime = () => lrGo('end'); }
    return;
  }
  if (tk.ph === 'vote' && d.vote && d.vote !== id && tk.names[d.vote] && tk.names[id]) {
    tk.votes[id] = d.vote; lrDraw();
    const here = tk.order.filter((x) => list.some((p) => p[0] === x));
    if (here.every((x) => tk.votes[x])) { tkTimer(2); tk.onTime = lrJudge; }
  }
}
function lrResult() {
  const caught = tk.picked.filter((id) => tk.liars.has(id)), guessed = caught.some((id) => tk.ok[id] === 1);
  return { caught, win: caught.length >= Math.ceil(tk.liars.size / 2) && !guessed ? 'c' : 'l', guessed };
}
function lrDraw(full) {
  if (!tk || tk.g !== 'liar' || page !== 'lr') return;
  if (!full) { const c = $('#tkc'); if (c) c.textContent = Object.keys(tk.votes).length + ' / ' + tk.order.length; return; }
  $('#ttl').textContent = '라이어 게임';
  const nl = tk.liars.size, cur = tk.order[tk.idx];
  let B;
  if (tk.ph === 'word') B = [`주제: ${esc(tk.topic)}`, `<p class="tkbig">폰에서 제시어를 몰래 봐요</p><p class="tkp">라이어 ${nl}명은 제시어를 몰라요. 들키지 않게 말해요.</p><p class="tkp"><b>힌트는 제시어를 아는 티만 내고, 라이어가 맞히지 못하게!</b> 걸린 라이어가 제시어를 맞히면 라이어가 이겨요.</p>`, '<button class="bt main big" id="tkn">말하기 시작</button>'];
  else if (tk.ph === 'talk') B = [`주제: ${esc(tk.topic)}`, `<p class="tkp">지금 말할 차례</p><p class="tkbig tkcur">${esc(tkName(cur))}</p><p class="tkp">제시어를 한 마디로 설명해요. 다음: ${tk.order.slice(tk.idx + 1, tk.idx + 4).map((id) => esc(tkName(id))).join(', ') || '없음'}</p>`, '<button class="bt main big" id="tkn">다음 사람</button><button class="bt big" id="tkv">바로 투표</button>'];
  else if (tk.ph === 'vote') B = ['투표 시간', `<p class="tkbig">폰에서 라이어 같은 친구를 골라요</p><p class="tkp">투표한 친구 <b id="tkc">${Object.keys(tk.votes).length} / ${tk.order.length}</b> · 가장 많이 뽑힌 ${nl}명을 확인해요</p>`, '<button class="bt main big" id="tkn">투표 마치기</button>'];
  else if (tk.ph === 'guess') B = ['뽑힌 친구', `<div class="reslist">${tk.picked.map((id) => tk.liars.has(id)
    ? `<div class="tcard" style="--c:#ef4444"><b>${esc(tkName(id))}</b><span>라이어였어요! ${tk.gw && tk.gw[id] ? `고른 답: <b>${esc(tk.gw[id])}</b>` : '폰에서 제시어를 골라요'}</span><div class="seg" data-id="${id}"><button data-v="1" class="${tk.ok[id] === 1 ? 'on' : ''}">맞혔어요</button><button data-v="0" class="${tk.ok[id] === 0 ? 'on' : ''}">틀렸어요</button></div></div>`
    : `<div class="tcard" style="--c:#64748b"><b>${esc(tkName(id))}</b><span>라이어가 아니었어요</span></div>`).join('')}</div>`, '<button class="bt main big" id="tkn">결과 보기</button>'];
  else { const r = lrResult(); if (game.ph !== 'end') setG({ ...game, ph: 'end', res: { ...r, word: tk.word, liars: [...tk.liars].map(tkName) } }); B = [r.win === 'c' ? '시민 승리!' : r.guessed ? '라이어 역전승!' : '라이어 승리!', `${r.guessed ? '<p class="tkbig" style="color:#ef4444">힌트가 너무 셌어요! 라이어가 제시어를 맞혔어요</p>' : ''}<p class="tkbig">제시어는 <b style="color:#facc15">${esc(tk.word)}</b></p><p class="tkp">라이어: ${[...tk.liars].map((id) => esc(tkName(id))).join(', ')}${r.guessed ? ' · 라이어가 제시어를 맞혔어요' : ''}</p>`, '<button class="bt main big" id="tkn">한 판 더</button><button class="bt big" id="tkh">처음으로</button>']; }
  tkShell(B[0], B[1], B[2]);
  $('#tkn').onclick = { word: () => lrGo('talk'), talk: lrNext, vote: lrJudge, guess: () => lrGo('end'), end: () => { lobby(); startLr(); } }[tk.ph];
  if ($('#tkv')) $('#tkv').onclick = () => lrGo('vote');
  if ($('#tkh')) $('#tkh').onclick = () => { clearInterval(tkT); tk = null; lobby(); };
  view.querySelectorAll('.seg[data-id]').forEach((s) => (s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tk.ok[s.dataset.id] = +b.dataset.v; lrDraw(1); }));
}

// ───────── 우리 마을 짓기: 역할을 몰래 고르고 건물을 지어요 (모둠 대항 또는 여러 판 동시에) ─────────
const TW_COL = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#14b8a6', '#ec4899'];
let tw = null, twT = 0;
function twDeal(T, n) { const out = []; for (let i = 0; i < n; i++) { if (!T.deck.length) { T.deck = shuffle(T.disc); T.disc = []; } if (T.deck.length) out.push(T.deck.pop()); } return out; }
function twScore(S, end) { let p = 0; const k = new Set(); for (const c of S.city) { p += DECK[c].c; k.add(DECK[c].k); } if (k.size === 4) p += 3; if (end && S.fin) p += S.fin; return p; }
const TW_RULES = [
  '판마다 역할 카드를 하나씩 몰래 골라요. 왕관을 가진 쪽부터 골라요.',
  '칠판이 1번부터 역할을 불러요. 불리면 동전 2개나 카드 1장을 받고, 건물을 하나 지을 수 있어요.',
  '역할마다 힘이 달라요(아래 카드). 앞 팀이 남긴 역할만 고를 수 있고, 5팀 이하면 역할 하나는 몰래 빠져요. 누가 무슨 역할인지 말로 떠보고 속여요.',
  `건물 ${GOAL}개를 먼저 지으면 그 판까지 하고 끝나요. 건물 값을 더한 게 점수예요. 네 종류를 다 지으면 3점, 먼저 완성하면 4점 더.`,
  '모둠은 머리를 맞대고 조용히 상의해요. 각자 폰으로 표를 내고 대표가 정해요. 대표는 판마다 바뀌어요.',
];
function startTw() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  clearInterval(twT); tw = { setup: 1, mode: twMode, nt: twMode ? 0 : twNt, join: twMode ? {} : seatTeams(twNt), round: (game.round || 0) + 1 };
  page = 'tw'; twCss(); document.documentElement.dataset.twd = 1; $('#ttl').textContent = '우리 마을 짓기'; beep(520, 0.12, 'triangle');
  setG({ g: 'town', ph: 'rules', round: tw.round, mode: tw.mode, nt: tw.nt, join: tw.join }, true); twRules();
}
function twRules() {
  if (page !== 'tw' || !tw || !tw.setup) return;
  const groups = tw.mode ? '' : `<p class="tkp">폰에서 모둠 번호를 누르거나, 칠판에서 이름을 끌어 모둠에 놓아요. 안 정한 친구는 시작하면 적은 모둠에 들어가요.</p><div id="twdg" class="dg"></div>`;
  view.innerHTML = `<div class="bwrap res"><div class="panel tk twrules"><h2 class="tkh">우리 마을 짓기 규칙</h2>
    <ol class="twrl">${TW_RULES.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
    <div class="twtrack" style="--w:clamp(70px,10vw,130px)">${ROLES.map((_, r) => roleHtml(r, 'tw-in', `style="animation-delay:${r * 0.07}s"`)).join('')}</div>
    ${tw.mode ? '<p class="tkp">4~6명씩 판을 나눠 각자 한 자리씩 해요. 칠판에 판마다 점수가 나와요.</p>' : groups}
    <div class="btns"><button class="bt main big" id="twgo">시작</button><button class="bt big" id="twq">그만하기</button></div></div></div>`;
  if (!tw.mode) dragBoard($('#twdg'), tw.nt, tw.join, (id, g) => { if (g < 0) delete tw.join[id]; else { tw.join[id] = g; if (tw.nt === seatN) seat[id] = g; } setG({ ...game, join: tw.join }); twRules(); });
  $('#twgo').onclick = twBegin; $('#twq').onclick = () => { tw = null; lobby(); };
}
function twBegin() {
  const ids = shuffle(list.map((p) => p[0])), tabs = [];
  if (tw.mode === 0) {   // 모둠 대항: 한 판, 모둠 하나가 한 자리
    const nt = tw.nt, seats = [...Array(nt)].map((_, t) => ({ ids: [], n: t + 1 + '모둠', col: TW_COL[t] }));
    for (const id of ids) { const j = tw.join[id]; (j != null && seats[j] ? seats[j] : seats.reduce((a, b) => (b.ids.length < a.ids.length ? b : a))).ids.push(id); }
    tabs.push(seats.filter((S) => S.ids.length));
  } else {   // 여러 판 동시에: 4~6명씩
    const k = Math.max(1, Math.round(ids.length / 5)), per = [...Array(k)].map(() => []);
    ids.forEach((id, i) => per[i % k].push(id));
    per.forEach((g) => tabs.push(g.map((id, i) => ({ ids: [id], n: nameOf(id), col: TW_COL[i % TW_COL.length] }))));
  }
  const tm = {};
  tw = { mode: tw.mode, round: tw.round, tm, tabs: tabs.map((seats, ti) => {
    const T = { seats, deck: shuffle(DECK.map((_, i) => i)), disc: [], crown: Math.floor(Math.random() * seats.length), rd: 0, ph: 'pick', fx: [], msg: '' };
    seats.forEach((S, si) => { S.coins = 2; S.hand = twDeal(T, 4); S.city = []; S.fin = 0; for (const id of S.ids) tm[id] = [ti, si]; });
    return T;
  }) };
  tw.tabs.forEach((T) => twRound(T));
  beep(880, 0.15, 'triangle'); $('#view').innerHTML = ''; twPub(); tw.tabs.forEach((T, ti) => T.seats.forEach((_, si) => twTo(ti, si)));
  clearInterval(twT); twT = setInterval(() => { if (page !== 'tw' || !tw) return clearInterval(twT); const now = performance.now(); tw.tabs.forEach((T, ti) => { if (T.wait && now > T.wait) { T.wait = 0; twNext(ti); } if (T.tEnd && now > T.tEnd) { T.tEnd = 0; twTimeout(ti); } const el = $(`[data-tm="${ti}"]`); if (el) { const l = T.tEnd ? Math.ceil((T.tEnd - now) / 1000) : 0; el.textContent = l ? l + '초' : ''; el.style.setProperty('--p', T.tEnd ? Math.max(0, (T.tEnd - now) / T.tDur) : 0); el.classList.toggle('low', l > 0 && l <= 5); } }); }, 250);
}
function twRound(T) {   // 새 판: 왕관부터 차례로 역할을 몰래 골라요
  T.rd++; T.ph = 'pick'; T.roleOf = {}; T.rev = {}; T.skip = -1; T.rob = -1; T.call = -1; T.cur = -1;
  const ns = T.seats.length; T.avail = shuffle([0, 1, 2, 3, 4, 5, 6]); T.hid = ns <= 5 ? T.avail.pop() : -1; T.avail.sort((a, b) => a - b);
  T.pickI = 0; T.cur = T.crown; T.msg = `${T.seats[T.crown].n} 역할 고르는 중`; T.votes = {};
  T.seats.forEach((S) => (S.lead = S.ids[(T.rd - 1) % S.ids.length]));
  twClock(T, 30);
}
function twClock(T, sec) { T.tDur = sec * 1000; T.tEnd = sec ? performance.now() + T.tDur : 0; }
const twCan = (S, id) => id === S.lead || !list.some((p) => p[0] === S.lead);   // 대표가 나갔으면 누구든 눌러요
function twTimeout(ti) {   // 시간이 다 되면: 표가 많은 역할로, 차례는 동전 2개 받고 넘겨요
  const T = tw.tabs[ti];
  if (T.ph === 'pick' && T.cur >= 0) { const S = T.seats[T.cur], c = {}; for (const id of S.ids) { const v = T.votes[id]; if (T.avail.includes(v)) c[v] = (c[v] || 0) + 1; } const top = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; twPick(ti, T.cur, top != null ? +top : T.avail[Math.floor(Math.random() * T.avail.length)]); twPub(); }
  else if (T.ph === 'call' && T.cur >= 0) { if (!T.st.got) { T.seats[T.cur].coins += 2; twFx(T, T.cur, 'coin', '+2'); } twNext(ti); }
}
function twPick(ti, si, r) {
  const T = tw.tabs[ti], S = T.seats[si];
  T.avail = T.avail.filter((x) => x !== r); T.roleOf[r] = si; S.role = r; beep(700, 0.08, 'triangle');
  twFx(T, si, 'pick'); T.pickI++;
  if (T.pickI >= T.seats.length) { T.ph = 'call'; T.call = -1; T.cur = -1; T.msg = '역할을 차례로 불러요'; twClock(T, 0); twTo(ti, si); T.wait = performance.now() + 1500; }
  else { T.cur = (T.crown + T.pickI) % T.seats.length; T.msg = `${T.seats[T.cur].n} 역할 고르는 중`; twClock(T, 30); twTo(ti, si); twTo(ti, T.cur); }
}
function twPub(reset) {
  const tabs = tw.tabs.map((T) => ({ ph: T.ph, rd: T.rd, cur: T.cur, call: T.call, rev: T.rev, skip: T.skip, rob: T.rob, crown: T.crown, msg: T.msg, nleft: T.avail ? T.avail.length : 0,
    S: T.seats.map((S) => ({ n: S.n, col: S.col, ld: S.lead, ln: nameOf(S.lead), co: S.coins, hn: S.hand.length, city: S.city, sc: twScore(S, T.ph === 'end'), fin: S.fin })) }));
  setG({ g: 'town', ph: tw.done ? 'end' : 'play', round: tw.round, mode: tw.mode, tm: tw.tm, tabs }, reset);
  twDraw();
}
function twTo(ti, si) {
  const T = tw.tabs[ti], S = T.seats[si], mine = T.cur === si;
  const d = { t: ti, s: si, hand: S.hand, role: S.role == null ? -1 : S.role };
  if (T.ph === 'pick' && mine) { d.avail = T.avail; d.votes = {}; for (const id of S.ids) { const v = T.votes[id]; if (v != null) d.votes[v] = (d.votes[v] || 0) + 1; } }
  if (T.ph === 'call' && mine) d.st = T.st;
  for (const id of S.ids) send({ t: 'to', id, d: { tw: d } });
}
function twFx(T, s, kind, text, extra) { T.fx.push({ s, kind, text, ...extra }); }
function twEv(m) {
  if (!tw || page !== 'tw' || !m.d) return;
  if (tw.setup) return;   // 모둠은 선생님이 칠판에서만 정해요 (폰 입력은 받지 않아요)
  const at = tw.tm[m.id]; if (!at) return; const [ti, si] = at, T = tw.tabs[ti], S = T.seats[si], d = m.d;
  if (d.need) return twTo(ti, si);
  if (T.cur !== si || T.wait) return;
  if (T.ph === 'pick' && d.vote != null) { if (T.avail.includes(+d.vote)) { T.votes[m.id] = +d.vote; twTo(ti, si); } return; }
  if (!twCan(S, m.id)) return;
  if (T.ph === 'pick' && d.pick != null) { const r = +d.pick; if (!T.avail.includes(r)) return; twPick(ti, si, r); return twPub(); }
  if (T.ph !== 'call') return;
  const st = T.st, r = S.role;
  if (d.get && !st.got) {
    if (d.get === 'coin') { S.coins += 2; st.got = 1; twFx(T, si, 'coin', '+2'); beep(980, 0.08, 'triangle'); }
    else { st.draw = twDeal(T, 2); st.got = 1; }
  } else if (d.keep != null && st.draw) {
    const c = +d.keep; if (!st.draw.includes(c)) return; S.hand.push(c); for (const x of st.draw) if (x !== c) T.disc.push(x); st.draw = null; beep(800, 0.06);
  } else if (d.build != null) {
    const c = +d.build, i = S.hand.indexOf(c), D = DECK[c];
    if (i < 0 || st.built >= st.max || S.coins < D.c || S.city.some((x) => DECK[x].n === D.n)) return;
    S.hand.splice(i, 1); S.coins -= D.c; S.city.push(c); st.built++;
    twFx(T, si, 'build', D.n + '!', { card: c }); beep(520, 0.1, 'square'); setTimeout(() => beep(1040, 0.18, 'triangle'), 120);
    if (S.city.length >= GOAL && !T.seats.some((x) => x.fin)) { S.fin = 4; T.msg = `${S.n} 건물 ${GOAL}개 완성! 이번 판까지만 해요`; twFx(T, si, 'goal', '완성!'); }
    else if (S.city.length >= GOAL && !S.fin) S.fin = 2;
  } else if (d.ab && !st.ab) {
    const a = d.ab;
    if (r === 0 && a.r != null) { const x = +a.r; if (x < 1 || x > 6) return; T.skip = x; st.ab = 1; T.msg = `장난꾸러기가 ${ROLES[x][0]}을(를) 쉬게 했어요`; twFx(T, si, 'ab', '쉬어!'); beep(300, 0.2, 'sawtooth'); }
    else if (r === 1 && a.r != null) { const x = +a.r; if (x < 2 || x > 6 || x === T.skip) return; T.rob = x; T.robber = si; st.ab = 1; T.msg = `꾀돌이가 ${ROLES[x][0]}을(를) 노려요`; twFx(T, si, 'ab', '노린다!'); beep(420, 0.2, 'sawtooth'); }
    else if (r === 2 && a.swap != null) { const o = T.seats[+a.swap]; if (!o || o === S) return; [S.hand, o.hand] = [o.hand, S.hand]; st.ab = 1; twFx(T, si, 'ab', '카드 바꾸기!'); twFx(T, +a.swap, 'hit', '바뀜!'); twTo(ti, +a.swap); beep(660, 0.25, 'sine'); }
    else if (r === 2 && Array.isArray(a.re)) { const re = a.re.map(Number).filter((c) => S.hand.includes(c)); if (!re.length) return; S.hand = S.hand.filter((c) => !re.includes(c)); T.disc.push(...re); S.hand.push(...twDeal(T, re.length)); st.ab = 1; twFx(T, si, 'ab', '새 카드!'); beep(660, 0.25, 'sine'); }
    else if (r === 6 && a.wreck) {
      const o = T.seats[+a.wreck[0]], c = +a.wreck[1]; if (!o || o === S || o.city.length >= GOAL) return;
      const i = o.city.indexOf(c), cost = Math.max(0, DECK[c] ? DECK[c].c - 1 : 99); if (i < 0 || S.coins < cost) return;
      o.city.splice(i, 1); T.disc.push(c); S.coins -= cost; st.ab = 1; T.msg = `철거반이 ${o.n}의 ${DECK[c].n}을(를) 부쉈어요`; twFx(T, +a.wreck[0], 'wreck', '쾅!'); beep(120, 0.35, 'sawtooth', 0.08);
    } else return;
  } else if (d.end) { if (!st.got) return; return twNext(ti); }
  else return;
  twTo(ti, si); twPub();
}
function twNext(ti) {   // 다음 역할을 불러요
  const T = tw.tabs[ti];
  if (T.ph === 'pick') return;
  if (T.ph === 'call' && T.cur >= 0) twTo(ti, T.cur);
  T.cur = -1; twClock(T, 0);
  for (;;) {
    T.call++;
    if (T.call > 6) return twEndRound(ti);
    const r = T.call, si = T.roleOf[r];
    if (si == null) { T.msg = `${r + 1}번 ${ROLES[r][0]}: 아무도 없어요`; T.rev[r] = -1; T.wait = performance.now() + 1400; beep(330, 0.08); return twPub(); }
    const S = T.seats[si]; T.rev[r] = si;
    if (T.skip === r) { T.msg = `${r + 1}번 ${ROLES[r][0]}은(는) ${S.n}! 이번엔 쉬어요`; twFx(T, si, 'hit', '쉬어요'); T.wait = performance.now() + 2200; beep(200, 0.3, 'sawtooth'); return twPub(); }
    T.cur = si; twClock(T, 75); T.st = { got: 0, built: 0, max: r === 5 ? 3 : 1, ab: [0, 1, 2, 6].includes(r) ? 0 : 1, draw: null };
    let msg = `${r + 1}번 ${ROLES[r][0]}은(는) ${S.n}!`;
    if (T.rob === r && T.robber != null) { const half = Math.ceil(S.coins / 2), R = T.seats[T.robber]; S.coins -= half; R.coins += half; msg += ` 꾀돌이에게 동전 ${half}개`; twFx(T, si, 'hit', '-' + half); twFx(T, T.robber, 'coin', '+' + half); }
    const kind = ROLES[r][3]; let inc = r === 4 ? 1 : 0; if (kind >= 0) inc += S.city.filter((c) => DECK[c].k === kind).length;
    if (inc) { S.coins += inc; twFx(T, si, 'coin', '+' + inc); }
    if (r === 3) T.crown = si;
    if (r === 5) S.hand.push(...twDeal(T, 2));
    T.msg = msg; twFx(T, si, 'role', ROLES[r][0], { r }); beep(880, 0.15, 'triangle');
    twTo(ti, si); return twPub();
  }
}
function twEndRound(ti) {
  const T = tw.tabs[ti];
  T.seats.forEach((S) => (S.role = null));
  if (T.seats.some((S) => S.fin)) { T.ph = 'end'; T.cur = -1; T.call = -1; const best = Math.max(...T.seats.map((S) => twScore(S, 1))); T.win = T.seats.map((S, i) => (twScore(S, 1) === best ? i : -1)).filter((i) => i >= 0); T.msg = T.win.map((i) => T.seats[i].n).join(', ') + ' 승리!'; beep(1200, 0.4, 'triangle'); T.win.forEach((i) => twFx(T, i, 'goal', '승리!')); tw.done = tw.tabs.every((x) => x.ph === 'end'); }
  else twRound(T);
  T.seats.forEach((_, si) => twTo(ti, si)); twPub();
}
function twDraw() {
  if (page !== 'tw' || !tw) return;
  const many = tw.tabs.length > 1;
  if (tw.setup) return;
  if (!$('#twv')) {
    view.innerHTML = `<div class="bwrap res"><div class="panel twv ${many ? 'many' : ''}" id="twv"><div id="twtabs"></div>
      <div class="btns">${many ? '' : '<button class="bt main big" id="twn">다음</button>'}<button class="bt big" id="twq">그만하기</button></div></div></div>`;
    $('#twq').onclick = () => { if (confirm('이 게임을 그만할까요?')) { clearInterval(twT); tw = null; lobby(); } };
    if (!many) $('#twn').onclick = () => { const T = tw.tabs[0]; if (T.ph === 'call') twNext(0); else if (T.ph === 'end') { lobby(); startTw(); } };
    $('#twtabs').onclick = (e) => { const b = e.target.closest('[data-skip]'); if (b) twNext(+b.dataset.skip); };
  }
  $('#twtabs').innerHTML = tw.tabs.map((T, ti) => {
    const track = ROLES.map((R, r) => { const s = T.rev[r]; if (s == null) return `<div class="twslot">${backHtml(T.call === r ? 'tw-in' : '')}</div>`; return `<div class="twslot ${T.call === r ? 'now' : ''}">${roleHtml(r, (s < 0 || T.skip === r ? 'off ' : '') + (T.call === r ? 'tw-in' : ''))}${s >= 0 ? `<em style="--s:${T.seats[s].col}">${esc(T.seats[s].n)}</em>` : ''}</div>`; }).join('');
    const seats = T.seats.map((S, si) => `<div class="tws ${T.cur === si ? 'on' : ''} ${T.win && T.win.includes(si) ? 'win' : ''}" style="--s:${S.col}" data-s="${ti}-${si}">
      <h4>${T.crown === si ? '<span class="crown">♛</span>' : ''}${esc(S.n)}${S.fin ? ' <small>완성</small>' : ''}${S.ids.length > 1 ? ` <small class="ld">대표 ${esc(nameOf(S.lead))}</small>` : ''}</h4>
      <div class="twinfo"><span class="coin">${S.coins}</span><span>카드 ${S.hand.length}</span><span>점수 <b>${twScore(S, T.ph === 'end')}</b></span></div>
      <div class="twcity">${S.city.map((c) => cardHtml(c)).join('')}</div></div>`).join('');
    return `<div class="twt" data-t="${ti}"><div class="twst">${many ? `<b>${ti + 1}판</b> ` : ''}${T.ph === 'pick' ? `${T.rd}라운드 · ` : ''}${esc(T.msg)}${T.ph === 'pick' ? ' <span class="twsh">쉿! 조용히 상의</span>' : ''} <span class="twhg" data-tm="${ti}"></span>${many && T.ph === 'call' && T.cur >= 0 ? ` <button class="bt sm" data-skip="${ti}">다음</button>` : ''}</div>
      <div class="twtrack">${track}</div><div class="twseats">${seats}</div></div>`;
  }).join('');
  // 효과: 짓기·동전·역할 공개·부수기
  tw.tabs.forEach((T, ti) => {
    for (const f of T.fx) {
      const el = $(`[data-s="${ti}-${f.s}"]`); if (!el) continue; const col = T.seats[f.s].col;
      if (f.kind === 'build') { const cs = el.querySelectorAll('.twcity .twc'); const c = cs[cs.length - 1]; if (c) { c.classList.add('tw-pop'); twFx2(c, f.text, '#fde047', 22); } }
      else if (f.kind === 'coin') twFx2(el.querySelector('.coin'), f.text, '#fbbf24', 10);
      else if (f.kind === 'wreck' || f.kind === 'hit') { el.classList.add('tw-shake'); twFx2(el, f.text, '#f87171', f.kind === 'wreck' ? 24 : 8); }
      else if (f.kind === 'role') { el.classList.add('tw-pop'); twFx2(el, f.text, ROLES[f.r][1], 18); }
      else if (f.kind === 'goal') { el.classList.add('tw-pop'); twFx2(el, f.text, '#fde047', 40); }
      else if (f.kind === 'ab') twFx2(el, f.text, '#c084fc', 14);
      else if (f.kind === 'pick') twFx2(el, '', col, 8);
    }
    T.fx = [];
  });
}

// ───────── 우주선 협동 조종: 내 폰에 뜬 명령은 친구 폰의 단추예요. 외쳐서 알려 줘요 ─────────
const SH_L = 1000, SH_DUR = 180, SH_CMD = 8, SH_FIX = 5;
function shHere(id) { return list.some((p) => p[0] === id); }
function shMembers(t, here) { return Object.keys(sh.teams).filter((id) => sh.teams[id] === t && (!here || shHere(id))); }
function startSh() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const nt = Math.min(shNt, list.length);
  if (!shKeep || shKeep.nt !== nt) shKeep = { nt, wins: new Array(nt).fill(0), teams: null };
  const teams = keepTeams(shKeep.teams, nt); shKeep.teams = teams;
  const size = new Array(nt).fill(0); for (const id in teams) size[teams[id]]++;
  const pool = shuffle([...SHIP_BTN]), btn = {}, own = {};
  let k = 0; for (const id of shuffle(Object.keys(teams))) { btn[id] = []; for (let j = 0; j < 3; j++) { const b = pool[k++ % pool.length] + (k > pool.length ? ' ' + Math.ceil(k / pool.length) : ''); btn[id].push(b); own[teams[id] + ':' + b] = id; } }
  sh = { teams, nt, size, avg: Object.keys(teams).length / nt, dist: new Array(nt).fill(0), hp: new Array(nt).fill(100), v: new Array(nt).fill(0), fix: new Array(nt).fill(0), fxd: [], btn, own, cmd: {}, bn: [], bl: [], ph: 'count', tEnd: 0, pubT: 0, names: {} };
  for (const id in teams) sh.names[id] = nameOf(id);
  setG({ g: 'ship', ph: 'count', round: (game.round || 0) + 1, nt, teams, names: sh.names, pr: sh.dist, hp: sh.hp }, true);
  beep(520, 0.12);
  shView();
  for (const id in teams) shTo(id);
  clearTimeout(phaseT);
  phaseT = setTimeout(() => { sh.ph = 'play'; sh.tEnd = performance.now() + SH_DUR * 1000; for (const id in teams) shCmd(id); for (const id in teams) shTo(id); shPub(); beep(880, 0.25); }, 3000);
}
function shCmd(id) {   // 같은 팀 친구 단추 하나를 명령으로 줘요
  const t = sh.teams[id], mates = shMembers(t, true).filter((x) => x !== id), from = mates.length ? mates : [id];
  const busy = new Set(shMembers(t).map((x) => sh.cmd[x] && sh.cmd[x].b));
  let opts = from.flatMap((x) => sh.btn[x]).filter((b) => !busy.has(b));
  if (!opts.length) opts = from.flatMap((x) => sh.btn[x]);
  const b = opts[Math.floor(Math.random() * opts.length)];
  sh.cmd[id] = { b, end: performance.now() + SH_CMD * 1000 };
}
function shTo(id, fb) {
  const t = sh.teams[id], c = sh.cmd[id], now = performance.now();
  send({ t: 'to', id, d: { sp: { t, b: sh.btn[id], c: sh.ph === 'play' && c ? c.b : '', w: c ? sh.names[sh.own[t + ':' + c.b]] || '' : '', e: c ? Math.max(0, c.end - now) : 0, hp: Math.round(sh.hp[t]), fix: !!sh.fix[t], fxd: sh.fix[t] ? sh.fxd[t].has(id) : false, fn: sh.fix[t] ? sh.fxd[t].size : 0, fm: shMembers(t, true).length, bn: sh.bn[t] || 0, bl: sh.bl[t] || '', fb: fb || '' } } });
}
function shTeamTo(t, fb) { for (const id of shMembers(t)) shTo(id, fb); }
function shPub() { setG({ ...game, ph: sh.ph, pr: sh.dist.map((d) => Math.min(1, d / SH_L)), hp: sh.hp.map(Math.round), fix: sh.fix.map((f) => (f ? 1 : 0)), sec: sh.tEnd ? Math.max(0, Math.round((sh.tEnd - performance.now()) / 1000)) : SH_DUR }); }
function shHit(t, dmg) {
  sh.hp[t] = Math.max(0, sh.hp[t] - dmg); sh.v[t] = 0; sh.scene && sh.scene.hit(t); beep(160, 0.15, 'sawtooth');
  if (sh.hp[t] <= 0 && !sh.fix[t]) { sh.fix[t] = performance.now(); sh.fxd[t] = new Set(); shTeamTo(t, 'fix'); return true; }
  return false;
}
function shEv(m) {
  if (!sh || !m.d) return;
  const id = m.id, t = sh.teams[id];
  if (t == null) return;
  if (m.d.need) return shTo(id);
  if (sh.ph !== 'play') return;
  if (m.d.fx) { if (sh.fix[t] && !sh.fxd[t].has(id)) { sh.fxd[t].add(id); beep(600 + sh.fxd[t].size * 80, 0.08); shTeamTo(t); } return; }
  const b = m.d.b;
  if (sh.fix[t] || !b || sh.own[t + ':' + b] !== id) return;
  const who = shMembers(t).find((x) => sh.cmd[x] && sh.cmd[x].b === b);
  if (who) {
    sh.dist[t] += (10 * sh.avg) / sh.size[t]; sh.v[t] = Math.min(6, sh.v[t] + 1.5); sh.scene && sh.scene.boost(t, b); beep(980, 0.06, 'triangle');
    sh.bn[t] = (sh.bn[t] || 0) + 1; sh.bl[t] = b;
    shCmd(who); shTo(who, 'ok'); if (who !== id) shTo(id, 'ok'); for (const x of shMembers(t)) if (x !== who && x !== id) shTo(x);
  } else if (!shHit(t, 4)) { shTo(id, 'no'); shTeamTo(t); }
}
function shStep(dt) {
  const now = performance.now();
  for (let t = 0; t < sh.nt; t++) {
    if (sh.fix[t]) {   // 5초 멈추고, 모두 수리 단추를 누르면 다시 출발해요 (늦어도 12초면 출발)
      const n = shMembers(t, true), ok = n.every((x) => sh.fxd[t].has(x));
      if ((now - sh.fix[t] > SH_FIX * 1000 && ok) || now - sh.fix[t] > 12000) { sh.fix[t] = 0; sh.hp[t] = 100; for (const id of shMembers(t)) shCmd(id); shTeamTo(t, 'go'); beep(1100, 0.2, 'triangle'); }
      continue;
    }
    sh.dist[t] += 3 * dt; sh.v[t] = Math.max(0, sh.v[t] - dt * 0.8);
    for (const id of shMembers(t)) {
      const c = sh.cmd[id]; if (!c || now < c.end) continue;
      const owner = sh.own[t + ':' + c.b];
      if (owner && shHere(owner) && shHere(id)) { shCmd(id); if (shHit(t, (25 * sh.avg) / sh.size[t])) break; shTo(id, 'hit'); shTeamTo(t); }
      else { shCmd(id); shTo(id); }
    }
    if (sh.dist[t] >= SH_L) return endSh(t);
  }
  if (now > sh.tEnd) return endSh();
}
function shView() {
  page = 'sh';
  $('#ttl').textContent = '우주선 협동 조종';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox" id="shv" style="position:relative;overflow:hidden"><div class="timer" id="tm" style="z-index:2">3</div></div>
    <div class="panel rank"><h3>결승선까지</h3><div id="sbars" style="display:flex;flex-direction:column;gap:10px"></div>
      <div class="mut" style="margin-top:10px;font-size:14px;line-height:1.5">내 폰에 뜬 명령은 친구 폰에 있는 단추예요. 크게 외쳐서 알려 줘요! 맞으면 빨라지고, 놓치면 운석에 맞아요.</div>
      <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요?')) endSh(); };
  sh.scene = shipScene($('#shv'), sh.nt, Array.from({ length: sh.nt }, (_, t) => teamColor(t)));
  if (!sh.scene) $('#shv').insertAdjacentHTML('beforeend', `<div style="position:absolute;inset:60px 40px 30px;display:flex;flex-direction:column;justify-content:space-around">${Array.from({ length: sh.nt }, (_, t) => `<div style="position:relative;height:40px;border-bottom:3px dashed ${teamColor(t)}"><svg class="shf" viewBox="0 0 40 30" width="56" height="42" style="position:absolute;bottom:-6px;left:0;transition:left .3s"><path d="M40 15 L8 2 L12 15 L8 28 Z" fill="${teamColor(t)}"/><path d="M8 10 L0 15 L8 20 Z" fill="#ffa23a"/></svg></div>`).join('')}</div>`);
  let last = performance.now(), uiT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (sh.ph === 'play') { shStep(dt); if (page !== 'sh') return; sh.pubT += dt; if (sh.pubT > 1) { sh.pubT = 0; shPub(); } }
    sh.scene && sh.scene.frame(sh.dist.map((d, t) => ({ p: Math.min(1, d / SH_L), v: sh.v[t], fix: !!sh.fix[t] })));
    $('#tm').textContent = sh.ph === 'play' ? fmtClock(Math.max(0, (sh.tEnd - now) / 1000)) : Math.max(1, 3 - Math.floor((now - (sh.cT || (sh.cT = now))) / 1000));
    if (now - uiT > 250) {
      uiT = now;
      if (!sh.scene) document.querySelectorAll('#shv .shf').forEach((el, t) => { el.style.left = `calc(${Math.min(100, sh.dist[t] / SH_L * 100)}% - ${Math.min(100, sh.dist[t] / SH_L * 100) * 0.56}px)`; el.style.opacity = sh.fix[t] ? 0.4 : 1; });
      $('#sbars').innerHTML = sh.dist.map((d, t) => { const pc = Math.min(100, Math.round(d / SH_L * 100)), hp = Math.round(sh.hp[t]); return `<div class="tcard" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>${sh.fix[t] ? '수리 중!' : pc + '%'}</span><div style="height:12px;border-radius:6px;background:var(--line);margin-top:4px"><div style="height:100%;width:${pc}%;background:${teamColor(t)};border-radius:6px"></div></div><div style="height:6px;border-radius:3px;background:var(--line);margin-top:4px"><div style="height:100%;width:${hp}%;background:${hp > 40 ? '#22c55e' : '#ef4444'};border-radius:3px"></div></div></div>`; }).join('');
    }
  };
  raf = requestAnimationFrame(draw);
}
function endSh(win) {
  if (page !== 'sh') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  if (win == null) { const mx = Math.max(...sh.dist); win = sh.dist.filter((v) => v === mx).length > 1 ? -1 : sh.dist.indexOf(mx); }
  if (win >= 0) shKeep.wins[win]++;
  sh.ph = 'end';
  const pct = sh.dist.map((d) => Math.min(100, Math.round(d / SH_L * 100)));
  setG({ ...game, ph: 'end', res: { win, pct } });
  sh.scene && sh.scene.destroy(); sh.scene = null;
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '우주선 결과';
  const order = pct.map((v, t) => t).sort((a, b) => sh.dist[b] - sh.dist[a]);
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 승리!' : '비겼어요'}</div>
    <div class="reslist">${order.map((t, i) => `<div class="tcard ${i === 0 && win >= 0 ? 'win' : ''}" style="--c:${teamColor(t)}"><b>${i + 1}등 ${teamName(t)}</b><span>${pct[t] >= 100 ? '도착!' : pct[t] + '%'}</span></div>`).join('')}</div>
    <h3 style="text-align:center;margin:14px 0 6px">이긴 판 수</h3>${scoreBoard(shKeep.wins, '판')}
    <div class="btns"><button class="bt main big" id="again">한 판 더</button><button class="bt big" id="reset">팀 다시 나누기</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startSh(); };
  $('#reset').onclick = () => { shKeep = null; lobby(); };
  $('#home').onclick = lobby;
}
