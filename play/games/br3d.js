// 우리 반 3D 배틀로얄 (팀전) — 폰에서 내 캐릭터를 움직여요 (Three.js)
import * as THREE from '../vendor/three.module.min.js';
import { R, PR, HP, DMG, RANGE, SPEED, SHOT_V, FIRE_GAP, GUNS, obstacles, spawn, zone, zoneDps, push, blocked, teamColor, teamName, TEAMS } from './arena.js?v=4';
import { beep, vibrate } from '../common.js';
import { stick, hold, tap, keyboard, aim, follow } from './input.js?v=1';

const DAY = { top: 0x3f8ff5, bot: 0xcfe8ff, fog: 0xd6eafc, ground: 0x5cbf4a, sand: 0xf0d9a0, sea: 0x2f8fe0, rock: 0x9aa1aa, crate: 0xd08a3c, leaf: 0x3fae4a, trunk: 0x7a4f2c, zone: 0x3b82f6, hemi: [0xffffff, 0x6b8f5a, 0.85], sun: 1.7 };
export const PAL = { neon: DAY, glass: DAY, minimal: DAY, pastel: DAY, retro: DAY };   // 밝은 블록 세상 하나로 맞춰요

// 그림자·색감: 해가 카메라가 보는 곳을 따라다니며 그림자를 만들어요
export function polish(renderer, scene, box = 45) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  let sun = null;
  scene.traverse((o) => {
    if (o.isDirectionalLight && !sun) sun = o;
    if (!o.isMesh || (o.material && o.material.isMeshBasicMaterial)) return;
    const t = o.geometry && o.geometry.type;
    if (t === 'PlaneGeometry' || t === 'CircleGeometry') o.receiveShadow = true; else { o.castShadow = true; o.receiveShadow = true; }
  });
  if (!sun) return;
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  const c = sun.shadow.camera; c.left = -box; c.right = box; c.top = box; c.bottom = -box; c.near = 1; c.far = 400; c.updateProjectionMatrix();
  scene.add(sun.target);
  const off = sun.position.clone().normalize().multiplyScalar(150), dir = new THREE.Vector3();
  scene.onBeforeRender = (rr, sc, cam) => {
    cam.getWorldDirection(dir); const t = dir.y < -0.05 ? Math.min(60, -cam.position.y / dir.y) : 20;
    const x = cam.position.x + dir.x * t, z = cam.position.z + dir.z * t;
    sun.target.position.set(x, 0, z); sun.position.set(x + off.x, off.y, z + off.z); sun.target.updateMatrixWorld();
  };
}
function gridTex(base, line, rep) {   // 블록 바닥 무늬
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * 64, Math.random() * 64, 6, 6); }
  g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
  return t;
}


export function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 34px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(250, g.measureText(text).width + 34);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(128 - w / 2, 8, w, 48, 24); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(128 - w / 2 + 20, 32, 7, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.fillText(text, 128 + 8, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(4.4, 1.1, 1); s.position.y = 3.6; s.renderOrder = 10;
  return s;
}
export function hpBar() {
  const g = new THREE.Group(); g.position.y = 3.0;
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x000000, opacity: 0.55, transparent: true, depthTest: false }));
  bg.scale.set(2.4, 0.26, 1); bg.center.set(0, 0.5); bg.position.x = -1.2; bg.renderOrder = 11;
  const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x4ade80, depthTest: false }));
  fg.scale.set(2.3, 0.18, 1); fg.center.set(0, 0.5); fg.position.x = -1.15; fg.renderOrder = 12;
  g.add(bg, fg); g.userData.fg = fg;
  return g;
}
function setHp(bar, hp) {
  const f = Math.max(0, hp) / HP, fg = bar.userData.fg;
  fg.scale.x = Math.max(0.001, 2.3 * f);
  fg.material.color.set(f > 0.5 ? 0x4ade80 : f > 0.25 ? 0xfacc15 : 0xef4444);
}

// 사람: 블록 몸, 네모 머리와 얼굴, 흔드는 팔다리, 총
export function makeHero(team) {
  const outer = new THREE.Group(), g = new THREE.Group(); outer.add(g);
  const col = new THREE.Color(teamColor(team));
  const suit = new THREE.MeshLambertMaterial({ color: col });
  const hat = new THREE.MeshLambertMaterial({ color: col.clone().multiplyScalar(0.7) });
  const pants = new THREE.MeshLambertMaterial({ color: 0x2b3566 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1d29 });
  const skin = new THREE.MeshLambertMaterial({ color: 0xf3c98f });
  const box = (w, h, d, m, x, y, z, par = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; par.add(b); return b; };
  box(1.2, 1.1, 0.62, suit, 0, 1.45, 0);
  box(0.82, 0.8, 0.8, skin, 0, 2.42, 0);
  box(0.9, 0.22, 0.9, hat, 0, 2.9, 0); box(0.9, 0.08, 0.3, hat, 0, 2.8, 0.52);
  box(0.13, 0.16, 0.04, dark, -0.18, 2.48, 0.41); box(0.13, 0.16, 0.04, dark, 0.18, 2.48, 0.41); box(0.3, 0.06, 0.04, dark, 0, 2.24, 0.41);
  const limb = (x, y, m, h) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); g.add(pv); box(0.4, h, 0.42, m, 0, -h / 2, 0, pv); return pv; };
  const legs = [limb(-0.3, 0.9, pants, 0.9), limb(0.3, 0.9, pants, 0.9)];
  const arms = [limb(-0.81, 1.95, skin, 0.95), limb(0.81, 1.95, skin, 0.95)];
  const gun = new THREE.Group(); gun.position.set(0.81, 1.8, 0.95);
  box(0.24, 0.28, 0.95, dark, 0, 0, 0, gun);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), new THREE.MeshBasicMaterial({ color: col })); tip.position.z = 0.55; gun.add(tip);
  g.add(gun); arms[1].rotation.x = -1.4;
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.9, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.04; g.add(sh);
  outer.userData = { legs, arms, gun, body: g };
  return outer;
}
const ghostM = new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.38, depthWrite: false });
export function ghostify(g, on) {   // 반투명한 하얀 유령으로 바꿔요
  const u = g.userData; if (!!u.ghost === on) return; u.ghost = on;
  u.body.traverse((m) => { if (!m.isMesh) return; if (m.geometry.type === 'CircleGeometry') { m.visible = !on; return; } if (on) { m.userData.om = m.material; m.material = ghostM; m.castShadow = false; } else if (m.userData.om) { m.material = m.userData.om; m.castShadow = true; } });
  if (u.gun) u.gun.visible = !on;
  if (!on) u.body.rotation.x = 0;
}
export function swing(g, s) { const u = g.userData, a = u.arms; if (!a) return; a[0].rotation.x = -s; a[1].rotation.x = u.gun && u.gun.visible ? -1.4 : s; }

function sky(p) {
  const geo = new THREE.SphereGeometry(700, 24, 12);
  const top = new THREE.Color(p.top), bot = new THREE.Color(p.bot), cols = [];
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = Math.max(0, Math.min(1, pos.getY(i) / 400 + 0.2)); const c = bot.clone().lerp(top, t); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

export function buildWorld(scene, p) {
  scene.background = new THREE.Color(p.bot);
  scene.fog = new THREE.Fog(p.fog, 70, 260);
  scene.add(sky(p));
  scene.add(new THREE.HemisphereLight(p.hemi[0], p.hemi[1], p.hemi[2]));
  const sun = new THREE.DirectionalLight(0xffffff, p.sun); sun.position.set(60, 120, 80); scene.add(sun);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: p.sea }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.6; scene.add(sea);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(R + 8, 64), new THREE.MeshLambertMaterial({ color: p.sand }));
  sand.rotation.x = -Math.PI / 2; sand.position.y = -0.05; scene.add(sand);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(R - 3, 64), new THREE.MeshLambertMaterial({ map: gridTex('#' + new THREE.Color(p.ground).getHexString(), 'rgba(0,0,0,.12)', 60) }));
  grass.rotation.x = -Math.PI / 2; scene.add(grass);
  if (p.grid) { const gh = new THREE.PolarGridHelper(R - 3, 16, 10, 64, p.grid, p.grid); gh.material.transparent = true; gh.material.opacity = 0.22; gh.position.y = 0.03; scene.add(gh); }
  // 섬 가장자리 울타리
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 6, 96), new THREE.MeshLambertMaterial({ color: p.crate }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.8; scene.add(ring);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 6), new THREE.MeshLambertMaterial({ color: p.trunk }), 48);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; m4.makeTranslation(Math.cos(a) * R, 0.8, Math.sin(a) * R); posts.setMatrixAt(i, m4); }
  scene.add(posts);

  const obs = obstacles(), rocks = obs.filter((o) => o[3] === 0), crates = obs.filter((o) => o[3] === 1), trees = obs.filter((o) => o[3] === 2);
  const rockM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: p.rock, flatShading: true }), rocks.length);
  rocks.forEach(([x, z, r], i) => { m4.compose(new THREE.Vector3(x, r * 0.45, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2.3, 0)), new THREE.Vector3(r * 1.05, r * 0.8, r * 1.05)); rockM.setMatrixAt(i, m4); });
  const crateM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: p.crate }), crates.length);
  crates.forEach(([x, z, r], i) => { const s = r * 1.35; m4.compose(new THREE.Vector3(x, s / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.7, 0)), new THREE.Vector3(s, s, s)); crateM.setMatrixAt(i, m4); });
  const leaf = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 6, 7), new THREE.MeshLambertMaterial({ color: p.leaf }), trees.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.6, 2.2, 6), new THREE.MeshLambertMaterial({ color: p.trunk }), trees.length);
  trees.forEach(([x, z], i) => { m4.makeTranslation(x, 5, z); leaf.setMatrixAt(i, m4); m4.makeTranslation(x, 1.1, z); trunk.setMatrixAt(i, m4); });
  scene.add(rockM, crateM, leaf, trunk);

  // 블록 구름
  const cloudM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.92 }), 36);
  for (let i = 0; i < 36; i++) { const k = Math.floor(i / 3), a = k * 0.52 + 0.3, d = 140 + (k % 4) * 35; m4.compose(new THREE.Vector3(Math.cos(a) * d + (i % 3) * 9 - 9, 70 + (k % 3) * 12 + (i % 3 === 1 ? 4 : 0), Math.sin(a) * d), new THREE.Quaternion(), new THREE.Vector3(16 + (i % 3 === 1 ? 6 : 0), 7, 12)); cloudM.setMatrixAt(i, m4); }
  scene.add(cloudM);
  // 안전 구역 벽(반투명 원통)
  const zm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 14, 72, 1, true), new THREE.MeshBasicMaterial({ color: p.zone, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  zm.position.y = 7; scene.add(zm);
  const zl = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 96), new THREE.MeshBasicMaterial({ color: p.zone }));
  zl.rotation.x = Math.PI / 2; zl.position.y = 0.15; scene.add(zl);
  return { zm, zl };
}

// ───────────── 게임 ─────────────
// opt: {el, me:{id,n,c}, team, nTeams, slot, dur, seed, teams:{id:t}, theme, send(d), ev(d), others(): {id:[n,c,d]}, names:{id:n}}
export function create(opt) {
  const el = opt.el;
  const myTeam = opt.team;   // -1 이면 구경
  el.innerHTML = `
  <div class="b3-wrap">
    <canvas class="b3-cv"></canvas>
    <div class="b3-hud">
      <div class="b3-me"><div class="b3-hp"><i id="b3hp"></i><span id="b3hpt">100</span></div><div class="b3-k" id="b3k">0명 물리침</div></div>
      <div class="b3-teams" id="b3tm"></div>
      <canvas class="b3-map" width="120" height="120"></canvas>
    </div>
    <div class="b3-feed" id="b3feed"></div>
    <div class="b3-zone" id="b3zone"></div>
    <div class="b3-big" id="b3big"></div>
    <div class="b3-msg" id="b3msg"></div>
    <div class="b3-pad" id="b3pad"><div class="b3-knob" id="b3knob"></div></div>
    <button class="b3-fire" id="b3fire" aria-label="쏘기"><svg viewBox="0 0 24 24" width="46" height="46"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg></button>
    <button class="b3-dash" id="b3dash" aria-label="빠르게 피하기"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 7h9M2 12h11M4 17h9M14 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><i id="b3dcd"></i></button>
    <button class="b3-view" id="b3view">1인칭</button><div class="b3-gun" id="b3gun">권총</div><button class="b3-jump" id="b3jump" aria-label="점프"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 20V6M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="b3-jump" id="b3zoom" style="display:none;bottom:calc(env(safe-area-inset-bottom,0px) + 100px);background:rgba(225,29,72,.6);font-weight:900;font-size:15px;font-family:inherit">조준</button>
    <div class="b3-aim" id="b3aim" hidden></div><div id="b3scope" hidden style="position:absolute;inset:0;pointer-events:none;z-index:4;background:radial-gradient(circle at 50% 50%,transparent 0,transparent min(34vw,34vh),rgba(0,0,0,.92) calc(min(34vw,34vh) + 2px))"><div style="position:absolute;left:50%;top:50%;width:min(68vw,68vh);height:1.5px;background:#111;transform:translate(-50%,-50%)"></div><div style="position:absolute;left:50%;top:50%;height:min(68vw,68vh);width:1.5px;background:#111;transform:translate(-50%,-50%)"></div><div style="position:absolute;left:50%;top:50%;width:8px;height:8px;border-radius:50%;background:#e11d48;transform:translate(-50%,-50%)"></div></div><div class="b3-hurt" id="b3hurt"></div>
    <button class="b3-spec" id="b3spec" hidden></button>
    ${(opt.heal || []).includes(opt.me.id) ? '<button class="b3-heal" id="b3heal" aria-label="치료"><b>✚</b><small>치료</small><i id="b3hcd"></i></button>' : ''}
  </div>`;
  injectCss();
  const cv = el.querySelector('.b3-cv'), mapCv = el.querySelector('.b3-map');
  const dpr = window.devicePixelRatio || 1;
  let pr = Math.min(dpr, 1.5);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: dpr < 2, powerPreference: 'high-performance' }); }
  catch (e) { el.innerHTML = '<div class="b3-msg show" style="top:30%">이 기기는 3D 화면을 그리지 못해요.<br><small>크롬이나 사파리 최신 버전에서 열어 보세요.</small></div>'; injectCss(); throw new Error('WebGL 없음: ' + e.message); }
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const p = PAL[opt.theme] || PAL.neon;
  const W = buildWorld(scene, p);
  const cam = new THREE.PerspectiveCamera(55, 1, 0.5, 900);
  polish(renderer, scene);
  // 1인칭: 손에 든 총이 화면 아래에 보여요 (반동·총구 불꽃)
  const vm = new THREE.Group(); cam.add(vm); scene.add(cam); vm.visible = false; let rec = 0;
  const vmBox = (w, h, d, m, x, y, z, o) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); m.depthTest = false; b.renderOrder = o; vm.add(b); return b; };
  vmBox(0.24, 0.24, 0.75, new THREE.MeshLambertMaterial({ color: 0xf3c98f }), 0.42, -0.42, -0.9, 20);
  const vmB = vmBox(0.18, 0.22, 0.8, new THREE.MeshLambertMaterial({ color: 0x1a1d29 }), 0.36, -0.3, -1.15, 21);
  const vmT = vmBox(0.13, 0.13, 0.13, new THREE.MeshBasicMaterial({ color: teamColor(Math.max(0, myTeam)) }), 0.36, -0.3, -1.58, 22);
  const flash = vmBox(0.34, 0.34, 0.05, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95 }), 0.36, -0.3, -1.7, 23); flash.rotation.z = 0.78;
  const GL = { p: [1, 1, 0x1a1d29], m: [1.3, 1.15, 0x2f3542], s: [1.5, 1.05, 0x5b3a1e], r: [0.8, 1.9, 0x23402e] };
  let gun = 'p', G = GUNS.p, gunCd = 0, scoped = false, preFp = false, unscope = false;   // 저격총을 주우면 1인칭 스코프로   // 처음엔 모두 권총, 바닥의 총을 밟으면 바꿔 들어요
  const gunE = el.querySelector('#b3gun');
  function setGun(k) {
    gun = k; G = GUNS[k]; localStorage.setItem('cg_gun', k); if (k !== 'r') unscope = true;
    const [t, l, c] = GL[k]; vmB.scale.set(t, t, l); vmB.position.z = -0.75 - 0.4 * l; vmB.material.color.setHex(c);
    vmT.position.z = -0.75 - 0.8 * l - 0.03; flash.position.z = vmT.position.z - 0.12; flash.scale.setScalar(k === 's' ? 1.6 : k === 'm' ? 0.8 : 1);
    gunE.textContent = G.n;
  }
  setGun(gun);
  // 바닥 총: 섬 곳곳에 기관총·산탄총·저격총이 떠 있어요 (모두에게 같은 자리, 없어지지 않아요)
  const PICK = [], GCOL = { m: 0x38bdf8, s: 0xf97316, r: 0xa855f7 };
  for (let i = 0; i < 12; i++) {
    const k = ['m', 's', 'r'][i % 3], a = i * 2.39996 + 0.5, d = R * (0.22 + 0.6 * ((i * 0.618) % 1));
    let [x, z] = push(Math.cos(a) * d, Math.sin(a) * d, 2.2);
    const g = new THREE.Group(), [t, l, c] = GL[k];
    const gb = new THREE.Mesh(new THREE.BoxGeometry(0.35 * t, 0.4 * t, 1.6 * l), new THREE.MeshLambertMaterial({ color: c, emissive: GCOL[k], emissiveIntensity: 0.35 })); gb.position.y = 1.2; g.add(gb);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 24), new THREE.MeshBasicMaterial({ color: GCOL[k], transparent: true, opacity: 0.85, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; g.add(ring);
    const tag = nameTag(GUNS[k].n, '#' + new THREE.Color(GCOL[k]).getHexString()); tag.position.y = 2.6; g.add(tag);
    g.position.set(x, 0, z); scene.add(g); PICK.push({ k, x, z, g, gb });
  }
  // 나
  const sp = myTeam >= 0 ? spawn(myTeam, opt.nTeams, opt.slot) : { x: 0, z: 0, h: 0 };
  const P = { x: sp.x, z: sp.z, h: sp.h, a: sp.h, hp: myTeam >= 0 ? HP : 0, kills: 0, shots: 0, cd: 0, dash: 0, dashCd: 0, hurt: 0, zoneT: 0, deadBy: '', y: 0, vy: 0, jumpCd: 0 };
  const R0 = opt.resume;   // 폰을 닫았다 다시 들어오면 하던 그대로
  if (R0 && R0.x != null && myTeam >= 0) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; P.hp = R0.hp != null ? R0.hp : HP; P.kills = R0.k || 0; P.shots = R0.s || 0; }
  const hero = makeHero(Math.max(0, myTeam)); if (myTeam >= 0) scene.add(hero);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; if (myTeam >= 0) hero.add(ring);
  const aimL = new THREE.Mesh(new THREE.PlaneGeometry(0.18, RANGE * 0.5), new THREE.MeshBasicMaterial({ color: teamColor(Math.max(0, myTeam)), transparent: true, opacity: 0.35, depthWrite: false }));
  aimL.rotation.x = -Math.PI / 2; aimL.position.y = 0.08;
  const aimG = new THREE.Group(); aimG.add(aimL); aimL.position.z = RANGE * 0.25;
  const tgt = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.6, 24), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.85, depthWrite: false }));
  tgt.rotation.x = -Math.PI / 2; tgt.visible = false; if (myTeam >= 0) scene.add(tgt);

  // 다른 친구들
  const ghosts = new Map();   // id -> {g, bar, x,z,h, tx,tz,th, hp, team, shots, a}
  function ghost(id, n, team) {
    let o = ghosts.get(id);
    if (!o) {
      const g = makeHero(Math.max(0, team)); const tag = nameTag(n, teamColor(Math.max(0, team))); g.add(tag);
      const bar = hpBar(); g.add(bar);
      if ((opt.heal || []).includes(id)) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#16a34a'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(26, 12, 12, 40); x.fillRect(12, 26, 40, 12); const t = new THREE.CanvasTexture(c); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); sp.scale.set(1.3, 1.3, 1); sp.position.y = 4.7; g.add(sp); }
      if (team === myTeam) { const mark = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.2, 20), new THREE.MeshBasicMaterial({ color: teamColor(team), transparent: true, opacity: 0.8, depthWrite: false })); mark.rotation.x = -Math.PI / 2; mark.position.y = 0.06; g.add(mark); }
      scene.add(g);
      o = { g, bar, n, x: 0, z: 0, h: 0, tx: 0, tz: 0, th: 0, hp: HP, team, shots: -1, a: 0, fresh: true, seen: 0, walk: 0 };
      ghosts.set(id, o);
    }
    return o;
  }

  // 총알
  const bullets = [];
  const bGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const bMat = TEAMS.map((t) => new THREE.MeshBasicMaterial({ color: t[1] }));
  const trailGeo = new THREE.CylinderGeometry(0.08, 0.18, 2.2, 6); trailGeo.rotateX(Math.PI / 2); trailGeo.translate(0, 0, -1.1);
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  function shoot(x, z, a0, team, mine, g = GUNS.p) {
    for (let i = 0; i < g.k; i++) {
      const a = a0 + (g.k > 1 ? (i / (g.k - 1) - 0.5) * g.sp : (Math.random() - 0.5) * g.sp);
      const m = new THREE.Mesh(bGeo, bMat[Math.max(0, team)]); m.position.set(x + Math.sin(a) * 1.2, 1.3, z + Math.cos(a) * 1.2);
      const tr = new THREE.Mesh(trailGeo, trailMat); m.add(tr); m.rotation.y = a; if (g.dmg > 2) m.scale.set(1.4, 1.4, 2.2);
      scene.add(m);
      const v = SHOT_V * g.v;
      bullets.push({ m, x: m.position.x, z: m.position.z, sx: m.position.x, sz: m.position.z, a, mine, team, v, life: RANGE * g.rng / v });
    }
  }
  const puffs = [];
  const puffGeo = new THREE.SphereGeometry(0.5, 8, 6);
  function puff(x, y, z, col, n = 6) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }));
      m.position.set(x, y, z); scene.add(m);
      puffs.push({ m, vx: (Math.random() - 0.5) * 8, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.5) * 8, life: 0.5 });
    }
  }

  // 조작: 왼쪽 동그라미로 움직이고, 오른쪽 버튼으로 쏘기
  const pad = el.querySelector('#b3pad'), knob = el.querySelector('#b3knob');
  let mvX = 0, mvZ = 0, firing = false, kFire = false, tFire = false;
  const ins = [stick(pad, knob, (x, z) => { mvX = x; mvZ = z; })];
  const fireB = el.querySelector('#b3fire'), dashB = el.querySelector('#b3dash');
  ins.push(hold(fireB, (v) => { tFire = !!v; firing = tFire || kFire; }));
  el.querySelector('.b3-wrap').addEventListener('contextmenu', (e) => e.preventDefault());
  tap(dashB, () => doDash());
  const healB = el.querySelector('#b3heal'); let healCd = 0;
  let fp = localStorage.getItem('cg_fp') === '1', V = P.h;   // 1인칭: 조이스틱 위아래로 걷고 좌우로 고개를 돌려요
  let hitT = 0; const hurtE = el.querySelector('#b3hurt'), aimV = new THREE.Vector3(), aimE = el.querySelector('#b3aim'), viewB = el.querySelector('#b3view'), setFp = (v) => { fp = v; V = P.h; localStorage.setItem('cg_fp', v ? '1' : '0'); viewB.textContent = v ? '3인칭' : '1인칭'; cam.fov = v ? 75 : 55; cam.updateProjectionMatrix(); };
  tap(viewB, () => setFp(!fp)); setFp(fp);
  const specB = el.querySelector('#b3spec'); let specK = 0;   // 탈락하면 살아 있는 친구를 골라 봐요
  tap(specB, () => { const live = [null, ...[...ghosts].filter(([, o]) => o.hp > 0).map(([id]) => id)]; specK++; spectate = live[(live.indexOf(spectate) + 1) % live.length]; beep(600, 0.04); });   // 내 유령 → 친구들 차례로
  let lookId = null, lookX = 0;   // 1인칭: 빈 화면을 끌어 고개를 돌려요
  cv.addEventListener('pointerdown', (e) => { if (!fp || lookId != null) return; lookId = e.pointerId; lookX = e.clientX; });
  const lookMove = (e) => { if (e.pointerId !== lookId) return; V -= (e.clientX - lookX) * (scoped && gun === 'r' ? 0.0022 : 0.007); lookX = e.clientX; }; addEventListener('pointermove', lookMove);
  const lookUp = (e) => { if (e.pointerId === lookId) lookId = null; }; addEventListener('pointerup', lookUp); addEventListener('pointercancel', lookUp);
  if (healB) tap(healB, () => { if (phase !== 'fight' || P.hp <= 0 || healCd > 0 || over) return; healCd = 8; opt.ev && opt.ev({ heal: 1 }); puff(P.x, 1.2, P.z, 0x4ade80, 14); beep(880, 0.12, 'sine', 0.05); vibrate(20); });
  const kb = keyboard((c) => { if (c === 'Space') { kFire = true; firing = true; } if (c === 'ShiftLeft' || c === 'KeyE') doDash(); if (c === 'KeyJ' || c === 'KeyQ') doJump(); }, (c) => { if (c === 'Space') { kFire = false; firing = tFire; } });
  const keys = kb.keys; ins.push(kb);
  const jumpB = el.querySelector('#b3jump');
  function doJump() { if (phase !== 'fight' || P.hp <= 0 || P.y > 0.01 || P.jumpCd > 0) return; P.vy = 9.5; P.jumpCd = 0.9; beep(600, 0.06, 'triangle', 0.04); vibrate(10); }
  tap(jumpB, doJump);
  const zoomB = el.querySelector('#b3zoom');   // 저격총: 누르면 스코프, 다시 누르면 풀어요
  tap(zoomB, () => { if (gun !== 'r') return; scoped = !scoped; if (scoped) { preFp = fp; if (!fp) setFp(true); } else if (!preFp && fp) setFp(false); });
  function doDash() { if (phase !== 'fight' || P.hp <= 0 || P.dashCd > 0) return; P.dash = 0.22; P.dashCd = 3; beep(420, 0.1, 'sawtooth', 0.05); vibrate(20); }

  function resize() {
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  // 진행
  let phase = 'wait', goAt = 0, fightT0 = 0, lastCount = -1, over = false;
  const big = el.querySelector('#b3big'), msg = el.querySelector('#b3msg'), feed = el.querySelector('#b3feed'), zoneEl = el.querySelector('#b3zone');
  function bigText(s, cls = '') { big.className = 'b3-big ' + cls; big.textContent = s; void big.offsetWidth; big.classList.add('show'); }
  let late = 0;
  function countdown(ms = 3000, elapsed = 0) { phase = 'count'; goAt = performance.now() + ms; late = elapsed; }
  function feedLine(s, col) { const d = document.createElement('div'); d.innerHTML = s; if (col) d.style.borderLeftColor = col; feed.prepend(d); while (feed.children.length > 4) feed.lastChild.remove(); setTimeout(() => d.remove(), 6000); }
  if (myTeam < 0) message('이번 판은 구경해요.\n다음 판에 같이 해요!');
  if (opt.dead && myTeam >= 0) { P.hp = 0; P.hurt = -1; message('이번 판은 탈락했어요.\n우리 팀을 응원해요!'); }

  function enemiesNear() {
    let best = null, bd = RANGE * G.rng;
    for (const [id, o] of ghosts) {
      if (o.team === myTeam || o.hp <= 0 || o.team < 0) continue;
      const d = Math.hypot(o.x - P.x, o.z - P.z); if (d >= bd) continue;
      if (blocked(P.x, P.z, o.x, o.z) < 1) continue;
      if (fp) { let da = Math.atan2(o.x - P.x, o.z - P.z) - V; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; if (Math.abs(da) > 0.3) continue; }
      best = { id, o, d }; bd = d;
    }
    return best;
  }

  let last = performance.now(), raf = 0, fpsN = 0, fpsT = 0, fps = 60, sendT = 0, spectate = null, deadSend = 0;
  const camPos = new THREE.Vector3(P.x, 30, P.z + 22);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fpsN++; fpsT += dt;
    if (fpsT > 2) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; if (fps < 32 && pr > 1) { pr = 1; renderer.setPixelRatio(pr); resize(); } else if (fps < 24 && pr > 0.75) { pr = 0.75; renderer.setPixelRatio(pr); resize(); } }

    if (phase === 'count') {
      const left = goAt - now, n = Math.ceil(left / 1000);
      if (n !== lastCount && n > 0 && n <= 3) { lastCount = n; bigText(String(n)); beep(520, 0.12); vibrate(30); }
      if (left <= 0) { phase = 'fight'; fightT0 = now - late; bigText('시작!', 'go'); beep(880, 0.25); vibrate(80); }
    }
    const tSec = phase === 'fight' ? (now - fightT0) / 1000 : 0;
    const Z = zone(tSec, opt.dur, opt.seed);
    W.zm.scale.set(Z.r, 1, Z.r); W.zm.position.x = Z.x; W.zm.position.z = Z.z;
    W.zl.scale.set(Z.r, Z.r, 1); W.zl.position.x = Z.x; W.zl.position.z = Z.z;

    // 내 움직임
    const alive = P.hp > 0 && myTeam >= 0;
    let ix = mvX + ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0);
    let iz = mvZ + ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - ((keys.KeyW || keys.ArrowUp) ? 1 : 0);
    const im = Math.min(1, Math.hypot(ix, iz));
    let moving = false;
    if (alive && phase === 'fight') {
      if (fp) { P.h = V; if (im > 0.15) { const f = -iz, r = ix, a = V + Math.atan2(-r, f), v = P.dash > 0 ? 34 : SPEED * im; P.x += Math.sin(a) * v * dt; P.z += Math.cos(a) * v * dt; moving = true; } else if (P.dash > 0) { P.x += Math.sin(V) * 34 * dt; P.z += Math.cos(V) * 34 * dt; } }
      else if (im > 0.1) {
        const a = Math.atan2(ix, iz); P.h = a; moving = true;
        let v = SPEED * im; if (P.dash > 0) v = 34;
        P.x += Math.sin(a) * v * dt; P.z += Math.cos(a) * v * dt;
      } else if (P.dash > 0) { P.x += Math.sin(P.h) * 34 * dt; P.z += Math.cos(P.h) * 34 * dt; }
      [P.x, P.z] = push(P.x, P.z, PR);
      // 조준: 가까운 상대가 있으면 그쪽, 없으면 걷는 쪽
      const en = gun === 'r' ? null : enemiesNear();   // 저격총은 조준 도움 없이 스코프로 직접 맞혀요
      let aimA = P.h; if (en) { const ta = Math.atan2(en.o.x - P.x, en.o.z - P.z); if (fp) { let df = ta - aimA; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; aimA += df * 0.55; } else aimA = ta; }
      P.a = aimA; P.en = en;
      aimL.material.opacity = en ? 0.6 : 0.25;
      P.cd -= dt; gunCd -= dt;
      if (firing && P.cd <= 0) {
        P.cd = FIRE_GAP * G.gap; P.shots++;
        shoot(P.x, P.z, P.a, myTeam, true, G); beep(G.f, G.dmg > 2 ? 0.12 : 0.05, G.k > 1 ? 'sawtooth' : 'square', G.dmg > 2 ? 0.06 : 0.035); rec = G.dmg > 2 || G.k > 1 ? 1.8 : 1;
        if (!moving) P.h = P.a;
      }
      // 안전 구역 밖
      const outside = Math.hypot(P.x - Z.x, P.z - Z.z) > Z.r;
      zoneEl.classList.toggle('show', outside);
      if (outside) { P.zoneT += dt; if (P.zoneT >= 0.5) { P.zoneT = 0; hurt(zoneDps(Z.k) * 0.5, '', '구역 밖'); } }
    } else {
      zoneEl.classList.remove('show');
      if (P.hp <= 0 && myTeam >= 0 && phase === 'fight' && !over && !spectate && im > 0.1) {   // 탈락하면 유령이 되어 자유롭게 떠다니며 구경해요
        const a = Math.atan2(ix, iz), v = SPEED * 1.2 * im; P.h = a; P.x += Math.sin(a) * v * dt; P.z += Math.cos(a) * v * dt;
        const d = Math.hypot(P.x, P.z); if (d > R - 2) { P.x *= (R - 2) / d; P.z *= (R - 2) / d; }
      }
    }
    P.dash -= dt; P.dashCd -= dt; P.hurt -= dt; healCd -= dt; P.jumpCd -= dt;
    if (P.y > 0 || P.vy > 0) { P.y += P.vy * dt; P.vy -= 26 * dt; if (P.y <= 0) { P.y = 0; P.vy = 0; } }
    for (const q of PICK) { q.gb.rotation.y += dt * 1.6; q.gb.position.y = 1.2 + Math.sin(now / 300 + q.x) * 0.2;
      if (alive && phase === 'fight' && gunCd <= 0 && q.k !== gun && Math.hypot(q.x - P.x, q.z - P.z) < 2) { gunCd = 1.5; P.cd = Math.max(P.cd, 0.4); setGun(q.k); bigText(G.n + '!', 'go'); beep(900, 0.08, 'triangle', 0.05); vibrate(25); puff(q.x, 1.2, q.z, GCOL[q.k], 10); } }
    hero.position.set(P.x, P.y, P.z);
    let dh = (firing ? P.a : P.h) - hero.rotation.y; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    hero.rotation.y += dh * Math.min(1, dt * 14);
    walkAnim(hero, moving ? now / 90 : 0, moving);
    aimG.position.set(P.x, 0, P.z); aimG.rotation.y = P.a; aimG.visible = false;
    tgt.visible = !!(alive && phase === 'fight' && P.en); if (tgt.visible) tgt.position.set(P.en.o.x, 0.07, P.en.o.z);
    ghostify(hero, P.hp <= 0 && myTeam >= 0);
    if (P.hp <= 0 && myTeam >= 0) { hero.userData.body.position.y = 1 + Math.sin(now / 400) * 0.3; }

    // 다른 친구들
    const others = opt.others ? opt.others() : {};
    const teamAlive = new Array(opt.nTeams).fill(0); if (alive) teamAlive[myTeam]++;
    for (const id in others) {
      if (id === opt.me.id || id === '_b') continue;
      const [n, , d] = others[id]; if (!d || d.x == null) continue;
      const team = opt.teams[id] != null ? opt.teams[id] : -1;
      if (team < 0) continue;
      const o = ghost(id, n, team);
      aim(o, d.x, d.z, now); o.th = d.h || 0; o.seen = now; o.ty = d.y || 0;
      if (o.fresh) { o.x = d.x; o.z = d.z; o.h = o.th; o.fresh = false; o.shots = d.s || 0; }
      if (d.hp != null && d.hp !== o.hp) {
        if (d.hp < o.hp && d.hp > 0) puff(o.x, 1.6, o.z, 0xffffff, 3);
        if (d.hp <= 0 && o.hp > 0) { puff(o.x, 1.2, o.z, teamColor(team), 12); feedLine(`<b style="color:${teamColor(team)}">${esc(n)}</b> 탈락`, teamColor(team)); }
        o.hp = d.hp; setHp(o.bar, o.hp);
      }
      if ((d.s || 0) > o.shots && o.hp > 0) { const k = Math.min(3, d.s - o.shots); for (let j = 0; j < k; j++) shoot(o.x, o.z, d.a != null ? d.a : o.h, team, false, GUNS[d.w] || GUNS.p); }
      o.shots = d.s || 0;
      if (o.hp > 0 && team < opt.nTeams) teamAlive[team]++;
    }
    for (const [id, o] of ghosts) {
      if (now - o.seen > 6000) { scene.remove(o.g); ghosts.delete(id); continue; }
      const sp = follow(o, dt), k = Math.min(1, dt * 10);
      let d = o.th - o.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; o.h += d * k;
      o.yy = (o.yy || 0) + ((o.ty || 0) - (o.yy || 0)) * Math.min(1, dt * 12); o.g.position.set(o.x, o.yy, o.z); o.g.rotation.y = o.h;
      const mv = sp > 1.5 && o.hp > 0; o.walk = mv ? now / 90 : 0; walkAnim(o.g, o.walk, mv);
      const b = o.g.userData.body;
      ghostify(o.g, o.hp <= 0); o.bar.visible = o.hp > 0;
      if (o.hp <= 0) b.position.y = 1 + Math.sin(now / 400 + o.x) * 0.3;
    }

    // 총알 움직이기
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i], ox = b.x, oz = b.z;
      b.x += Math.sin(b.a) * b.v * dt; b.z += Math.cos(b.a) * b.v * dt; b.life -= dt;
      let gone = b.life <= 0;
      const bt = blocked(ox, oz, b.x, b.z);
      if (bt <= 1) { gone = true; const hx = ox + (b.x - ox) * bt, hz = oz + (b.z - oz) * bt; puff(hx, 1.3, hz, 0xcccccc, 3); }
      else if (b.mine) {
        for (const [id, o] of ghosts) {
          if (o.team === myTeam || o.hp <= 0 || (o.yy || 0) > 1.1) continue;   // 점프로 높이 뜨면 총알이 지나가요
          if (segDist(ox, oz, b.x, b.z, o.x, o.z) < 1.15) { gone = true; puff(o.x, 1.6, o.z, teamColor(myTeam), 5); opt.ev && opt.ev({ hit: id, w: gun }); beep(1300, 0.05, 'triangle', 0.05); vibrate(15); aimE.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => aimE.classList.remove('hit'), 200); break; }
        }
      } else if (alive && b.team !== myTeam && P.y < 1.1 && segDist(ox, oz, b.x, b.z, P.x, P.z) < 1.15) { gone = true; puff(P.x, 1.6, P.z, 0xffffff, 3); }
      if (gone) { scene.remove(b.m); bullets.splice(i, 1); continue; }
      b.m.position.set(b.x, 1.3, b.z);
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const q = puffs[i]; q.life -= dt; q.vy -= 18 * dt;
      q.m.position.x += q.vx * dt; q.m.position.y = Math.max(0.2, q.m.position.y + q.vy * dt); q.m.position.z += q.vz * dt;
      q.m.material.opacity = Math.max(0, q.life * 1.8); q.m.scale.setScalar(0.4 + q.life);
      if (q.life <= 0) { scene.remove(q.m); q.m.material.dispose(); puffs.splice(i, 1); }
    }

    // 카메라: 위에서 비스듬히 (죽으면 우리 팀 친구를 따라가요)
    let fx = P.x, fz = P.z;
    if (P.hp <= 0) {
      if (spectate && (!ghosts.has(spectate) || ghosts.get(spectate).hp <= 0)) spectate = null;
      if (!spectate && myTeam < 0) for (const [id, o] of ghosts) if (o.hp > 0) { spectate = id; break; }
      if (spectate) { const o = ghosts.get(spectate); fx = o.x; fz = o.z; }
    }
    const watching = P.hp <= 0 && phase === 'fight' && !over; specB.hidden = !watching; viewB.hidden = watching; aimE.hidden = watching || P.hp <= 0 || phase !== 'fight';
    if (!aimE.hidden) {   // 3인칭: 총알이 날아갈 곳(앞쪽 또는 노리는 친구)에 조준점을 띄워요
      if (fp) { aimE.style.left = '50%'; aimE.style.top = '50%'; aimE.classList.remove('sm'); }
      else { const D = P.en ? Math.min(RANGE * G.rng, Math.hypot(P.en.o.x - P.x, P.en.o.z - P.z)) : 14; aimV.set(P.x + Math.sin(P.a) * D, 1.3, P.z + Math.cos(P.a) * D).project(cam); aimE.style.left = ((aimV.x + 1) / 2) * 100 + '%'; aimE.style.top = ((1 - aimV.y) / 2) * 100 + '%'; aimE.classList.add('sm'); }
    }
    if (watching) { const o = spectate && ghosts.get(spectate), t = o ? `관전: ${o.n} ▶` : '내 유령 ▶ 친구 보기'; if (specB.textContent !== t) specB.textContent = t; }
    if (unscope) { unscope = false; if (scoped) { scoped = false; if (!preFp && fp) setFp(false); } }
    zoomB.style.display = gun === 'r' && P.hp > 0 && myTeam >= 0 ? 'flex' : 'none'; zoomB.textContent = scoped ? '풀기' : '조준';
    const first = fp && P.hp > 0 && myTeam >= 0, scope = first && gun === 'r' && scoped, fv = scope ? 20 : fp ? 75 : 55;
    if (cam.fov !== fv) { cam.fov = fv; cam.updateProjectionMatrix(); }
    { const se = el.querySelector('#b3scope'); if (se.hidden === scope) se.hidden = !scope; }
    hero.visible = !first; vm.visible = first && !scope;
    if (first) { const bob = moving ? Math.sin(now / 110) : 0; vm.position.set(bob * 0.03, Math.abs(bob) * 0.03 - rec * 0.02, rec * 0.14); vm.rotation.x = rec * 0.18; flash.visible = rec > 0.6; }
    rec = Math.max(0, rec - dt * 7); hurtE.style.opacity = P.hurt > 0 ? Math.min(1, P.hurt * 4) : 0;
    if (first) {
      cam.position.set(P.x, 1.7 + P.y, P.z); camPos.set(P.x, 27, P.z + 19);
      if (P.hurt > 0) cam.position.x += (Math.random() - 0.5) * 0.15;
      cam.lookAt(P.x + Math.sin(V) * 10, 1.5, P.z + Math.cos(V) * 10);
    } else {
    const want = new THREE.Vector3(fx, 27, fz + 19);
    camPos.lerp(want, Math.min(1, dt * 6)); cam.position.copy(camPos);
    if (P.hurt > 0) cam.position.x += (Math.random() - 0.5) * 0.5;
    cam.lookAt(camPos.x, 0, camPos.z - 19 + 1.5);
    }
    renderer.render(scene, cam);

    hud(now, teamAlive, Z);

    // 보내기 (살아 있으면 1초 10번, 탈락하면 1초 1번)
    sendT += dt;
    const gap = alive ? 0.1 : 0.25;   // 유령도 움직이는 게 보이게
    if (sendT > gap && phase !== 'wait' && myTeam >= 0) {
      sendT = 0;
      opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), a: +P.a.toFixed(2), s: P.shots, w: gun, y: +P.y.toFixed(1), hp: Math.max(0, Math.round(P.hp)), k: P.kills, q: fps });
    }
  }

  function walkAnim(g, t, mv) {
    const [l1, l2] = g.userData.legs;
    const s = mv ? Math.sin(t) * 0.5 : 0;
    l1.rotation.x = s; l2.rotation.x = -s; swing(g, s);
    g.userData.body.position.y = mv ? Math.abs(Math.sin(t)) * 0.12 : 0;
  }

  function hurt(dmg, by, byName) {
    if (P.hp <= 0 || myTeam < 0 || over) return;
    P.hp -= dmg; P.hurt = 0.25;
    el.querySelector('.b3-wrap').classList.remove('hit'); void el.offsetWidth; el.querySelector('.b3-wrap').classList.add('hit');
    vibrate(by ? 40 : 15); beep(180, 0.08, 'sawtooth', 0.05);
    if (P.hp <= 0) {
      P.hp = 0; puff(P.x, 1.2, P.z, teamColor(myTeam), 14);
      bigText('탈락', 'out'); beep(120, 0.5, 'sawtooth', 0.07); vibrate([80, 50, 200]);
      message(byName ? `${byName}에게 졌어요.\n우리 팀을 응원해요!` : '우리 팀을 응원해요!');
      setTimeout(() => !over && message(''), 3500);
      opt.ev && opt.ev({ dead: 1, by: by || '' });
      opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), a: +P.a.toFixed(2), s: P.shots, hp: 0, k: P.kills, q: fps });
    }
  }

  const hpEl = el.querySelector('#b3hp'), hpT = el.querySelector('#b3hpt'), kEl = el.querySelector('#b3k'), tmEl = el.querySelector('#b3tm'), dcd = el.querySelector('#b3dcd');
  const mg = mapCv.getContext('2d'), msc = 52 / (R + 6);
  const mx = (x) => 60 + x * msc, mz = (z) => 60 + z * msc;
  let hudT = 0;
  function hud(now, teamAlive, Z) {
    if (now - hudT < 120) return; hudT = now;
    const f = Math.max(0, P.hp) / HP;
    hpEl.style.width = (f * 100) + '%'; hpEl.style.background = f > 0.5 ? '#4ade80' : f > 0.25 ? '#facc15' : '#ef4444';
    hpT.textContent = myTeam >= 0 ? Math.max(0, Math.round(P.hp)) : '구경';
    kEl.textContent = P.kills + '명 물리침';
    tmEl.innerHTML = teamAlive.map((n, t) => `<span class="${t === myTeam ? 'mine' : ''} ${n ? '' : 'gone'}" style="--c:${teamColor(t)}"><i></i>${TEAMS[t][0]} ${n}</span>`).join('');
    dcd.style.height = Math.max(0, P.dashCd / 3) * 100 + '%'; if (healB) healB.querySelector('i').style.height = Math.max(0, healCd / 8) * 100 + '%';
    mg.clearRect(0, 0, 120, 120);
    mg.fillStyle = 'rgba(0,0,0,.35)'; mg.beginPath(); mg.arc(60, 60, R * msc, 0, 7); mg.fill();
    mg.strokeStyle = '#' + new THREE.Color(p.zone).getHexString(); mg.lineWidth = 2; mg.beginPath(); mg.arc(mx(Z.x), mz(Z.z), Z.r * msc, 0, 7); mg.stroke();
    for (const [, o] of ghosts) { if (o.hp <= 0) continue; if (o.team !== myTeam && Math.hypot(o.x - P.x, o.z - P.z) > RANGE * 1.3) continue; mg.fillStyle = teamColor(o.team); mg.beginPath(); mg.arc(mx(o.x), mz(o.z), 3, 0, 7); mg.fill(); }
    if (myTeam >= 0 && P.hp > 0) { mg.fillStyle = '#fff'; mg.beginPath(); mg.arc(mx(P.x), mz(P.z), 4.5, 0, 7); mg.fill(); mg.fillStyle = teamColor(myTeam); mg.beginPath(); mg.arc(mx(P.x), mz(P.z), 3, 0, 7); mg.fill(); }
  }

  function message(s) { msg.textContent = s || ''; msg.classList.toggle('show', !!s); }

  raf = requestAnimationFrame(frame);

  return {
    countdown,
    message,
    get fps() { return fps; },
    // 칠판이 보낸 것: 맞음, 물리침, 끝
    onTo(d) {
      if (d.hit) hurt(d.dmg || DMG, d.by, d.bn);
      if (d.heal && P.hp > 0 && myTeam >= 0 && !over) { const was = P.hp; P.hp = Math.min(HP, P.hp + d.heal); puff(P.x, 1.2, P.z, 0x4ade80, 12); bigText('+' + Math.round(P.hp - was), 'go'); beep(1000, 0.15, 'sine', 0.05); vibrate(20); feedLine(`<b>${esc(d.bn || '')}</b>이(가) 치료해 줬어요`, '#4ade80'); }
      if (d.hd != null) feedLine(d.hd ? `우리 팀 ${d.hd}명을 치료했어요` : '가까이 있는 우리 팀이 없어요', '#4ade80');
      if (d.kill) { P.kills++; bigText('물리침!', 'ko'); beep(1500, 0.18, 'triangle', 0.07); vibrate([30, 30, 60]); feedLine(`<b>${esc(d.kill)}</b> 물리침`, teamColor(myTeam)); }
    },
    end(res) {
      over = true; firing = false;
      const win = res && res.win;
      if (win == null || win < 0) message('경기 끝!');
      else if (win === myTeam) { message(teamName(win) + ' 승리!\n우리 팀이 이겼어요'); bigText('승리!', 'go'); beep(1200, 0.4, 'triangle', 0.08); vibrate([60, 40, 120]); }
      else message(teamName(win) + ' 승리!\n다음 판엔 우리 팀이!');
    },
    destroy() {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize); removeEventListener('pointermove', lookMove); removeEventListener('pointerup', lookUp); removeEventListener('pointercancel', lookUp); ins.forEach((x) => x.destroy());
      renderer.dispose(); scene.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map && m.map.dispose(); m.dispose(); }); } });
      el.innerHTML = '';
    },
  };
}

export function segDist(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2));
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

export function injectCss() {
  if (document.getElementById('b3css')) return;
  const s = document.createElement('style'); s.id = 'b3css';
  s.textContent = `
.b3-wrap{position:fixed;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#000}
.b3-wrap.hit::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px rgba(239,68,68,.75);animation:b3hit .35s ease-out forwards}
@keyframes b3hit{to{opacity:0}}
.b3-cv{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:0}
.b3-wrap{height:100vh;height:100dvh;bottom:auto}.b3-wrap>:not(canvas){z-index:2}.b3-pad,.b3-fire,.k3-pass{transform:translateZ(0)}
.b3-hud{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 56px);display:flex;align-items:flex-start;gap:8px;padding:0 12px;pointer-events:none;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6)}
.b3-me{background:rgba(0,0,0,.42);border-radius:14px;padding:8px 10px;min-width:120px}
.b3-hp{position:relative;height:18px;border-radius:9px;background:rgba(255,255,255,.18);overflow:hidden}
.b3-hp i{position:absolute;left:0;top:0;bottom:0;width:100%;background:#4ade80;border-radius:9px;transition:width .15s}
.b3-hp span{position:relative;display:block;text-align:center;font-size:13px;font-weight:800;line-height:18px}
.b3-k{font-size:12px;margin-top:5px;opacity:.9}
.b3-teams{display:flex;flex-direction:column;gap:4px}
.b3-teams span{display:flex;align-items:center;gap:5px;background:rgba(0,0,0,.42);border-radius:10px;padding:3px 9px;font-size:13px;font-weight:800}
.b3-teams span i{width:10px;height:10px;border-radius:50%;background:var(--c)}
.b3-teams span.mine{box-shadow:0 0 0 2px var(--c)}
.b3-teams span.gone{opacity:.4;text-decoration:line-through}
.b3-map{margin-left:auto;width:96px;height:96px;border-radius:50%}
.b3-feed{position:absolute;right:12px;top:calc(env(safe-area-inset-top,0px) + 160px);display:flex;flex-direction:column;gap:4px;align-items:flex-end;pointer-events:none}
.b3-feed div{background:rgba(0,0,0,.5);color:#fff;font-size:13px;padding:4px 10px;border-radius:8px;border-left:4px solid #fff;animation:pop .3s}
.b3-zone{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 150px);transform:translateX(-50%);background:rgba(220,38,38,.8);color:#fff;font-weight:800;font-size:15px;padding:6px 14px;border-radius:999px;display:none;pointer-events:none}
.b3-zone::after{content:"안전 구역 밖이에요! 빛나는 원 안으로"}
.b3-zone.show{display:block;animation:b3blink 1s infinite}
@keyframes b3blink{50%{opacity:.6}}
.b3-pad{position:absolute;left:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);width:min(40vw,170px);height:min(40vw,170px);border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(15,20,40,.3);touch-action:none}
.b3-knob{position:absolute;left:50%;top:50%;width:42%;height:42%;margin:-21% 0 0 -21%;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 2px 10px rgba(0,0,0,.35);pointer-events:none}
.b3-fire{position:absolute;right:18px;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:min(30vw,128px);height:min(30vw,128px);border-radius:50%;border:2px solid rgba(255,255,255,.5);background:rgba(239,68,68,.55);color:#fff;display:flex;align-items:center;justify-content:center;touch-action:none}
.b3-fire.on{background:rgba(239,68,68,.85);transform:scale(.95)}
.b3-dash{position:absolute;right:calc(min(30vw,128px) + 26px);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.45);background:rgba(34,211,238,.45);color:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none}
.b3-heal{position:absolute;right:calc(min(30vw,128px) + 26px);bottom:calc(env(safe-area-inset-bottom,0px) + 98px);width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.5);background:rgba(22,163,74,.7);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;touch-action:none;transform:translateZ(0);line-height:1}.b3-heal b{font-size:26px}.b3-heal small{font-size:11px;font-weight:800}.b3-heal i{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.55)}
.b3-spec{position:absolute;left:50%;transform:translateX(-50%) translateZ(0);bottom:calc(env(safe-area-inset-bottom,0px) + 200px);border:2px solid rgba(255,255,255,.6);background:rgba(15,20,40,.7);color:#fff;border-radius:999px;padding:10px 18px;font-size:17px;font-weight:900;font-family:inherit;touch-action:none;max-width:80vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.b3-spec[hidden],.b3-view[hidden]{display:none}
.b3-aim{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:2.5px solid rgba(255,255,255,.9);border-radius:50%;box-shadow:0 0 0 1.5px rgba(0,0,0,.45);pointer-events:none;z-index:3}.b3-aim::before,.b3-aim::after{content:'';position:absolute;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.45)}.b3-aim::before{left:50%;top:-9px;bottom:-9px;width:2.5px;margin-left:-1.25px}.b3-aim::after{top:50%;left:-9px;right:-9px;height:2.5px;margin-top:-1.25px}.b3-aim.sm{transform:scale(.7)}.b3-aim.hit{border-color:#ff4d4d;transform:scale(1.35) rotate(45deg)}.b3-aim.hit::before,.b3-aim.hit::after{background:#ff4d4d}.b3-hurt{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;box-shadow:inset 0 0 90px 30px rgba(239,68,68,.75);transition:opacity .1s}.b3-aim[hidden]{display:none}
.b3-gun{position:absolute;right:12px;top:calc(env(safe-area-inset-top,0px) + 206px);background:rgba(250,204,21,.9);color:#111;border-radius:12px;padding:6px 12px;font-size:14px;font-weight:900;pointer-events:none;z-index:3}.b3-jump{position:absolute;right:calc(min(30vw,128px) + 98px);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.45);background:rgba(250,204,21,.5);color:#fff;display:flex;align-items:center;justify-content:center;touch-action:none;transform:translateZ(0)}
.b3-view{position:absolute;right:12px;top:calc(env(safe-area-inset-top,0px) + 160px);border:2px solid rgba(255,255,255,.5);background:rgba(15,20,40,.55);color:#fff;border-radius:999px;padding:8px 14px;font-size:15px;font-weight:900;font-family:inherit;touch-action:none;transform:translateZ(0)}
.b3-dash i{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.55)}
.b3-big{position:absolute;left:0;right:0;top:32%;text-align:center;font-size:92px;font-weight:900;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35),0 0 30px rgba(124,92,255,.8);pointer-events:none;opacity:0}
.b3-big.show{animation:b3pop 1.1s ease-out forwards}
.b3-big.go{color:#ffe14d}.b3-big.ko{color:#ffe14d;font-size:60px}.b3-big.out{color:#f87171}
@keyframes b3pop{0%{transform:scale(.3);opacity:0}25%{transform:scale(1.15);opacity:1}70%{opacity:1}100%{transform:scale(1);opacity:0}}
.b3-msg{position:absolute;left:16px;right:16px;top:44%;text-align:center;color:#fff;font-size:21px;font-weight:800;background:rgba(0,0,0,.5);border-radius:18px;padding:16px;display:none;white-space:pre-line;pointer-events:none}
.b3-msg.show{display:block}
`;
  document.head.appendChild(s);
}
