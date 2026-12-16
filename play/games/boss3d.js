// 우리 반 3D 레이드 보스전 (팀전) — 보스에게 피해를 가장 많이 준 팀이 이겨요
import { THREE, stage, controls, HUD, texts, walk, turn, crowd, css } from './kit.js?v=1';
import { makeHero, nameTag, buildWorld } from './br3d.js?v=2';
import { PR, push, spawn as aSpawn, teamColor, teamName } from './arena.js';
import { BOSS_R, BOSS_Y, RAID_RANGE, SW_SPEED, SW_MAX, SHOT_GAP } from './fields.js?v=3';
import { beep, vibrate } from '../common.js';
const SPEED = 11;

function makeBoss(p) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const skin = new THREE.MeshLambertMaterial({ color: 0x6d28d9, emissive: 0x2a0a55 });
  const horn = new THREE.MeshLambertMaterial({ color: 0xfde68a });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), skin); body.add(ball);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.6, 10), horn); h.position.set(s * 1.9, 3.2, 0); h.rotation.z = -s * 0.5; body.add(h);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); eye.position.set(s * 1.2, 0.8, 2.9); body.add(eye);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 })); pu.position.set(s * 1.2, 0.8, 3.45); body.add(pu);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.22, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: 0x111111 })); mouth.position.set(0, -0.6, 3.1); mouth.rotation.z = Math.PI; body.add(mouth);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.05; g.add(sh);
  g.userData = { body, skin, sh };
  return g;
}

// opt: {el, me, team, teams, nt, slot, theme, send, ev, others, resume}
export function create(opt) {
  css(); bcss();
  const el = opt.el, team = opt.team, mine = team >= 0, nt = opt.nt || 2;
  const S = stage(el, HUD(`<div class="r3-hp"><i id="rhp"></i><span>보스</span></div>` + Array.from({ length: nt }, (_, t) => `<span id="r${t}" style="--c:${teamColor(t)}" class="${t === team ? 'mine' : ''}"><i></i><b>0</b></span>`).join('') + '<span id="rtm">3:00</span>', '공격'), opt.theme);
  el.querySelector('.b3-wrap').insertAdjacentHTML('beforeend', '<button class="b3-dash r3-jump" id="rjump">점프</button>');
  const { scene, cam, p } = S, T = texts(el);
  const W = buildWorld(scene, p); W.zm.visible = false; W.zl.visible = false;
  const boss = makeBoss(p); scene.add(boss);
  const waves = new Map();
  const beamG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamG, new THREE.LineBasicMaterial({ color: mine ? teamColor(team) : 0xffffff })); beam.visible = false; scene.add(beam);

  const hero = makeHero(Math.max(0, team)); if (mine) scene.add(hero);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; hero.add(ring);
  const sp = aSpawn(Math.max(0, team), nt, opt.slot || 0);
  const P = { x: sp.x, z: sp.z, h: sp.h, cd: 0, jump: 0, stun: 0, dmg: 0 };
  const R0 = opt.resume; if (R0 && R0.x != null && mine) { P.x = R0.x; P.z = R0.z; P.h = R0.h || 0; P.dmg = R0.k || 0; }
  const others = crowd(scene, (id, n) => { const t = opt.teams[id]; if (t == null) return null; const g = makeHero(t); g.add(nameTag(n, teamColor(t))); return { g }; });

  const C = controls(el, fire), jb = el.querySelector('#rjump');
  jb.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  addEventListener('keydown', kj);
  function kj(e) { if (e.code === 'KeyJ' || e.code === 'ShiftLeft') jump(); }
  let swSeen = 0, ph = 'wait', tEnd = 0, over = false, lastRaw = null, sendT = 0, hudT = 0, flash = 0, beamT = 0;
  const B = { x: 0, z: 0, tx: 0, tz: 0, hp: 1, mx: 1, dm: [] };
  function jump() { if (!mine || ph !== 'play' || P.jump > 0 || P.stun > 0) return; P.jump = 0.75; beep(700, 0.06); }
  function fire() {
    if (!mine || ph !== 'play' || over || P.cd > 0 || P.stun > 0) return;
    P.cd = SHOT_GAP;
    const d = Math.hypot(B.x - P.x, B.z - P.z) - BOSS_R;
    P.h = Math.atan2(B.x - P.x, B.z - P.z);
    if (d < RAID_RANGE) { opt.ev && opt.ev({ hit: 1 }); P.dmg++; flash = 0.08; beamT = 0.09; beep(900 + Math.random() * 200, 0.04, 'square', 0.03); }
    else { T.big('너무 멀어요', 'miss'); beep(200, 0.08, 'sawtooth', 0.03); }
  }
  function fromBoard(now) {
    const b = opt.others && opt.others()['_b']; const d = b && b[2]; if (!d || d === lastRaw || !d.b) return; lastRaw = d;
    B.tx = d.b[0]; B.tz = d.b[1]; B.hp = d.hp; B.mx = d.mx; B.dm = d.dm || [];
    if (d.sw && d.sw[0] > swSeen) {
      swSeen = d.sw[0];
      const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color: 0xff3df2, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(d.sw[1], 0.25, d.sw[2]); scene.add(m);
      waves.set(d.sw[0], { m, x: d.sw[1], z: d.sw[2], t0: now - d.sw[3], hit: false });
      beep(120, 0.25, 'sawtooth', 0.05);
    }
  }
  if (!mine) T.msg('이번 판은 구경해요.');
  const camPos = new THREE.Vector3(P.x, 24, P.z + 17);
  S.run((now, dt) => {
    fromBoard(now);
    const k = Math.min(1, dt * 4); B.x += (B.tx - B.x) * k; B.z += (B.tz - B.z) * k;
    boss.position.set(B.x, BOSS_Y + Math.sin(now / 400) * 0.5, B.z); boss.userData.sh.position.y = -BOSS_Y + 0.05;
    boss.rotation.y = Math.atan2(P.x - B.x, P.z - B.z);
    flash -= dt; boss.userData.skin.emissive.set(flash > 0 ? 0xffffff : 0x2a0a55);
    // 충격파
    for (const [id, w] of waves) {
      const r = ((now - w.t0) / 1000) * SW_SPEED;
      if (r > SW_MAX) { scene.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); waves.delete(id); continue; }
      w.m.scale.setScalar(Math.max(0.1, r)); w.m.material.opacity = 0.85 * (1 - r / SW_MAX);
      if (mine && ph === 'play' && !w.hit && Math.abs(Math.hypot(P.x - w.x, P.z - w.z) - r) < 1.4) {
        w.hit = true;
        if (P.jump <= 0 && P.stun <= 0) { P.stun = 2.2; T.big('으악!', 'out'); vibrate([60, 40, 120]); beep(150, 0.3, 'sawtooth', 0.06); }
      }
    }
    const canMove = mine && ph === 'play' && !over && P.stun <= 0;
    const [ix, iz] = C.get(), im = Math.min(1, Math.hypot(ix, iz)); let moving = false;
    if (canMove && im > 0.1) { const a = Math.atan2(ix, iz); P.h = a; moving = true; P.x += Math.sin(a) * SPEED * im * dt; P.z += Math.cos(a) * SPEED * im * dt; [P.x, P.z] = push(P.x, P.z, PR); }
    P.cd -= dt; P.jump -= dt; P.stun -= dt;
    const jy = P.jump > 0 ? Math.sin((1 - P.jump / 0.75) * Math.PI) * 2.4 : 0;
    hero.position.set(P.x, jy, P.z); turn(hero, P.h, Math.min(1, dt * 14)); walk(hero, moving ? now / 85 : 0, moving);
    hero.rotation.z = P.stun > 0 ? 1.2 : 0;
    beamT -= dt; beam.visible = beamT > 0;
    if (beam.visible) { const a = beamG.attributes.position; a.setXYZ(0, P.x, 1.4 + jy, P.z); a.setXYZ(1, B.x, BOSS_Y, B.z); a.needsUpdate = true; }
    C.act.classList.toggle('ready', canMove && Math.hypot(B.x - P.x, B.z - P.z) - BOSS_R < RAID_RANGE);
    others.update(opt.others ? opt.others() : {}, opt.me.id, now, dt, (id, o) => { const d = (opt.others()[id] || [])[2] || {}; o.g.position.y = d.j ? 1.5 : 0; o.g.rotation.z = d.st ? 1.2 : 0; });
    camPos.lerp(new THREE.Vector3(P.x, 24, P.z + 17), Math.min(1, dt * 6)); cam.position.copy(camPos); cam.lookAt(camPos.x, 0, camPos.z - 15.5);
    if (now - hudT > 250) {
      hudT = now;
      el.querySelector('#rhp').style.width = Math.max(0, (B.hp / B.mx) * 100) + '%';
      for (let t = 0; t < nt; t++) el.querySelector(`#r${t} b`).textContent = B.dm[t] || 0;
      if (ph === 'play') { const left = Math.max(0, (tEnd - now) / 1000); el.querySelector('#rtm').textContent = Math.floor(left / 60) + ':' + String(Math.ceil(left) % 60).padStart(2, '0'); }
      jb.classList.toggle('on', P.jump > 0);
    }
    sendT += dt;
    if (mine && ph !== 'wait' && sendT > (moving || P.jump > 0 ? 0.1 : 0.5)) { sendT = 0; opt.send && opt.send({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), h: +P.h.toFixed(2), j: P.jump > 0 ? 1 : 0, st: P.stun > 0 ? 1 : 0, k: P.dmg, q: S.fps }); }
  });
  return {
    message: T.msg,
    countdown(ms) { ph = 'count'; let n = Math.ceil(ms / 1000); const step = () => { if (ph !== 'count') return; T.big(String(n), ''); beep(600, 0.1); if (--n > 0) setTimeout(step, 1000); }; step(); if (mine) { T.msg(`${teamName(team)}이에요!\n보스에게 가서 공격을 눌러요\n보라색 충격파는 점프로 피해요`); setTimeout(() => ph === 'count' && T.msg(''), 3000); } },
    play(msLeft) { ph = 'play'; tEnd = performance.now() + Math.max(0, msLeft); T.big('공격!', 'go'); beep(900, 0.25); vibrate(60); if (mine) T.msg(''); },
    end(res) {
      over = true; if (!res) return T.msg('경기 끝!');
      const w = res.win; T.msg(`${res.dead ? '보스를 물리쳤어요!\n' : ''}${w < 0 ? '비겼어요' : w === team ? '우리 팀이 가장 많이 때렸어요!' : teamName(w) + ' 승리'}`);
      if (w === team) { T.big('승리!', 'go'); beep(1200, 0.4, 'triangle', 0.08); }
    },
    destroy() { removeEventListener('keydown', kj); C.destroy(); S.destroy(); },
  };
}
function bcss() {
  if (document.getElementById('r3css')) return;
  const s = document.createElement('style'); s.id = 'r3css';
  s.textContent = `.r3-hp{flex-basis:100%;position:relative;height:22px;max-width:520px;border-radius:11px;background:rgba(0,0,0,.5);overflow:hidden}
.r3-hp i{position:absolute;left:0;top:0;bottom:0;width:100%;background:linear-gradient(90deg,#a855f7,#ef4444);transition:width .25s}
.r3-hp span{position:relative;display:block;text-align:center;font-size:13px;font-weight:900;line-height:22px}
.r3-jump{width:78px;height:78px;font-size:18px;font-weight:900}.r3-jump.on{background:rgba(34,211,238,.85)}`;
  document.head.appendChild(s);
}
