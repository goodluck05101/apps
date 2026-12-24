// 우리 반 3D 땅따먹기 (팀전) — 걸어 다니면 땅이 우리 팀 색으로 칠해져요
import { THREE, stage, controls, HUD, texts, walk, turn, crowd, css } from './kit.js?v=14';
import { makeHero, nameTag } from './br3d.js?v=14';
import { teamColor, teamName } from './arena.js';
import { beep, vibrate } from '../common.js';

import { PS, PG, CELL, BOMB_CD, cellOf, bombCells, paintSpawn as spawnAt, paintClamp as clampP } from './fields.js?v=6';
const SPEED = 10;

// opt: {el, me, team, teams, nt, slot, theme, send, ev, others, resume}
export function create(opt) {
  css();
  const el = opt.el, team = opt.team, mine = team >= 0, nt = opt.nt || 2;
  const S = stage(el, HUD(Array.from({ length: nt }, (_, t) => `<span id="p${t}" style="--c:${teamColor(t)}" class="${t === team ? 'mine' : ''}"><i></i><b>0</b>%</span>`).join('') + '<span id="ptm">2:00</span>', '<span>물감<br>폭탄</span><i id="pcd"></i>'), opt.theme);
  const { scene, cam, p } = S, T = texts(el);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(PS * 2 + 60, PS * 2 + 60), new THREE.MeshLambertMaterial({ color: p.sand }));
  out.rotation.x = -Math.PI / 2; out.position.y = -0.03; scene.add(out);
  // 바닥 그림(칸마다 색)
  const PX = 12, cv = document.createElement('canvas'); cv.width = cv.height = PG * PX;
  const g2 = cv.getContext('2d'), base = '#' + new THREE.Color(p.ground).getHexString(), lite = '#' + new THREE.Color(p.ground).offsetHSL(0, 0, 0.04).getHexString();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(PS * 2, PS * 2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = new THREE.MeshLambertMaterial({ color: p.crate });
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(PS * 2 + 1, 1, 0.5), wallM); a.position.set(0, 0.5, s * (PS + 0.25)); const b = a.clone(); b.rotation.y = Math.PI / 2; b.position.set(s * (PS + 0.25), 0.5, 0); scene.add(a, b); }
  const grid = new Uint8Array(PG * PG), mineAt = new Map();
  // 칸 없이 부드럽게: 작은 그림(한 칸 = 1점)을 크게 늘려 물감처럼 번져 보여요
  const sm = document.createElement('canvas'); sm.width = sm.height = PG; const gs = sm.getContext('2d');
  function drawCell(i) { gs.fillStyle = grid[i] ? teamColor(grid[i] - 1) : base; gs.fillRect(i % PG, Math.floor(i / PG), 1, 1); }
  const mid = document.createElement('canvas'); mid.width = mid.height = PG * 4; const gm = mid.getContext('2d'); gm.imageSmoothingEnabled = false;
  function blit() { gm.drawImage(sm, 0, 0, mid.width, mid.height); g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high'; g2.drawImage(mid, 0, 0, cv.width, cv.height); }   // 칸 안은 진한 색 그대로, 가장자리만 부드럽게
  for (let i = 0; i < grid.length; i++) drawCell(i);
  let texDirty = true;
  function paint(i, v, me) { if (grid[i] === v) return; grid[i] = v; drawCell(i); texDirty = true; if (me) mineAt.set(i, performance.now()); }

  const hero = makeHero(Math.max(0, team)); if (mine) scene.add(hero);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; hero.add(ring);
  const sp = spawnAt(Math.max(0, team), nt, opt.slot || 0), P = { x: sp.x, z: sp.z, h: sp.h, cd: 0 };
  const R0 = opt.resume; if (R0 && R0.x != null && mine) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; }
  const others = crowd(scene, (id, n) => { const t = opt.teams[id]; if (t == null) return null; const g = makeHero(t); g.add(nameTag(n, teamColor(t))); return { g, t }; });
  const splats = [];
  function splat(x, z, t) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.2, 28), new THREE.MeshBasicMaterial({ color: teamColor(t), transparent: true, opacity: 0.9, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.1, z); scene.add(m); splats.push([m, performance.now()]);
  }

  const C = controls(el, bomb), cdEl = el.querySelector('#pcd');
  let ph = 'wait', tEnd = 0, over = false, lastRaw = null, sendT = 0, hudT = 0;
  function bomb() {
    if (!mine || ph !== 'play' || over || P.cd > 0) return;
    P.cd = BOMB_CD;
    opt.ev && opt.ev({ bomb: [+P.x.toFixed(1), +P.z.toFixed(1)] });
    for (const i of bombCells(P.x, P.z)) paint(i, team + 1, true);
    splat(P.x, P.z, team); beep(300, 0.15, 'triangle', 0.07); vibrate([20, 20, 50]);
  }
  function fromBoard() {
    const b = opt.others && opt.others()['_b']; const d = b && b[2]; if (!d || d === lastRaw || !d.gr) return; lastRaw = d;
    const now = performance.now();
    for (let i = 0; i < grid.length; i++) { const v = d.gr.charCodeAt(i) - 48; if (v >= 0 && v <= 4) paint(i, v); }
    for (const [i, t] of mineAt) { if (now - t > 2500) mineAt.delete(i); else paint(i, team + 1); }
  }
  if (!mine) T.msg('이번 판은 구경해요.');
  const camPos = new THREE.Vector3(P.x, 25, P.z + 17);
  S.run((now, dt) => {
    fromBoard();
    const canMove = mine && ph === 'play' && !over;
    const [ix, iz] = C.get(), im = Math.min(1, Math.hypot(ix, iz)); let moving = false;
    if (canMove && im > 0.1) {
      const a = Math.atan2(ix, iz), here = grid[cellOf(P.x, P.z)], f = here === team + 1 ? 1.15 : here ? 0.85 : 1;
      P.h = a; moving = true; P.x += Math.sin(a) * SPEED * f * im * dt; P.z += Math.cos(a) * SPEED * f * im * dt; [P.x, P.z] = clampP(P.x, P.z);
    }
    if (canMove) paint(cellOf(P.x, P.z), team + 1, true);
    P.cd -= dt;
    hero.position.set(P.x, 0, P.z); turn(hero, P.h, Math.min(1, dt * 14)); walk(hero, moving ? now / 85 : 0, moving);
    others.update(opt.others ? opt.others() : {}, opt.me.id, now, dt, (id, o) => { if (ph === 'play') paint(cellOf(o.x, o.z), o.t + 1); });
    for (let i = splats.length - 1; i >= 0; i--) { const [m, t0] = splats[i], k = (now - t0) / 600; if (k > 1) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); splats.splice(i, 1); continue; } m.scale.setScalar(1 + k * 2.4); m.material.opacity = 0.9 * (1 - k); }
    if (texDirty) { blit(); tex.needsUpdate = true; texDirty = false; }
    camPos.lerp(new THREE.Vector3(P.x, 25, P.z + 17), Math.min(1, dt * 6)); cam.position.copy(camPos); cam.lookAt(camPos.x, 0, camPos.z - 15.5);
    if (now - hudT > 300) {
      hudT = now; const cnt = new Array(nt).fill(0); for (const v of grid) if (v) cnt[v - 1]++;
      for (let t = 0; t < nt; t++) el.querySelector(`#p${t} b`).textContent = Math.round((cnt[t] * 100) / grid.length);
      if (ph === 'play') { const left = Math.max(0, (tEnd - now) / 1000); el.querySelector('#ptm').textContent = Math.floor(left / 60) + ':' + String(Math.ceil(left) % 60).padStart(2, '0'); }
      cdEl.style.height = Math.max(0, P.cd / BOMB_CD) * 100 + '%'; C.act.classList.toggle('wait', P.cd > 0);
    }
    sendT += dt;
    if (mine && ph !== 'wait' && sendT > (moving ? 0.1 : 0.6)) { sendT = 0; opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), q: S.fps }); }
  });
  return {
    message: T.msg,
    countdown(ms) { ph = 'count'; let n = Math.ceil(ms / 1000); const step = () => { if (ph !== 'count') return; T.big(String(n), ''); beep(600, 0.1); if (--n > 0) setTimeout(step, 1000); }; step(); if (mine) { T.msg(`${teamName(team)}이에요!\n돌아다니며 땅을 우리 색으로 칠해요`); setTimeout(() => ph === 'count' && T.msg(''), 2600); } },
    play(msLeft) { ph = 'play'; tEnd = performance.now() + Math.max(0, msLeft); T.big('칠해요!', 'go'); beep(900, 0.25); vibrate(60); if (mine) T.msg(''); },
    end(res) {
      over = true; if (!res) return T.msg('경기 끝!');
      const w = res.win; T.msg(`${w < 0 ? '비겼어요' : w === team ? '우리 팀 승리!' : teamName(w) + ' 승리'}\n${res.pct.map((v, t) => teamName(t) + ' ' + v + '%').join(' · ')}`);
      if (w === team) { T.big('승리!', 'go'); beep(1200, 0.4, 'triangle', 0.08); }
    },
    destroy() { C.destroy(); S.destroy(); },
  };
}
