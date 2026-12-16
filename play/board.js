// 칠판: QR로 반 친구들 모으기 → 게임 시작 → 순위·지도 → 결과
import { Net } from './net.js?v=4';
import { $, esc, carSvg, carColor, themeDots, theme, setTheme, beep, fmtTime } from './common.js';
import { track, N } from './games/track.js';
import { R as AR, HP, RANGE, obstacles, zone, TEAMS, teamName, teamColor } from './games/arena.js';
import { LEN as JLEN, course } from './games/jam.js?v=3';
import { FX, FZ, GW, BR, REACH, BAR, KICK, PS, PG, BOMB_CD, cellOf, bombCells, BOSS_R, RAID_RANGE, SW_SPEED, SW_MAX, SW_GAP, HP_PER, SHOT_GAP, bossPos } from './games/fields.js?v=3';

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
let nTeams = +(localStorage.getItem('cg_nt') || 2), brMin = +(localStorage.getItem('cg_brmin') || 3), hsSec = +(localStorage.getItem('cg_hssec') || 60), jNt = +(localStorage.getItem('cg_jnt') || 2);
let scTour = +(localStorage.getItem('cg_sctour') || 1), scMin = +(localStorage.getItem('cg_scmin') || 3), pNt = +(localStorage.getItem('cg_pnt') || 2), pMin = +(localStorage.getItem('cg_pmin') || 2), bNt = +(localStorage.getItem('cg_bnt') || 2);
const HIDE_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#0f2a2a"/><circle cx="62" cy="18" r="9" fill="#fde68a"/><path d="M10 70 Q24 40 38 70Z" fill="#1fd1a5"/><path d="M30 70 Q46 30 62 70Z" fill="#16a37f"/><circle cx="44" cy="58" r="6" fill="#3b82f6"/><circle cx="42" cy="57" r="1.4" fill="#fff"/><circle cx="46.5" cy="57" r="1.4" fill="#fff"/><rect x="0" y="70" width="84" height="14" fill="#123b33"/><path d="M66 40l10-6v14z" fill="#fff3b0" opacity=".7"/><circle cx="66" cy="46" r="6" fill="#ef4444"/></svg>`;
const JAM_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#24123d"/><path d="M30 84 L40 20 h4 L54 84Z" fill="#3a2a5e"/><path d="M10 84 L38 20 h8 L74 84Z" fill="none" stroke="#22d3ee" stroke-width="2"/><rect x="36" y="38" width="12" height="6" fill="#facc15"/><rect x="50" y="50" width="8" height="14" fill="#ef4444"/><circle cx="38" cy="62" r="5" fill="#3b82f6"/><rect x="33" y="66" width="10" height="12" rx="5" fill="#3b82f6"/><path d="M62 20l8 8M70 20l-8 8" stroke="#ff3df2" stroke-width="3" stroke-linecap="round"/></svg>`;
const BR_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0f3d"/><stop offset="1" stop-color="#3a1d6e"/></linearGradient></defs><rect width="84" height="84" fill="url(#bg1)"/><circle cx="42" cy="50" r="30" fill="none" stroke="#ff3df2" stroke-width="3" stroke-dasharray="5 4"/><ellipse cx="42" cy="62" rx="34" ry="10" fill="#22d3ee" opacity=".25"/><g transform="translate(24 26)"><circle cx="8" cy="6" r="6" fill="#ef4444"/><rect x="2" y="12" width="12" height="16" rx="6" fill="#ef4444"/><rect x="12" y="16" width="9" height="4" rx="1" fill="#1a1d29"/></g><g transform="translate(46 26)"><circle cx="8" cy="6" r="6" fill="#3b82f6"/><rect x="2" y="12" width="12" height="16" rx="6" fill="#3b82f6"/><rect x="-5" y="16" width="9" height="4" rx="1" fill="#1a1d29"/></g><path d="M36 44h12" stroke="#ffe14d" stroke-width="3" stroke-linecap="round"/></svg>`;
const SOC_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#14532d"/><rect x="0" y="0" width="14" height="84" fill="#166534"/><rect x="28" y="0" width="14" height="84" fill="#166534"/><rect x="56" y="0" width="14" height="84" fill="#166534"/><rect x="6" y="14" width="72" height="56" fill="none" stroke="#fff" stroke-width="2"/><path d="M42 14v56" stroke="#fff" stroke-width="2"/><circle cx="42" cy="42" r="9" fill="none" stroke="#fff" stroke-width="2"/><rect x="2" y="32" width="4" height="20" fill="#ef4444"/><rect x="78" y="32" width="4" height="20" fill="#3b82f6"/><circle cx="54" cy="46" r="6" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M51 43l3 2 3-2M54 45v4" stroke="#111" stroke-width="1.2" fill="none"/></svg>`;
const PAINT_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#1e1b4b"/><g opacity=".95"><rect x="6" y="6" width="18" height="18" fill="#ef4444"/><rect x="24" y="6" width="18" height="18" fill="#ef4444"/><rect x="6" y="24" width="18" height="18" fill="#ef4444"/><rect x="42" y="42" width="18" height="18" fill="#3b82f6"/><rect x="60" y="42" width="18" height="18" fill="#3b82f6"/><rect x="60" y="60" width="18" height="18" fill="#3b82f6"/><rect x="42" y="60" width="18" height="18" fill="#3b82f6"/><rect x="60" y="24" width="18" height="18" fill="#22c55e"/><rect x="6" y="60" width="18" height="18" fill="#facc15"/></g><circle cx="38" cy="38" r="12" fill="#ef4444" opacity=".55"/><circle cx="38" cy="38" r="6" fill="#fff"/></svg>`;
const MF_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#111827"/><circle cx="62" cy="20" r="10" fill="#fde68a"/><circle cx="66" cy="17" r="9" fill="#111827"/><path d="M14 74c0-16 12-26 28-26s28 10 28 26z" fill="#1f2937"/><circle cx="42" cy="36" r="13" fill="#374151"/><path d="M24 32h36l-5-12H29z" fill="#0b0f19"/><rect x="20" y="31" width="44" height="4" rx="2" fill="#0b0f19"/><rect x="33" y="37" width="7" height="3" rx="1.5" fill="#ef4444"/><rect x="45" y="37" width="7" height="3" rx="1.5" fill="#ef4444"/></svg>`;
const LR_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#1e1b4b"/><rect x="10" y="16" width="40" height="28" rx="10" fill="#22d3ee"/><path d="M20 44l-4 10 12-10z" fill="#22d3ee"/><rect x="34" y="34" width="40" height="28" rx="10" fill="#facc15"/><path d="M64 62l4 10-12-10z" fill="#facc15"/><text x="30" y="36" font-size="18" font-weight="900" text-anchor="middle" fill="#0b1020">?</text><text x="54" y="54" font-size="16" font-weight="900" text-anchor="middle" fill="#0b1020">!</text></svg>`;
const BOSS_SVG = `<svg viewBox="0 0 84 84" width="84" height="84"><rect width="84" height="84" fill="#1b0f3d"/><ellipse cx="42" cy="74" rx="34" ry="7" fill="#22d3ee" opacity=".25"/><circle cx="42" cy="40" r="22" fill="#6d28d9"/><path d="M26 24l-6-12 12 7zM58 24l6-12-12 7z" fill="#fde68a"/><circle cx="34" cy="36" r="5" fill="#fff"/><circle cx="50" cy="36" r="5" fill="#fff"/><circle cx="34" cy="37" r="2.4" fill="#ef4444"/><circle cx="50" cy="37" r="2.4" fill="#ef4444"/><path d="M33 50q9 -6 18 0" stroke="#111" stroke-width="3" fill="none"/><circle cx="42" cy="40" r="32" fill="none" stroke="#ff3df2" stroke-width="2" stroke-dasharray="4 4"/><path d="M8 70l14-10M76 70l-14-10" stroke="#ffe14d" stroke-width="3" stroke-linecap="round"/></svg>`;
const LR_WORDS = {
  음식: '김밥 떡볶이 라면 피자 치킨 짜장면 비빔밥 햄버거 불고기 김치찌개 삼겹살 돈가스 초밥 만두 냉면 떡국 핫도그 붕어빵 아이스크림 케이크',
  동물: '사자 호랑이 코끼리 기린 펭귄 토끼 고양이 강아지 판다 원숭이 돌고래 상어 거북이 개구리 독수리 다람쥐 하마 캥거루 낙타 부엉이',
  장소: '학교 병원 도서관 놀이공원 수영장 바닷가 영화관 편의점 공항 지하철 캠핑장 미용실 박물관 동물원 체육관 식당 경찰서 우체국 마트 빵집',
  직업: '선생님 의사 소방관 경찰관 요리사 가수 운동선수 유튜버 과학자 비행기 조종사 간호사 농부 화가 우주비행사 미용사 택배 기사 수의사 프로게이머 제빵사 마술사',
  운동: '축구 농구 야구 배구 수영 태권도 줄넘기 피구 배드민턴 탁구 스키 스케이트 달리기 자전거 볼링 골프 씨름 발야구 테니스 체조',
  물건: '연필 지우개 우산 시계 안경 가위 휴대폰 냉장고 칫솔 거울 의자 가방 운동화 모자 책상 리모컨 선풍기 이어폰 공책 자',
};
function lrTopics() { const my = (localStorage.getItem('cg_lrw') || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean); const t = { ...LR_WORDS }; if (my.length >= 2) t['선생님 단어'] = my; return t; }
let mfTalk = +(localStorage.getItem('cg_mft') || 120), lrTopic = localStorage.getItem('cg_lrt') || '랜덤';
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
  if (game.g === 'br3d') return brEv(m);
  if (game.g === 'hide3d') return hsEv(m);
  if (game.g === 'jam') return jmEv(m);
  if (game.g === 'soc3d') return scEv(m);
  if (game.g === 'paint3d') return ptEv(m);
  if (game.g === 'boss3d') return bsEv(m);
  if (game.g === 'mafia') return mfEv(m);
  if (game.g === 'liar') return lrEv(m);
  if (m.d && m.d.fin && game.ph === 'race' && !fins.find((f) => f[0] === m.id)) {
    fins.push([m.id, m.n, m.c, m.d.fin]);
    beep(1000 + fins.length * 40, 0.12, 'triangle');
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
  setInterval(() => { rjq.hidden = page === 'lobby'; }, 400);
}
function lobby() {
  rejoinQR();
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
        ${noServer ? '<div class="warn">게임 서버가 아직 연결되지 않았어요. 연결되면 바로 쓸 수 있어요.</div>' : ''}
      </div>
    </div>
      <div class="glist">
      <div class="gcard">
        <div class="ic"><img src="icon-192.png" alt=""></div>
        <div style="flex:1">
          <h3>3D 레이싱</h3>
          <div class="mut">내 폰에서 내 차를 몰아요. 칠판엔 지도와 순위가 나와요.</div>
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
          <div class="mut">한 팀은 숨고 한 팀은 찾아요. 판마다 역할이 바뀌어요. 칠판엔 숨은 곳이 안 나와요.</div>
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
          <h3>3D 미식축구 <small>팀전</small></h3>
          <div class="mut">공을 든 채 상대 팀 색 구역까지 달리면 득점! 버튼은 뺏기와 패스뿐이에요. 한 판이나 토너먼트로 해요.</div>
          <div class="seg" id="sctour">${[[1, '한 판'], [4, '토너먼트']].map(([n, t]) => `<button data-n="${n}" class="${n === scTour ? 'on' : ''}">${t}</button>`).join('')}</div>
          <div class="seg" id="scmin">${[3, 5].map((n) => `<button data-n="${n}" class="${n === scMin ? 'on' : ''}">${n}분</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startSc">시작</button>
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
      <div class="gcard bs">
        <div class="ic">${BOSS_SVG}</div>
        <div style="flex:1">
          <h3>3D 레이드 보스전 <small>팀전</small></h3>
          <div class="mut">모든 팀이 같은 보스를 때려요. 피해를 가장 많이 준 팀이 이겨요. 보라색 충격파는 점프로 피해요.</div>
          <div class="seg" id="bnt">${[2, 3, 4].map((n) => `<button data-n="${n}" class="${n === bNt ? 'on' : ''}">${n}팀</button>`).join('')}</div>
        </div>
        <button class="bt main big" id="startBs">시작</button>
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
      </div>
  </div>`;
  $('#laps').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; laps = +b.dataset.n; localStorage.setItem('cg_laps', laps); [...$('#laps').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#start').onclick = startRace;
  const seg = (sel, key, set) => { $(sel).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; set(+b.dataset.n); localStorage.setItem(key, b.dataset.n); [...$(sel).children].forEach((x) => x.classList.toggle('on', x === b)); }; };
  seg('#nt', 'cg_nt', (n) => (nTeams = n)); seg('#brmin', 'cg_brmin', (n) => (brMin = n));
  seg('#hsmin', 'cg_hssec', (n) => (hsSec = n)); seg('#jnt', 'cg_jnt', (n) => (jNt = n));
  seg('#scmin', 'cg_scmin', (n) => (scMin = n)); seg('#pnt', 'cg_pnt', (n) => (pNt = n)); seg('#pmin', 'cg_pmin', (n) => (pMin = n));
  $('#startBr').onclick = startBr; $('#startHs').onclick = startHs; $('#startJm').onclick = startJm; $('#startSc').onclick = () => (scTour === 4 ? startHk() : startSc()); seg('#sctour', 'cg_sctour', (n) => (scTour = n)); $('#startPt').onclick = startPt; $('#startBs').onclick = startBs;
  seg('#bnt', 'cg_bnt', (n) => (bNt = n)); seg('#mft', 'cg_mft', (n) => (mfTalk = n));
  $('#startMf').onclick = startMf; $('#startLr').onclick = startLr;
  $('#lrt').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; lrTopic = b.dataset.t; localStorage.setItem('cg_lrt', lrTopic); [...$('#lrt').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#lrw').onclick = () => { const v = prompt('라이어 게임에 쓸 단어를 쉼표로 나눠 넣어요. (예: 무지개, 눈사람, 운동회)', localStorage.getItem('cg_lrw') || ''); if (v == null) return; localStorage.setItem('cg_lrw', v); if (v.trim()) lrTopic = '선생님 단어', localStorage.setItem('cg_lrt', lrTopic); lobby(); };
  const pick = { br: '.gcard.br', hide: '.gcard.hs', jam: '.gcard.jm', soc: '.gcard.sc', paint: '.gcard.pt', boss: '.gcard.bs', tour: '.gcard.sc', mafia: '.gcard.mf', liar: '.gcard.lr' }[Q.get('g')];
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
  setG({ g: 'race3d', ph: 'count', round: (game.round || 0) + 1, laps, order }, true);
  beep(520, 0.12);
  raceView();
  raceT0 = performance.now() + 3000;
  setTimeout(() => { if (game.ph === 'count') setG({ ...game, ph: 'race', t0: Date.now() }); }, 3000);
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

$('#exit').onclick = () => { if (page === 'race') { if (confirm('경기를 끝내고 나갈까요?')) { endRace(); lobby(); } } else if (page === 'br') { if (confirm('경기를 끝내고 나갈까요?')) { endBr(-1); lobby(); } } else if (page === 'hs' || page === 'jm') { if (confirm('지금 판을 끝내고 나갈까요?')) { clearTimeout(phaseT); cancelAnimationFrame(raf); setG({ ...game, ph: 'end', res: null }); lobby(); } } else if (page === 'res') lobby(); else history.length > 1 ? history.back() : window.close(); };
$('#fs').onclick = () => { const d = document; if (!d.fullscreenElement) d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(() => {}); else d.exitFullscreen(); };
const muteB = $('#mute'); const mm = () => (muteB.textContent = localStorage.getItem('cg_mute') === '1' ? '🔇' : '🔊'); mm();
muteB.onclick = () => { localStorage.setItem('cg_mute', localStorage.getItem('cg_mute') === '1' ? '0' : '1'); mm(); };

lobby();

// ───────── 3D 배틀로얄 (팀전) ─────────
let br = null;   // {teams, dead:Set, kills, hits, feed, t0, dur}
function startBr() {
  if (list.length < 2 && !Q.has('demo')) { alert('두 명 넘게 들어와야 팀을 나눌 수 있어요.'); return; }
  const ids = list.map((p) => p[0]).sort(() => Math.random() - 0.5), nt = Math.min(nTeams, Math.max(2, ids.length));
  const teams = {}; ids.forEach((id, i) => (teams[id] = i % nt));
  br = { teams, nt, dead: new Set(), kills: {}, hits: {}, feed: [], t0: 0, dur: brMin * 60, names: Object.fromEntries(list.map((p) => [p[0], p[1]])) };
  snap = {}; fps = {};
  setG({ g: 'br3d', ph: 'count', round: (game.round || 0) + 1, teams, nt, dur: br.dur, dead: [] }, true);
  beep(520, 0.12);
  brView();
  setTimeout(() => { if (game.g === 'br3d' && game.ph === 'count') { br.t0 = performance.now(); setG({ ...game, ph: 'fight', t0: Date.now() }); } }, 3000);
}
function nameOf(id) { const s = snap[id], p = list.find((x) => x[0] === id); return (s && s[0]) || (p && p[1]) || (br && br.names[id]) || '친구'; }
function brAlive(id) {
  if (br.dead.has(id)) return false;
  const s = snap[id], here = s || list.some((p) => p[0] === id);
  if (!here) return false;
  return !(s && s[2] && s[2].hp === 0);
}
function brEv(m) {
  if (!br || game.ph !== 'fight') return;
  const d = m.d || {}, id = m.id, T = br.teams;
  if (d.hit) {
    const tg = d.hit;
    if (T[id] == null || T[tg] == null || T[id] === T[tg] || !brAlive(id) || !brAlive(tg)) return;
    const now = performance.now(), h = (br.hits[id] = (br.hits[id] || []).filter((t) => now - t < 1000)); if (h.length >= 4) return; h.push(now);
    const a = snap[id] && snap[id][2], b = snap[tg] && snap[tg][2];
    if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > RANGE + 8) return;
    send({ t: 'to', id: tg, d: { hit: 1, by: id, bn: nameOf(id) } });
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
  if (!br || game.ph !== 'fight' || page !== 'br') return;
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
      g.fillStyle = css.getPropertyValue('--tx'); g.fillText(s[0], px, pz - 13 * dpr);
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
function keepTeams(old, nt) {
  const teams = {}, cnt = new Array(nt).fill(0);
  const here = list.map((p) => p[0]);
  for (const id of here) if (old && old[id] != null && old[id] < nt) { teams[id] = old[id]; cnt[old[id]]++; }
  for (const id of here.filter((x) => teams[x] == null).sort(() => Math.random() - 0.5)) { const t = cnt.indexOf(Math.min(...cnt)); teams[id] = t; cnt[t]++; }
  return teams;
}
function scoreBoard(score, unit = '점') { return `<div class="score">${score.map((v, t) => `<span style="--c:${teamColor(t)}"><b>${TEAMS[t][0]}</b>${v}${unit}</span>`).join('')}</div>`; }

// ───────── 3D 숨바꼭질 (팀전) ─────────
let hs = null, hsKeep = null;   // hsKeep: 판이 바뀌어도 남는 팀·점수
function startHs() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const teams = keepTeams(hsKeep && hsKeep.teams, 2);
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
    $('#hssc').innerHTML = scoreBoard(hsKeep.score);
    if (hs.ph === 'seek' && left <= 0) endHs();
  };
  raf = requestAnimationFrame(tick);
}
function endHs() {
  if (page !== 'hs') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  const left = hsLeft(), got = hs.caught.size, pts = [0, 0];
  pts[hs.hideTeam] = left; pts[1 - hs.hideTeam] = got;
  hsKeep.score[0] += pts[0]; hsKeep.score[1] += pts[1];
  const win = pts[0] === pts[1] ? -1 : (pts[0] > pts[1] ? 0 : 1);
  setG({ ...game, ph: 'end', res: { win, hidLeft: left, got, pts } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '숨바꼭질 결과';
  const best = Object.entries(hs.got).sort((a, b) => b[1] - a[1])[0];
  const survivors = hsHiders().filter((id) => !hs.caught.has(id)).map(nameOf);
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 이번 판 승리!' : '이번 판은 비겼어요'}</div>
    <div class="mvp">${teamName(hs.hideTeam)}: 끝까지 숨은 친구 ${left}명 = ${pts[hs.hideTeam]}점 · ${teamName(1 - hs.hideTeam)}: 찾은 친구 ${got}명 = ${pts[1 - hs.hideTeam]}점</div>
    ${survivors.length ? `<div class="mvp">끝까지 숨은 친구: ${survivors.map((n) => `<b>${esc(n)}</b>`).join(' ')}</div>` : ''}
    ${best ? `<div class="mvp">가장 많이 찾은 친구: <b>${esc(nameOf(best[0]))} (${best[1]}명)</b></div>` : ''}
    <h3 style="text-align:center;margin:14px 0 6px">전체 점수</h3>${scoreBoard(hsKeep.score)}
    <div class="btns"><button class="bt main big" id="again">역할 바꿔 다음 판</button><button class="bt big" id="reset">점수 처음부터</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startHs(); };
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
function startSc() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const teams = keepTeams(scKeep && scKeep.teams, 2);
  scKeep = scKeep || { wins: [0, 0] }; scKeep.teams = teams;
  sc = { teams, sc: [0, 0], n: 0, gl: null, b: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }, last: null, goals: {}, feed: [], pause: 0, cd: {}, dur: scMin * 60, tEnd: 0, ph: 'count', pubT: 0 };
  snap = {};
  setG({ g: 'soc3d', ph: 'count', round: (game.round || 0) + 1, teams, dur: sc.dur }, true);
  beep(520, 0.12);
  scView();
  clearTimeout(phaseT);
  phaseT = setTimeout(() => { sc.ph = 'play'; sc.tEnd = performance.now() + sc.dur * 1000; setG({ ...game, ph: 'play', t0: Date.now() }); beep(880, 0.25); }, 3000);
}
function scPos(id) { const d = snap[id] && snap[id][2]; return d && d.x != null ? d : null; }
function scEv(m) {
  if (!sc || sc.ph !== 'play' || !m.d || m.d.kick == null || sc.pause) return;
  const id = m.id, t = sc.teams[id], d = scPos(id), now = performance.now(), B = sc.b;
  if (t == null || !d || now - (sc.cd[id] || 0) < 300) return;
  sc.cd[id] = now; sc.nog = sc.nog || {}; sc.fx = sc.fx || [];
  const o = sc.own;
  if (m.d.pass != null) {   // 패스: 고른 친구에게 정확히 날아가 바로 잡혀요
    const to = m.d.to, q = to && scPos(to);
    if (o !== id || !q || to === id || sc.teams[to] !== t) return;
    sc.own = null; sc.nog[id] = now + 600; sc.last = id;
    sc.fly = { to, t: 0, dur: Math.max(0.35, Math.hypot(q.x - B.x, q.z - B.z) / 28) };
    beep(640, 0.05, 'triangle', 0.03); return;
  }
  if (sc.fly || Math.hypot(B.x - d.x, B.z - d.z) > REACH + 1.5) return;
  if (o && o !== id) {   // 태클: 상대 공을 뺏어요
    if (sc.teams[o] === t) return;
    sc.own = id; sc.last = id; sc.nog[o] = now + 1200; sc.cd[o] = now + 1000;
    sc.fx.push([B.x, B.z, '#ffe14d', now]); beep(140, 0.18, 'square', 0.07); return;
  }
  if (!o && now > (sc.nog[id] || 0)) { sc.own = id; sc.last = id; beep(760, 0.05, 'triangle', 0.03); }
}
const ZONE = 5;   // 끝 구역 깊이: 공을 든 채 여기 들어가면 득점
function scScore(t, who) {
  const B = sc.b; sc.sc[t]++; sc.n++;
  if (who) sc.goals[who] = (sc.goals[who] || 0) + 1;
  sc.gl = [t, who ? nameOf(who) : ''];
  sc.feed.unshift([t, who ? nameOf(who) : '']); sc.feed.length = Math.min(sc.feed.length, 6);
  (sc.fx = sc.fx || []).push([B.x, B.z, teamColor(sc.pair ? sc.pair[t] : t), performance.now(), 1]);
  B.vx = B.vz = 0; sc.pause = 2.2; sc.pubT = 1; sc.own = null; sc.fly = null;
  if (sc.gold) sc.tEnd = performance.now() + 1800;
  beep(1300, 0.35, 'triangle', 0.08);
}
function scStep(dt) {
  const B = sc.b;
  if (sc.pause) { sc.pause -= dt; if (sc.pause <= 0) { sc.pause = 0; Object.assign(B, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }); sc.last = null; sc.own = null; sc.fly = null; } return; }
  const now = performance.now(); sc.nog = sc.nog || {};
  if (sc.fly) {   // 패스 중: 받을 친구를 따라가요
    const f = sc.fly, q = scPos(f.to);
    if (!q || sc.teams[f.to] == null) { sc.fly = null; B.vx = B.vz = B.vy = 0; B.y = 0; return; }
    const dx = q.x - B.x, dz = q.z - B.z, L = Math.hypot(dx, dz) || 1, st = Math.min(L, 28 * dt); f.t += dt;
    B.x += dx / L * st; B.z += dz / L * st; B.vx = dx / L * 28; B.vz = dz / L * 28;
    B.y = 0.9 + Math.sin(Math.min(1, f.t / f.dur) * Math.PI) * 2.4;
    if (L < 1.3 || f.t > 3) { sc.fly = null; sc.own = f.to; sc.last = f.to; B.vx = B.vz = 0; B.y = 0.9; beep(760, 0.06, 'triangle', 0.04); }
    return;
  }
  let od = sc.own && sc.teams[sc.own] != null ? scPos(sc.own) : null;
  if (sc.own && !od) { sc.own = null; B.y = 0; }
  if (od) {   // 공은 든 사람 손에 붙어 다녀요
    const h = +od.h || 0, nx = od.x + Math.sin(h) * 0.8, nz = od.z + Math.cos(h) * 0.8;
    B.vx = (nx - B.x) / Math.max(dt, 0.01); B.vz = (nz - B.z) / Math.max(dt, 0.01);
    B.x = nx; B.z = nz; B.y = 0.9; B.vy = 0;
    const t = sc.teams[sc.own];
    if (t === 0 ? od.x > FX - ZONE : od.x < -(FX - ZONE)) scScore(t, sc.own);   // 터치다운!
    return;
  }
  B.vx = B.vz = B.vy = 0; B.y = 0;   // 떨어진 공은 그 자리에 멈춰요
  for (const id in sc.teams) {
    const d = scPos(id); if (!d) continue;
    if (Math.hypot(B.x - d.x, B.z - d.z) < 1.6 && now > (sc.nog[id] || 0)) { sc.own = id; sc.last = id; return; }
  }
}
function scView() {
  page = 'sc';
  const sT = (x) => (sc.pair ? sc.pair[x] : x);
  $('#ttl').textContent = sc.tour ? '3D 미식축구 · ' + sc.label : '3D 미식축구';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div></div>
    <div class="panel rank"><h3>점수</h3><div id="ssc" class="score big2"></div><h3 style="margin-top:12px">득점</h3><div id="sfeed" class="feed"></div>${sc.tour ? '<h3 style="margin-top:12px">대진표</h3>' + hkBracketHtml() : ''}
      <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요?')) endSc(); };
  const cv = $('#map'), g = cv.getContext('2d');
  let last = performance.now(), uiT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (sc.ph === 'play') {
      for (let k = 0; k < 4; k++) scStep(dt / 4);
      sc.pubT += dt; if (sc.pubT > 0.1) { sc.pubT = 0; const B = sc.b; send({ t: 's', d: { b: [B.x, B.z, B.y, B.vx, B.vz].map((v) => Math.round(v * 10) / 10), sc: sc.sc, n: sc.n, gl: sc.gl, gg: sc.gold ? 1 : 0, o: sc.own || 0 } }); }
      if (now > sc.tEnd) { if (sc.tour && !sc.gold && sc.sc[0] === sc.sc[1]) { sc.gold = 1; sc.tEnd = now + 600e3; beep(900, 0.3); } else if (!sc.pause || sc.gold) return endSc(); }
    }
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const W = cv.width, H = cv.height, s = Math.min((W - 40 * dpr) / (FX * 2 + 6), (H - 40 * dpr) / (FZ * 2)), ox = W / 2, oy = H / 2;
    const X = (x) => ox + x * s, Y = (z) => oy + z * s;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#1f7a3f'; g.fillRect(X(-FX), Y(-FZ), FX * 2 * s, FZ * 2 * s);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2 * dpr; g.strokeRect(X(-FX), Y(-FZ), FX * 2 * s, FZ * 2 * s);
    g.beginPath(); g.moveTo(X(0), Y(-FZ)); g.lineTo(X(0), Y(FZ)); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 6 * s, 0, 7); g.stroke();
    for (const t of [0, 1]) { g.globalAlpha = 0.45; g.fillStyle = teamColor(sT(t)); g.fillRect(t ? X(FX - ZONE) : X(-FX), Y(-FZ), ZONE * s, FZ * 2 * s); g.globalAlpha = 1; g.beginPath(); g.moveTo(X(t ? FX - ZONE : -FX + ZONE), Y(-FZ)); g.lineTo(X(t ? FX - ZONE : -FX + ZONE), Y(FZ)); g.stroke(); }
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
    g.save(); g.translate(X(B.x), Y(B.z)); g.rotate(now / 300); g.fillStyle = '#8b4513'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.ellipse(0, 0, (1.1 + B.y * 0.12) * s, (0.7 + B.y * 0.08) * s, 0, 0, 7); g.fill(); g.stroke(); g.restore();
    $('#tm').textContent = sc.gold ? '연장전' : sc.ph === 'play' ? fmtClock(Math.max(0, (sc.tEnd - now) / 1000)) : Math.max(1, 3 - Math.floor((now - (sc.cT || (sc.cT = now))) / 1000));
    if (now - uiT > 300) {
      uiT = now;
      $('#ssc').innerHTML = [0, 1].map((t) => `<span style="--c:${teamColor(sT(t))}"><b>${TEAMS[sT(t)][0]}</b>${sc.sc[t]}</span>`).join('');
      $('#sfeed').innerHTML = sc.feed.map(([t, n]) => `<div><b style="color:${teamColor(sT(t))}">${teamName(sT(t))}</b> 터치다운${n ? ' · ' + esc(n) : ''}</div>`).join('');
    }
  };
  raf = requestAnimationFrame(draw);
}
function endSc() {
  if (page !== 'sc') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  const win = sc.sc[0] === sc.sc[1] ? -1 : sc.sc[0] > sc.sc[1] ? 0 : 1;
  if (sc.tour) return endHk(win);
  if (win >= 0) scKeep.wins[win]++;
  setG({ ...game, ph: 'end', res: { win, sc: sc.sc } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '미식축구 결과';
  const best = Object.entries(sc.goals).sort((a, b) => b[1] - a[1])[0];
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 승리!' : '비겼어요'}</div>
    <div class="score big2">${[0, 1].map((t) => `<span style="--c:${teamColor(t)}"><b>${TEAMS[t][0]}</b>${sc.sc[t]}</span>`).join('')}</div>
    ${best ? `<div class="mvp">터치다운을 가장 많이 한 친구: <b>${esc(nameOf(best[0]))} (${best[1]}번)</b></div>` : ''}
    <h3 style="text-align:center;margin:14px 0 6px">이긴 판 수</h3>${scoreBoard(scKeep.wins, '판')}
    <div class="btns"><button class="bt main big" id="again">한 판 더</button><button class="bt big" id="reset">팀 다시 나누기</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startSc(); };
  $('#reset').onclick = () => { scKeep = null; lobby(); };
  $('#home').onclick = lobby;
}

// ───────── 3D 축구 토너먼트 ─────────
let hk = null;
function startHk() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const nt = list.length >= 4 ? 4 : 2, sd = [...Array(nt).keys()].sort(() => Math.random() - 0.5);
  hk = { teams: keepTeams(null, nt), nt, champ: null, cur: 0,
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
  page = 'hk'; $('#ttl').textContent = '3D 미식축구 토너먼트';
  const i = hk.m.findIndex((x) => x.w == null);
  const who = (t) => Object.keys(hk.teams).filter((id) => hk.teams[id] === t).map((id) => esc(nameOf(id))).join(', ');
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    ${hk.champ != null ? `<div class="winban" style="--c:${teamColor(hk.champ)}">${teamName(hk.champ)} 우승!</div>` : note ? `<div class="mvp">${note}</div>` : ''}
    ${hkBracketHtml()}
    <div class="reslist">${[...Array(hk.nt).keys()].map((t) => `<div class="tcard" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>${who(t)}</span></div>`).join('')}</div>
    <div class="btns">${i >= 0 ? `<button class="bt main big" id="go">${hkLabel(i)} 시작</button>` : '<button class="bt main big" id="again">새 토너먼트</button>'}<button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  if (i >= 0) $('#go').onclick = () => hkMatch(i); else $('#again').onclick = startHk;
  $('#home').onclick = lobby;
  if (pub) setG({ g: 'soc3d', ph: 'bracket', round: (game.round || 0) + 1, teams: hk.teams, br: hk.m.map((x) => x.p) }, true);
}
function hkMatch(i) {
  const x = hk.m[i], side = {};
  for (const id in hk.teams) { const k = x.p.indexOf(hk.teams[id]); if (k >= 0) side[id] = k; }
  hk.cur = i;
  sc = { tour: 1, pair: x.p, label: hkLabel(i), teams: side, sc: [0, 0], n: 0, gl: null, b: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }, last: null, goals: {}, feed: [], pause: 0, cd: {}, dur: scMin * 60, tEnd: 0, ph: 'count', pubT: 0 };
  snap = {};
  setG({ g: 'soc3d', ph: 'count', round: (game.round || 0) + 1, teams: hk.teams, pair: x.p, dur: sc.dur, br: hk.m.map((m) => m.p) }, true);
  beep(520, 0.12);
  scView();
  phaseT = setTimeout(() => { sc.ph = 'play'; sc.tEnd = performance.now() + sc.dur * 1000; setG({ ...game, ph: 'play', t0: Date.now() }); beep(880, 0.25); }, 3000);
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
    for (let i = 0; i < pt.grid.length; i++) { const v = pt.grid[i]; g.fillStyle = v ? teamColor(v - 1) : css.getPropertyValue('--line'); g.fillRect(ox + (i % PG) * cs, oy + Math.floor(i / PG) * cs, cs - 1, cs - 1); }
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

// ───────── 3D 레이드 보스전 (팀전) — 보스에게 피해를 가장 많이 준 팀이 이겨요 ─────────
let bs = null, bsKeep = null;
function startBs() {
  if (list.length < 2) { alert('두 명 넘게 들어와야 해요.'); return; }
  const nt = Math.min(bNt, list.length);
  if (!bsKeep || bsKeep.nt !== nt) bsKeep = { nt, wins: new Array(nt).fill(0), teams: null };
  const teams = keepTeams(bsKeep.teams, nt); bsKeep.teams = teams;
  const mx = HP_PER * Object.keys(teams).length;
  bs = { teams, nt, hp: mx, mx, dm: new Array(nt).fill(0), pd: {}, lastHit: {}, dur: 180, t0: 0, ph: 'count', pubT: 0, swN: 0, swT: 0, sw: null, x: 0, z: 0 };
  snap = {};
  setG({ g: 'boss3d', ph: 'count', round: (game.round || 0) + 1, teams, nt, dur: bs.dur }, true);
  beep(520, 0.12);
  bsView();
  clearTimeout(phaseT);
  phaseT = setTimeout(() => { bs.ph = 'play'; bs.t0 = performance.now(); bs.swT = bs.t0 + 4000; setG({ ...game, ph: 'play', t0: Date.now() }); beep(880, 0.25); }, 3000);
}
function bsEv(m) {
  if (!bs || bs.ph !== 'play' || !m.d || !m.d.hit) return;
  const id = m.id, t = bs.teams[id], d = scPos(id), now = performance.now();
  if (t == null || now - (bs.lastHit[id] || 0) < SHOT_GAP * 800) return;
  if (d && (d.st || Math.hypot(d.x - bs.x, d.z - bs.z) > RAID_RANGE + BOSS_R + 10)) return;
  bs.lastHit[id] = now; bs.hp--; bs.dm[t]++; bs.pd[id] = (bs.pd[id] || 0) + 1;
  if (bs.hp <= 0) endBs(true);
}
function bsPub(now) {
  const sw = bs.sw && now - bs.sw[3] < 3000 ? [bs.sw[0], bs.sw[1], bs.sw[2], Math.round(now - bs.sw[3])] : null;
  send({ t: 's', d: { b: [Math.round(bs.x * 10) / 10, Math.round(bs.z * 10) / 10], hp: bs.hp, mx: bs.mx, dm: bs.dm, sw } });
}
function bsView() {
  page = 'bs';
  $('#ttl').textContent = '3D 레이드 보스전 · ' + bs.nt + '팀';
  view.innerHTML = `<div class="bwrap race">
    <div class="panel mapbox"><canvas id="map"></canvas><div class="timer" id="tm">3</div></div>
    <div class="panel rank"><h3>보스 체력</h3><div style="height:22px;border-radius:11px;background:var(--line);overflow:hidden"><div id="bhp" style="height:100%;width:100%;background:linear-gradient(90deg,#a855f7,#ef4444);transition:width .3s"></div></div>
      <h3 style="margin-top:12px">팀이 준 피해</h3><div id="bbars" style="display:flex;flex-direction:column;gap:8px"></div>
      <div class="btns"><button class="bt" id="stop">이번 판 끝내기</button></div></div>
  </div>`;
  $('#stop').onclick = () => { if (confirm('지금 판을 끝낼까요? 피해를 많이 준 팀이 이겨요.')) endBs(false); };
  const cv = $('#map'), g = cv.getContext('2d'), obs = obstacles();
  let uiT = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    if (bs.ph === 'play') {
      const ts = (now - bs.t0) / 1000; [bs.x, bs.z] = bossPos(ts);
      if (now > bs.swT) { bs.swN++; bs.sw = [bs.swN, Math.round(bs.x * 10) / 10, Math.round(bs.z * 10) / 10, now]; bs.swT = now + SW_GAP * 1000; beep(140, 0.2, 'sawtooth', 0.04); }
      bs.pubT += 1; if (bs.pubT >= 6) { bs.pubT = 0; bsPub(now); }
      if (ts > bs.dur) return endBs(false);
    }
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
    if (bs.sw && now - bs.sw[3] < 3000) { const rr = ((now - bs.sw[3]) / 1000) * SW_SPEED; if (rr < SW_MAX) { g.strokeStyle = '#ff3df2'; g.lineWidth = 4 * dpr; g.globalAlpha = 1 - rr / SW_MAX; g.beginPath(); g.arc(X(bs.sw[1]), Z(bs.sw[2]), rr * sc, 0, 7); g.stroke(); g.globalAlpha = 1; } }
    g.fillStyle = '#7c3aed'; g.strokeStyle = '#fde68a'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(X(bs.x), Z(bs.z), BOSS_R * sc + 4 * dpr, 0, 7); g.fill(); g.stroke();
    g.font = `700 ${13 * dpr}px "Noto Sans KR",sans-serif`; g.textAlign = 'center';
    for (const id in bs.teams) {
      const d = scPos(id); if (!d) continue;
      const px = X(d.x), pz = Z(d.z);
      g.globalAlpha = d.st ? 0.45 : 1;
      g.fillStyle = teamColor(bs.teams[id]); g.strokeStyle = '#fff'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(px, pz, 8 * dpr, 0, 7); g.fill(); g.stroke();
      g.fillStyle = css.getPropertyValue('--tx'); g.fillText(nameOf(id), px, pz - 13 * dpr); g.globalAlpha = 1;
    }
    $('#tm').textContent = bs.ph === 'play' ? fmtClock(Math.max(0, bs.dur - (now - bs.t0) / 1000)) : Math.max(1, 3 - Math.floor((now - (bs.cT || (bs.cT = now))) / 1000));
    if (now - uiT > 300) {
      uiT = now;
      $('#bhp').style.width = Math.max(0, (bs.hp * 100) / bs.mx) + '%';
      const mx = Math.max(1, ...bs.dm);
      $('#bbars').innerHTML = bs.dm.map((v, t) => `<div class="tcard" style="--c:${teamColor(t)}"><b>${teamName(t)}</b><span>${v}</span><div style="height:10px;border-radius:5px;background:var(--line);margin-top:4px"><div style="height:100%;width:${(v * 100) / mx}%;background:${teamColor(t)};border-radius:5px"></div></div></div>`).join('');
    }
  };
  raf = requestAnimationFrame(draw);
}
function endBs(dead) {
  if (page !== 'bs') return;
  clearTimeout(phaseT); cancelAnimationFrame(raf);
  const mx = Math.max(...bs.dm), win = bs.dm.filter((v) => v === mx).length > 1 ? -1 : bs.dm.indexOf(mx);
  if (win >= 0) bsKeep.wins[win]++;
  bsPub(performance.now());
  setG({ ...game, ph: 'end', res: { win, dead: !!dead, dm: bs.dm } });
  beep(1200, 0.3, 'triangle');
  page = 'res'; $('#ttl').textContent = '레이드 보스전 결과';
  const order = bs.dm.map((v, t) => t).sort((a, b) => bs.dm[b] - bs.dm[a]);
  const best = Object.entries(bs.pd).sort((a, b) => b[1] - a[1])[0];
  view.innerHTML = `<div class="bwrap res"><div class="panel" style="overflow:auto">
    <div class="winban" style="--c:${win >= 0 ? teamColor(win) : 'var(--mut)'}">${win >= 0 ? teamName(win) + ' 승리!' : '비겼어요'}</div>
    <div class="mvp">${dead ? '보스를 물리쳤어요!' : '시간이 끝났어요. 보스 체력 ' + Math.round((bs.hp * 100) / bs.mx) + '% 남음'}</div>
    <div class="reslist">${order.map((t, i) => `<div class="tcard ${i === 0 && win >= 0 ? 'win' : ''}" style="--c:${teamColor(t)}"><b>${i + 1}등 ${teamName(t)}</b><span>피해 ${bs.dm[t]}</span></div>`).join('')}</div>
    ${best ? `<div class="mvp">가장 많이 때린 친구: <b>${esc(nameOf(best[0]))} (${best[1]}번)</b></div>` : ''}
    <h3 style="text-align:center;margin:14px 0 6px">이긴 판 수</h3>${scoreBoard(bsKeep.wins, '판')}
    <div class="btns"><button class="bt main big" id="again">한 판 더</button><button class="bt big" id="reset">팀 다시 나누기</button><button class="bt big" id="home">처음으로</button></div>
  </div></div>`;
  $('#again').onclick = () => { lobby(); startBs(); };
  $('#reset').onclick = () => { bsKeep = null; lobby(); };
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
  page = 'mf'; setG({ g: 'mafia', ph: 'role', round: (game.round || 0) + 1, names: tk.names, alive: ids, nm }, true);
  ids.forEach(mfTo); beep(520, 0.12);
  tkTimer(15); tk.onTime = () => mfGo('night'); mfDraw(1);
  tkLoop(() => mfDraw());
}
function mfAlive() { return Object.keys(tk.roles).filter((id) => !tk.dead.has(id)); }
function mfTo(id) {
  const r = tk.roles[id]; if (!r) return;
  send({ t: 'to', id, d: { role: r, mates: r === 'm' ? Object.keys(tk.roles).filter((x) => tk.roles[x] === 'm' && x !== id).map(tkName) : null } });
}
function mfPub(extra) { setG({ ...game, ph: tk.ph, day: tk.day, alive: mfAlive(), news: tk.news, out: tk.out, ...extra }); }
function mfGo(ph) {
  tk.ph = ph; tk.act = {}; tk.votes = {};
  if (ph === 'night') { tk.day++; tk.news = null; tk.out = null; tkTimer(45); tk.onTime = mfDawn; beep(300, 0.3, 'sine'); }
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
  mfGo('day');
}
function mfJudge() {
  if (tk.ph !== 'vote') return;
  const t = tkTally(tk.votes, mfAlive());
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
  if (tk.ph === 'night' && d.pick && alive.includes(d.pick)) {
    const r = tk.roles[id], a = (tk.act[id] = {});
    if (r === 'm' && tk.roles[d.pick] !== 'm') { a.kill = d.pick; for (const x of alive) if (x !== id && tk.roles[x] === 'm') send({ t: 'to', id: x, d: { mk: [tkName(id), tkName(d.pick)] } }); }
    else if (r === 'd') a.save = d.pick;
    else if (r === 'p' && d.pick !== id) send({ t: 'to', id, d: { chk: [tkName(d.pick), tk.roles[d.pick] === 'm' ? 1 : 0] } });
    if (alive.every((x) => tk.act[x])) { tkTimer(2); tk.onTime = mfDawn; }
  } else if (tk.ph === 'vote' && d.vote && alive.includes(d.vote)) {
    tk.votes[id] = d.vote;
    if (alive.every((x) => tk.votes[x])) { tkTimer(2); tk.onTime = mfJudge; }
  }
}
function mfDraw(full) {
  if (!tk || tk.g !== 'mafia' || page !== 'mf') return;
  const alive = mfAlive(), all = Object.keys(tk.roles), nm = all.filter((id) => tk.roles[id] === 'm').length;
  const cnt = tk.ph === 'night' ? Object.keys(tk.act).length : tk.ph === 'vote' ? Object.keys(tk.votes).length : 0;
  if (!full) { const c = $('#tkc'); if (c) c.textContent = cnt + ' / ' + alive.length; return; }
  $('#ttl').textContent = '마피아';
  const B = {
    role: ['폰에서 내 역할을 몰래 봐요', `<p class="tkbig">마피아 ${nm}명이 숨어 있어요</p><p class="tkp">역할은 아무에게도 말하지 않아요.</p>`, '<button class="bt main big" id="tkn">밤으로</button>'],
    night: [`${tk.day}번째 밤`, `<p class="tkbig">모두 폰을 가리고 한 명씩 골라요</p><p class="tkp">말은 하지 않아요. 고른 친구 <b id="tkc">${cnt} / ${alive.length}</b></p>`, '<button class="bt main big" id="tkn">아침으로</button>'],
    day: [`${tk.day}번째 낮`, `<p class="tkbig">${tk.news && tk.news.dead ? esc(tk.news.dead) + '이(가) 밤에 잡혔어요' : tk.news && tk.news.saved ? '의사가 친구를 살렸어요' : '밤에 아무도 잡히지 않았어요'}</p><p class="tkp">누가 마피아일지 말로 이야기해요.</p>`, '<button class="bt main big" id="tkn">투표하기</button>'],
    vote: ['투표 시간', `<p class="tkbig">폰에서 마피아 같은 친구를 골라요</p><p class="tkp">투표한 친구 <b id="tkc">${cnt} / ${alive.length}</b></p>`, '<button class="bt main big" id="tkn">투표 마치기</button>'],
    out: ['투표 결과', `<p class="tkbig">${tk.out && tk.out.n ? `${esc(tk.out.n)} 탈락 · ${tk.out.m ? '<b style="color:#ef4444">마피아였어요!</b>' : '마피아가 아니었어요'}` : '표가 같아서 아무도 나가지 않아요'}</p>`, '<button class="bt main big" id="tkn">밤으로</button>'],
    end: [tk.ph === 'end' && game.res && game.res.win === 'm' ? '마피아 승리!' : '시민 승리!', `<div class="reslist">${all.map((id) => { const r = MF_ROLE[tk.roles[id]]; return `<div class="tcard" style="--c:${r[1]}"><b>${esc(tkName(id))}</b><span>${r[0]}${tk.dead.has(id) ? ' · 탈락' : ''}</span></div>`; }).join('')}</div>`, '<button class="bt main big" id="tkn">한 판 더</button><button class="bt big" id="tkh">처음으로</button>'],
  }[tk.ph];
  tkShell(B[0], B[1] + (tk.ph !== 'end' ? tkChips(all, tk.dead) : ''), B[2]);
  const nx = { role: () => mfGo('night'), night: mfDawn, day: () => mfGo('vote'), vote: mfJudge, out: () => mfGo('night'), end: () => { lobby(); startMf(); } }[tk.ph];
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
  if (ph === 'talk') { tk.idx = 0; tkTimer(10); tk.onTime = lrNext; }
  else if (ph === 'vote') { tk.votes = {}; tkTimer(45); tk.onTime = lrJudge; beep(700, 0.15); }
  else tkTimer(0);
  setG({ ...game, ph, idx: tk.idx, picked: tk.picked.map(tkName), ...(ph === 'end' ? { res: { ...lrResult(), word: tk.word, liars: [...tk.liars].map(tkName) } } : {}) }); lrDraw(1);
}
function lrNext() {
  if (tk.ph !== 'talk') return;
  tk.idx++; beep(660, 0.06);
  if (tk.idx >= tk.order.length) return lrGo('vote');
  tkTimer(10); tk.onTime = lrNext; setG({ ...game, idx: tk.idx }); lrDraw(1);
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
  if (tk.ph === 'word') B = [`주제: ${esc(tk.topic)}`, `<p class="tkbig">폰에서 제시어를 몰래 봐요</p><p class="tkp">라이어 ${nl}명은 제시어를 몰라요. 들키지 않게 말해요.</p>`, '<button class="bt main big" id="tkn">말하기 시작</button>'];
  else if (tk.ph === 'talk') B = [`주제: ${esc(tk.topic)}`, `<p class="tkp">지금 말할 차례</p><p class="tkbig tkcur">${esc(tkName(cur))}</p><p class="tkp">제시어를 한 마디로 설명해요. 다음: ${tk.order.slice(tk.idx + 1, tk.idx + 4).map((id) => esc(tkName(id))).join(', ') || '없음'}</p>`, '<button class="bt main big" id="tkn">다음 사람</button><button class="bt big" id="tkv">바로 투표</button>'];
  else if (tk.ph === 'vote') B = ['투표 시간', `<p class="tkbig">폰에서 라이어 같은 친구를 골라요</p><p class="tkp">투표한 친구 <b id="tkc">${Object.keys(tk.votes).length} / ${tk.order.length}</b> · 가장 많이 뽑힌 ${nl}명을 확인해요</p>`, '<button class="bt main big" id="tkn">투표 마치기</button>'];
  else if (tk.ph === 'guess') B = ['뽑힌 친구', `<div class="reslist">${tk.picked.map((id) => tk.liars.has(id)
    ? `<div class="tcard" style="--c:#ef4444"><b>${esc(tkName(id))}</b><span>라이어였어요! 제시어를 말로 맞혀요</span><div class="seg" data-id="${id}"><button data-v="1" class="${tk.ok[id] === 1 ? 'on' : ''}">맞혔어요</button><button data-v="0" class="${tk.ok[id] === 0 ? 'on' : ''}">틀렸어요</button></div></div>`
    : `<div class="tcard" style="--c:#64748b"><b>${esc(tkName(id))}</b><span>라이어가 아니었어요</span></div>`).join('')}</div>`, '<button class="bt main big" id="tkn">결과 보기</button>'];
  else { const r = lrResult(); if (game.ph !== 'end') setG({ ...game, ph: 'end', res: { ...r, word: tk.word, liars: [...tk.liars].map(tkName) } }); B = [r.win === 'c' ? '시민 승리!' : '라이어 승리!', `<p class="tkbig">제시어는 <b style="color:#facc15">${esc(tk.word)}</b></p><p class="tkp">라이어: ${[...tk.liars].map((id) => esc(tkName(id))).join(', ')}${r.guessed ? ' · 라이어가 제시어를 맞혔어요' : ''}</p>`, '<button class="bt main big" id="tkn">한 판 더</button><button class="bt big" id="tkh">처음으로</button>']; }
  tkShell(B[0], B[1], B[2]);
  $('#tkn').onclick = { word: () => lrGo('talk'), talk: lrNext, vote: lrJudge, guess: () => lrGo('end'), end: () => { lobby(); startLr(); } }[tk.ph];
  if ($('#tkv')) $('#tkv').onclick = () => lrGo('vote');
  if ($('#tkh')) $('#tkh').onclick = () => { clearInterval(tkT); tk = null; lobby(); };
  view.querySelectorAll('.seg[data-id]').forEach((s) => (s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tk.ok[s.dataset.id] = +b.dataset.v; lrDraw(1); }));
}
