// 우리 반 3D 레이싱 — 폰에서 내 차를 몰아요 (Three.js)
import * as THREE from '../vendor/three.module.min.js';
import { track, nearest, HALF, WALL, N, PADS, setCourse } from './track.js?v=4';
import { carColor, beep, vibrate, fmtTime, engine, whoosh } from '../common.js?v=2';
import { hold, tap, keyboard, aim, follow } from './input.js?v=1';
import { polish } from './br3d.js?v=14';
const BOXES = [90, 350, 600], BACKV = -14;
const THEME = [   // 숲속 마을 · 바닷가 · 눈 덮인 산
  { deco: 'village', ground: 0x5cbf4a, leaf: 0x3fae4a, trunk: 0x7a4f2c },
  { deco: 'beach', ground: 0xf0d9a0, leaf: 0x34c25a, trunk: 0x9a6a3a, fog: 0xd9f0ff },
  { deco: 'snow', ground: 0xf4f8ff, leaf: 0x2f7a4a, trunk: 0x5a3a22, fog: 0xeef4fb, bot: 0xeef4fb, top: 0x9cc8f5, road: '#4a4f57' },
  { deco: 'desert', noTree: 1, ground: 0xe9bf85, top: 0xf59e5b, bot: 0xffe4b8, fog: 0xffdcae, road: '#6b4f3a', curbA: 0xc2410c, curbB: 0xfef3c7, wall: 0xd9a066, leaf: 0x3f9b4a, trunk: 0x7a5236, hemi: [0xfff1d6, 0xc08850, 0.95], sun: 1.6 },
  { deco: 'city', noTree: 1, ground: 0x262b3d, top: 0x070b24, bot: 0x2a2f6e, fog: 0x1c2042, road: '#2b2f3a', line: '#fde047', edge: '#e5e7eb', curbA: 0xf43f5e, curbB: 0x22d3ee, wall: 0x56607a, hemi: [0x9aa8ff, 0x22223a, 0.75], sun: 0.55 },
  { deco: 'space', noTree: 1, ground: 0x171236, top: 0x03010c, bot: 0x241a55, fog: 0x15102f, road: '#3a2e6e', line: '#a5f3fc', edge: '#e9d5ff', curbA: 0x8b5cf6, curbB: 0x22d3ee, wall: 0x7c3aed, hemi: [0xc4b5fd, 0x1e1b4b, 0.85], sun: 0.9 },
];

const MAXV = 40, OFFV = 17, BOOSTV = 52, ACC = 26, TURN = 2.1, PTURN = 1.6;

// 테마별 풍경 색
const PAL = {
  neon:    { top: 0x05030f, bot: 0x241046, fog: 0x1a0d33, ground: 0x0b0a1a, grid: 0x7c5cff, road: '#15162b', line: '#22d3ee', edge: '#ff3df2', curbA: 0xff3df2, curbB: 0x22d3ee, wall: 0x7c5cff, leaf: 0x1fd1a5, trunk: 0x3b2a5a, hemi: [0x8a7cff, 0x1a1030, 0.9], sun: 0.55, sunPos: null },
  glass:   { top: 0x0f1d3d, bot: 0x6aa6d8, fog: 0x4f7fb0, ground: 0x2c5d74, grid: null, road: '#2b3445', line: '#e6f6ff', edge: '#7dd3fc', curbA: 0xf1f5f9, curbB: 0x7dd3fc, wall: 0xc4b5fd, leaf: 0x48b89c, trunk: 0x5b4a3a, hemi: [0xdbeafe, 0x335577, 1.1], sun: 0.9, sunPos: null },
  minimal: { top: 0x8ec5ff, bot: 0xe9f4ff, fog: 0xdcecfb, ground: 0x7cc46f, grid: null, road: '#4a4f57', line: '#ffffff', edge: '#ffffff', curbA: 0xe11d48, curbB: 0xffffff, wall: 0xe2e8f0, leaf: 0x2f9e5b, trunk: 0x7a5236, hemi: [0xffffff, 0x88aa77, 0.9], sun: 1.5, sunPos: null },
  pastel:  { top: 0xffc4de, bot: 0xfff3e8, fog: 0xffe4ef, ground: 0xb9e8c8, grid: null, road: '#8c8296', line: '#fffaf0', edge: '#ffd6e8', curbA: 0xff9ec7, curbB: 0x9ad7ff, wall: 0xfde2ff, leaf: 0x8fd6a8, trunk: 0xb48a74, hemi: [0xfff0f6, 0xb9e8c8, 1.15], sun: 0.8, sunPos: null },
  retro:   { top: 0x1b0638, bot: 0xff6b35, fog: 0x7a1f4f, ground: 0x200a2e, grid: 0xff3d9a, road: '#1d1a24', line: '#ffd23f', edge: '#ff6b35', curbA: 0xffd23f, curbB: 0xff3d9a, wall: 0xff6b35, leaf: 0xff3d9a, trunk: 0x2a1640, hemi: [0xffb38a, 0x2a0b3a, 0.95], sun: 0.6, sunPos: true },
};

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function roadTex(p) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = p.road; g.fillRect(0, 0, 128, 256);
  // 거친 바닥 느낌
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2); }
  g.fillStyle = p.edge; g.fillRect(4, 0, 5, 256); g.fillRect(119, 0, 5, 256);
  g.fillStyle = p.line; if (p.lanes) { g.fillRect(41, 0, 4, 110); g.fillRect(83, 0, 4, 110); } else g.fillRect(61, 0, 6, 128);   // 일반 도로: 차선 3개, 점선
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function padTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffb300'; g.fillRect(0, 0, 64, 128);
  g.fillStyle = '#ff5a1f';
  for (let k = 0; k < 3; k++) { const y = 100 - k * 40; g.beginPath(); g.moveTo(8, y); g.lineTo(32, y - 26); g.lineTo(56, y); g.lineTo(56, y + 12); g.lineTo(32, y - 14); g.lineTo(8, y + 12); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function checkerTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 34px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(250, g.measureText(text).width + 30);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(128 - w / 2, 8, w, 48, 24); g.fill();
  g.fillStyle = color; g.fillRect(128 - w / 2 + 14, 26, 10, 12);
  g.fillStyle = '#fff'; g.fillText(text, 128 + 6, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(5, 1.25, 1); s.position.y = 3.2; s.renderOrder = 10;
  return s;
}

function makeCar(c) {
  const outer = new THREE.Group();
  const g = new THREE.Group(); g.rotation.y = Math.PI; outer.add(g);   // 앞이 +Z를 보게
  const col = new THREE.Color(carColor(c));
  const body = new THREE.MeshLambertMaterial({ color: col });
  const dark = new THREE.MeshLambertMaterial({ color: 0x15171f });
  const glass = new THREE.MeshLambertMaterial({ color: 0x1b2a44, emissive: 0x0a1426 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 4.2), body); b1.position.y = 0.6; g.add(b1);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.0), body); nose.position.set(0, 0.55, -2.4); g.add(nose);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.9), glass); cab.position.set(0, 1.15, 0.3); g.add(cab);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.55), dark); wing.position.set(0, 1.25, 1.95); g.add(wing);
  const wl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.4), dark); wl.position.set(-0.8, 1.0, 1.95); g.add(wl);
  const wr = wl.clone(); wr.position.x = 0.8; g.add(wr);
  const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.4, 10); wg.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const [x, z] of [[-1.15, -1.35], [1.15, -1.35], [-1.15, 1.35], [1.15, 1.35]]) { const w = new THREE.Mesh(wg, dark); w.position.set(x, 0.42, z); g.add(w); wheels.push(w); }
  const lightM = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  for (const x of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.05), lightM); l.position.set(x, 0.62, -2.92); g.add(l); }
  const tailM = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
  for (const x of [-0.75, 0.75]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.05), tailM); l.position.set(x, 0.65, 2.12); g.add(l); }
  // 그림자 대신 바닥 동그라미
  const sh = new THREE.Mesh(new THREE.CircleGeometry(2.4, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.scale.set(0.6, 1.1, 1); sh.position.y = 0.04; g.add(sh);
  outer.userData.wheels = wheels;
  return outer;
}

// 아이템 효과: 차에 붙는 불꽃(부스터)·방패·번개(맞음)·먹물(맞음). e: 1 부스터, 2 방패, 4 번개, 8 먹물
let FXM = null;
function fxMats() {
  if (FXM) return FXM;
  const add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
  const bs = new THREE.Shape(); [[0.35, 1.7], [-0.55, 0.05], [0.05, 0.05], [-0.4, -1.7], [0.65, 0.35], [0.05, 0.35], [0.55, 1.7]].forEach(([x, y], i) => (i ? bs.lineTo(x, y) : bs.moveTo(x, y)));
  const cone = new THREE.ConeGeometry(0.42, 1, 10); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, -0.5);
  FXM = { add, cone, fo: add(0xff5a00, 0.9), fi: add(0xfff1a0, 0.95), sh: add(0x38e8ff, 0.2), shw: new THREE.MeshBasicMaterial({ color: 0x9ffcff, wireframe: true, transparent: true, opacity: 0.55, depthWrite: false }), sph: new THREE.IcosahedronGeometry(2.9, 1),
    bolt: new THREE.ShapeGeometry(bs), bm: new THREE.MeshBasicMaterial({ color: 0xffe14d, side: THREE.DoubleSide, transparent: true, depthWrite: false }), spark: new THREE.OctahedronGeometry(0.25),
    ink: new THREE.MeshLambertMaterial({ color: 0x15121f, transparent: true, opacity: 0.9 }), blob: new THREE.SphereGeometry(0.6, 10, 8), ring: new THREE.RingGeometry(0.85, 1, 40) };
  return FXM;
}
function carFx(car) {
  const M = fxMats(), f = {};
  f.fl = new THREE.Group(); f.fl.position.set(0, 0.62, -2.25);
  for (const x of [-0.55, 0.55]) { const o = new THREE.Mesh(M.cone, M.fo), i = new THREE.Mesh(M.cone, M.fi); o.position.x = i.position.x = x; i.scale.set(0.5, 0.5, 0.7); f.fl.add(o, i); }
  f.sh = new THREE.Group(); f.sh.position.y = 0.9; f.sh.scale.set(1, 0.72, 1.25);
  f.shw = new THREE.Mesh(M.sph, M.shw); f.sh.add(new THREE.Mesh(M.sph, M.sh), f.shw);
  f.zp = new THREE.Group(); f.zp.position.y = 3.6; f.zp.add(new THREE.Mesh(M.bolt, M.bm));
  f.sp = []; for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(M.spark, M.bm); f.zp.add(m); f.sp.push(m); }
  f.ik = new THREE.Group(); for (const [x, y, z, r] of [[-0.5, 1.6, 0.2, 1], [0.5, 1.5, -0.3, 0.8], [0, 1.9, 0.6, 0.7], [0.2, 1.4, 1.2, 0.6]]) { const m = new THREE.Mesh(M.blob, M.ink); m.position.set(x, y, z); m.scale.setScalar(r); f.ik.add(m); }
  for (const k of ['fl', 'sh', 'zp', 'ik']) { f[k].visible = false; car.add(f[k]); }
  return (e, now, cam) => {
    f.fl.visible = !!(e & 1); f.sh.visible = !!(e & 2); f.zp.visible = !!(e & 4); f.ik.visible = !!(e & 8);
    if (e & 1) { const k = 1.6 + Math.sin(now / 25) * 0.4 + Math.random() * 0.6; f.fl.scale.set(1 + Math.random() * 0.25, 1 + Math.random() * 0.25, k); }
    if (e & 2) { f.shw.rotation.y = now / 600; f.shw.rotation.x = now / 900; f.sh.children[0].material.opacity = 0.16 + Math.sin(now / 150) * 0.07; }
    if (e & 4) { f.zp.lookAt(cam.position); f.zp.children[0].visible = (now / 90 | 0) % 3 !== 0; f.zp.children[0].scale.setScalar(1 + Math.random() * 0.2);
      f.sp.forEach((m, k) => { const a = now / 120 + k; m.position.set(Math.cos(a) * 1.8, -2.4 + Math.sin(a * 1.7) * 0.6, Math.sin(a) * 1.8); m.visible = Math.random() > 0.3; }); }
    if (e & 8) f.ik.children.forEach((m, k) => { m.position.y += Math.sin(now / 200 + k) * 0.004; });
  };
}

function sky(p) {
  const geo = new THREE.SphereGeometry(900, 24, 12);
  const top = new THREE.Color(p.top), bot = new THREE.Color(p.bot), cols = [];
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = Math.max(0, Math.min(1, pos.getY(i) / 500 + 0.15)); const c = bot.clone().lerp(top, t); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

function buildWorld(scene, p) {
  const T = track();
  scene.background = new THREE.Color(p.bot);
  scene.fog = new THREE.Fog(p.fog, 90, 420);
  scene.add(sky(p));
  scene.add(new THREE.HemisphereLight(p.hemi[0], p.hemi[1], p.hemi[2]));
  const sun = new THREE.DirectionalLight(0xffffff, p.sun); sun.position.set(80, 160, 40); scene.add(sun);

  if (p.sunPos) {
    // 레트로: 커다란 줄무늬 해
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffd23f'); gr.addColorStop(1, '#ff3d9a');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; k++) g.fillRect(0, 150 + k * 15, 256, 3 + k);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false }));
    sp.scale.set(260, 260, 1); sp.position.set(0, 60, -700); scene.add(sp); scene.userData.sun = sp;
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshLambertMaterial({ color: p.ground }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  if (p.grid) { const gh = new THREE.GridHelper(1800, 90, p.grid, p.grid); gh.material.transparent = true; gh.material.opacity = 0.28; gh.position.y = 0.02; scene.add(gh); }

  // 길
  const pos = [], uv = [], idx = [];
  let v = 0;
  for (let i = 0; i <= N; i++) {
    const k = i % N, nx = -T.tz[k], nz = T.tx[k];
    pos.push(T.x[k] + nx * HALF, 0.05, T.z[k] + nz * HALF, T.x[k] - nx * HALF, 0.05, T.z[k] - nz * HALF);
    uv.push(0, v, 1, v); v += T.step / 14;
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  rg.setIndex(idx); rg.computeVertexNormals();
  scene.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: roadTex(p) })));

  // 연석(빨강·하양 띠)과 낮은 벽
  const strip = (off1, off2, y1, y2, colA, colB, every) => {
    const P = [], C = [], I = []; const ca = new THREE.Color(colA), cb = new THREE.Color(colB);
    for (let i = 0; i <= N; i++) {
      const k = i % N, nx = -T.tz[k], nz = T.tx[k], c = (Math.floor(i / every) % 2) ? ca : cb;
      P.push(T.x[k] + nx * off1, y1, T.z[k] + nz * off1, T.x[k] + nx * off2, y2, T.z[k] + nz * off2);
      C.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (i < N) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I); g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  };
  scene.add(strip(HALF, HALF + 1.4, 0.07, 0.07, p.curbA, p.curbB, 3));
  scene.add(strip(-HALF, -HALF - 1.4, 0.07, 0.07, p.curbA, p.curbB, 3));
  const wallM = (o) => {
    const P = [], I = [];
    for (let i = 0; i <= N; i++) { const k = i % N, nx = -T.tz[k], nz = T.tx[k]; P.push(T.x[k] + nx * o, 0, T.z[k] + nz * o, T.x[k] + nx * o, 1.1, T.z[k] + nz * o); if (i < N) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const isNeon = !!p.grid;
    return new THREE.Mesh(g, isNeon ? new THREE.MeshBasicMaterial({ color: p.wall, transparent: true, opacity: 0.55, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: p.wall, side: THREE.DoubleSide }));
  };
  scene.add(wallM(WALL + 0.3)); scene.add(wallM(-WALL - 0.3));
  if (p.rail) {   // 가드레일 기둥과 가로등
    const m4 = new THREE.Matrix4(), posts = [], lamps = [];
    for (let i = 0; i < N; i += 6) for (const s of [1, -1]) posts.push([T.x[i] - T.tz[i] * (WALL + 0.3) * s, T.z[i] + T.tx[i] * (WALL + 0.3) * s]);
    for (let i = 0; i < N; i += 30) { const s = (i / 30) % 2 ? 1 : -1; lamps.push([T.x[i] - T.tz[i] * (WALL + 1.2) * s, T.z[i] + T.tx[i] * (WALL + 1.2) * s, -T.tz[i] * s, T.tx[i] * s]); }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 1.3, 0.3), new THREE.MeshLambertMaterial({ color: 0x6b7280 }), posts.length);
    posts.forEach(([x, z], i) => { m4.makeTranslation(x, 0.65, z); pm.setMatrixAt(i, m4); }); scene.add(pm);
    const lp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.22, 8, 6), new THREE.MeshLambertMaterial({ color: 0x4b5563 }), lamps.length);
    const la = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.35, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff7cc }), lamps.length);
    lamps.forEach(([x, z, nx, nz], i) => { m4.makeTranslation(x, 4, z); lp.setMatrixAt(i, m4); m4.makeTranslation(x - nx * 2.2, 8, z - nz * 2.2); la.setMatrixAt(i, m4); });
    const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.15, 1), new THREE.MeshLambertMaterial({ color: 0x4b5563 }), lamps.length);
    lamps.forEach(([x, z, nx, nz], i) => { m4.lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(nx, 0, nz), new THREE.Vector3(0, 1, 0)); m4.scale(new THREE.Vector3(1, 1, 2.4)); m4.setPosition(x - nx * 1.1, 8, z - nz * 1.1); arm.setMatrixAt(i, m4); });
    scene.add(lp, la, arm);
  }

  // 출발선
  const st = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 3), new THREE.MeshBasicMaterial({ map: checkerTex() }));
  st.rotation.x = -Math.PI / 2; st.rotation.z = Math.atan2(-T.tx[0], -T.tz[0]);
  st.position.set(T.x[0], 0.08, T.z[0]); scene.add(st);
  // 출발 문
  const gateM = new THREE.MeshLambertMaterial({ color: 0x222633 });
  for (const s of [1, -1]) { const pole = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 0.6), gateM); pole.position.set(T.x[0] - T.tz[0] * (HALF + 2) * s, 3.5, T.z[0] + T.tx[0] * (HALF + 2) * s); scene.add(pole); }
  const banC = document.createElement('canvas'); banC.width = 512; banC.height = 96; const bg = banC.getContext('2d');
  bg.fillStyle = '#111'; bg.fillRect(0, 0, 512, 96); bg.fillStyle = '#fff'; bg.font = '800 56px "Noto Sans KR",sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText('우리 반 그랑프리', 256, 50);
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 4, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(banC), side: THREE.DoubleSide }));
  ban.position.set(T.x[0], 6.2, T.z[0]); ban.rotation.y = Math.atan2(T.tx[0], T.tz[0]); scene.add(ban);

  // 빨라지는 판
  const pm = new THREE.MeshBasicMaterial({ map: padTex() });
  for (const [i, lat] of PADS) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 7), pm);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(-T.tx[i], -T.tz[i]);
    m.position.set(T.x[i] - T.tz[i] * lat, 0.09, T.z[i] + T.tx[i] * lat); scene.add(m);
  }

  // 나무
  const r = rnd(7), spots = [];
  for (let t = 0; t < 900 && spots.length < 170; t++) {
    const x = (r() - 0.5) * 760 - 0, z = (r() - 0.5) * 620 - 80;
    let ok = true;
    for (let i = 0; i < N; i += 3) { const dx = x - T.x[i], dz = z - T.z[i]; if (dx * dx + dz * dz < (WALL + 7) ** 2) { ok = false; break; } }
    if (ok) spots.push([x, z, 0.7 + r() * 0.9]);
  }
  const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 7, 7), new THREE.MeshLambertMaterial({ color: p.leaf }), spots.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.6, 2, 6), new THREE.MeshLambertMaterial({ color: p.trunk }), spots.length);
  const m4 = new THREE.Matrix4();
  spots.forEach(([x, z, s], i) => {
    m4.makeScale(s, s, s).setPosition(x, 5 * s, z); cone.setMatrixAt(i, m4);
    m4.makeScale(s, s, s).setPosition(x, 1 * s, z); trunk.setMatrixAt(i, m4);
  });
  if (!p.noTree) scene.add(cone, trunk);
  deco(scene, p, T, spots, r);
  return T;
}
// 코스마다 꾸미기: 블록 집 · 야자수와 파라솔 · 눈사람과 설산
function deco(scene, p, T, spots, r) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const inst = (geo, mat, list, fn) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((s, i) => fn(m, s, i)); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; scene.add(m); return m; };
  const put = (m, i, x, y, z, sx, sy, sz, ry = 0) => { q.setFromAxisAngle(v.set(0, 1, 0), ry); m4.compose(v.set(x, y, z), q, sc.set(sx, sy, sz)); m.setMatrixAt(i, m4); };
  const few = spots.slice(0, 40), [x0, x1, z0, z1] = T.box;
  if (p.deco === 'village') {
    const walls = [0xfef3c7, 0xfde68a, 0xbfdbfe, 0xfecaca, 0xe9d5ff], roofs = [0xdc2626, 0x2563eb, 0x16a34a, 0x7c3aed, 0xea580c];
    inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), few, (m, [x, z, s], i) => { const w = 6 + s * 3; put(m, i, x, w * 0.4, z, w, w * 0.8, w, i); m.setColorAt(i, col.set(walls[i % 5])); });
    inst(new THREE.ConeGeometry(0.75, 1, 4), new THREE.MeshLambertMaterial(), few, (m, [x, z, s], i) => { const w = 6 + s * 3; put(m, i, x, w * 0.8 + w * 0.3, z, w, w * 0.6, w, i + Math.PI / 4); m.setColorAt(i, col.set(roofs[i % 5])); });
  } else if (p.deco === 'beach') {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 800), new THREE.MeshLambertMaterial({ color: 0x2f9be8 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.03, z0 - 60 - 400); scene.add(sea);
    inst(new THREE.CylinderGeometry(0.35, 0.5, 1, 6), new THREE.MeshLambertMaterial({ color: p.trunk }), few, (m, [x, z, s], i) => put(m, i, x, 5 * s, z, s, 10 * s, s));
    inst(new THREE.ConeGeometry(4, 1.4, 6), new THREE.MeshLambertMaterial({ color: p.leaf }), few, (m, [x, z, s], i) => put(m, i, x, 10 * s, z, s, s, s, i));
    const um = spots.slice(40, 70), uc = [0xef4444, 0xfacc15, 0x3b82f6, 0xec4899];
    inst(new THREE.ConeGeometry(3, 1.2, 8), new THREE.MeshLambertMaterial(), um, (m, [x, z], i) => { put(m, i, x, 3.6, z, 1, 1, 1); m.setColorAt(i, col.set(uc[i % 4])); });
    inst(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 5), new THREE.MeshLambertMaterial({ color: 0xffffff }), um, (m, [x, z], i) => put(m, i, x, 1.8, z, 1, 1, 1));
  } else if (p.deco === 'snow') {
    inst(new THREE.ConeGeometry(1.6, 2.6, 7), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots, (m, [x, z, s], i) => put(m, i, x, 7.4 * s, z, s, s, s));
    const sm = spots.slice(0, 24);
    inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), [...sm, ...sm], (m, [x, z], i) => { const top = i >= sm.length, w = top ? 1.6 : 2.4; put(m, i, x + 3, top ? 3.2 : 1.2, z + 3, w, w, w, i); });
    inst(new THREE.BoxGeometry(0.25, 0.25, 0.9), new THREE.MeshLambertMaterial({ color: 0xf97316 }), sm, (m, [x, z], i) => put(m, i, x + 3, 3.2, z + 3.9, 1, 1, 1));
    const mt = Array.from({ length: 14 }, (_, i) => i), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    inst(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshLambertMaterial({ color: 0x9fb4cc, flatShading: true }), mt, (m, i) => { const a = (i / 14) * Math.PI * 2, d = 520 + (i % 3) * 60, h = 120 + (i % 4) * 40; put(m, i, cx + Math.cos(a) * d, h / 2, cz + Math.sin(a) * d, 110, h, 110, i); });
    inst(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), mt, (m, i) => { const a = (i / 14) * Math.PI * 2, d = 520 + (i % 3) * 60, h = 120 + (i % 4) * 40; put(m, i, cx + Math.cos(a) * d, h * 0.82, cz + Math.sin(a) * d, 40, h * 0.36, 40, i); });
  } else if (p.deco === 'desert') {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, mt = Array.from({ length: 18 }, (_, i) => i), rc = [0xc2410c, 0xb45309, 0xd97706, 0x9a3412];
    inst(new THREE.CylinderGeometry(0.8, 1, 1, 7), new THREE.MeshLambertMaterial({ flatShading: true }), mt, (m, i) => { const a = (i / 18) * Math.PI * 2, d = 420 + (i % 3) * 70, h = 60 + (i % 4) * 30; put(m, i, cx + Math.cos(a) * d, h / 2, cz + Math.sin(a) * d, 70 + (i % 3) * 20, h, 60, i); m.setColorAt(i, col.set(rc[i % 4])); });
    inst(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 7), new THREE.MeshLambertMaterial({ color: 0xfdba74, flatShading: true }), mt, (m, i) => { const a = (i / 18) * Math.PI * 2, d = 420 + (i % 3) * 70, h = 60 + (i % 4) * 30; put(m, i, cx + Math.cos(a) * d, h + 0.3, cz + Math.sin(a) * d, 70 + (i % 3) * 20, 8, 60, i); });
    const cm = new THREE.MeshLambertMaterial({ color: 0x3f9b4a }), ca = spots.slice(0, 70);
    inst(new THREE.CylinderGeometry(0.6, 0.7, 1, 8), cm, ca, (m, [x, z, s], i) => put(m, i, x, 3.5 * s, z, s, 7 * s, s));
    inst(new THREE.CylinderGeometry(0.4, 0.4, 1, 6), cm, ca, (m, [x, z, s], i) => put(m, i, x + 1.1 * s, 4.2 * s, z, s, 2.6 * s, s));
    inst(new THREE.CylinderGeometry(0.4, 0.4, 1, 6), cm, ca, (m, [x, z, s], i) => put(m, i, x - 1.1 * s, 5 * s, z, s, 2.2 * s, s));
    inst(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xc2410c, flatShading: true }), spots.slice(70, 150), (m, [x, z, s], i) => put(m, i, x, 1.2 * s, z, 3 * s, 2.2 * s, 2.6 * s, i));
  } else if (p.deco === 'city') {
    const wc = document.createElement('canvas'); wc.width = 64; wc.height = 128; const wg = wc.getContext('2d'); wg.fillStyle = '#111827'; wg.fillRect(0, 0, 64, 128);
    for (let yy = 4; yy < 128; yy += 10) for (let xx = 4; xx < 64; xx += 10) { wg.fillStyle = Math.random() < 0.55 ? ['#fde68a', '#fef9c3', '#bae6fd'][Math.floor(Math.random() * 3)] : '#1f2937'; wg.fillRect(xx, yy, 6, 6); }
    const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace;
    const bl = spots.slice(0, 140), bh = (i, s) => 14 + ((i * 37) % 9) * 6 * s;
    inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: wt, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 0.9 }), bl, (m, [x, z, s], i) => { const h = bh(i, s), w = 8 + s * 4; put(m, i, x, h / 2, z, w, h, w, i * 0.3); });
    const neon = [0xf43f5e, 0x22d3ee, 0xa3e635, 0xf472b6, 0xfacc15, 0x818cf8];
    inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), bl, (m, [x, z, s], i) => { const h = bh(i, s), w = 8 + s * 4; put(m, i, x, h + 0.4, z, w + 0.6, 0.8, w + 0.6, i * 0.3); m.setColorAt(i, col.set(neon[i % 6])); });
    const mc = document.createElement('canvas'); mc.width = mc.height = 128; const mg = mc.getContext('2d'), grd = mg.createRadialGradient(64, 64, 20, 64, 64, 64); grd.addColorStop(0, '#fffbe6'); grd.addColorStop(0.45, '#fef3c7'); grd.addColorStop(0.5, 'rgba(254,243,199,.35)'); grd.addColorStop(1, 'rgba(254,243,199,0)'); mg.fillStyle = grd; mg.fillRect(0, 0, 128, 128);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(mc), fog: false, depthWrite: false })); moon.scale.set(160, 160, 1); moon.position.set(120, 170, -650); scene.add(moon);
  } else if (p.deco === 'space') {
    const n = 1800, sp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, b = Math.acos(r() * 2 - 1) * 0.55, d = 600 + r() * 250; sp[i * 3] = Math.cos(a) * Math.sin(b) * d; sp[i * 3 + 1] = Math.cos(b) * d * 0.6 + 40; sp[i * 3 + 2] = Math.sin(a) * Math.sin(b) * d - 100; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
    const planet = (c, rad, x, y, z, ring) => { const g = new THREE.Mesh(new THREE.SphereGeometry(rad, 32, 20), new THREE.MeshBasicMaterial({ color: c, fog: false })); g.position.set(x, y, z); scene.add(g); if (ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(rad * 1.4, rad * 2, 48), new THREE.MeshBasicMaterial({ color: ring, side: THREE.DoubleSide, transparent: true, opacity: 0.7, fog: false })); rg.position.copy(g.position); rg.rotation.x = -1.1; scene.add(rg); } };
    planet(0xf59e0b, 70, -260, 190, -620, 0xfde68a); planet(0x60a5fa, 34, 330, 140, -540); planet(0xf472b6, 18, 80, 230, -700);
    const cr = [0x22d3ee, 0xa78bfa, 0xf472b6, 0x34d399];
    inst(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), spots.slice(0, 90), (m, [x, z, s], i) => { put(m, i, x, 3 * s, z, 1.6 * s, 4.5 * s, 1.6 * s, i); m.setColorAt(i, col.set(cr[i % 4])); });
    inst(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x6b7280, flatShading: true }), spots.slice(90, 150), (m, [x, z, s], i) => put(m, i, x, 18 + (i % 5) * 9, z, 4 * s, 3 * s, 3.5 * s, i));
  }
}

// ───────────── 게임 ─────────────
// opt: {el, me:{id,n,c}, laps, order:[ids], theme, send(d), ev(d), others(): {id:[n,c,d]}, solo}
export function create(opt) {
  setCourse(opt.course || 0);
  const T = track();
  const el = opt.el;
  el.innerHTML = `
  <div class="r3-wrap">
    <canvas class="r3-cv"></canvas>
    <div class="r3-hud">
      <div class="r3-place"><b id="r3pl">-</b><span id="r3pt"></span></div>
      <div class="r3-lap"><span>랩</span><b id="r3lp">1/${opt.laps}</b><span id="r3tm">0.0초</span></div>
      <canvas class="r3-map" width="120" height="120"></canvas>
    </div>
    <div class="r3-spd"><i id="r3sp"></i></div>
    <div class="r3-big" id="r3big"></div>
    <div class="r3-msg" id="r3msg"></div>
    <button class="r3-btn l" id="r3L" aria-label="왼쪽"><svg viewBox="0 0 24 24" width="44" height="44"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button class="r3-btn r" id="r3R" aria-label="오른쪽"><svg viewBox="0 0 24 24" width="44" height="44"><path d="m9 4 8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button class="r3-side l" id="r3it">아이템</button>
    <button class="r3-side r" id="r3bk">뒤로</button>
    <button class="r3-tilt" id="r3tilt">📱 기울여서 운전</button>
  </div>`;
  injectCss();
  const cv = el.querySelector('.r3-cv'), mapCv = el.querySelector('.r3-map');
  const dpr = window.devicePixelRatio || 1;
  let pr = Math.min(dpr, 1.5);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: dpr < 2, powerPreference: 'high-performance' }); }
  catch (e) { el.innerHTML = '<div class="r3-msg show" style="top:30%">이 기기는 3D 화면을 그리지 못해요.<br><small>크롬이나 사파리 최신 버전에서 열어 보세요.</small></div>'; injectCss(); throw new Error('WebGL 없음: ' + e.message); }
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const p = { ...PAL.minimal, road: '#3b3f46', line: '#f8fafc', edge: '#f8fafc', lanes: 1, curbA: 0xb8bec6, curbB: 0x9aa1aa, wall: 0xc7ced8, rail: 1, ...THEME[opt.course] || THEME[0] };   // 코스마다 다른 밝은 세상
  buildWorld(scene, p);
  const cam = new THREE.PerspectiveCamera(70, 1, 0.5, 1200);
  polish(renderer, scene, 50);

  // 출발 자리: 들어온 순서대로 두 줄
  const order = opt.order && opt.order.length ? opt.order : [opt.me.id];
  const slot = Math.max(0, order.indexOf(opt.me.id));
  const back = N - 6 - Math.floor(slot / 2) * 5;
  const si = ((back % N) + N) % N, lat0 = (slot % 2 ? -1 : 1) * 3.6;
  const car = { x: T.x[si] - T.tz[si] * lat0, z: T.z[si] + T.tx[si] * lat0, h: Math.atan2(T.tx[si], T.tz[si]), v: 0, i: si, lap: 0, boost: 0, fin: 0, bump: 0 };
  // 출발선 뒤에서 시작하니 첫 번째로 선을 넘을 때 1랩이 시작돼요
  car.lap = 0; car.started = false;
  // 폰을 닫았다 다시 들어오면 하던 자리에서 이어요
  const R0 = opt.resume;
  if (R0 && R0.x != null) { car.x = R0.x; car.z = R0.z; car.h = R0.h || car.h; car.i = R0.i || car.i; car.lap = R0.l || 0; car.started = car.lap > 0; car.mid = true; car.fin = R0.f || 0; }
  const me = makeCar(opt.me.c); scene.add(me);
  const eng = engine();
  { const mb = document.createElement('button'); mb.title = '소리'; mb.style.cssText = 'position:absolute;right:38px;top:calc(162px + env(safe-area-inset-top));z-index:30;width:44px;height:44px;border-radius:50%;border:0;background:rgba(15,23,42,.55);color:#fff;font-size:20px';
    const mm = () => (mb.textContent = localStorage.getItem('cg_mute') === '1' ? '🔇' : '🔊'); mm(); mb.onclick = () => { localStorage.setItem('cg_mute', localStorage.getItem('cg_mute') === '1' ? '0' : '1'); mm(); }; el.appendChild(mb); }
  const meFx = carFx(me), bursts = [];
  function burst(x, z, c, big) { const m = new THREE.Mesh(fxMats().ring, fxMats().add(c, 0.95)); m.material.side = THREE.DoubleSide; m.rotation.x = -Math.PI / 2; m.position.set(x, 0.3, z); scene.add(m); bursts.push({ m, t: 0, big }); }
  let shake = 0;
  // 아이템 상자: 먹으면 부스터나 번개가 나와요
  const qc = document.createElement('canvas'); qc.width = qc.height = 64; const qg = qc.getContext('2d');
  qg.fillStyle = '#facc15'; qg.fillRect(0, 0, 64, 64); qg.fillStyle = '#7c3aed'; qg.fillRect(5, 5, 54, 54); qg.fillStyle = '#fff'; qg.font = '900 44px sans-serif'; qg.textAlign = 'center'; qg.textBaseline = 'middle'; qg.fillText('?', 32, 35);
  const qm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(qc), transparent: true, opacity: 0.92 }), qgeo = new THREE.BoxGeometry(2, 2, 2);
  const boxes = [];
  for (const bi of BOXES) for (const lat of [-3.5, 3.5]) {
    const m = new THREE.Mesh(qgeo, qm), x = T.x[bi] - T.tz[bi] * lat, z = T.z[bi] + T.tx[bi] * lat;
    m.position.set(x, 1.4, z); scene.add(m); boxes.push({ m, x, z, on: true, back: 0 });
  }
  car.item = null; car.zap = 0; car.ink = 0; car.inkT = 0; car.slow = 0; car.shield = 0; car.itcd = 0; car.pl = 1; car.tot = 1;
  const ITN = { boost: '부스터', zap: '번개', shield: '방패', ink: '먹물', rocket: '로켓' };
  function pickItem() {   // 뒤에 있을수록 센 아이템이 잘 나와요
    const back = car.tot > 1 ? (car.pl - 1) / (car.tot - 1) : 0.5;
    const w = { boost: 3, zap: back > 0.6 ? 0.6 : 0.2, shield: 3 - back * 2, ink: 2, rocket: back > 0.5 ? back * 3 : 0 };
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) { r -= w[k]; if (r <= 0) return k; } return 'boost';
  }
  const inkEl = document.createElement('div'); inkEl.className = 'r3-ink'; el.querySelector('.r3-wrap').appendChild(inkEl);
  const fxEl = document.createElement('div'); fxEl.className = 'r3-fx'; el.querySelector('.r3-wrap').appendChild(fxEl);
  const flEl = document.createElement('div'); flEl.className = 'r3-flash'; el.querySelector('.r3-wrap').appendChild(flEl);
  function flash(c) { flEl.style.setProperty('--c', c); flEl.classList.remove('on'); void flEl.offsetWidth; flEl.classList.add('on'); }
  const ICOL = { boost: [0xff8a00, '#ff8a00'], rocket: [0xff3d00, '#ff3d00'], shield: [0x38e8ff, '#38e8ff'], zap: [0xffe14d, '#ffe14d'], ink: [0x8b5cf6, '#8b5cf6'] };
  function hit(kind, n) {   // 앞차가 번개·먹물을 맞아요
    if (car.shield > 0) { car.shield = 0; bigText('방패로 막았어요', 'lap'); beep(880, 0.15, 'triangle', 0.05); burst(car.x, car.z, 0x38e8ff, 1); flash('#38e8ff'); return; }
    if (kind === 'zap') { car.slow = 1.6; bigText(n + ' 번개!', 'lap'); beep(200, 0.3, 'sawtooth', 0.06); beep(90, 0.4, 'square', 0.05); vibrate([50, 30, 50]); flash('#ffe14d'); shake = 0.6; burst(car.x, car.z, 0xffe14d); }
    else { car.inkT = 2.2; inkEl.classList.remove('on'); void inkEl.offsetWidth; inkEl.classList.add('on'); bigText(n + ' 먹물!', 'lap'); beep(160, 0.25, 'sine', 0.06); vibrate(60); shake = 0.3; }
  }
  function showItem() { itB.textContent = car.item ? ITN[car.item] : '아이템'; itB.classList.toggle('has', !!car.item); }
  function useItem() {
    if (!car.item || phase !== 'race') return;
    const it = car.item, myP = progress(car.lap, car.i);
    if (it === 'boost') { car.boost = 2.2; bigText('부스터!', 'go'); beep(990, 0.2, 'sawtooth', 0.06); whoosh(0.8); }
    else if (it === 'rocket') { car.boost = 3.6; bigText('로켓!', 'go'); beep(1100, 0.3, 'sawtooth', 0.07); whoosh(1.2, 0.1); }
    else if (it === 'shield') { car.shield = 6; bigText('방패!', 'go'); beep(700, 0.2, 'triangle', 0.06); }
    else if (it === 'zap') { car.zap++; bigText('번개!', 'go'); beep(300, 0.3, 'square', 0.06); for (const b of bots) if (progress(b.lap, b.i) > myP) b.slow = 1.6; }
    else { car.ink++; bigText('먹물!', 'go'); beep(180, 0.25, 'sine', 0.06); for (const b of bots) if (progress(b.lap, b.i) > myP) b.slow = 0.8; }
    vibrate(40); car.item = null; car.itcd = 3; showItem();
    const ic = ICOL[it]; burst(car.x, car.z, ic[0], it === 'rocket'); flash(ic[1]); shake = Math.max(shake, it === 'rocket' ? 0.35 : 0.2);
  }

  const ghosts = new Map();   // id -> {g, x,z,h, tx,tz,th}
  function ghost(id, n, c) {
    let o = ghosts.get(id);
    if (!o) { const g = makeCar(c); g.add(nameTag(n, carColor(c))); scene.add(g); o = { g, fx: carFx(g), e: 0, x: 0, z: 0, h: 0, tx: 0, tz: 0, th: 0, fresh: true, seen: 0 }; ghosts.set(id, o); }
    return o;
  }

  // 조작
  let steer = 0, keyL = 0, keyR = 0, tilt = false, tiltV = 0, tiltDeg = 0, tiltF = 0, roll = 0;
  let rev = 0;
  const ins = [hold(el.querySelector('#r3L'), (v) => (keyL = v)), hold(el.querySelector('#r3R'), (v) => (keyR = v)), hold(el.querySelector('#r3bk'), (v) => (rev = v))];
  const itB = el.querySelector('#r3it');
  tap(itB, () => useItem());
  const kb = keyboard((c) => { if (/Left|KeyA/.test(c)) keyL = 1; if (/Right|KeyD/.test(c)) keyR = 1; if (/Down|KeyS/.test(c)) rev = 1; if (c === 'Space') useItem(); },
    (c) => { if (/Left|KeyA/.test(c)) keyL = 0; if (/Right|KeyD/.test(c)) keyR = 0; if (/Down|KeyS/.test(c)) rev = 0; });
  ins.push(kb);
  const onTilt = (e) => { if (e.gamma == null) return; tiltDeg = Math.max(-40, Math.min(40, e.gamma)); const g = Math.max(-1, Math.min(1, e.gamma / 32)), a = Math.max(0, (Math.abs(g) - 0.12) / 0.88); tiltV = Math.sign(g) * Math.pow(a, 1.6); };   // 가운데는 둔하게, 많이 기울일수록 크게
  el.querySelector('#r3tilt').onclick = async () => {
    if (!tilt) {
      try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return; } } catch (e) { return; }
      addEventListener('deviceorientation', onTilt); tilt = true;
    } else { removeEventListener('deviceorientation', onTilt); tilt = false; tiltV = 0; tiltDeg = 0; }
    el.querySelector('#r3tilt').textContent = tilt ? '👆 버튼으로 운전' : '📱 기울여서 운전';
    el.querySelector('#r3tilt').classList.toggle('on', tilt);
  };

  // 크기
  function resize() {
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 78 : 62; cam.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  // 진행 상태
  let phase = 'wait', t0 = 0, goAt = 0, raceMs = 0, lastCount = -1;
  const big = el.querySelector('#r3big'), msg = el.querySelector('#r3msg');
  function bigText(s, cls = '') { big.className = 'r3-big ' + cls; big.textContent = s; void big.offsetWidth; big.classList.add('show'); }
  let late = 0;
  function countdown(ms = 3000, elapsed = 0) { phase = 'count'; goAt = performance.now() + ms; late = opt.resume ? elapsed : 0; }

  function progress(lap, i) { return lap * N + ((i - 0 + N) % N); }

  // 혼자 연습: 컴퓨터 차 3대
  const bots = [];
  if (opt.solo) {
    for (let k = 1; k <= 3; k++) {
      const s2 = ((N - 6 - Math.floor(k / 2) * 5) % N + N) % N, l2 = (k % 2 ? -1 : 1) * 3.6;
      bots.push({ id: 'bot' + k, n: ['번개', '바람', '구름'][k - 1], c: (opt.me.c + k * 2) % 8, x: T.x[s2] - T.tz[s2] * l2, z: T.z[s2] + T.tx[s2] * l2, h: Math.atan2(T.tx[s2], T.tz[s2]), v: 0, i: s2, lap: 0, started: false, fin: 0, sk: 0.86 + k * 0.035, off: l2, offT: l2 });
    }
  }
  function botStep(b, dt) {
    if (phase !== 'race' && phase !== 'done') return;
    const ahead = (b.i + 14) % N;
    if (Math.random() < dt * 0.4) b.offT = (Math.random() - 0.5) * (HALF * 1.3);
    b.off += (b.offT - b.off) * dt;
    const tx = T.x[ahead] - T.tz[ahead] * b.off, tz = T.z[ahead] + T.tx[ahead] * b.off;
    const want = Math.atan2(tx - b.x, tz - b.z);
    let d = want - b.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    b.h += Math.max(-TURN * dt, Math.min(TURN * dt, d * 3 * dt * 2));
    b.v = Math.min(MAXV * b.sk, b.v + ACC * dt); if (b.slow > 0) { b.slow -= dt; b.v = Math.min(b.v, 14); }
    b.x += Math.sin(b.h) * b.v * dt; b.z += Math.cos(b.h) * b.v * dt;
    const nn = nearest(T, b.x, b.z, b.i); lapCheck(b, nn.i); b.i = nn.i;
    if (b.lap > opt.laps && !b.fin) b.fin = raceMs;
  }
  function lapCheck(c, ni) {
    if (ni > N * 0.4 && ni < N * 0.6) c.mid = true;   // 한 바퀴를 제대로 돌아야 랩이 올라가요
    if (c.i > N * 0.85 && ni < N * 0.15) { if (c.started && !c.mid) return 0; c.lap++; c.started = true; c.mid = false; return 1; }
    if (c.i < N * 0.15 && ni > N * 0.85) { if (c.lap > 0) { c.lap--; c.mid = true; } return -1; }
    return 0;
  }

  // 한 프레임
  let last = performance.now(), raf = 0, fpsN = 0, fpsT = 0, fps = 60, slowCnt = 0, sendT = 0;
  const camPos = new THREE.Vector3(car.x - Math.sin(car.h) * 10, 5, car.z - Math.cos(car.h) * 10);
  const look = new THREE.Vector3();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fpsN++; fpsT += dt;
    if (fpsT > 2) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; if (fps < 32 && pr > 1) { pr = 1; renderer.setPixelRatio(pr); resize(); } else if (fps < 26 && pr > 0.75) { slowCnt++; if (slowCnt > 1) { pr = 0.75; renderer.setPixelRatio(pr); resize(); } } }

    if (phase === 'count') {
      const left = goAt - now, n = Math.ceil(left / 1000);
      if (n !== lastCount && n > 0 && n <= 3) { lastCount = n; bigText(String(n)); beep(520, 0.12); vibrate(30); }
      if (left <= 0) { phase = 'race'; t0 = now - late; bigText(late ? '이어서 달려요!' : '출발!', 'go'); beep(880, 0.25); vibrate(80); }
    }
    if (phase === 'race' || phase === 'done') raceMs = now - t0;

    // 내 차
    const input = tilt ? tiltV : (keyR - keyL);
    steer += (input - steer) * Math.min(1, dt * (Math.abs(input) > Math.abs(steer) ? 3.2 : 4.5));   // 핸들은 천천히 꺾이고 천천히 돌아와요
    if (phase === 'race' || phase === 'done') {
      const nn = nearest(T, car.x, car.z, car.i);
      const off = Math.abs(nn.lat) > HALF + 1.2;
      let maxv = off ? OFFV : MAXV;
      // 빨라지는 판
      for (const [pi, pl] of PADS) { const di = Math.abs(nn.i - pi); if ((di < 5 || di > N - 5) && Math.abs(nn.lat - pl) < 2.6 && car.boost <= 0) { car.boost = 1.3; whoosh(0.5, 0.06); beep(990, 0.15, 'sawtooth', 0.05); vibrate(40); } }
      if (car.boost > 0) { car.boost -= dt; maxv = BOOSTV; }
      if (car.slow > 0) { car.slow -= dt; maxv = Math.min(maxv, 14); }
      if (car.itcd > 0) car.itcd -= dt; if (car.shield > 0) car.shield -= dt;
      if (!car.item && car.itcd <= 0 && phase === 'race') for (const bx of boxes) if (bx.on && Math.hypot(bx.x - car.x, bx.z - car.z) < 2.9) { bx.on = false; bx.m.visible = false; bx.back = now + 10000; car.item = pickItem(); showItem(); beep(660, 0.1); beep(990, 0.12); vibrate(30); break; }
      if (phase === 'done' || opt.autopilot) { // 도착 뒤엔 길을 따라 천천히 멈춰요 (autopilot은 시험용)
        const ahead = (nn.i + 12) % N; const want = Math.atan2(T.x[ahead] - car.x, T.z[ahead] - car.z);
        let d = want - car.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; car.h += d * dt * (opt.autopilot && phase !== 'done' ? 4 : 2); if (phase === 'done') maxv = 0;   // 도착하면 천천히 멈춰요
      } else {
        car.h -= steer * PTURN * dt * (car.v < -0.5 ? -1 : 1) * Math.min(1, 0.35 + Math.abs(car.v) / MAXV);
      }
      const tv = rev && phase === 'race' ? BACKV : maxv;
      if (car.v < tv) car.v = Math.min(tv, car.v + ACC * dt);
      else car.v = Math.max(tv, car.v - (tv < 0 ? ACC * 2.2 : (off || car.slow > 0 ? ACC * 3.2 : ACC * 1.1)) * dt);   // 부스터가 끝나면 천천히 느려져요
      eng.set(phase === 'race' ? Math.min(1, Math.abs(car.v) / MAXV) : 0, car.boost > 0);
      car.x += Math.sin(car.h) * car.v * dt; car.z += Math.cos(car.h) * car.v * dt;
      const n2 = nearest(T, car.x, car.z, nn.i);
      if (Math.abs(n2.lat) > WALL) { // 벽에 부딪힘
        const s = Math.sign(n2.lat), k = n2.i;
        car.x = T.x[k] - T.tz[k] * WALL * s * 0.98; car.z = T.z[k] + T.tx[k] * WALL * s * 0.98;
        car.v *= 0.55; if (car.bump <= 0) { beep(140, 0.12, 'triangle', 0.08); vibrate(25); car.bump = 0.4; }
        const want = Math.atan2(T.tx[k], T.tz[k]); let d = want - car.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; car.h += d * 0.25;
      }
      car.bump -= dt;
      const lc = lapCheck(car, n2.i); car.i = n2.i;
      if (lc > 0 && phase === 'race') {
        if (car.lap > opt.laps) { car.fin = Math.round(raceMs); phase = 'done'; bigText('도착!', 'go'); beep(1200, 0.35, 'triangle', 0.08); vibrate([60, 40, 120]); opt.ev && opt.ev({ fin: car.fin }); }
        else if (car.lap > 1) { bigText(car.lap === opt.laps ? '마지막 랩!' : car.lap + '랩', 'lap'); beep(760, 0.15); }
      }
    }
    me.position.set(car.x, 0, car.z); me.rotation.y = car.h + (car.slow > 0 ? Math.sin(now / 60) * 0.5 : 0);
    for (const bx of boxes) { if (!bx.on && now > bx.back) { bx.on = true; bx.m.visible = true; } if (bx.on) bx.m.rotation.y = bx.m.rotation.x = now / 700; }
    me.rotation.z = -steer * 0.05 * Math.min(1, car.v / MAXV);
    for (const w of me.userData.wheels) w.rotation.x += car.v * dt / 0.42;

    // 다른 친구들
    const others = opt.solo ? soloOthers() : (opt.others ? opt.others() : {});
    const list = [];
    for (const id in others) {
      if (id === opt.me.id || id === '_b') continue;
      let [n, c, d] = others[id]; if (!d || d.x == null) continue;
      if (opt.teamC && opt.teamC[id] != null) c = opt.teamC[id];
      const o = ghost(id, n, c);
      aim(o, d.x, d.z, now); o.th = d.h; o.seen = now;
      if (o.fresh) { o.x = d.x; o.z = d.z; o.h = d.h; o.fresh = false; o.zp = d.zp || 0; o.ik = d.ik || 0; }
      const behind = phase === 'race' && !car.fin && progress(d.l || 0, d.i || 0) < progress(car.lap, car.i);
      if ((d.zp || 0) > o.zp) { o.zp = d.zp; burst(o.x, o.z, 0xffe14d, 1); if (behind) hit('zap', n); }
      if ((d.ik || 0) > o.ik) { o.ik = d.ik; burst(o.x, o.z, 0x8b5cf6, 1); if (behind) hit('ink', n); }
      o.e = d.e || 0;
      list.push({ id, n, c, p: progress(d.l || 0, d.i || 0), fin: d.f || 0 });
    }
    for (const [id, o] of ghosts) {
      if (now - o.seen > 5000) { scene.remove(o.g); ghosts.delete(id); continue; }
      follow(o, dt); const k = Math.min(1, dt * 10);
      let d = o.th - o.h; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; o.h += d * k;
      o.g.position.set(o.x, 0, o.z); o.g.rotation.y = o.h + (o.e & 4 ? Math.sin(now / 60) * 0.5 : 0); o.fx(o.e, now, cam);
      for (const w of o.g.userData.wheels) w.rotation.x += 0.3;
    }
    for (const b of bots) botStep(b, dt);

    // 등수
    const mine = { p: progress(car.lap, car.i), fin: car.fin };
    let place = 1;
    for (const o of list) {
      if (mine.fin) { if (o.fin && o.fin < mine.fin) place++; }
      else if (o.fin || o.p > mine.p) place++;
    }
    hud(place, list.length + 1, now);

    // 카메라
    const cd = 9.5 + car.v * 0.06, ch = 4.2;
    const want = new THREE.Vector3(car.x - Math.sin(car.h) * cd, ch, car.z - Math.cos(car.h) * cd);
    camPos.lerp(want, Math.min(1, dt * 5));
    cam.position.copy(camPos);
    if (shake > 0) { shake -= dt; cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; }
    look.set(car.x + Math.sin(car.h) * 6, 1.2, car.z + Math.cos(car.h) * 6);
    cam.lookAt(look);
    // 기울여 운전할 때: 폰을 기운 만큼 화면을 반대로 돌려 길이 늘 수평으로 보여요 (핸들 너머로 보는 느낌)
    const portrait = !((screen.orientation && screen.orientation.angle) || window.orientation);
    tiltF += (tiltDeg - tiltF) * Math.min(1, dt * 4);   // 손떨림은 걸러요
    const want2 = tilt && portrait && Math.abs(tiltF) > 3 ? Math.max(-25, Math.min(25, tiltF)) * Math.PI / 180 : 0;
    roll += (want2 - roll) * Math.min(1, dt * 5);
    if (Math.abs(roll) > 0.002) cam.rotateZ(-roll);
    cam.fov += (((el.clientWidth < el.clientHeight) ? 78 : 62) + (car.boost > 0 ? 5 : 0) - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix();
    if (scene.userData.sun) scene.userData.sun.position.set(car.x, 60, car.z - 700);

    if (car.inkT > 0) car.inkT -= dt;
    const myE = (car.boost > 0 ? 1 : 0) | (car.shield > 0 ? 2 : 0) | (car.slow > 0 ? 4 : 0) | (car.inkT > 0 ? 8 : 0);
    meFx(myE, now, cam);
    fxEl.className = 'r3-fx' + (myE & 1 ? ' boost' : '') + (myE & 2 ? ' shield' : '');
    for (let k = bursts.length - 1; k >= 0; k--) { const b = bursts[k]; b.t += dt; const q = b.t / (b.big ? 0.9 : 0.6); b.m.scale.setScalar(1 + q * (b.big ? 16 : 9)); b.m.material.opacity = 0.95 * (1 - q); if (q >= 1) { scene.remove(b.m); b.m.material.dispose(); bursts.splice(k, 1); } }
    renderer.render(scene, cam);

    // 보내기 (1초 10번)
    sendT += dt;
    if (sendT > 0.1 && phase !== 'wait') {
      sendT = 0;
      opt.send && opt.send({ x: +car.x.toFixed(1), z: +car.z.toFixed(1), h: +car.h.toFixed(2), i: car.i, l: car.lap, f: car.fin, zp: car.zap, ik: car.ink, e: myE, q: fps });
    }
  }

  function soloOthers() { const o = {}; for (const b of bots) o[b.id] = [b.n, b.c, { x: b.x, z: b.z, h: b.h, i: b.i, l: b.lap, f: b.fin, e: b.slow > 0 ? 4 : 0 }]; return o; }

  const plEl = el.querySelector('#r3pl'), ptEl = el.querySelector('#r3pt'), lpEl = el.querySelector('#r3lp'), tmEl = el.querySelector('#r3tm'), spEl = el.querySelector('#r3sp');
  const mg = mapCv.getContext('2d');
  const [x0, x1, z0, z1] = T.box, sc = 104 / Math.max(x1 - x0, z1 - z0);
  const mx = (x) => 8 + (x - x0) * sc, mz = (z) => 8 + (z - z0) * sc;
  let hudT = 0;
  function hud(place, total, now) {
    if (now - hudT < 100) return; hudT = now;
    car.pl = place; car.tot = total; plEl.textContent = place + '등'; ptEl.textContent = ' / ' + total;
    lpEl.textContent = Math.max(1, Math.min(opt.laps, car.lap)) + '/' + opt.laps;
    tmEl.textContent = phase === 'race' || phase === 'done' ? fmtTime(car.fin || raceMs) : '';
    spEl.style.width = Math.min(100, (car.v / BOOSTV) * 100) + '%';
    spEl.classList.toggle('boost', car.boost > 0);
    // 작은 지도
    mg.clearRect(0, 0, 120, 120);
    mg.strokeStyle = 'rgba(255,255,255,.75)'; mg.lineWidth = 4; mg.lineJoin = 'round'; mg.beginPath();
    for (let i = 0; i <= N; i += 6) { const k = i % N; i ? mg.lineTo(mx(T.x[k]), mz(T.z[k])) : mg.moveTo(mx(T.x[k]), mz(T.z[k])); }
    mg.stroke();
    for (const [, o] of ghosts) { mg.fillStyle = '#cbd5e1'; mg.beginPath(); mg.arc(mx(o.x), mz(o.z), 3, 0, 7); mg.fill(); }
    for (const b of bots) { mg.fillStyle = '#cbd5e1'; mg.beginPath(); mg.arc(mx(b.x), mz(b.z), 3, 0, 7); mg.fill(); }
    mg.fillStyle = carColor(opt.me.c); mg.strokeStyle = '#fff'; mg.lineWidth = 2; mg.beginPath(); mg.arc(mx(car.x), mz(car.z), 5, 0, 7); mg.fill(); mg.stroke();
  }

  raf = requestAnimationFrame(frame);

  return {
    countdown,
    get fin() { return car.fin; },
    get fps() { return fps; },
    message(s) { msg.textContent = s || ''; msg.classList.toggle('show', !!s); },
    destroy() {
      cancelAnimationFrame(raf); eng.stop();
      removeEventListener('resize', resize); ins.forEach((x) => x.destroy()); removeEventListener('deviceorientation', onTilt);
      renderer.dispose(); scene.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map && m.map.dispose(); m.dispose(); }); } });
      el.innerHTML = '';
    },
  };
}

function injectCss() {
  if (document.getElementById('r3css')) return;
  const s = document.createElement('style'); s.id = 'r3css';
  s.textContent = `
.r3-wrap{position:fixed;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#000}
.r3-cv{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:0}
.r3-wrap{height:100vh;height:100dvh;bottom:auto}.r3-wrap>:not(canvas){z-index:2}.r3-btn,.r3-side{transform:translateZ(0)}
.r3-hud{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 56px);display:flex;align-items:flex-start;gap:8px;padding:0 12px;pointer-events:none;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6)}
.r3-place{background:rgba(0,0,0,.42);border-radius:14px;padding:6px 12px}
.r3-place b{font-size:38px;font-weight:900;line-height:1}
.r3-place span{font-size:16px;opacity:.85}
.r3-lap{background:rgba(0,0,0,.42);border-radius:14px;padding:6px 12px;display:flex;flex-direction:column;align-items:center;font-size:12px}
.r3-lap b{font-size:22px}
.r3-map{margin-left:auto;width:96px;height:96px;background:rgba(0,0,0,.42);border-radius:14px}
.r3-spd{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 28px);width:34%;height:10px;border-radius:9px;background:rgba(0,0,0,.4);overflow:hidden;pointer-events:none}
.r3-spd i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22d3ee,#a855f7);border-radius:9px;transition:width .1s}
.r3-spd i.boost{background:linear-gradient(90deg,#ffb300,#ff3d00)}
.r3-btn{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);width:min(34vw,150px);height:min(34vw,150px);border-radius:28px;border:2px solid rgba(255,255,255,.35);background:rgba(15,20,40,.35);color:#fff;display:flex;align-items:center;justify-content:center;touch-action:none}
.r3-btn.l{left:14px}.r3-btn.r{right:14px}
.r3-btn.on{background:rgba(255,255,255,.35);transform:scale(.96)}
.r3-side{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 30px + min(34vw,150px));width:min(34vw,150px);height:60px;border-radius:20px;border:2px solid rgba(255,255,255,.35);background:rgba(15,20,40,.35);color:#fff;font-size:19px;font-weight:900;touch-action:none;font-family:inherit}
.r3-side.l{left:14px;opacity:.6}.r3-side.r{right:14px}
.r3-side.has{opacity:1;background:rgba(250,204,21,.9);color:#111;box-shadow:0 0 24px rgba(250,204,21,.7)}
.r3-side.on{background:rgba(255,255,255,.35);transform:scale(.96)}
.r3-tilt{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 50px);border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.35);color:#fff;border-radius:999px;padding:7px 12px;font-size:13px}
.r3-tilt.on{background:rgba(124,92,255,.6)}
.r3-big{position:absolute;left:0;right:0;top:34%;text-align:center;font-size:96px;font-weight:900;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35),0 0 30px rgba(124,92,255,.8);pointer-events:none;opacity:0}
.r3-big.show{animation:r3pop 1s ease-out forwards}
.r3-ink{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(circle at 30% 40%,#0b0b12 0 18%,transparent 19%),radial-gradient(circle at 68% 55%,#0b0b12 0 22%,transparent 23%),radial-gradient(circle at 50% 75%,#0b0b12 0 14%,transparent 15%)}
.r3-ink.on{animation:r3ink 2.2s ease-out forwards}
.r3-fx{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .35s,box-shadow .35s}
.r3-fx.boost{opacity:1;box-shadow:inset 0 0 70px 14px rgba(255,110,0,.55);background:repeating-conic-gradient(from 0deg at 50% 60%,rgba(255,255,255,.22) 0 .7deg,transparent .7deg 7deg);-webkit-mask:radial-gradient(circle at 50% 60%,transparent 42%,#000 85%);mask:radial-gradient(circle at 50% 60%,transparent 42%,#000 85%);animation:r3spd .25s linear infinite}
.r3-fx.shield{opacity:1;box-shadow:inset 0 0 60px 10px rgba(56,232,255,.5)}
@keyframes r3spd{to{transform:rotate(3deg)}}
.r3-flash{position:absolute;inset:0;pointer-events:none;opacity:0;box-shadow:inset 0 0 120px 30px var(--c,#fff)}
.r3-flash.on{animation:r3fl .5s ease-out}@keyframes r3fl{0%{opacity:.95}100%{opacity:0}}@keyframes r3ink{0%,55%{opacity:.95}100%{opacity:0}}
.r3-big.go{color:#ffe14d}.r3-big.lap{font-size:56px}
@keyframes r3pop{0%{transform:scale(.3);opacity:0}25%{transform:scale(1.15);opacity:1}70%{opacity:1}100%{transform:scale(1);opacity:0}}
.r3-msg{position:absolute;left:16px;right:16px;top:44%;text-align:center;color:#fff;font-size:22px;font-weight:800;background:rgba(0,0,0,.5);border-radius:18px;padding:16px;display:none}
.r3-msg.show{display:block}
`;
  document.head.appendChild(s);
}
