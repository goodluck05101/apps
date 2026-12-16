// 우리 반 3D 숨바꼭질 (팀전) — 한 팀은 숨고, 한 팀은 찾아요 (Three.js)
import * as THREE from '../vendor/three.module.min.js';
import { PR, obstacles, spawn, push, blocked, teamColor, teamName, TEAMS } from './arena.js';
import { PAL, nameTag, makeHero, buildWorld, injectCss, esc } from './br3d.js?v=2';
import { beep, vibrate } from '../common.js';

export const SEE = 26, SEE_HID = 13, CATCH = 7, HSPEED = 10, SSPEED = 11.5;
// 바위·상자·나무 가까이 웅크리면 아주 가까이 와야 보여요
export function nearCover(x, z) { return obstacles().some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + 2.6); }

// opt: {el, me, role:'hide'|'seek'|'watch', hideTeam, seekTeam, slot, teams, theme, send, ev, others, caught:bool, resume}
export function create(opt) {
  const el = opt.el, role = opt.role, myTeam = role === 'hide' ? opt.hideTeam : role === 'seek' ? opt.seekTeam : -1;
  el.innerHTML = `
  <div class="b3-wrap">
    <canvas class="b3-cv"></canvas>
    <div class="b3-hud">
      <div class="b3-me"><div class="h3-role" style="--c:${teamColor(Math.max(0, myTeam))}">${role === 'hide' ? '숨는 팀' : role === 'seek' ? '찾는 팀' : '구경'}</div><div class="b3-k" id="h3k"></div></div>
      <div class="b3-teams" id="h3left"></div>
    </div>
    <div class="h3-eyes" id="h3eyes"><div><b id="h3eyet">눈 감고 기다려요</b><span id="h3eyen"></span></div></div>
    <div class="b3-big" id="b3big"></div>
    <div class="b3-msg" id="b3msg"></div>
    <div class="b3-pad" id="b3pad"><div class="b3-knob" id="b3knob"></div></div>
    <button class="b3-fire h3-act" id="h3act">${role === 'seek' ? '찾았다!' : '웅크리기'}</button>
  </div>`;
  injectCss(); css();
  const cv = el.querySelector('.b3-cv');
  const dpr = window.devicePixelRatio || 1;
  let pr = Math.min(dpr, 1.5), renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: dpr < 2, powerPreference: 'high-performance' }); }
  catch (e) { el.innerHTML = '<div class="b3-msg show" style="top:30%">이 기기는 3D 화면을 그리지 못해요.<br><small>크롬이나 사파리 최신 버전에서 열어 보세요.</small></div>'; throw new Error('WebGL 없음: ' + e.message); }
  renderer.setPixelRatio(pr); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), p = PAL[opt.theme] || PAL.neon;
  const W = buildWorld(scene, p); W.zm.visible = false; W.zl.visible = false;
  scene.fog = new THREE.Fog(p.fog, 30, 120);
  const cam = new THREE.PerspectiveCamera(55, 1, 0.5, 900);

  const sp = myTeam >= 0 ? spawn(role === 'hide' ? 0 : 1, 2, opt.slot) : { x: 0, z: 0, h: 0 };
  const P = { x: sp.x, z: sp.z, h: sp.h, crouch: false, caught: !!opt.caught, got: 0, cd: 0 };
  const R0 = opt.resume; if (R0 && R0.x != null && myTeam >= 0) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; P.got = R0.k || 0; }
  const hero = makeHero(Math.max(0, myTeam)); if (myTeam >= 0) scene.add(hero);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; hero.add(ring);
  // 찾는 팀: 손전등처럼 앞이 밝아요
  const cone = new THREE.Mesh(new THREE.CircleGeometry(CATCH, 20, -0.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.22, depthWrite: false }));
  cone.rotation.x = -Math.PI / 2; cone.rotation.z = Math.PI / 2; cone.position.y = 0.07; if (role === 'seek') hero.add(cone);

  const ghosts = new Map();
  function ghost(id, n, team) {
    let o = ghosts.get(id);
    if (!o) { const g = makeHero(team); g.add(nameTag(n, teamColor(team))); scene.add(g); o = { g, n, team, x: 0, z: 0, h: 0, tx: 0, tz: 0, th: 0, fresh: true, seen: 0, cr: false, out: false, vis: 1 }; ghosts.set(id, o); }
    return o;
  }

  // 조작
  const pad = el.querySelector('#b3pad'), knob = el.querySelector('#b3knob'), act = el.querySelector('#h3act');
  let mvX = 0, mvZ = 0, padId = null, padCx = 0, padCy = 0; const keys = {};
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); padId = e.pointerId; pad.setPointerCapture(e.pointerId); const r = pad.getBoundingClientRect(); padCx = r.left + r.width / 2; padCy = r.top + r.height / 2; padMove(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padMove(e); });
  const padEnd = (e) => { if (e.pointerId !== padId) return; padId = null; mvX = mvZ = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd); pad.addEventListener('lostpointercapture', padEnd);
  function padMove(e) { const max = pad.clientWidth * 0.38; let dx = e.clientX - padCx, dy = e.clientY - padCy; const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; if (Math.hypot(dx, dy) / max < 0.15) { mvX = mvZ = 0; return; } mvX = dx / max; mvZ = dy / max; }
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); act.classList.add('on'); doAct(); });
  const actOff = () => act.classList.remove('on'); act.addEventListener('pointerup', actOff); act.addEventListener('pointercancel', actOff);
  el.querySelector('.b3-wrap').addEventListener('contextmenu', (e) => e.preventDefault());
  const kd = (e) => { keys[e.code] = 1; if (e.code === 'Space') doAct(); }, ku = (e) => { keys[e.code] = 0; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  function target() {   // 찾는 팀: 잡을 수 있는 가장 가까운 숨은 친구
    let best = null, bd = CATCH;
    for (const [id, o] of ghosts) { if (o.team !== opt.hideTeam || o.out || o.vis < 0.5) continue; const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd && blocked(P.x, P.z, o.x, o.z) > 1) { bd = d; best = id; } }
    return best;
  }
  function doAct() {
    if (role === 'hide') { if (P.caught) return; P.crouch = !P.crouch; act.textContent = P.crouch ? '일어나기' : '웅크리기'; beep(P.crouch ? 400 : 600, 0.06); vibrate(15); return; }
    if (role !== 'seek' || phase !== 'seek' || P.cd > 0) return;
    P.cd = 0.8;
    const t = target();
    if (t) { opt.ev && opt.ev({ catch: t }); beep(1300, 0.12, 'triangle', 0.06); vibrate(40); }
    else { beep(200, 0.1, 'sawtooth', 0.04); bigText('아무도 없어요', 'miss'); }
  }

  function resize() { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  resize(); addEventListener('resize', resize);

  // 단계: count → hide(숨는 시간) → seek → end
  let phase = 'wait', phaseEnd = 0, over = false, ping = false, pinged = false, seekLen = 0;
  const big = el.querySelector('#b3big'), msg = el.querySelector('#b3msg'), eyes = el.querySelector('#h3eyes'), eyen = el.querySelector('#h3eyen');
  function bigText(s, cls = '') { big.className = 'b3-big ' + cls; big.textContent = s; void big.offsetWidth; big.classList.add('show'); }
  function message(s) { msg.textContent = s || ''; msg.classList.toggle('show', !!s); }
  function setPhase(ph, msLeft) {
    phase = ph; phaseEnd = performance.now() + (msLeft || 0); if (ph === 'seek') seekLen = (msLeft || 0) / 1000;
    if (ph === 'hide') { bigText(role === 'hide' ? '숨어요!' : '눈 감아요', 'go'); beep(700, 0.2); vibrate(60); }
    if (ph === 'seek') { bigText(role === 'seek' ? '찾아요!' : '찾으러 와요!', 'go'); beep(900, 0.25); vibrate([40, 30, 80]); }
  }
  if (myTeam < 0) message('이번 판은 구경해요.');
  if (P.caught) message('잡혔어요. 우리 팀을 응원해요!');

  let last = performance.now(), raf = 0, fpsN = 0, fpsT = 0, fps = 60, sendT = 0, hudT = 0;
  const camPos = new THREE.Vector3(P.x, 24, P.z + 17);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fpsN++; fpsT += dt; if (fpsT > 2) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; if (fps < 30 && pr > 0.75) { pr = Math.max(0.75, pr - 0.25); renderer.setPixelRatio(pr); resize(); } }
    const left = Math.max(0, (phaseEnd - now) / 1000);
    const el2 = seekLen - left; ping = phase === 'seek' && left > 1 && el2 % 20 > 17.5;
    const blind = role === 'seek' && (phase === 'hide' || phase === 'count');
    eyes.classList.toggle('show', blind); if (blind) eyen.textContent = Math.ceil(left) + '초';

    const canMove = myTeam >= 0 && !P.caught && !over && ((role === 'hide' && (phase === 'hide' || phase === 'seek')) || (role === 'seek' && phase === 'seek'));
    const ix = mvX + ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0);
    const iz = mvZ + ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - ((keys.KeyW || keys.ArrowUp) ? 1 : 0);
    const im = Math.min(1, Math.hypot(ix, iz)); let moving = false;
    if (canMove && im > 0.1) {
      const a = Math.atan2(ix, iz); P.h = a; moving = true;
      const v = (role === 'seek' ? SSPEED : HSPEED) * im * (P.crouch ? 0.45 : 1);
      P.x += Math.sin(a) * v * dt; P.z += Math.cos(a) * v * dt; [P.x, P.z] = push(P.x, P.z, PR);
    }
    P.cd -= dt;
    hero.position.set(P.x, 0, P.z);
    let dh = P.h - hero.rotation.y; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; hero.rotation.y += dh * Math.min(1, dt * 14);
    const body = hero.userData.body; body.scale.y += ((P.crouch ? 0.55 : 1) - body.scale.y) * Math.min(1, dt * 10);
    walk(hero, moving ? now / 90 : 0, moving);
    hero.visible = !P.caught;
    if (role === 'seek') act.classList.toggle('ready', !!target());

    // 다른 친구들 (찾는 팀 화면에는 가까이 있고 가리는 게 없을 때만 숨은 친구가 보여요)
    const others = opt.others ? opt.others() : {};
    let hidLeft = role === 'hide' && !P.caught ? 1 : 0, hidAll = role === 'hide' ? 1 : 0;
    for (const id in others) {
      if (id === opt.me.id || id === '_b') continue;
      const [n, , d] = others[id]; if (!d || d.x == null) continue;
      const team = opt.teams[id]; if (team == null) continue;
      const o = ghost(id, n, team);
      o.tx = d.x; o.tz = d.z; o.th = d.h || 0; o.seen = now; o.cr = !!d.cr; o.out = !!d.out;
      if (o.fresh) { o.x = d.x; o.z = d.z; o.h = o.th; o.fresh = false; }
      if (team === opt.hideTeam) { hidAll++; if (!o.out) hidLeft++; }
    }
    for (const [id, o] of ghosts) {
      if (now - o.seen > 6000) { scene.remove(o.g); ghosts.delete(id); continue; }
      const k = Math.min(1, dt * 10), mx = o.tx - o.x, mz = o.tz - o.z; o.x += mx * k; o.z += mz * k;
      let d = o.th - o.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; o.h += d * k;
      o.g.position.set(o.x, 0, o.z); o.g.rotation.y = o.h;
      o.g.userData.body.scale.y = o.cr ? 0.55 : 1;
      const mv = Math.hypot(mx, mz) > 0.15; walk(o.g, mv ? now / 90 : 0, mv);
      let show = !o.out;
      if (show && ping && o.team === opt.hideTeam && role !== 'hide') show = true; else
      if (show && role === 'seek' && o.team === opt.hideTeam) {
        const dist = Math.hypot(o.x - P.x, o.z - P.z), lim = (o.cr && nearCover(o.x, o.z)) ? SEE_HID : SEE;
        show = phase !== 'seek' ? false : dist < lim && blocked(P.x, P.z, o.x, o.z) > 1;
      }
      o.vis += ((show ? 1 : 0) - o.vis) * Math.min(1, dt * 8);
      o.g.visible = o.vis > 0.05;
    }

    if (ping && !pinged) { pinged = true; message(role === 'hide' ? '레이더! 잠깐 내 자리가 보여요.\n얼른 옮겨요!' : '레이더! 숨은 친구가 잠깐 보여요'); beep(1000, 0.15); vibrate(40); setTimeout(() => !over && message(''), 2500); }
    if (!ping) pinged = false;
    // 카메라
    let fx = P.x, fz = P.z;
    if (P.caught || myTeam < 0) { for (const [, o] of ghosts) if (!o.out && (o.team === myTeam || myTeam < 0)) { fx = o.x; fz = o.z; break; } }
    camPos.lerp(new THREE.Vector3(fx, 24, fz + 17), Math.min(1, dt * 6)); cam.position.copy(camPos); cam.lookAt(camPos.x, 0, camPos.z - 17 + 1.5);
    renderer.render(scene, cam);

    if (now - hudT > 200) {
      hudT = now;
      el.querySelector('#h3k').textContent = phase === 'hide' ? `숨는 시간 ${Math.ceil(left)}초` : phase === 'seek' ? `남은 시간 ${Math.floor(left / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}` + (role === 'seek' ? ` · ${P.got}명 찾음` : '') : '';
      el.querySelector('#h3left').innerHTML = `<span style="--c:${teamColor(opt.hideTeam)}"><i></i>숨은 친구 ${role === 'seek' ? '?' : hidLeft}명</span>`;
      if (role === 'hide' && !P.caught) act.classList.toggle('on', P.crouch);
    }
    sendT += dt;
    if (sendT > (canMove || phase === 'hide' ? 0.1 : 1) && phase !== 'wait' && myTeam >= 0) {
      sendT = 0;
      opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), cr: P.crouch ? 1 : 0, out: P.caught ? 1 : 0, k: P.got, q: fps });
    }
  }
  function walk(g, t, mv) { const [l1, l2] = g.userData.legs, s = mv ? Math.sin(t) * 0.5 : 0; l1.rotation.x = s; l2.rotation.x = -s; }

  raf = requestAnimationFrame(frame);
  return {
    message,
    setPhase,
    get fps() { return fps; },
    onTo(d) {
      if (d.caught && !P.caught) { P.caught = true; P.crouch = false; bigText('잡혔어요', 'out'); beep(150, 0.4, 'sawtooth', 0.07); vibrate([80, 50, 200]); message((d.bn ? d.bn + '에게 잡혔어요.\n' : '') + '우리 팀을 응원해요!'); setTimeout(() => !over && message(''), 3500); act.classList.add('hide'); }
      if (d.got) { P.got++; bigText('찾았다!', 'ko'); beep(1500, 0.2, 'triangle', 0.07); vibrate([30, 30, 60]); }
    },
    end(res) {
      over = true;
      if (!res) return message('경기 끝!');
      const mine = myTeam;
      message(`${res.hidLeft}명이 끝까지 숨었어요\n${mine === res.win ? '우리 팀이 이번 판을 가져갔어요!' : res.win >= 0 ? teamName(res.win) + '이 이번 판을 가져갔어요' : '비겼어요'}`);
      if (mine === res.win) { bigText('승리!', 'go'); beep(1200, 0.4, 'triangle', 0.08); }
    },
    destroy() {
      cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      renderer.dispose(); scene.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map && m.map.dispose(); m.dispose(); }); } });
      el.innerHTML = '';
    },
  };
}

function css() {
  if (document.getElementById('h3css')) return;
  const s = document.createElement('style'); s.id = 'h3css';
  s.textContent = `
.h3-role{font-size:16px;font-weight:900;color:#fff;background:var(--c);border-radius:8px;padding:3px 10px;text-align:center}
.h3-eyes{position:absolute;inset:0;background:rgba(5,6,15,.94);display:none;align-items:center;justify-content:center;text-align:center;color:#fff;z-index:5}
.h3-eyes.show{display:flex}
.h3-eyes b{display:block;font-size:30px;margin-bottom:10px}.h3-eyes span{font-size:64px;font-weight:900}
.h3-act{font-size:22px;font-weight:900;background:rgba(124,92,255,.55)}
.h3-act.ready{background:rgba(250,204,21,.9);color:#111;box-shadow:0 0 30px rgba(250,204,21,.8);animation:b3blink .6s infinite}
.h3-act.on{background:rgba(34,197,94,.8)}
.b3-big.miss{font-size:40px;color:#cbd5e1}
`;
  document.head.appendChild(s);
}
