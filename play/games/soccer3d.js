// 우리 반 3D 축구 (팀전) — 내 폰에서 내 선수를 움직이고, 공은 칠판이 굴려요
import { THREE, stage, controls, HUD, texts, walk, turn, crowd, css } from './kit.js?v=2';
import { makeHero, nameTag } from './br3d.js?v=3';
import { teamColor, teamName } from './arena.js';
import { beep, vibrate } from '../common.js';
import { tap } from './input.js';

import { FX, FZ, GW, BR, REACH, BAR, socSpawn as spawnAt, socClamp as clampP } from './fields.js?v=3';
const SPEED = 10.5;

function pitchTex(p) {
  const c = document.createElement('canvas'); c.width = 680; c.height = 420;
  const g = c.getContext('2d'), base = new THREE.Color(p.ground), lite = base.clone().offsetHSL(0, 0, 0.05);
  for (let i = 0; i < 10; i++) { g.fillStyle = '#' + (i % 2 ? base : lite).getHexString(); g.fillRect(i * 68, 0, 68, 420); }
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4;
  g.strokeRect(4, 4, 672, 412); g.beginPath(); g.moveTo(340, 4); g.lineTo(340, 416); g.stroke();
  g.beginPath(); g.arc(340, 210, 60, 0, 7); g.stroke();
  g.strokeRect(4, 110, 90, 200); g.strokeRect(586, 110, 90, 200);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(340, 210, 5, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function goal(scene, side, color) {
  const grp = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const post = new THREE.CylinderGeometry(0.18, 0.18, BAR, 8);
  for (const z of [-GW, GW]) { const m = new THREE.Mesh(post, white); m.position.set(0, BAR / 2, z); grp.add(m); }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, GW * 2, 8), white); bar.rotation.x = Math.PI / 2; bar.position.y = BAR; grp.add(bar);
  const net = new THREE.Mesh(new THREE.BoxGeometry(2.2, BAR, GW * 2), new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
  net.position.set(side * 1.1, BAR / 2, 0); grp.add(net);
  grp.position.x = side * FX; scene.add(grp);
}

// opt: {el, me, team, teams, slot, theme, send, ev, others, resume}
export function create(opt) {
  css();
  const el = opt.el, team = opt.team, pair = opt.pair || [0, 1], side = pair.indexOf(team), mine = side >= 0;
  const S = stage(el, HUD(`<span id="s0" style="--c:${teamColor(pair[0])}" class="${side === 0 ? 'mine' : ''}"><i></i>${teamName(pair[0])} <b>0</b></span><span id="stm">3:00</span><span id="s1" style="--c:${teamColor(pair[1])}" class="${side === 1 ? 'mine' : ''}"><i></i>${teamName(pair[1])} <b>0</b></span>`, '슛'), opt.theme);
  const { scene, cam, p } = S, T = texts(el);
  // 경기장
  const out = new THREE.Mesh(new THREE.PlaneGeometry(FX * 2 + 40, FZ * 2 + 40), new THREE.MeshLambertMaterial({ color: p.sand }));
  out.rotation.x = -Math.PI / 2; out.position.y = -0.03; scene.add(out);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(FX * 2, FZ * 2), new THREE.MeshLambertMaterial({ map: pitchTex(p) }));
  pitch.rotation.x = -Math.PI / 2; scene.add(pitch);
  const wallM = new THREE.MeshLambertMaterial({ color: p.crate });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(FX * 2 + 2, 0.8, 0.5), wallM); w.position.set(0, 0.4, s * (FZ + 0.6)); scene.add(w);
    for (const zs of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, FZ - GW), wallM); e.position.set(s * (FX + 0.6), 0.4, zs * (GW + (FZ - GW) / 2)); scene.add(e); }
  }
  goal(scene, -1, teamColor(pair[0])); goal(scene, 1, teamColor(pair[1]));
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(BR, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }));
  const bsh = new THREE.Mesh(new THREE.CircleGeometry(BR, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
  bsh.rotation.x = -Math.PI / 2; bsh.position.y = 0.03; scene.add(ball, bsh);
  // 공 위 화살표(멀리서도 보여요)
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0xffe14d })); pin.rotation.x = Math.PI; scene.add(pin);

  const hero = makeHero(Math.max(0, team));
  const noGun = (h) => { h.userData.body.children.forEach((c) => { if (c.isGroup) c.visible = false; }); return h; };
  noGun(hero); if (mine) scene.add(hero);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; hero.add(ring);
  const sp = spawnAt(Math.max(0, side), opt.slot || 0), P = { x: sp.x, z: sp.z, h: sp.h, cd: 0, kick: 0, lock: 0, rs: 0, dash: 0, dcd: 0, mul: 1 };
  const R0 = opt.resume; if (R0 && R0.x != null && mine) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; }
  const others = crowd(scene, (id, n) => { const t = opt.teams[id]; if (t == null || !pair.includes(t)) return null; const g = noGun(makeHero(t)); g.add(nameTag(n, teamColor(t))); return { g }; });

  const C = controls(el, kick);
  // 패스·스피드 버튼 (슛 버튼 위에 세로로)
  if (!document.getElementById('sc3css')) { const st = document.createElement('style'); st.id = 'sc3css'; st.textContent = `.sc3-b{position:absolute;right:calc(18px + (min(30vw,128px) - min(21vw,86px)) / 2);width:min(21vw,86px);height:min(21vw,86px);border-radius:50%;border:2px solid rgba(255,255,255,.5);color:#fff;font-size:min(5vw,20px);font-weight:900;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;z-index:5}.sc3-b.on{transform:scale(.94)}.sc3-pass{bottom:calc(env(safe-area-inset-bottom,0px) + 34px + min(30vw,128px));background:rgba(34,211,238,.55)}.sc3-run{bottom:calc(env(safe-area-inset-bottom,0px) + 46px + min(30vw,128px) + min(21vw,86px));background:rgba(52,211,153,.55)}.sc3-run i{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.5)}.sc3-b span{position:relative}.sc3-run.go{background:rgba(52,211,153,.95);color:#062}@media (orientation:landscape) and (max-height:500px){.sc3-pass{right:calc(30px + min(30vw,128px));bottom:calc(env(safe-area-inset-bottom,0px) + 22px)}.sc3-run{right:calc(30px + min(30vw,128px));bottom:calc(env(safe-area-inset-bottom,0px) + 34px + min(21vw,86px))}}`; document.head.appendChild(st); }
  const wrapEl = el.querySelector('.b3-wrap') || el;
  const passB = document.createElement('button'); passB.className = 'sc3-b sc3-pass'; passB.innerHTML = '<span>패스</span>'; wrapEl.appendChild(passB);
  const runB = document.createElement('button'); runB.className = 'sc3-b sc3-run'; runB.innerHTML = '<i></i><span>스피드</span>'; wrapEl.appendChild(runB);
  tap(passB, pass); tap(runB, dash); if (!mine) { passB.style.display = 'none'; runB.style.display = 'none'; }
  const runFill = runB.querySelector('i');
  function dash() {
    if (!mine || ph !== 'play' || over || P.dcd > 0) { beep(220, 0.05, 'sawtooth', 0.03); return; }
    P.dash = 2.2; P.dcd = 6; beep(880, 0.08, 'triangle', 0.05); vibrate(20);
  }
  function pass() {
    if (!mine || ph !== 'play' || over || P.cd > 0) return;
    if (!(Math.hypot(shown.x - P.x, shown.z - P.z) < REACH && shown.y < 2)) { beep(220, 0.06, 'sawtooth', 0.03); return; }
    // 가장 가까운 우리 팀 친구에게 굴려요. 없으면 앞으로 살짝 굴려요
    const all = opt.others ? opt.others() : {}; let best = null, bd = 1e9;
    for (const id in all) { if (id === opt.me.id || id === '_b' || opt.teams[id] !== team) continue; const d = (all[id] || [])[2]; if (!d || d.x == null) continue; const L = Math.hypot(d.x - P.x, d.z - P.z); if (L > 2 && L < bd) { bd = L; best = d; } }
    const a = best ? Math.atan2(best.x - P.x, best.z - P.z) : P.h, dist = best ? bd : 12;
    P.h = a; P.cd = 0.35; P.kick = 0.2;
    opt.ev && opt.ev({ kick: +a.toFixed(2), pass: Math.round(dist) }); beep(640, 0.07, 'triangle', 0.05); vibrate(20);
  }
  let ph = 'wait', tEnd = 0, over = false, B = { x: 0, z: 0, y: 0, vx: 0, vz: 0 }, recv = 0, lastRaw = null, seenGoals = -1, sendT = 0, hudT = 0, gg = 0, own = null;
  const shown = new THREE.Vector3();
  function kick() {
    if (!mine || ph !== 'play' || over || P.cd > 0) return;
    P.cd = 0.35;
    if (Math.hypot(shown.x - P.x, shown.z - P.z) < REACH && shown.y < 2) { opt.ev && opt.ev({ kick: +P.h.toFixed(2) }); P.kick = 0.25; beep(520, 0.08, 'square', 0.05); vibrate(30); }
    else beep(220, 0.06, 'sawtooth', 0.03);
  }
  function fromBoard(now) {
    const b = opt.others && opt.others()['_b']; const d = b && b[2]; if (!d || d === lastRaw) return; lastRaw = d;
    if (d.b) { [B.x, B.z, B.y, B.vx, B.vz] = d.b; recv = now; }
    if ('o' in d) {
      const was = own, myId = opt.me.id; own = d.o || null;
      if (mine && was === myId && own && own !== myId) { T.big('뺏겼어요', 'out'); beep(250, 0.15, 'sawtooth', 0.05); vibrate([30, 30, 30]); }
      else if (mine && own === myId && was !== myId) { beep(760, 0.06, 'triangle', 0.05); vibrate(20); }
    }
    if (d.sc) { el.querySelector('#s0 b').textContent = d.sc[0]; el.querySelector('#s1 b').textContent = d.sc[1]; }
    if (d.n != null) {
      if (seenGoals >= 0 && d.n > seenGoals && d.gl) {
        const ours = d.gl[0] === side; P.lock = 2.2; P.rs = 1.2;   // 골 뒤엔 모두 제자리로 가요
        T.big(ours || !mine ? '골!' : '아쉬워요', ours || !mine ? 'go' : 'out');
        T.msg(`${teamName(pair[d.gl[0]])} 골${d.gl[1] ? '\n' + d.gl[1] : ''}`); setTimeout(() => !over && T.msg(''), 2200);
        if (ours) { beep(1200, 0.3, 'triangle', 0.08); vibrate([40, 40, 120]); } else beep(300, 0.2, 'sawtooth', 0.05);
      }
      seenGoals = d.n;
    }
    if (d.gg && !gg) { gg = 1; T.big('골든골', 'go'); T.msg('먼저 넣는 팀이 이겨요'); setTimeout(() => !over && T.msg(''), 2600); }
  }
  if (!mine) T.msg('이번 판은 구경해요.');
  const camPos = new THREE.Vector3(P.x, 26, P.z + 18);
  S.run((now, dt) => {
    fromBoard(now);
    if (P.rs > 0) { P.rs -= dt; if (P.rs <= 0) { P.x = sp.x; P.z = sp.z; P.h = sp.h; sendT = 9; } }
    if (P.lock > 0) P.lock -= dt;
    const canMove = mine && ph === 'play' && !over && P.lock <= 0;
    const [ix, iz] = C.get(), im = Math.min(1, Math.hypot(ix, iz)); let moving = false;
    if (canMove && im > 0.1) { const a = Math.atan2(ix, iz); P.h = a; moving = true; const sp2 = SPEED * P.mul; P.x += Math.sin(a) * sp2 * im * dt; P.z += Math.cos(a) * sp2 * im * dt; [P.x, P.z] = clampP(P.x, P.z); }
    P.cd -= dt; P.kick -= dt; P.dash -= dt; P.dcd -= dt;
    P.mul += ((P.dash > 0 ? 1.3 : 1) - P.mul) * Math.min(1, dt * 2.5);   // 스피드는 천천히 올라가고 천천히 내려가요
    runB.classList.toggle('go', P.dash > 0); runFill.style.height = P.dash > 0 ? '0' : Math.max(0, Math.min(1, P.dcd / 6)) * 100 + '%';
    hero.position.set(P.x, 0, P.z); turn(hero, P.h, Math.min(1, dt * 14));
    walk(hero, moving ? now / 85 : 0, moving);
    if (P.kick > 0) hero.userData.legs[0].rotation.x = -1.1;
    // 공: 받은 위치에서 조금 앞으로 내다봐요
    const age = Math.min(0.25, (now - recv) / 1000);
    const tx = B.x + B.vx * age, tz = B.z + B.vz * age, k = Math.min(1, dt * 16);
    let gx = tx, gz = tz;
    if (mine && own === opt.me.id && ph === 'play') { gx = P.x + Math.sin(P.h) * 1.2; gz = P.z + Math.cos(P.h) * 1.2; }   // 드리블: 공이 내 발 앞에 붙어요
    shown.x += (gx - shown.x) * k; shown.z += (gz - shown.z) * k; shown.y += (B.y - shown.y) * k;
    ball.position.set(shown.x, shown.y + BR, shown.z); ball.rotation.z -= B.vx * dt / BR; ball.rotation.x += B.vz * dt / BR;
    bsh.position.set(shown.x, 0.03, shown.z); pin.position.set(shown.x, shown.y + BR + 2.2 + Math.sin(now / 200) * 0.2, shown.z);
    C.act.classList.toggle('ready', canMove && Math.hypot(shown.x - P.x, shown.z - P.z) < REACH);
    const lab = own && own !== opt.me.id && opt.teams[own] !== team ? '뺏기' : '슛'; if (C.act.textContent !== lab) C.act.textContent = lab;
    others.update(opt.others ? opt.others() : {}, opt.me.id, now, dt);
    // 카메라: 나와 공이 같이 보이게
    const fx = mine ? P.x * 0.65 + shown.x * 0.35 : shown.x, fz = mine ? P.z * 0.65 + shown.z * 0.35 : shown.z;
    camPos.lerp(new THREE.Vector3(fx, 26, fz + 18), Math.min(1, dt * 5)); cam.position.copy(camPos); cam.lookAt(camPos.x, 0, camPos.z - 16);
    if (now - hudT > 250) { hudT = now; const left = ph === 'play' ? Math.max(0, (tEnd - now) / 1000) : 0; if (ph === 'play') el.querySelector('#stm').textContent = gg ? '골든골' : Math.floor(left / 60) + ':' + String(Math.ceil(left) % 60).padStart(2, '0'); }
    sendT += dt;
    if (mine && ph !== 'wait' && sendT > (moving ? 0.1 : 0.5)) { sendT = 0; opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), q: S.fps }); }
  });
  return {
    message: T.msg,
    countdown(ms) { ph = 'count'; let n = Math.ceil(ms / 1000); const step = () => { if (ph !== 'count') return; T.big(String(n), ''); beep(600, 0.1); if (--n > 0) setTimeout(step, 1000); }; step(); if (mine) { T.msg(`${teamName(team)}이에요!\n${side === 0 ? '오른쪽' : '왼쪽'} 골대에 넣어요`); setTimeout(() => ph === 'count' && T.msg(''), 2600); } },
    play(msLeft) { ph = 'play'; tEnd = performance.now() + Math.max(0, msLeft); T.big('시작!', 'go'); beep(900, 0.25); vibrate(60); if (mine) T.msg(''); },
    end(res) {
      over = true; if (!res) return T.msg('경기 끝!');
      const w = res.win; T.msg(`${res.sc[0]} : ${res.sc[1]}\n${w < 0 ? '비겼어요' : w === side ? '우리 팀 승리!' : teamName(pair[w]) + ' 승리'}`);
      if (w === side && mine) { T.big('승리!', 'go'); beep(1200, 0.4, 'triangle', 0.08); }
    },
    destroy() { C.destroy(); passB.remove(); runB.remove(); S.destroy(); },
  };
}
