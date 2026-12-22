// 우주선 협동 조종: 칠판 3D 화면 (모둠 우주선이 나란히 날아가요)
import * as THREE from '../vendor/three.module.min.js';

export const SHIP_BTN = ['번개 방패', '초코 엔진', '레이저 대포', '왼쪽 날개', '오른쪽 날개', '산소 밸브', '불 끄개', '레이더', '자석 팔', '터보', '비상 브레이크', '안개 빔', '얼음 광선', '방귀 가스', '별 그물', '우주 망치', '꿀 펌프', '무지개 등', '고무 오리', '로봇 팔', '구름 대포', '바나나 연료', '번쩍 전등', '팝콘 미사일', '거꾸로 기어', '우주 빗자루', '젤리 방패', '해바라기 돛', '두더지 드릴', '사이렌'];

export function shipScene(el, nt, colors) {
  let R;
  try { R = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return null; }
  R.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(R.domElement); R.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:inherit';
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x05061a); sc.fog = new THREE.Fog(0x05061a, 60, 170);
  sc.add(new THREE.HemisphereLight(0xbfd4ff, 0x221133, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(10, 30, 20); sc.add(sun);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.5, 400);
  // 별: 뒤로 흘러가요
  const N = 900, sp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { sp[i * 3] = (Math.random() - 0.5) * 220; sp[i * 3 + 1] = (Math.random() - 0.5) * 120; sp[i * 3 + 2] = -Math.random() * 200; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sc.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5 })));
  const gap = 9, x0 = -((nt - 1) * gap) / 2, ships = [], rocks = [];
  const rockG = new THREE.IcosahedronGeometry(1.4, 0), rockM = new THREE.MeshStandardMaterial({ color: 0x8b6b52, flatShading: true });
  for (let t = 0; t < nt; t++) {
    const g = new THREE.Group(), c = new THREE.Color(colors[t]);
    const m = new THREE.MeshStandardMaterial({ color: c, metalness: 0.3, roughness: 0.4, flatShading: true });
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.3, 5, 8), m); body.rotation.x = -Math.PI / 2; g.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 1.8), m); wing.position.z = 1; g.add(wing);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 1.4), m); fin.position.set(0, 0.8, 1.6); g.add(fin);
    const cock = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshStandardMaterial({ color: 0x9be7ff, emissive: 0x2299cc, emissiveIntensity: 0.6 })); cock.position.set(0, 0.6, -0.4); g.add(cock);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3, 10), new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.9 })); fl.rotation.x = -Math.PI / 2; fl.position.z = 3.6; g.add(fl);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0 })); g.add(sh);
    g.position.x = x0 + t * gap; sc.add(g);
    ships.push({ g, fl, sh, shake: 0, boost: 0, z: 0 });
  }
  const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!w) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const k = Math.max(1, 1.4 / cam.aspect); cam.position.set(0, (9 + nt * 1.5) * k, (16 + nt * 4) * k); cam.lookAt(0, 0, -10); };
  resize(); addEventListener('resize', resize);
  let last = performance.now(), T = 0; const fx = [];
  return {
    hit(t) { const s = ships[t]; s.shake = 1; const r = new THREE.Mesh(rockG, rockM); r.position.set(s.g.position.x + (Math.random() - 0.5) * 3, s.g.position.y + 1, s.z - 14); r.userData = { t, v: 60, life: 0 }; sc.add(r); rocks.push(r); },
    boost(t, label) {   // 맞힌 단추: 고리가 퍼지고 단추 이름이 우주선 위로 떠올라요
      const s = ships[t]; s.boost = 1.4;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.35, 8, 32), new THREE.MeshBasicMaterial({ color: colors[t], transparent: true, opacity: 0.9 }));
      ring.position.copy(s.g.position); sc.add(ring); fx.push({ m: ring, life: 0, kind: 'ring' });
      if (label) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
        g.font = '900 64px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#000'; g.strokeText(label + '!', 256, 64); g.fillStyle = '#fff'; g.fillText(label + '!', 256, 64);
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false })); sp.scale.set(10, 2.5, 1); sp.position.copy(s.g.position); sp.position.y += 4; sp.renderOrder = 5; sc.add(sp); fx.push({ m: sp, life: 0, kind: 'txt' });
      }
    },
    frame(st) {   // st: [{p:0~1, v:속도, fix:수리 중}]
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
      if (el.clientWidth && Math.abs(R.domElement.width - el.clientWidth * R.getPixelRatio()) > 2) resize();
      const ps = st.map((s) => s.p), mid = (Math.max(...ps) + Math.min(...ps)) / 2;
      for (let i = 0; i < N; i++) { sp[i * 3 + 2] += dt * 60; if (sp[i * 3 + 2] > 20) sp[i * 3 + 2] -= 220; }
      sg.attributes.position.needsUpdate = true;
      ships.forEach((s, t) => {
        const tz = -(st[t].p - mid) * 60; s.z += (tz - s.z) * Math.min(1, dt * 3);
        s.shake = Math.max(0, s.shake - dt * 1.5); s.boost = Math.max(0, s.boost - dt * 1.5);
        const fix = st[t].fix;
        s.g.position.set(x0 + t * gap + Math.sin(T * 40) * s.shake * 0.6, Math.sin(T * 2 + t) * 0.4 + (fix ? -1 : 0), s.z);
        s.g.rotation.z = Math.sin(T * 30) * s.shake * 0.5 + (fix ? Math.sin(T * 3) * 0.15 : 0);
        s.fl.scale.setScalar(fix ? 0.1 : 0.7 + (st[t].v || 0) * 0.15 + s.boost * 0.8 + Math.random() * 0.1);
        s.sh.material.opacity = s.shake * 0.35;
      });
      for (let i = rocks.length - 1; i >= 0; i--) {
        const r = rocks[i], s = ships[r.userData.t]; r.userData.life += dt;
        r.position.z += r.userData.v * dt; r.rotation.x += dt * 3; r.rotation.y += dt * 2;
        if (r.userData.life > 1.2) { sc.remove(r); rocks.splice(i, 1); }
        else if (r.position.z > s.z) r.scale.setScalar(Math.max(0.01, 1 - (r.position.z - s.z) / 6));
      }
      for (let i = fx.length - 1; i >= 0; i--) {
        const e = fx[i]; e.life += dt;
        if (e.kind === 'ring') { e.m.scale.setScalar(1 + e.life * 4); e.m.material.opacity = Math.max(0, 0.9 - e.life * 1.4); }
        else { e.m.position.y += dt * 3; e.m.material.opacity = Math.max(0, 1 - Math.max(0, e.life - 0.8)); }
        if (e.life > 1.6) { sc.remove(e.m); e.m.material.map && e.m.material.map.dispose(); e.m.material.dispose(); e.m.geometry && e.m.geometry.type !== 'BufferGeometry' && e.m.geometry.dispose(); fx.splice(i, 1); }
      }
      R.render(sc, cam);
    },
    destroy() { removeEventListener('resize', resize); R.dispose(); sc.traverse((o) => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); R.domElement.remove(); },
  };
}
