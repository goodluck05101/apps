// 우리 반 3D 미식축구 (팀전) — 공을 든 채 상대 끝 구역까지 달리면 득점. 버튼은 뺏기와 패스
import { THREE, stage, controls, HUD, texts, walk, turn, crowd, css } from './kit.js?v=14';
import { makeHero, nameTag } from './br3d.js?v=14';
import { teamColor, teamName } from './arena.js';
import { beep, vibrate } from '../common.js';
import { tap } from './input.js';

import { FX, FZ, GW, BR, REACH, BAR, socSpawn as spawnAt, socClamp as clampP, homePos } from './fields.js?v=6';
const SPEED = 10.5;

function pitchTex(p, c0, c1, sp) {
  const c = document.createElement('canvas'); c.width = 680; c.height = 420;
  const g = c.getContext('2d'), base = new THREE.Color(p.ground), lite = base.clone().offsetHSL(0, 0, 0.05);
  if (sp === 'bask' || sp === 'volley') return courtTex(c, g, c0, c1, sp);
  if (sp === 'base') return baseTex(c, g, base, lite);
  for (let i = 0; i < 10; i++) { g.fillStyle = '#' + (i % 2 ? base : lite).getHexString(); g.fillRect(i * 68, 0, 68, 420); }
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4;
  g.strokeRect(4, 4, 672, 412); g.beginPath(); g.moveTo(340, 4); g.lineTo(340, 416); g.stroke();
  g.beginPath(); g.arc(340, 210, 60, 0, 7); g.stroke();
  
  g.fillStyle = '#fff'; g.beginPath(); g.arc(340, 210, 5, 0, 7); g.fill();
  if (sp === 'soc') for (const e of [4, 676]) {   // 축구: 페널티 구역, 골 구역, 페널티 점과 반원
    const d = e < 340 ? 1 : -1; g.strokeRect(d > 0 ? e : e - 120, 80, 120, 260); g.strokeRect(d > 0 ? e : e - 45, 150, 45, 120);
    g.beginPath(); g.arc(e + d * 85, 210, 4, 0, 7); g.fill(); g.beginPath(); g.arc(e + d * 85, 210, 60, d > 0 ? -0.93 : Math.PI - 0.93, d > 0 ? 0.93 : Math.PI + 0.93); g.stroke();
  }
  if (sp === 'foot') { g.lineWidth = 2; for (let x = 100; x < 600; x += 40) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 416); g.stroke(); } g.font = 'bold 26px sans-serif'; g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'center'; for (let i = 1; i < 6; i++) { const x = 100 + i * 80 - 40; g.fillText(String(Math.min(i, 6 - i) * 10), x, 40); g.fillText(String(Math.min(i, 6 - i) * 10), x, 395); } }
  if (sp === 'base') {   // 야구: 흙 내야, 베이스 길, 파울선
    g.fillStyle = '#c08457'; g.beginPath(); g.moveTo(40, 210); g.lineTo(210, 60); g.lineTo(390, 210); g.lineTo(210, 360); g.closePath(); g.fill();
    g.fillStyle = '#' + base.getHexString(); g.beginPath(); g.moveTo(110, 210); g.lineTo(210, 130); g.lineTo(310, 210); g.lineTo(210, 290); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(70, 210); g.lineTo(480, -200); g.moveTo(70, 210); g.lineTo(480, 620); g.stroke();
  }
  // 끝 구역: 상대 팀 색 구역까지 공을 들고 달려요
  if (sp === 'foot') for (const [x, c] of [[0, c0], [630, c1]]) { g.globalAlpha = 0.55; g.fillStyle = c; g.fillRect(x, 0, 50, 420); g.globalAlpha = 0.25; g.fillStyle = '#fff'; for (let y = 0; y < 420; y += 40) g.fillRect(x, y, 50, 14); g.globalAlpha = 1; g.strokeRect(x === 0 ? 50 : 630, 4, 0.1, 412); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function baseTex(c, g, base, lite) {   // 야구장: 잔디 외야, 부채꼴 흙 내야, 타석과 홈 플레이트, 투수 마운드, 파울선
  const G1 = '#' + base.getHexString(), G2 = '#' + lite.getHexString(), D = '#c58a55', HX = 70, HZ = 210;
  for (let i = -20; i < 40; i++) { g.fillStyle = i % 2 ? G1 : G2; g.beginPath(); g.moveTo(HX + i * 34, 0); g.lineTo(HX + i * 34 + 34, 0); g.lineTo(HX + i * 34 + 34 - 420, 420); g.lineTo(HX + i * 34 - 420, 420); g.fill(); }
  g.fillStyle = '#a5683a'; g.fillRect(652, 0, 28, 420);   // 담장 앞 흙길
  g.fillStyle = D; g.beginPath(); g.moveTo(HX, HZ); g.arc(HX, HZ, 300, -Math.PI / 4, Math.PI / 4); g.closePath(); g.fill();   // 내야 흙
  g.fillStyle = G1; g.beginPath(); g.moveTo(HX + 45, HZ); g.lineTo(210, 125); g.lineTo(330, HZ); g.lineTo(210, 295); g.closePath(); g.fill();   // 내야 잔디
  g.fillStyle = D; g.beginPath(); g.arc(240, HZ, 24, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(236, HZ - 8, 6, 16);   // 투수 마운드
  g.beginPath(); g.arc(HX, HZ, 36, 0, 7); g.fillStyle = D; g.fill();   // 홈 둘레 흙
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(HX, HZ); g.lineTo(HX + 520, HZ - 520); g.moveTo(HX, HZ); g.lineTo(HX + 520, HZ + 520); g.stroke();   // 파울선
  g.lineWidth = 3; g.strokeRect(HX - 22, HZ - 30, 14, 24); g.strokeRect(HX - 22, HZ + 6, 14, 24);   // 타석 두 칸
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(HX - 6, HZ - 7); g.lineTo(HX + 2, HZ - 7); g.lineTo(HX + 8, HZ); g.lineTo(HX + 2, HZ + 7); g.lineTo(HX - 6, HZ + 7); g.closePath(); g.fill();   // 홈 플레이트
  for (const [x, y] of [[210, 110], [350, HZ], [210, 310]]) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); }   // 1·2·3루
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function courtTex(c, g, c0, c1, sp) {   // 실내 코트: 농구는 나무 바닥, 배구는 주황 코트
  if (sp === 'bask') {
    for (let y = 0; y < 420; y += 21) { g.fillStyle = (y / 21) % 2 ? '#d8a065' : '#cf955a'; g.fillRect(0, y, 680, 21); }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.strokeRect(4, 4, 672, 412);
    g.beginPath(); g.moveTo(340, 4); g.lineTo(340, 416); g.stroke(); g.beginPath(); g.arc(340, 210, 36, 0, 7); g.stroke();
    for (const [e, cl] of [[4, c0], [676, c1]]) {
      const dir = e < 340 ? 1 : -1, hx = e + dir * 26;
      g.globalAlpha = 0.45; g.fillStyle = cl; g.fillRect(dir > 0 ? e : e - 120, 150, 120, 120); g.globalAlpha = 1;
      g.strokeRect(dir > 0 ? e : e - 120, 150, 120, 120); g.beginPath(); g.arc(e + dir * 120, 210, 36, 0, 7); g.stroke();
      g.beginPath(); g.arc(hx, 210, 130, -Math.PI / 2, Math.PI / 2, dir < 0); g.stroke();
    }
  } else {
    g.fillStyle = '#2f6fb3'; g.fillRect(0, 0, 680, 420); g.fillStyle = '#e8853d'; g.fillRect(24, 24, 632, 372);
    g.globalAlpha = 0.18; g.fillStyle = c0; g.fillRect(24, 24, 316, 372); g.fillStyle = c1; g.fillRect(340, 24, 316, 372); g.globalAlpha = 1;
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(24, 24, 632, 372);
    g.beginPath(); g.moveTo(340, 24); g.lineTo(340, 396); g.moveTo(250, 24); g.lineTo(250, 396); g.moveTo(430, 24); g.lineTo(430, 396); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function ballTex(sp) {   // 종목마다 다른 공 무늬
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  if (sp === 'bask') { g.fillStyle = '#e8701f'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#2a1408'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(128, 32); for (const x of [32, 96]) { g.moveTo(x, 0); g.lineTo(x, 64); } g.stroke(); }
  else if (sp === 'volley') { for (let i = 0; i < 6; i++) { g.fillStyle = ['#fff', '#2563eb', '#facc15'][i % 3]; g.fillRect(0, i * 11, 128, 11); } }
  else if (sp === 'base') { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#dc2626'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= 128; x += 4) { const y = 32 + Math.sin(x / 128 * Math.PI * 4) * 16; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  else if (sp === 'foot') { g.fillStyle = '#7a3e1a'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#fff'; g.fillRect(44, 29, 40, 5); for (let x = 48; x < 84; x += 7) g.fillRect(x, 25, 3, 13); }
  else { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#111'; for (const [x, y] of [[16, 16], [48, 40], [80, 16], [112, 40], [16, 56], [80, 56], [48, 8], [112, 8]]) { g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); } g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function crowdTex(indoor) {   // 관중석: 앉은 사람들 색 점
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = indoor ? '#3b3f58' : '#4b5563'; g.fillRect(0, 0, 256, 64);
  const C = ['#ef4444', '#3b82f6', '#facc15', '#ffffff', '#22c55e', '#f97316', '#a855f7', '#f9a8d4'];
  for (let y = 4; y < 64; y += 10) for (let x = 3 + (y % 20 ? 4 : 0); x < 256; x += 8) { g.fillStyle = C[(x * 7 + y * 3) % C.length]; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
function stadium(scene, sp, c0, c1) {   // 멋진 경기장: 관중석, 광고판, 조명탑(밖) 또는 실내 벽
  const indoor = sp === 'bask' || sp === 'volley', grp = new THREE.Group(), tex = crowdTex(indoor);
  const stand = (len, x, z, ry) => { for (let i = 0; i < 3; i++) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(len / 16, 1); const m = new THREE.Mesh(new THREE.BoxGeometry(len, 2.2, 3), [0, 0, new THREE.MeshLambertMaterial({ color: 0x6b7280 }), 0, new THREE.MeshLambertMaterial({ map: t }), 0].map((q) => q || new THREE.MeshLambertMaterial({ color: 0x4b5563 }))); m.position.set(0, 1.1 + i * 2.2, -i * 3); const g2 = new THREE.Group(); g2.add(m); g2.position.set(x, 0, z); g2.rotation.y = ry; grp.add(g2); } };
  stand(FX * 2 + 14, 0, -(FZ + 9), 0);                         // 건너편 긴 관중석
  stand(FZ * 2 + 6, -(FX + 11), 0, Math.PI / 2); stand(FZ * 2 + 6, FX + 11, 0, -Math.PI / 2);   // 양 끝
  // 광고판: 두 팀 색이 번갈아요 (앞쪽은 낮아서 화면을 가리지 않아요)
  for (const z of [-(FZ + 3.2), FZ + 3.2]) for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry((FX * 2) / 8 - 0.4, 0.9, 0.3), new THREE.MeshLambertMaterial({ color: new THREE.Color(i % 2 ? c1 : c0), emissive: new THREE.Color(i % 2 ? c1 : c0), emissiveIntensity: 0.35 })); m.position.set(-FX + (i + 0.5) * (FX * 2) / 8, 0.45, z); grp.add(m); }
  if (!indoor) for (const x of [-(FX + 12), FX + 12]) for (const z of [-(FZ + 12), FZ + 14]) {   // 조명탑
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 20, 8), new THREE.MeshLambertMaterial({ color: 0x9ca3af })); pole.position.set(x, 10, z); grp.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff7d6 })); lamp.position.set(x, 20.5, z); lamp.lookAt(0, 0, 0); grp.add(lamp);
  } else for (const x of [-(FX + 6), FX + 6]) {   // 실내: 큰 깃발과 점수판 기둥
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(6, 9), new THREE.MeshLambertMaterial({ color: new THREE.Color(x < 0 ? c0 : c1), side: THREE.DoubleSide })); ban.position.set(x, 9, -(FZ + 4)); grp.add(ban);
  }
  if (sp === 'base') {   // 외야 담장
    const fence = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, FZ * 2), new THREE.MeshLambertMaterial({ color: 0x166534 })); fence.position.set(FX + 0.4, 1.2, 0); grp.add(fence);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, FZ * 2), new THREE.MeshLambertMaterial({ color: 0xfacc15 })); top.position.set(FX + 0.4, 2.5, 0); grp.add(top);
  }
  scene.add(grp);
}
function netMesh(scene) {   // 배구 네트: 그물, 흰 띠, 기둥
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); g.strokeStyle = '#f8fafc'; g.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 32); g.stroke(); } for (let y = 0; y <= 32; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c), net = new THREE.Mesh(new THREE.PlaneGeometry(FZ * 2, 1.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  net.rotation.y = Math.PI / 2; net.position.set(0, 2.2, 0); scene.add(net);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, FZ * 2), new THREE.MeshLambertMaterial({ color: 0xffffff })); band.position.set(0, 3.05, 0); scene.add(band);
  for (const z of [-(FZ + 0.5), FZ + 0.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.3, 8), new THREE.MeshLambertMaterial({ color: 0x1e293b })); p.position.set(0, 1.65, z); scene.add(p); }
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
function pose(g, a, now) {   // 몸 동작: 차기 k, 점프 j, 몸 날려 받기 d, 두 손 위로 u, 몸 내밀기 r, 던지기 p, 휘두르기 s
  g.position.y = 0; if (!a) return; const t = (now - a[1]) / 1000; if (t > 0.6 || t < 0) return;
  const s = Math.sin(t / 0.6 * Math.PI), u = g.userData, L = u.legs || [], A = u.arms || [], up = (v) => { if (A[0]) A[0].rotation.x = A[1].rotation.x = v; };
  if (a[0] === 'k') { if (L[0]) { L[0].rotation.x = -1.5 * s; L[1].rotation.x = 0.3 * s; } }
  else if (a[0] === 'j') { g.position.y = 1.7 * s; if (L[0]) L[0].rotation.x = L[1].rotation.x = 0.6 * s; up(-2.9 * s); }
  else if (a[0] === 'd') { g.rotation.z = 1.25 * s; g.position.y = -0.2 * s; up(-1.6 * s); }
  else if (a[0] === 'u') { up(-2.8 * s); g.position.y = 0.4 * s; }
  else if (a[0] === 'r') { g.rotation.x = 0.5 * s; up(-1.5 * s); }
  else if (a[0] === 'p') { if (A[1]) A[1].rotation.x = -3 + 4 * (t / 0.6); }
  else if (a[0] === 's' && u.bat) u.bat.rotation.z = -0.9 + Math.min(1, t / 0.3) * 2.6;
}
const GUIDE = {
  soc: ['조이스틱으로 달리면 공을 몰고 가요', '슛: 길게 누를수록 세게 · 공이 멀면 태클', '패스: 짧게 땅볼, 길게 띄우기 · 사람을 걸면 반칙'],
  foot: ['공을 들고 끝 구역까지 달리면 터치다운', '상대 공은 가까이 가서 버튼으로 뺏어요', '패스: 고른 친구에게 정확히 날아가요'],
  bask: ['슛: 골대까지 거리에 맞게 길게 누르기', '멀리서 넣으면 3점 · 24초 안에 슛', '공이 없을 때 버튼: 뺏기와 블록'],
  volley: ['하늘색 고리로 먼저 가서 버튼을 눌러요', '1번째 리시브, 2번째 토스, 3번째 공격', '공격: 짧게 페인트, 길게 강스파이크'],
  base: ['타자: 눌렀다 떼면 치기, 계속 누르면 번트', '떼는 순간 조이스틱 위아래로 치는 방향', '투수: 짧게 직구, 길게 변화구'],
};
export function create(opt) {
  css();
  const ev0 = opt.ev; let myAct = null;   // 내 몸 동작은 바로 보여요
  opt.ev = ev0 && ((d) => { const c = d.pass ? (SP === 'soc' ? 'k' : 'u') : SP === 'base' ? (d.pitch ? 'p' : d.bunt ? 0 : 's') : SP === 'volley' ? (vk && Math.abs(P.x) < 4 ? 'j' : !vn ? 'd' : vn === 1 ? 'u' : 'j') : SP === 'bask' ? (d.shoot || sh ? 'j' : 'r') : d.tackle ? 'd' : SP === 'foot' ? 'r' : 'k'; if (c) myAct = [c, performance.now()]; ev0(d); });
  const el = opt.el, team = opt.team, pair = opt.pair || [0, 1], side = pair.indexOf(team), mine = side >= 0, SP = opt.sp || 'foot';
  const BB_PL = -(FX - 7), BB_POS = [[-10, 0], [-13, -11], [1, -5], [1, 5], [-13, 11], [16, -12], [22, 0], [16, 12], [7, -15], [7, 15], [28, -8], [28, 8]], ACT = { soc: '슛', foot: '뺏기', bask: '뺏기', volley: '받기', base: '치기' }[SP];
  const S = stage(el, HUD(`<span id="s0" style="--c:${teamColor(pair[0])}" class="${side === 0 ? 'mine' : ''}"><i></i>${teamName(pair[0])} <b>0</b></span><span id="stm">3:00</span><span id="s1" style="--c:${teamColor(pair[1])}" class="${side === 1 ? 'mine' : ''}"><i></i>${teamName(pair[1])} <b>0</b></span>`, ACT), opt.theme);
  const { scene, cam, p } = S, T = texts(el);
  // 경기장
  const out = new THREE.Mesh(new THREE.PlaneGeometry(FX * 2 + 40, FZ * 2 + 40), new THREE.MeshLambertMaterial({ color: p.sand }));
  out.rotation.x = -Math.PI / 2; out.position.y = -0.03; scene.add(out);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(FX * 2, FZ * 2), new THREE.MeshLambertMaterial({ map: pitchTex(p, teamColor(pair[0]), teamColor(pair[1]), SP) }));
  pitch.rotation.x = -Math.PI / 2; scene.add(pitch);
  const wallM = new THREE.MeshLambertMaterial({ color: p.crate });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(FX * 2 + 2, 0.8, 0.5), wallM); w.position.set(0, 0.4, s * (FZ + 0.6)); scene.add(w);
    for (const zs of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, FZ - GW), wallM); e.position.set(s * (FX + 0.6), 0.4, zs * (GW + (FZ - GW) / 2)); scene.add(e); }
  }
  if (SP === 'foot' || SP === 'soc') { goal(scene, -1, teamColor(pair[0])); goal(scene, 1, teamColor(pair[1])); }
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); scene.add(m); return m; };
  if (SP === 'bask') for (const sd of [-1, 1]) {   // 골대: 기둥, 백보드, 주황 링
    const hx = sd * (FX - 3), t = sd < 0 ? pair[1] : pair[0];
    box(0.4, 5, 0.4, 0x6b7280, hx + sd * 1.6, 2.5, 0); box(0.25, 2.4, 3.6, 0xffffff, hx + sd * 1.1, 5, 0).material.color.set(teamColor(t));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 6, 20), new THREE.MeshLambertMaterial({ color: 0xf97316 })); rim.rotation.x = Math.PI / 2; rim.position.set(hx, 4.2, 0); scene.add(rim);
  }
  if (SP === 'volley') netMesh(scene);
  stadium(scene, SP, teamColor(pair[0]), teamColor(pair[1]));
  if (SP === 'base') { box(1.2, 0.1, 1.2, 0xffffff, BB_PL, 0.05, 0); box(2.4, 0.4, 2.4, 0xc08457, -(FX - 24), 0.2, 0); for (const [x, z] of [[BB_PL + 14, -10], [BB_PL + 28, 0], [BB_PL + 14, 10]]) box(1, 0.1, 1, 0xffffff, x, 0.05, z); }
  const ldDot = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: SP === 'volley' ? 0x22d3ee : 0xffe14d, transparent: true, opacity: 0.9, depthWrite: false })); ldDot.rotation.x = -Math.PI / 2; ldDot.visible = false; scene.add(ldDot);
  const ldRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 32), new THREE.MeshBasicMaterial({ color: SP === 'volley' ? 0x22d3ee : 0xffe14d, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })); ldRing.rotation.x = -Math.PI / 2; ldRing.visible = false; scene.add(ldRing);
  let vk = 0, sh = 0, pt = 0, pw = 0, lastNs = -2, ld = 0, bt = -1, bid = 0, bmN = -1, vn = 0, vs = -1, bs = [], nx = 0;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR, 20, 14), new THREE.MeshLambertMaterial({ map: ballTex(SP) }));
  if (SP === 'base') ball.scale.setScalar(0.5); if (SP === 'foot') ball.scale.set(1, 1, 1.6); if (SP === 'volley') ball.scale.setScalar(0.85);
  const bsh = new THREE.Mesh(new THREE.CircleGeometry(BR, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
  bsh.rotation.x = -Math.PI / 2; bsh.position.y = 0.03; scene.add(ball, bsh);
  // 공 위 화살표(멀리서도 보여요)
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0xffe14d })); pin.rotation.x = Math.PI; scene.add(pin);
  const arM = new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.9, depthWrite: false });
  const arrow = new THREE.Group(), shaft = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.5), arM), head = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 3), arM);
  head.rotation.z = -Math.PI / 2; arrow.add(shaft, head); arrow.visible = false; scene.add(arrow);
  const aring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.7, 28), arM); aring.rotation.x = -Math.PI / 2; aring.visible = false; scene.add(aring);

  const tkM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  const tkA = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 3), tkM); tkA.geometry.rotateX(Math.PI / 2); tkA.visible = false; scene.add(tkA);
  const tRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 28), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  tRing.rotation.x = -Math.PI / 2; tRing.visible = false; scene.add(tRing);
  const hero = makeHero(Math.max(0, team));
  const noGun = (h) => { h.userData.gun.visible = false; h.userData.arms[1].rotation.x = 0; return h; };
  noGun(hero); if (mine) scene.add(hero);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; hero.add(ring);
  const sp = spawnAt(Math.max(0, side), opt.slot || 0), P = { x: sp.x, z: sp.z, h: sp.h, cd: 0, kick: 0, lock: 0, rs: 0, lunge: 0, fall: 0, wob: 0, tk: 0 };
  const LV = [[2, 0.6], [1, 1], [0.3, 1.4]][opt.lv ?? 1] || [1, 1], RR = REACH + LV[0];   // 뺏기 난이도: 닿는 거리, 헛손질 넘어짐(초)
  let ko = opt.ko == null ? -1 : opt.ko, sv = 0;
  function home() {   // 종목마다 시작·득점 뒤 제자리
    if (SP === 'base') { if (side !== bt && mine) field(); return; }
    const q = mine && homePos(SP, side, opt.slot || 0, ko, sv === opt.me.id); if (q) { P.x = q[0]; P.z = q[1]; P.h = q[2]; sendT = 9; }
  }
  const R0 = opt.resume; if (R0 && R0.x != null && mine) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; }
  const batGeo = new THREE.CylinderGeometry(0.11, 0.2, 2, 10), batMat = new THREE.MeshLambertMaterial({ color: 0xd9a05b, emissive: 0x3a2008 });
  const addBat = (h) => { const piv = new THREE.Group(), b = new THREE.Mesh(batGeo, batMat); b.position.y = 1; piv.add(b); piv.position.set(0.55, 1.35, 0.1); piv.rotation.set(-0.4, 0, -0.9); piv.visible = false; h.add(piv); h.userData.bat = piv; return h; };   // 야구 방망이: 크게, 밝은 나무색
  if (SP === 'base') { addBat(hero);   // 스트라이크존: 홈 플레이트 위 네모
    const zg = new THREE.Group(), zp = new THREE.PlaneGeometry(2.2, 1.4); zg.add(new THREE.Mesh(zp, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })), new THREE.LineSegments(new THREE.EdgesGeometry(zp), new THREE.LineBasicMaterial({ color: 0xffffff })));
    zg.rotation.y = Math.PI / 2; zg.position.set(-(FX - 7) + 0.4, 1.25, 0); scene.add(zg); }
  const others = crowd(scene, (id, n) => { const t = opt.teams[id]; if (t == null || !pair.includes(t)) return null; const g = noGun(makeHero(t)); g.add(nameTag(n, teamColor(t))); if (SP === 'base') addBat(g); return { g }; });

  const C = controls(el, kick);
  const actL = document.createElement('span'); actL.style.position = 'relative'; actL.style.zIndex = '1'; actL.textContent = C.act.textContent; C.act.textContent = ''; C.act.appendChild(actL);
  for (const ev of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) C.act.addEventListener(ev, release);
  const kup = (e) => { if (e.code === 'Space') release(); }; addEventListener('keyup', kup);
  const chBar = document.createElement('i'); chBar.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(239,68,68,.75);border-radius:0 0 999px 999px;pointer-events:none'; C.act.appendChild(chBar);
  // 패스·스피드 버튼 (슛 버튼 위에 세로로)
  if (!document.getElementById('sc3css')) { const st = document.createElement('style'); st.id = 'sc3css'; st.textContent = `.sc3-b{position:absolute;right:calc(18px + (min(30vw,128px) - min(21vw,86px)) / 2);width:min(21vw,86px);height:min(21vw,86px);border-radius:50%;border:2px solid rgba(255,255,255,.5);color:#fff;font-size:min(5vw,20px);font-weight:900;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;z-index:5}.sc3-b.on{transform:scale(.94)}.sc3-pass{bottom:calc(env(safe-area-inset-bottom,0px) + 34px + min(30vw,128px));background:rgba(34,211,238,.55)}.sc3-run{bottom:calc(env(safe-area-inset-bottom,0px) + 46px + min(30vw,128px) + min(21vw,86px));background:rgba(52,211,153,.55)}.sc3-run i{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.5)}.sc3-b span{position:relative}.sc3-run.go{background:rgba(52,211,153,.95);color:#062}@media (orientation:landscape) and (max-height:500px){.sc3-pass{right:calc(30px + min(30vw,128px));bottom:calc(env(safe-area-inset-bottom,0px) + 22px)}.sc3-run{right:calc(30px + min(30vw,128px));bottom:calc(env(safe-area-inset-bottom,0px) + 34px + min(21vw,86px))}}.sc3-pass:not(.ready){opacity:.45}.sc3-pass.ready{box-shadow:0 0 0 3px #ffe14d,0 0 18px #ffe14d}`; document.head.appendChild(st); }
  const wrapEl = el.querySelector('.b3-wrap') || el;
  const passB = document.createElement('button'); passB.className = 'sc3-b sc3-pass'; passB.innerHTML = '<span>패스</span>'; wrapEl.appendChild(passB);
  let paT0 = 0; tap(passB, () => { paT0 = performance.now(); vibrate(8); }); for (const e of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) passB.addEventListener(e, () => { if (!paT0) return; const held = performance.now() - paT0; paT0 = 0; pass(held > 400); }); if (!mine || SP === 'volley' || SP === 'base') passB.style.display = 'none';
  // 공을 든 내 폰: 수비가 닿는 거리에 오면 화면 테두리가 주황으로 깜빡여요
  const warnEl = document.createElement('div'); warnEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:5;border-radius:inherit;box-shadow:inset 0 0 0 6px #f97316,inset 0 0 36px rgba(249,115,22,.55);opacity:0;transition:opacity .08s'; wrapEl.appendChild(warnEl);
  // 패스 받을 친구: 내가 보는 쪽에 가까운 우리 팀 친구
  let tgt = null;
  function allO() {   // 친구들 + 칠판이 움직이는 봇
    const o = Object.assign({}, opt.others ? opt.others() : {}), bt2 = lastRaw && lastRaw.bots;
    if (bt2) for (const id in bt2) { const q = bt2[id]; o[id] = ['봇 ' + (+id.split('~')[2] + 1), 0, { x: q[0], z: q[1], h: q[2] }]; }
    for (const id in o) if (id !== '_b' && id !== opt.me.id && opt.teams[id] == null) delete o[id];   // 교체로 나간 친구는 안 보여요
    return o;
  }
  function pickTarget() {
    const all = allO(); let best = null, bs = 1e9;
    for (const id in all) {
      if (id === opt.me.id || id === '_b' || opt.teams[id] !== team) continue; const d = (all[id] || [])[2]; if (!d || d.x == null) continue;
      const L = Math.hypot(d.x - P.x, d.z - P.z); if (L < 2) continue;
      let df = Math.atan2(d.x - P.x, d.z - P.z) - P.h; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
      const sc2 = Math.abs(df) * 14 + L * 0.2; if (sc2 < bs) { bs = sc2; best = { id, x: d.x, z: d.z, L }; }
    }
    return best;
  }
  function pass(lob) {
    if (!mine || ph !== 'play' || over || P.cd > 0 || P.fall > 0) return;
    if ((SP === 'soc' ? Math.hypot(shown.x - P.x, shown.z - P.z) > 3.2 : own !== opt.me.id) || !tgt) { beep(220, 0.06, 'sawtooth', 0.03); return; }
    P.cd = 0.4; P.kick = 0.2; P.h = Math.atan2(tgt.x - P.x, tgt.z - P.z);
    opt.ev && opt.ev({ kick: 0, pass: 1, to: tgt.id, lob: lob ? 1 : 0 }); beep(lob ? 820 : 640, 0.07, 'triangle', 0.05); vibrate(lob ? 30 : 20);
  }
  // 터지는 고리 효과 (뺏기·득점)
  const ringG = new THREE.RingGeometry(0.8, 1, 36), bursts = [];
  function burst(x, z, c, big) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.2, z); scene.add(m); bursts.push({ m, t: 0, big }); }
  let shake = 0;
  let acs = {}, sk = -1, ph = 'wait', tEnd = 0, over = false, B = { x: 0, z: 0, y: 0, vx: 0, vz: 0 }, recv = 0, lastRaw = null, seenGoals = -1, sendT = 0, hudT = 0, gg = 0, own = null;
  let vZk = -1, fspot = null; const spotM = new THREE.Mesh(new THREE.RingGeometry(6.4, 7, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })); spotM.rotation.x = -Math.PI / 2; spotM.visible = false; scene.add(spotM);
  const shown = new THREE.Vector3(), hist = [];
  home(); if (R0 && R0.x != null && mine) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; }
  function field() {   // 야구 수비: 투수, 내야, 외야 자리로 가요
    const k2 = Math.max(0, Object.keys(opt.teams).filter((x) => opt.teams[x] === team).sort().indexOf(opt.me.id)), q = BB_POS[k2 % BB_POS.length];
    P.x = q[0] + (k2 >= BB_POS.length ? 2 : 0); P.z = q[1]; P.h = -Math.PI / 2; sendT = 9;
    fspot = [P.x, P.z, k2 <= 4 ? 10 : 13]; spotM.position.set(P.x, 0.08, P.z); spotM.scale.setScalar(fspot[2] / 7); T.big('수비: ' + (['투수', '1루수', '2루수', '유격수', '3루수', '우익수', '중견수', '좌익수'][k2] || '외야수'), 'go');   // 내 수비 자리는 저절로 정해져요
  }
  // 길게 누를수록 세게: 축구 슛, 농구 슛, 배구 스파이크 (손을 떼면 나가요)
  let chT0 = 0, chStep = 0, buntSent = false, pred = null;
  const isPitcher = () => SP === 'base' && pt === opt.me.id && pw, isBatter = () => SP === 'base' && bid === opt.me.id;
  const canCharge = () => mine && ph === 'play' && !over && P.cd <= 0 && (SP === 'soc' ? Math.hypot(shown.x - P.x, shown.z - P.z) <= 3.2 : SP === 'bask' ? own === opt.me.id : SP === 'volley' ? vs === side && vn >= 1 && !(vk && Math.abs(P.x) < 4) : SP === 'base' ? isBatter() || isPitcher() : false);
  const aimOf = () => { const iz = C.get()[1]; return iz < -0.35 ? -1 : iz > 0.35 ? 1 : 0; };   // 손 뗄 때 조이스틱을 위로·가운데·아래로: 화면 위쪽·가운데·아래쪽으로
  function release() {
    if (!chT0) return; const held = performance.now() - chT0, p = Math.max(0.2, Math.min(1, held / 900)); chT0 = 0; chStep = 0;
    if (!mine || ph !== 'play' || over) return;
    if (SP === 'base') {   // 야구: 짧게 = 스윙·직구, 길게 = 번트·변화구
      if (isPitcher()) { opt.ev && opt.ev({ pitch: held < 350 ? 'f' : 'c' }); vibrate(25); beep(held < 350 ? 900 : 600, 0.08, 'triangle', 0.05); return; }
      if (buntSent) { buntSent = false; return; }
      P.kick = 0.3; vibrate(30); beep(520, 0.06, 'triangle', 0.04); opt.ev && opt.ev({ swing: 1, aim: aimOf() }); return;
    }
    P.cd = 0.4; P.kick = 0.3; vibrate(20 + p * 40); beep(300 + p * 500, 0.08, 'triangle', 0.05);
    if (SP === 'soc') { const v = 16 + 26 * p; pred = { t0: performance.now(), x: shown.x, z: shown.z, vx: Math.sin(P.h) * v, vz: Math.cos(P.h) * v }; burst(shown.x, shown.z, 0xffffff); }   // 손을 떼는 순간 공이 바로 날아가 보여요
    opt.ev && opt.ev(SP === 'soc' ? { kick: +P.h.toFixed(2), p: +p.toFixed(2) } : SP === 'bask' ? { shoot: 1, p: +p.toFixed(2) } : { hit: 1, p: +p.toFixed(2), aim: aimOf() });
  }
  function kick() {   // 뺏기: 앞으로 몸을 날려요 (농구는 공을 들면 슛, 배구는 받기, 야구는 치기)
    if (!mine || ph !== 'play' || over || P.cd > 0) return;
    if (canCharge()) { chT0 = performance.now(); chStep = 0; buntSent = false; vibrate(8); beep(500, 0.04, 'sine', 0.03); return; }
    if (SP === 'soc') { const L = Math.hypot(shown.x - P.x, shown.z - P.z); if (L < 4.6) { P.cd = 0.7; P.lunge = 0.25; P.kick = 0.3; vibrate(35); beep(180, 0.1, 'square', 0.05); opt.ev && opt.ev({ tackle: 1, h: +P.h.toFixed(2) }); } return; }   // 공 가까이에서 몸을 날려 태클
    if (SP === 'base') return;
    if (SP === 'volley' || SP === 'base') { P.cd = 0.35; P.kick = 0.3; beep(520, 0.06, 'triangle', 0.04); vibrate(15); opt.ev && opt.ev(SP === 'volley' ? { hit: 1 } : { swing: 1 }); return; }
    if (P.fall > 0 || own === opt.me.id) return;
    P.cd = 0.6; P.lunge = 0.22; P.kick = 0.3; beep(330, 0.06, 'square', 0.04); vibrate(15);
    if (Math.hypot(shown.x - P.x, shown.z - P.z) < RR + 3) opt.ev && opt.ev({ kick: +P.h.toFixed(2) });   // 가까우면 칠판이 판정해요 (넘어지지 않아요)
  }
  function fromBoard(now) {
    const b = opt.others && opt.others()['_b']; const d = b && b[2]; if (!d || d === lastRaw) return; lastRaw = d;
    if (d.b) { [B.x, B.z, B.y, B.vx, B.vz] = d.b; recv = now; const L = hist[hist.length - 1]; if (L && Math.hypot(L.x - B.x, L.z - B.z) > 14) hist.length = 0; hist.push({ t: now, x: B.x, z: B.z, y: B.y, vx: B.vx, vz: B.vz }); if (hist.length > 8) hist.shift(); }
    if ('o' in d) {
      const was = own, myId = opt.me.id; own = d.o || null;
      const stole = was && own && was !== own && opt.teams[was] !== opt.teams[own];
      if (stole) { burst(shown.x, shown.z, 0xffe14d); if (mine) shake = Math.max(shake, 0.25); }
      if (mine && was === myId && own && own !== myId) { T.big('뺏겼어요!', 'out'); beep(120, 0.25, 'sawtooth', 0.07); vibrate([60, 30, 60]); shake = 0.3; }
      else if (mine && own === myId && was !== myId) { if (stole) { T.big('쾅! 뺏었다', 'go'); beep(140, 0.18, 'square', 0.07); vibrate(50); shake = 0.4; P.tk = 0; } else { beep(760, 0.06, 'triangle', 0.05); vibrate(20); } }
    }
    if (d.sc) { el.querySelector('#s0 b').textContent = d.sc[0]; el.querySelector('#s1 b').textContent = d.sc[1]; }
    if (d.n != null) {
      if (seenGoals >= 0 && d.n > seenGoals && d.gl) {
        const ours = d.gl[0] === side; if (SP === 'soc' || SP === 'foot') { P.lock = 1.5; P.rs = 1.2; } else if (SP === 'volley') P.lock = 0.8;   // 축구·미식축구만 모두 제자리로 (농구·배구는 그 자리에서 계속)
        T.big(ours || !mine ? { soc: '골!', foot: '터치다운!', bask: '골인!', volley: '득점!', base: '득점!' }[SP] : '아쉬워요', ours || !mine ? 'go' : 'out'); burst(shown.x, shown.z, teamColor(pair[d.gl[0]]), 1); burst(shown.x, shown.z, 0xffffff, 1); shake = 0.35;
        T.msg(`${teamName(pair[d.gl[0]])} 득점${d.gl[1] ? '\n' + d.gl[1] : ''}`); setTimeout(() => !over && T.msg(''), 2200);
        if (ours) { beep(1200, 0.3, 'triangle', 0.08); vibrate([40, 40, 120]); } else beep(300, 0.2, 'sawtooth', 0.05);
      }
      seenGoals = d.n;
    }
    if ('ld' in d) ld = d.ld || 0; if ('vn' in d) { vn = d.vn || 0; vs = d.vs; }
    if ('ko' in d) ko = d.ko; vk = d.vk || 0; acs = d.ac || {}; sk = d.sk == null ? -1 : d.sk; sh = d.sh || 0; pt = d.pt || 0; pw = d.pw || 0; if (!mine && opt.bench && d.nsub != null && d.nsub !== lastNs) { lastNs = d.nsub; T.msg('교체 선수예요\n' + (d.nsub >= 0 ? `다음 교체까지 ${d.nsub}초 (점수가 나도 바뀌어요)` : '다음 교체 때 들어가요')); } if ('sv' in d && d.sv !== sv) { const was = sv; sv = d.sv; if (SP === 'volley' && (sv === opt.me.id || was === opt.me.id)) home(); }
    if (d.bs) bs = d.bs; if ('nx' in d) nx = d.nx;
    if ('bt' in d) { if (SP === 'base' && mine && d.bt !== bt && d.bt !== side) field(); const nb = d.bid || 0; if (SP === 'base' && mine && nb !== bid && nb === opt.me.id) { T.big('내 차례!', 'go'); T.msg('공이 홈 가까이 오면 치기를 눌러요'); setTimeout(() => !over && T.msg(''), 2500); vibrate(40); } bt = d.bt; bid = nb; }
    if (d.bmN != null && d.bmN !== bmN) { if (bmN >= 0 && d.bm) T.big(d.bm, /아웃|아깝|스트라이크|헛/.test(d.bm) ? 'out' : 'go'); bmN = d.bmN; }
    if (d.gg && !gg) { gg = 1; T.big('연장전', 'go'); T.msg('먼저 점수 내는 팀이 이겨요'); setTimeout(() => !over && T.msg(''), 2600); }
  }
  if (opt.bench) setTimeout(() => T.big('교체 시간', 'go'), 300);
  if (mine && GUIDE[SP]) {   // 시작할 때 조작 방법을 크게 보여 줘요 (누르면 닫혀요)
    const gd = document.createElement('div'); gd.style.cssText = 'position:absolute;left:50%;top:16%;transform:translateX(-50%);z-index:40;background:rgba(10,20,40,.86);color:#fff;padding:14px 18px;border-radius:16px;font-weight:800;font-size:clamp(15px,4.2vw,21px);line-height:1.5;text-align:center;word-break:keep-all;width:min(88vw,520px);box-shadow:0 8px 24px rgba(0,0,0,.4)';
    gd.innerHTML = '<div style="color:#ffe14d;margin-bottom:6px">조작 방법</div>' + GUIDE[SP].map((x) => '<div>' + x + '</div>').join(''); el.appendChild(gd); gd.onclick = () => gd.remove(); setTimeout(() => gd.remove(), 6500);
  }
  if (!mine) T.msg(opt.bench ? '교체 선수예요\n다음 교체 때 들어가요' : '이번 판은 구경해요.');
  const camPos = new THREE.Vector3(P.x, 26, P.z + 18);
  S.run((now, dt) => {
    fromBoard(now);
    if (P.rs > 0) { P.rs -= dt; if (P.rs <= 0) home(); }
    if (P.lock > 0) P.lock -= dt;
    if (P.tk > 0) { P.tk -= dt; if (P.tk <= 0 && own !== opt.me.id && mine) { P.fall = LV[1]; shake = 0.25; T.big('헛손질! 넘어졌어요', 'out'); beep(200, 0.1, 'sawtooth', 0.04); vibrate(30); } }
    P.fall -= dt; P.wob -= dt;
    const canMove = mine && ph === 'play' && !over && P.lock <= 0 && P.fall <= 0;
    const [ix, iz] = C.get(), im = Math.min(1, Math.hypot(ix, iz)); let moving = false;
    if (canMove && P.lunge > 0) { P.lunge -= dt; P.x += Math.sin(P.h) * 26 * dt; P.z += Math.cos(P.h) * 26 * dt; [P.x, P.z] = clampP(P.x, P.z); moving = true; }
    const batting = SP === 'base' && side >= 0 && side === bt;
    if (batting) {   // 야구 공격 팀: 타자는 홈에, 나머지는 옆줄에서 기다려요
      const k2 = Math.max(0, Object.keys(opt.teams).filter((x) => opt.teams[x] === team).sort().indexOf(opt.me.id));
      const me2 = opt.me.id, ob = bs.indexOf(me2), BS = [[BB_PL + 14, -10], [BB_PL + 28, 0], [BB_PL + 14, 10]];   // 타석, 루, 대기 타석, 더그아웃
      const [wx, wz] = bid === me2 ? [BB_PL - 1.5, -1.5] : ob >= 0 ? BS[ob] : nx === me2 ? [BB_PL - 5, -7] : [BB_PL - 3 + (k2 % 8) * 2.2, -(FZ - 2)];
      P.x += (wx - P.x) * Math.min(1, dt * 6); P.z += (wz - P.z) * Math.min(1, dt * 6); P.h = bid === opt.me.id || ob >= 0 ? Math.PI / 2 : 0;
    } else if (canMove && im > 0.1) { const a = Math.atan2(ix, iz); P.h = a; moving = true; const sp2 = SPEED * (P.wob > 0 ? 0.35 : 1) * (own === opt.me.id ? 0.8 : SP === 'soc' && Math.hypot(shown.x - P.x, shown.z - P.z) < 2 ? 0.85 : 1); P.x += Math.sin(a) * sp2 * im * dt; P.z += Math.cos(a) * sp2 * im * dt; [P.x, P.z] = clampP(P.x, P.z); if (SP === 'volley') P.x = side === 0 ? Math.min(-0.8, P.x) : Math.max(0.8, P.x); }
    P.cd -= dt; P.kick -= dt;
    if (SP === 'volley' && mine) {   // 배구: 내 구역이 저절로 정해져요. 밖으로 나가면 천천히 끌려 돌아와 몰려다니지 않아요
      const M = Object.keys(opt.teams).filter((x) => opt.teams[x] === team).sort(), n = Math.max(1, M.length), k = Math.max(0, M.indexOf(opt.me.id)), rows = Math.max(1, Math.ceil(n / 3)), r = Math.floor(k / 3), c = k % 3, cols = Math.min(3, n - r * 3) || 3;
      const dx = side ? 1 : -1, zx = dx * (rows === 1 ? 14 : 6 + (r / (rows - 1)) * 20), zz = cols === 1 ? 0 : (c - (cols - 1) / 2) * (30 / Math.max(1, cols - 1)) * 0.75, R = Math.max(8, 22 / rows);
      const free = sv === opt.me.id; spotM.visible = !free; spotM.position.set(zx, 0.08, zz); spotM.scale.setScalar(R / 7);
      if (!free) { const ex = P.x - zx, ez = P.z - zz, L = Math.hypot(ex, ez); if (L > R) { const pull = Math.min(L - R, 6.5 * dt); P.x -= ex / L * pull; P.z -= ez / L * pull; } }   // 구역 밖으로도 갈 수 있지만, 살짝 끌려 돌아와요
      if (k !== vZk) { vZk = k; T.big('내 자리: ' + ['왼쪽 앞', '가운데 앞', '오른쪽 앞', '왼쪽 뒤', '가운데 뒤', '오른쪽 뒤'][k] || '내 자리', 'go'); }
    }
    { const df = SP === 'base' && mine && fspot && bt >= 0 && bt !== side; spotM.visible = !!df; if (df) { const dx = P.x - fspot[0], dz = P.z - fspot[1], L = Math.hypot(dx, dz); const R = fspot[2] || 10; if (L > R) { P.x = fspot[0] + dx / L * R; P.z = fspot[1] + dz / L * R; } P.x = Math.max(P.x, BB_PL + 9); } }   // 수비는 내 자리 둘레 안에서만 움직여요
    hero.position.set(P.x, 0, P.z); turn(hero, P.h, Math.min(1, dt * 14));
    walk(hero, moving ? now / 85 : 0, moving);
    if (hero.userData.bat) { const bb = hero.userData.bat; bb.visible = bid === opt.me.id; bb.rotation.z = P.kick > 0 ? -0.9 + (0.3 - P.kick) * 9 : chT0 && !buntSent ? -1.2 : buntSent ? -1.57 : -0.9; }   // 스윙하면 방망이가 돌아요
    hero.rotation.x = P.fall > 0 ? -1.3 : P.lunge > 0 ? 0.6 : 0; hero.rotation.z = P.wob > 0 ? Math.sin(now / 50) * 0.35 : 0; pose(hero, myAct, now); if (SP === 'bask' && own === opt.me.id && hero.userData.arms) hero.userData.arms[1].rotation.x = -0.5 - Math.abs(Math.sin(now / 160)) * 0.6;   // 넘어짐·몸 날리기·비틀거림
    // 공: 받은 위치에서 조금 앞으로 내다봐요
    // 공: 칠판에서 받은 위치 두 개 사이를 이어서 부드럽게 움직여요 (조금 늦게 보여 줘요)
    const rt = now - (SP === 'base' ? 170 : 130), k = Math.min(1, dt * 18);
    let gx = B.x, gz = B.z, gy = B.y;
    if (hist.length) {
      let i = hist.length - 1; while (i > 0 && hist[i - 1].t > rt) i--;
      const a = hist[Math.max(0, i - 1)], b = hist[i];
      if (rt >= b.t) { const e = SP === 'bask' ? 0 : Math.min(0.12, (rt - b.t) / 1000); gx = b.x + b.vx * e; gz = b.z + b.vz * e; gy = b.y; }
      else if (a !== b && rt > a.t) { const f = (rt - a.t) / (b.t - a.t); gx = a.x + (b.x - a.x) * f; gz = a.z + (b.z - a.z) * f; gy = a.y + (b.y - a.y) * f; }
      else { gx = b.x; gz = b.z; gy = b.y; }
    } if (mine && own === opt.me.id && ph === 'play') { gx = P.x + Math.sin(P.h) * 0.8; gz = P.z + Math.cos(P.h) * 0.8; gy = SP === 'bask' ? Math.abs(Math.sin(now / 160)) * 1.1 : 0.9; }   // 공은 내 손에 붙어요
    else if (SP === 'bask' && own && !sh && ph === 'play') gy = Math.abs(Math.sin(now / 160)) * 1.1;   // 친구도 공을 튀기며 드리블해요
    if (pred) { const e = (now - pred.t0) / 1000; if (e > 0.3) pred = null; else { const f = Math.exp(-1.5 * e); gx = pred.x + pred.vx * (1 - f) / 1.5; gz = pred.z + pred.vz * (1 - f) / 1.5; } }
    shown.x += (gx - shown.x) * (pred ? 1 : k); shown.z += (gz - shown.z) * k; shown.y += (gy - shown.y) * k; if (SP === 'bask' && own && !sh) shown.y = gy;
    ball.position.set(shown.x, shown.y + BR, shown.z); ball.rotation.y += dt * 3;
    bsh.position.set(shown.x, 0.03, shown.z); pin.position.set(shown.x, shown.y + BR + 2.2 + Math.sin(now / 200) * 0.2, shown.z);
    const nearB = Math.hypot(shown.x - P.x, shown.z - P.z) < 3.2;
    C.act.classList.toggle('ready', SP === 'soc' ? canMove && nearB : SP === 'volley' ? !!ld && vs === side && Math.hypot(ld[0] - P.x, ld[1] - P.z) < 3.6 : SP === 'base' ? bid === opt.me.id : SP === 'bask' && own === opt.me.id ? true : canMove && own !== opt.me.id && Math.hypot(shown.x - P.x, shown.z - P.z) < RR);
    const lbl = SP === 'bask' ? (own === opt.me.id ? '슛' : sh && Math.hypot(shown.x - P.x, shown.z - P.z) < 4.5 ? '블록' : '뺏기') : SP === 'volley' ? (vs === side && vk && Math.abs(P.x) < 4 ? '블로킹' : vs === side ? ['리시브', '토스', '공격'][vn] || '받기' : '받기') : SP === 'soc' ? (Math.hypot(shown.x - P.x, shown.z - P.z) <= 3.2 ? '슛' : '태클') : SP === 'base' ? (isPitcher() ? '던지기' : isBatter() ? '치기' : '수비') : null;
    if (lbl && actL.textContent !== lbl) actL.textContent = lbl;
    if (chT0) { const held = performance.now() - chT0, st = Math.min(4, Math.floor(held / 225));
      if (st > chStep) { chStep = st; vibrate(6); beep(450 + st * 120, 0.03, 'sine', 0.025); }   // 누르는 동안 손맛: 25%마다 톡
      if (SP === 'base' && isBatter() && held > 350 && !buntSent) { buntSent = true; opt.ev && opt.ev({ bunt: 1 }); T.big('번트 자세', 'go'); vibrate(20); }
    }
    if (chT0) { const pp = Math.min(1, (performance.now() - chT0) / 900); chBar.style.height = pp * 100 + '%'; chBar.style.background = pp > 0.85 ? 'rgba(239,68,68,.85)' : 'rgba(250,204,21,.75)'; if (!canCharge() && SP !== 'soc') { chT0 = 0; } } else if (chBar.style.height !== '0px') chBar.style.height = '0px';
    ldRing.visible = ldDot.visible = !!ld; if (ld) { ldRing.position.set(ld[0], 0.12, ld[1]); ldRing.scale.setScalar(1 + Math.sin(now / 120) * 0.08); ldDot.position.set(ld[0], 0.13, ld[1]); }   // 공이 떨어질 자리
    // 패스 방향 화살표: 공을 들고 있으면 받을 친구 쪽으로 보여요
    tgt = mine && ph === 'play' && (SP === 'soc' ? nearB : own === opt.me.id) ? pickTarget() : null;
    arrow.visible = !!tgt; passB.classList.toggle('ready', !!tgt);
    if (tgt) { const L = Math.max(1, tgt.L - 1.4); arrow.position.set(P.x, 0.35, P.z); arrow.rotation.y = Math.atan2(tgt.x - P.x, tgt.z - P.z) - Math.PI / 2; shaft.scale.x = L; shaft.position.x = L / 2; head.position.x = L + 0.6; aring.position.set(tgt.x, 0.1, tgt.z); aring.scale.setScalar(1 + Math.sin(now / 120) * 0.12); }
    aring.visible = !!tgt;
    // 뺏기 표시: 몸을 날릴 쪽 화살표, 닿는 거리면 공 든 상대 발밑이 빨개져요
    const foe = mine && ph === 'play' && !over && own && own !== opt.me.id && opt.teams[own] !== team, inR = foe && Math.hypot(shown.x - P.x, shown.z - P.z) < RR;
    tkA.visible = (SP === 'foot' || SP === 'bask') && mine && ph === 'play' && !over && own !== opt.me.id && P.fall <= 0;
    if (tkA.visible) { tkA.position.set(P.x + Math.sin(P.h) * 2, 0.12, P.z + Math.cos(P.h) * 2); tkA.rotation.y = P.h; tkM.color.set(inR ? 0xef4444 : 0xffffff); }
    let dz = false;
    if (mine && ph === 'play' && !over && own === opt.me.id) { const all = allO(); for (const id in all) { if (id === '_b' || id === opt.me.id) continue; const t2 = opt.teams[id]; if (t2 == null || t2 === team || !pair.includes(t2)) continue; const d = (all[id] || [])[2]; if (d && d.x != null && Math.hypot(d.x - P.x, d.z - P.z) < RR + 0.3) { dz = true; break; } } }
    warnEl.style.opacity = dz ? (Math.sin(now / 70) > 0 ? '1' : '0.25') : '0';
    tRing.visible = !!inR; if (inR) { tRing.position.set(shown.x, 0.08, shown.z); tRing.scale.setScalar(1 + Math.sin(now / 90) * 0.12); }
    for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.t += dt; const k2 = b.t / (b.big ? 1 : 0.6); b.m.scale.setScalar(1 + k2 * (b.big ? 12 : 6)); b.m.material.opacity = 0.95 * (1 - k2); if (k2 >= 1) { scene.remove(b.m); b.m.material.dispose(); bursts.splice(i, 1); } }
    const cur = allO(); others.update(cur, opt.me.id, now, dt, (id, o) => { const u = o.g.userData; o.g.rotation.x = o.g.rotation.z = 0; if (u.bat) { u.bat.visible = id === bid; u.bat.rotation.z = -0.9; } const a = acs[id]; if (a && a[1] !== o.an) { o.an = a[1]; o.ac = [a[0], now]; } pose(o.g, o.ac, now); if (SP === 'bask' && id === own && u.arms) u.arms[1].rotation.x = -0.5 - Math.abs(Math.sin(now / 160)) * 0.6; }); for (const [id, o] of others.m) if (!(id in cur)) { scene.remove(o.g); others.m.delete(id); }
    // 카메라: 나와 공이 같이 보이게
    const fx = mine ? P.x * 0.65 + shown.x * 0.35 : shown.x, fz = mine ? P.z * 0.65 + shown.z * 0.35 : shown.z;
    camPos.lerp(new THREE.Vector3(fx, 26, fz + 18), Math.min(1, dt * 5)); cam.position.copy(camPos); if (shake > 0) { shake -= dt; cam.position.x += (Math.random() - 0.5) * shake * 2; cam.position.z += (Math.random() - 0.5) * shake * 2; } cam.lookAt(camPos.x, 0, camPos.z - 16);
    if (now - hudT > 250) { hudT = now; const left = ph === 'play' ? Math.max(0, (tEnd - now) / 1000) : 0; if (ph === 'play') el.querySelector('#stm').textContent = (SP === 'base' ? '야구' : gg ? '연장전' : Math.floor(left / 60) + ':' + String(Math.ceil(left) % 60).padStart(2, '0')) + (SP === 'bask' && sk >= 0 ? ' · 슛 ' + sk + '초' : ''); }
    sendT += dt;
    if (mine && ph !== 'wait' && sendT > (moving ? 0.1 : 0.5)) { sendT = 0; opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), q: S.fps }); }
  });
  return {
    message: T.msg,
    setTeams(t) { opt.teams = t; },
    countdown(ms) { ph = 'count'; let n = Math.ceil(ms / 1000); const step = () => { if (ph !== 'count') return; T.big(String(n), ''); beep(600, 0.1); if (--n > 0) setTimeout(step, 1000); }; step(); if (mine) { T.msg(`${teamName(team)}이에요!\n` + { soc: `공을 몰아 ${side === 0 ? '오른쪽' : '왼쪽'} 골대에 슛! 길게 누를수록 세게\n공 근처에선 태클, 패스를 길게 누르면 띄워 줘요`, foot: `공을 들고 ${side === 0 ? '오른쪽' : '왼쪽'} 끝 구역까지 달려요`, bask: `공을 잡으면 슛! 멀수록 길게 눌러요\n상대가 슛하면 가까이서 블록`, volley: '노란 고리에 서서 리시브, 토스, 공격!\n공격: 짧게 페인트, 길게 강타\n손 뗄 때 조이스틱 쪽으로 날아가요', base: '타자: 짧게 눌러 치기, 길게 누르면 번트\n칠 때 조이스틱 쪽으로 날아가요 · 투수: 짧게 직구, 길게 변화구' }[SP]); setTimeout(() => ph === 'count' && T.msg(''), 2600); } },
    play(msLeft) { ph = 'play'; tEnd = performance.now() + Math.max(0, msLeft); T.big('시작!', 'go'); beep(900, 0.25); vibrate(60); if (mine) T.msg(''); },
    end(res) {
      over = true; if (!res) return T.msg('경기 끝!');
      const w = res.win; T.msg(`${res.sc[0]} : ${res.sc[1]}\n${w < 0 ? '비겼어요' : w === side ? '우리 팀 승리!' : teamName(pair[w]) + ' 승리'}`);
      if (w === side && mine) { T.big('승리!', 'go'); beep(1200, 0.4, 'triangle', 0.08); }
    },
    destroy() { C.destroy(); passB.remove(); S.destroy(); },
  };
}
