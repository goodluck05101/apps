// 축구·땅따먹기가 같이 쓰는 것: 3D 화면 준비, 조이스틱, 걷는 모습
import * as THREE from '../vendor/three.module.min.js';
import { PAL, injectCss } from './br3d.js?v=1';
export { THREE };

// 화면 준비 (WebGL이 안 되면 안내만 보여요)
export function stage(el, html, theme) {
  el.innerHTML = html; injectCss();
  const cv = el.querySelector('.b3-cv'), dpr = window.devicePixelRatio || 1;
  let pr = Math.min(dpr, 1.5), renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: dpr < 2, powerPreference: 'high-performance' }); }
  catch (e) { el.innerHTML = '<div class="b3-msg show" style="top:30%">이 기기는 3D 화면을 그리지 못해요.<br><small>크롬이나 사파리 최신 버전에서 열어 보세요.</small></div>'; throw new Error('WebGL 없음: ' + e.message); }
  renderer.setPixelRatio(pr); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const p = PAL[theme] || PAL.neon, scene = new THREE.Scene();
  scene.background = new THREE.Color(p.bot); scene.fog = new THREE.Fog(p.fog, 60, 200);
  scene.add(new THREE.HemisphereLight(p.hemi[0], p.hemi[1], p.hemi[2]));
  const sun = new THREE.DirectionalLight(0xffffff, p.sun); sun.position.set(40, 100, 60); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(55, 1, 0.5, 600);
  const resize = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  el.querySelector('.b3-wrap').addEventListener('contextmenu', (e) => e.preventDefault());
  let raf = 0, last = performance.now(), fpsN = 0, fpsT = 0;
  const S = { THREE, renderer, scene, cam, p, fps: 60,
    run(fn) { const f = (now) => { raf = requestAnimationFrame(f); const dt = Math.min(0.05, (now - last) / 1000); last = now; fpsN++; fpsT += dt; if (fpsT > 2) { S.fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; if (S.fps < 30 && pr > 0.75) { pr = Math.max(0.75, pr - 0.25); renderer.setPixelRatio(pr); resize(); } } fn(now, dt); renderer.render(scene, cam); }; raf = requestAnimationFrame(f); },
    destroy() { cancelAnimationFrame(raf); removeEventListener('resize', resize); renderer.dispose(); scene.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map && m.map.dispose(); m.dispose(); }); }); el.innerHTML = ''; },
  };
  return S;
}

// 왼쪽 조이스틱 + 오른쪽 큰 버튼 (+ 키보드 WASD, 스페이스)
export function controls(el, onAct) {
  const pad = el.querySelector('#b3pad'), knob = el.querySelector('#b3knob'), act = el.querySelector('#b3act');
  let mx = 0, mz = 0, id = null, cx = 0, cy = 0; const keys = {};
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; pad.setPointerCapture(id); const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; mv(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; mx = mz = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end);
  function mv(e) { const max = pad.clientWidth * 0.38; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; if (Math.hypot(dx, dy) / max < 0.15) { mx = mz = 0; return; } mx = dx / max; mz = dy / max; }
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); act.classList.add('on'); onAct(); });
  const off = () => act.classList.remove('on'); act.addEventListener('pointerup', off); act.addEventListener('pointercancel', off);
  const kd = (e) => { keys[e.code] = 1; if (e.code === 'Space') onAct(); }, ku = (e) => { keys[e.code] = 0; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  return {
    act,
    get() { return [mx + ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0), mz + ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - ((keys.KeyW || keys.ArrowUp) ? 1 : 0)]; },
    destroy() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); },
  };
}

export const HUD = (mid, act) => `
  <div class="b3-wrap">
    <canvas class="b3-cv"></canvas>
    <div class="k3-top" id="k3top">${mid}</div>
    <div class="b3-big" id="b3big"></div>
    <div class="b3-msg" id="b3msg"></div>
    <div class="b3-pad" id="b3pad"><div class="b3-knob" id="b3knob"></div></div>
    <button class="b3-fire k3-act" id="b3act">${act}</button>
  </div>`;

export function texts(el) {
  const big = el.querySelector('#b3big'), msg = el.querySelector('#b3msg');
  return {
    big(s, cls = '') { big.className = 'b3-big ' + cls; big.textContent = s; void big.offsetWidth; big.classList.add('show'); },
    msg(s) { msg.textContent = s || ''; msg.classList.toggle('show', !!s); },
  };
}

export function walk(g, t, mv) { const [l1, l2] = g.userData.legs, s = mv ? Math.sin(t) * 0.5 : 0; l1.rotation.x = s; l2.rotation.x = -s; }
export function turn(g, h, k) { let d = h - g.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; g.rotation.y += d * k; }

// 다른 친구들: 받은 위치로 부드럽게 따라가요
export function crowd(scene, make) {
  const m = new Map();
  return {
    m,
    update(others, myId, now, dt, each) {
      for (const id in others) {
        if (id === myId || id === '_b') continue;
        const [n, , d] = others[id]; if (!d || d.x == null) continue;
        let o = m.get(id);
        if (!o) { o = make(id, n); if (!o) continue; o.x = d.x; o.z = d.z; o.h = d.h || 0; m.set(id, o); scene.add(o.g); }
        o.tx = d.x; o.tz = d.z; o.th = d.h || 0; o.seen = now;
      }
      for (const [id, o] of m) {
        if (now - o.seen > 6000) { scene.remove(o.g); m.delete(id); continue; }
        const k = Math.min(1, dt * 10), dx = o.tx - o.x, dz = o.tz - o.z; o.x += dx * k; o.z += dz * k;
        let dh = o.th - o.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; o.h += dh * k;
        o.g.position.set(o.x, 0, o.z); o.g.rotation.y = o.h;
        const mv = Math.hypot(dx, dz) > 0.15; walk(o.g, mv ? now / 90 : 0, mv);
        each && each(id, o);
      }
    },
  };
}

export function css() {
  if (document.getElementById('k3css')) return;
  const s = document.createElement('style'); s.id = 'k3css';
  s.textContent = `
.k3-top{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 56px);display:flex;justify-content:center;gap:8px;pointer-events:none;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6);flex-wrap:wrap;padding:0 10px}
.k3-top span{display:inline-flex;align-items:center;gap:6px;background:rgba(0,0,0,.45);border-radius:12px;padding:5px 11px;font-size:16px;font-weight:900;backdrop-filter:blur(6px);white-space:nowrap}
.k3-top span i{width:12px;height:12px;border-radius:50%;background:var(--c)}
.k3-top span.mine{box-shadow:0 0 0 2px var(--c)}
.k3-act{font-size:24px;font-weight:900;line-height:1.1;overflow:hidden;background:rgba(124,92,255,.55)}
.k3-act.ready{background:rgba(250,204,21,.9);color:#111;box-shadow:0 0 30px rgba(250,204,21,.8)}
.k3-act.wait{opacity:.45}
.k3-act i{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.5);border-radius:0 0 999px 999px}
`;
  document.head.appendChild(s);
}
