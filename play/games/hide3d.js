// 우리 반 3D 숨바꼭질 (팀전) — 한 팀은 숨고, 한 팀은 찾아요 (Three.js)
import * as THREE from '../vendor/three.module.min.js';
import { PR, obstacles, spawn, push, blocked, teamColor, teamName, TEAMS } from './arena.js';
import { PAL, nameTag, makeHero, buildWorld, injectCss, esc, polish, swing } from './br3d.js?v=13';
import { beep, vibrate } from '../common.js';
import { stick, tap, keyboard, aim, follow } from './input.js?v=1';

export const SEE = 16, CATCH = 4, HSPEED = 10.5, SSPEED = 10.5, NEAR = 3.5;
// 숨는 방법 두 가지
// 1) 변신: 바위·상자·덤불로 변해 섬 곳곳의 같은 물건 사이에 섞여요. 움직이면 풀려요. 단서: 가끔 살짝 들썩여요.
// 2) 속에 숨기: 풀숲·텐트·통 속에 들어가면 바로 앞(3.5칸)까지 와야 보여요. 단서: 누가 있으면 가끔 흔들려요.
// 남은 20초에는 숨은 친구 머리 위에 별이 가끔 반짝여요.
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
let DEC = null, SPOT = null;
function free(x, z, pad, list) { return Math.hypot(x, z) < 92 && !obstacles().some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + pad) && !list.some((q) => Math.hypot(q[0] - x, q[1] - z) < pad + 2); }
export function decoys() {   // [x, z, 종류 0 바위 1 상자 2 덤불]
  if (DEC) return DEC; const g = rnd(29), out = [];
  for (let t = 0; t < 4000 && out.length < 70; t++) { const a = g() * Math.PI * 2, d = 8 + Math.sqrt(g()) * 84, x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, 3, out)) out.push([x, z, Math.floor(g() * 3)]); }
  return (DEC = out);
}
export const SPOT_N = ['풀숲', '텐트', '통'];
function hit(ax, az, bx, bz, x, z, r) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); return Math.hypot(ax + dx * t - x, az + dz * t - z) < r && Math.hypot(bx - x, bz - z) > r * 0.5; }
export function canSee(ax, az, bx, bz) {   // 벽·나무에 더해 바위·상자·덤불·풀숲·텐트·통 뒤에 있으면 안 보여요
  if (blocked(ax, az, bx, bz) <= 1) return false;
  for (const q of decoys()) if (hit(ax, az, bx, bz, q[0], q[1], 1.1)) return false;
  for (const q of spots()) if (hit(ax, az, bx, bz, q[0], q[1], q[2] * 0.9)) return false;
  return true;
}
export function spots() {   // [x, z, 반지름, 종류 0 풀숲 1 텐트 2 통]
  if (SPOT) return SPOT; const g = rnd(53), out = [], want = [...Array(18).fill(0), ...Array(6).fill(1), ...Array(8).fill(2)];
  for (let t = 0; t < 4000 && out.length < want.length; t++) { const k = want[out.length], rad = [3.6, 2.4, 1.4][k], a = g() * Math.PI * 2, d = 10 + Math.sqrt(g()) * 70, x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, rad + 3, [...out, ...decoys()])) out.push([x, z, rad, k]); }
  return (SPOT = out);
}
export const spotAt = (x, z) => spots().findIndex((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] * 0.85);
function makeProp(k) {
  const m = k === 0 ? new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 0), new THREE.MeshLambertMaterial({ color: 0x8b8f98, flatShading: true }))
    : k === 1 ? new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), new THREE.MeshLambertMaterial({ color: 0xa47143 }))
    : new THREE.Mesh(new THREE.SphereGeometry(1.25, 8, 6), new THREE.MeshLambertMaterial({ color: 0x3f9142, flatShading: true }));
  m.position.y = k === 2 ? 0.95 : 0.85; if (k === 2) m.scale.y = 0.85;
  const g = new THREE.Group(); g.add(m); return g;
}
function makeSpot(q) {
  const g = new THREE.Group(), [x, z, rad, k] = q;
  if (k === 0) { const M = new THREE.MeshLambertMaterial({ color: 0x84cc16, flatShading: true }); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? rad * 0.55 : 0, c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4, 5), M); c.position.set(Math.cos(a) * d, 2, Math.sin(a) * d); g.add(c); } }
  else if (k === 1) { const c = new THREE.Mesh(new THREE.ConeGeometry(rad + 0.4, 3.6, 4), new THREE.MeshLambertMaterial({ color: 0xe8794a, flatShading: true })); c.position.y = 1.8; g.add(c); const d = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2), new THREE.MeshBasicMaterial({ color: 0x3b1d12, side: THREE.DoubleSide })); d.position.set(0, 1, rad * 0.62); d.rotation.x = -0.35; g.add(d); }
  else { const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.05, 2.6, 14), new THREE.MeshLambertMaterial({ color: 0x2f6fb1 })); c.position.y = 1.3; g.add(c); const b = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.01, 0.1, 6, 18), new THREE.MeshLambertMaterial({ color: 0x1e3a5f })); b.rotation.x = Math.PI / 2; b.position.y = 1.9; g.add(b); }
  g.position.set(x, 0, z); return g;
}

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
    <button class="b3-fire h3-act" id="h3act">${role === 'seek' ? '찾았다!' : '변신'}</button>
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
  polish(renderer, scene);
  scene.fog = new THREE.Fog(p.fog, 30, 120);
  const cam = new THREE.PerspectiveCamera(55, 1, 0.5, 900);
  decoys().forEach((q) => { const m = makeProp(q[2]); m.position.set(q[0], 0, q[1]); m.rotation.y = q[0] * 7; scene.add(m); });
  const spotG = spots().map((q) => { const m = makeSpot(q); scene.add(m); return m; });
  const myProp = [0, 1, 2].map((k) => { const m = makeProp(k); m.visible = false; scene.add(m); return m; });
  const starM = new THREE.MeshBasicMaterial({ color: 0xffe14d });

  const sp = myTeam >= 0 ? spawn(role === 'hide' ? 0 : 1, 2, opt.slot) : { x: 0, z: 0, h: 0 };
  const P = { x: sp.x, z: sp.z, h: sp.h, dz: 0, inS: -1, caught: !!opt.caught, got: 0, cd: 0 };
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
    if (!o) { const g = makeHero(team), tg = nameTag(n, teamColor(team)); if (role === 'seek' && team === opt.hideTeam) { tg.material.depthTest = true; tg.renderOrder = 0; } g.add(tg); scene.add(g); o = { g, n, team, x: 0, z: 0, h: 0, tx: 0, tz: 0, th: 0, fresh: true, seen: 0, dz: 0, out: false, vis: 1, props: [0, 1, 2].map((k) => { const m = makeProp(k); m.visible = false; scene.add(m); return m; }), star: new THREE.Mesh(new THREE.OctahedronGeometry(0.7), starM), ph: Math.random() * 4 }; o.star.visible = false; scene.add(o.star); ghosts.set(id, o); }
    return o;
  }

  // 조작
  const pad = el.querySelector('#b3pad'), knob = el.querySelector('#b3knob'), act = el.querySelector('#h3act');
  let mvX = 0, mvZ = 0;
  const ins = [stick(pad, knob, (x, z) => { mvX = x; mvZ = z; })];
  tap(act, () => doAct());
  el.querySelector('.b3-wrap').addEventListener('contextmenu', (e) => e.preventDefault());
  const kb = keyboard((c) => { if (c === 'Space') doAct(); }), keys = kb.keys; ins.push(kb);

  function target(plain) {   // 찾는 팀: 잡을 수 있는 가장 가까운 숨은 친구 (plain: 변신한 친구는 빼고 — 버튼 반짝임용)
    let best = null, bd = CATCH;
    for (const [id, o] of ghosts) { if (o.team !== opt.hideTeam || o.out || o.vis < 0.5 || (plain && o.dz)) continue; const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd && (spotAt(o.x, o.z) >= 0 || canSee(P.x, P.z, o.x, o.z))) { bd = d; best = id; } }
    return best;
  }
  function doAct() {
    if (role === 'hide') { if (P.caught) return; setDz(P.dz ? 0 : 1 + Math.floor(Math.random() * 3)); return; }
    if (role !== 'seek' || phase !== 'seek' || P.cd > 0) return;
    P.cd = 0.8;
    const t = target();
    if (t) { opt.ev && opt.ev({ catch: t }); beep(1300, 0.12, 'triangle', 0.06); vibrate(40); }
    else { P.cd = 2; beep(200, 0.1, 'sawtooth', 0.04); bigText('아무도 없어요', 'miss'); }
  }
  function setDz(k) { P.dz = k; act.textContent = k ? '변신 풀기' : '변신'; if (k) { bigText(['', '바위', '상자', '덤불'][k] + ' 변신!', 'go'); beep(500, 0.08, 'triangle'); } else beep(650, 0.06); vibrate(15); }

  function resize() { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  resize(); addEventListener('resize', resize);

  // 단계: count → hide(숨는 시간) → seek → end
  let phase = 'wait', phaseEnd = 0, over = false;
  const big = el.querySelector('#b3big'), msg = el.querySelector('#b3msg'), eyes = el.querySelector('#h3eyes'), eyen = el.querySelector('#h3eyen');
  function bigText(s, cls = '') { big.className = 'b3-big ' + cls; big.textContent = s; void big.offsetWidth; big.classList.add('show'); }
  function message(s) { msg.textContent = s || ''; msg.classList.toggle('show', !!s); }
  function setPhase(ph, msLeft) {
    phase = ph; phaseEnd = performance.now() + (msLeft || 0);
    if (ph === 'hide') { bigText(role === 'hide' ? '숨어요!' : '눈 감아요', 'go'); beep(700, 0.2); vibrate(60); if (role === 'hide') { message('변신 버튼으로 바위·상자·덤불이 되거나\n풀숲·텐트·통 속에 들어가요'); setTimeout(() => phase === 'hide' && message(''), 6000); } }
    if (ph === 'seek') { bigText(role === 'seek' ? '찾아요!' : '찾으러 와요!', 'go'); beep(900, 0.25); vibrate([40, 30, 80]); message(''); if (role === 'seek') { message('들썩이는 물건, 흔들리는 풀숲·텐트·통을 찾아요\n가까이 가서 찾았다!를 눌러요'); setTimeout(() => !over && message(''), 5000); } }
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
    const blind = role === 'seek' && (phase === 'hide' || phase === 'count');
    eyes.classList.toggle('show', blind); if (blind) eyen.textContent = Math.ceil(left) + '초';

    const canMove = myTeam >= 0 && !P.caught && !over && ((role === 'hide' && (phase === 'hide' || phase === 'seek')) || (role === 'seek' && phase === 'seek'));
    const ix = mvX + ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0);
    const iz = mvZ + ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - ((keys.KeyW || keys.ArrowUp) ? 1 : 0);
    const im = Math.min(1, Math.hypot(ix, iz)); let moving = false;
    if (canMove && im > 0.1) {
      const a = Math.atan2(ix, iz); P.h = a; moving = true;
      if (P.dz) { setDz(0); message('움직여서 변신이 풀렸어요'); setTimeout(() => !over && message(''), 1500); }
      const v = (role === 'seek' ? SSPEED : HSPEED) * im;
      P.x += Math.sin(a) * v * dt; P.z += Math.cos(a) * v * dt; [P.x, P.z] = push(P.x, P.z, PR);
    }
    P.cd -= dt;
    hero.position.set(P.x, 0, P.z);
    let dh = P.h - hero.rotation.y; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; hero.rotation.y += dh * Math.min(1, dt * 14);
    walk(hero, moving ? now / 90 : 0, moving);
    hero.visible = !P.caught && !P.dz;
    myProp.forEach((m, k) => { m.visible = !P.caught && P.dz === k + 1; if (m.visible) m.position.set(P.x, 0, P.z); });
    if (role === 'hide' && !P.caught) { const s2 = spotAt(P.x, P.z); if (s2 !== P.inS) { P.inS = s2; if (s2 >= 0) { bigText(SPOT_N[spots()[s2][3]] + ' 속!', 'go'); beep(420, 0.08, 'triangle'); } } }
    const tail = role === 'seek' && phase === 'seek' && left < 20;   // 남은 20초 단서
    if (role === 'seek') act.classList.toggle('ready', !!target(true));

    // 다른 친구들 (찾는 팀 화면에는 가까이 있고 가리는 게 없을 때만 숨은 친구가 보여요)
    const others = opt.others ? opt.others() : {};
    let hidLeft = role === 'hide' && !P.caught ? 1 : 0, hidAll = role === 'hide' ? 1 : 0;
    for (const id in others) {
      if (id === opt.me.id || id === '_b') continue;
      const [n, , d] = others[id]; if (!d || d.x == null) continue;
      const team = opt.teams[id]; if (team == null) continue;
      const o = ghost(id, n, team);
      aim(o, d.x, d.z, now); o.th = d.h || 0; o.seen = now; o.dz = d.dz || 0; o.out = !!d.out;
      if (o.fresh) { o.x = d.x; o.z = d.z; o.h = o.th; o.fresh = false; }
      if (team === opt.hideTeam) { hidAll++; if (!o.out) hidLeft++; }
    }
    const busy = new Set();
    for (const [id, o] of ghosts) {
      if (now - o.seen > 6000) { scene.remove(o.g, o.star, ...o.props); ghosts.delete(id); continue; }
      const sp = follow(o, dt), k = Math.min(1, dt * 10);
      let d = o.th - o.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; o.h += d * k;
      o.g.position.set(o.x, 0, o.z); o.g.rotation.y = o.h;
      const mv = sp > 1.5; walk(o.g, mv ? now / 90 : 0, mv);
      let show = !o.out, pv = 0;
      const hider = o.team === opt.hideTeam && !o.out, si = hider ? spotAt(o.x, o.z) : -1;
      if (hider && o.dz) { show = false; pv = o.dz; }   // 변신: 사람 대신 물건
      if (hider && role === 'seek') {
        const dist = Math.hypot(o.x - P.x, o.z - P.z);
        if (phase !== 'seek') { show = false; pv = 0; }
        else if (!o.dz) show = si >= 0 ? dist < NEAR : dist < SEE && canSee(P.x, P.z, o.x, o.z);
        if (si >= 0 && phase === 'seek') busy.add(si);
        o.star.visible = tail && ((now / 1000 + o.ph) % 5) < 0.7; if (o.star.visible) { o.star.position.set(o.x, 5 + Math.sin(now / 120) * 0.4, o.z); o.star.rotation.y = now / 200; }
      } else o.star.visible = false;
      o.props.forEach((m, k) => { m.visible = pv === k + 1; if (m.visible) { const hop = ((now / 1000 + o.ph) % 4) < 0.35; m.position.set(o.x, hop ? Math.abs(Math.sin(now / 60)) * 0.35 : 0, o.z); m.rotation.z = hop ? Math.sin(now / 40) * 0.12 : 0; } });   // 단서: 가끔 들썩여요
      o.vis += ((show || pv ? 1 : 0) - o.vis) * Math.min(1, dt * 8);
      o.g.visible = show && o.vis > 0.05;
    }

    spotG.forEach((g, i) => { const w = busy.has(i) && ((now / 1000 + i) % 3) < 0.5; g.rotation.z = w ? Math.sin(now / 45) * 0.06 : 0; g.rotation.x = w ? Math.cos(now / 55) * 0.05 : 0; });   // 단서: 누가 있으면 흔들려요
    // 카메라
    let fx = P.x, fz = P.z;
    if (P.caught || myTeam < 0) { for (const [, o] of ghosts) if (!o.out && (o.team === myTeam || myTeam < 0)) { fx = o.x; fz = o.z; break; } }
    camPos.lerp(new THREE.Vector3(fx, 24, fz + 17), Math.min(1, dt * 6)); cam.position.copy(camPos); cam.lookAt(camPos.x, 0, camPos.z - 17 + 1.5);
    renderer.render(scene, cam);

    if (now - hudT > 200) {
      hudT = now;
      el.querySelector('#h3k').textContent = phase === 'hide' ? `숨는 시간 ${Math.ceil(left)}초` : phase === 'seek' ? `남은 시간 ${Math.floor(left / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}` + (role === 'seek' ? ` · ${P.got}명 찾음` : '') : '';
      el.querySelector('#h3left').innerHTML = `<span style="--c:${teamColor(opt.hideTeam)}"><i></i>숨은 친구 ${role === 'seek' ? '?' : hidLeft}명</span>`;
      if (role === 'hide' && !P.caught) act.classList.toggle('on', !!P.dz);
    }
    sendT += dt;
    if (sendT > (canMove || phase === 'hide' ? 0.1 : 1) && phase !== 'wait' && myTeam >= 0) {
      sendT = 0;
      opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), dz: P.dz, out: P.caught ? 1 : 0, k: P.got, q: fps });
    }
  }
  function walk(g, t, mv) { const [l1, l2] = g.userData.legs, s = mv ? Math.sin(t) * 0.5 : 0; l1.rotation.x = s; l2.rotation.x = -s; swing(g, s); }

  raf = requestAnimationFrame(frame);
  return {
    message,
    setPhase,
    get fps() { return fps; },
    onTo(d) {
      if (d.caught && !P.caught) { P.caught = true; P.dz = 0; bigText('잡혔어요', 'out'); beep(150, 0.4, 'sawtooth', 0.07); vibrate([80, 50, 200]); message((d.bn ? d.bn + '에게 잡혔어요.\n' : '') + '우리 팀을 응원해요!'); setTimeout(() => !over && message(''), 3500); act.classList.add('hide'); }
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
      cancelAnimationFrame(raf); removeEventListener('resize', resize); ins.forEach((x) => x.destroy());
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
