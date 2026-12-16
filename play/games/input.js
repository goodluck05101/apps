// 모든 게임이 같이 쓰는 조작과 부드러운 움직임
// 손가락은 터치로 직접 따라가요 (카카오톡 같은 앱 안 브라우저에서도 끊기지 않게)

// 조이스틱: set(x, z) 를 -1~1 로 알려 줘요
export function stick(pad, knob, set) {
  let tid = null, mouse = null, cx = 0, cy = 0;
  const center = () => { const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; };
  const mv = (x, y) => {
    const max = pad.clientWidth * 0.38; let dx = x - cx, dy = y - cy; const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    if (Math.hypot(dx, dy) / max < 0.15) set(0, 0); else set(dx / max, dy / max);
  };
  const stop = () => { tid = mouse = null; set(0, 0); knob.style.transform = ''; };
  const find = (list) => { for (const t of list) if (t.identifier === tid) return t; return null; };
  pad.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; tid = t.identifier; center(); mv(t.clientX, t.clientY); }, { passive: false });
  const tm = (e) => { if (tid == null) return; const t = find(e.changedTouches); if (t) { e.preventDefault(); mv(t.clientX, t.clientY); } };
  pad.addEventListener('touchmove', tm, { passive: false });
  // 손을 뗀 걸 놓쳐도 다음 터치 때 바로잡아요
  const chk = (e) => { if (tid != null && !find(e.touches)) stop(); };
  addEventListener('touchend', chk, true); addEventListener('touchcancel', chk, true); addEventListener('touchstart', chk, true);
  // 마우스(PC)
  pad.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; e.preventDefault(); mouse = e.pointerId; try { pad.setPointerCapture(mouse); } catch (er) {} center(); mv(e.clientX, e.clientY); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === mouse) mv(e.clientX, e.clientY); });
  const pe = (e) => { if (e.pointerId === mouse) stop(); };
  pad.addEventListener('pointerup', pe); pad.addEventListener('pointercancel', pe);
  const away = () => { if (document.visibilityState !== 'visible' || !document.hasFocus()) stop(); };
  addEventListener('blur', stop); document.addEventListener('visibilitychange', away);
  return { stop, destroy() { removeEventListener('touchend', chk, true); removeEventListener('touchcancel', chk, true); removeEventListener('touchstart', chk, true); removeEventListener('blur', stop); document.removeEventListener('visibilitychange', away); } };
}

// 꾹 누르는 버튼: on(1) 누르는 동안, on(0) 뗐을 때
export function hold(b, on) {
  let tid = null, mouse = null;
  const up = () => { if (tid == null && mouse == null) return; tid = mouse = null; b.classList.remove('on'); on(0); };
  b.addEventListener('touchstart', (e) => { e.preventDefault(); tid = e.changedTouches[0].identifier; b.classList.add('on'); on(1); }, { passive: false });
  b.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  const chk = (e) => { if (tid == null) return; for (const t of e.touches) if (t.identifier === tid) return; up(); };
  addEventListener('touchend', chk, true); addEventListener('touchcancel', chk, true);
  b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; e.preventDefault(); mouse = e.pointerId; try { b.setPointerCapture(mouse); } catch (er) {} b.classList.add('on'); on(1); });
  const pe = (e) => { if (e.pointerId === mouse) up(); };
  b.addEventListener('pointerup', pe); b.addEventListener('pointercancel', pe);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', up);
  return { destroy() { removeEventListener('touchend', chk, true); removeEventListener('touchcancel', chk, true); removeEventListener('blur', up); } };
}

// 한 번 누르는 버튼
export function tap(b, fn) {
  let t = 0;
  const go = (e) => { e.preventDefault(); const n = performance.now(); if (n - t < 120) return; t = n; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 140); fn(); };
  b.addEventListener('touchstart', go, { passive: false });
  b.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') go(e); });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

// 키보드: 창을 벗어나면 눌린 키를 모두 놓아요
export function keyboard(down, up) {
  const keys = {};
  const kd = (e) => { if (e.repeat && keys[e.code]) return; keys[e.code] = 1; down && down(e.code); };
  const ku = (e) => { keys[e.code] = 0; up && up(e.code); };
  const clr = () => { for (const k in keys) if (keys[k]) { keys[k] = 0; up && up(k); } };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', clr);
  return { keys, destroy() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', clr); } };
}

// 다른 친구: 받은 자리와 빠르기로 앞을 내다보고 부드럽게 따라가요 (끊겨 보이지 않게)
export function aim(o, x, z, now) {
  if (o.rt == null) { o.rx = x; o.rz = z; o.rt = now; o.vx = o.vz = 0; }
  else if (x !== o.rx || z !== o.rz) {
    const s = Math.min(0.4, Math.max(0.06, (now - o.rt) / 1000));
    o.vx = (x - o.rx) / s; o.vz = (z - o.rz) / s;
    if (Math.hypot(o.vx, o.vz) > 90) o.vx = o.vz = 0;
    o.rx = x; o.rz = z; o.rt = now;
  } else if (now - o.rt > 250) { o.vx = o.vz = 0; }
  const a = Math.min(0.2, (now - o.rt) / 1000);
  o.tx = x + o.vx * a; o.tz = z + o.vz * a;
}
export function follow(o, dt) {
  const mx = o.tx - o.x, mz = o.tz - o.z;
  if (mx * mx + mz * mz > 400) { o.x = o.tx; o.z = o.tz; return 0; }
  const k = Math.min(1, dt * 14); o.x += mx * k; o.z += mz * k;
  return Math.hypot(o.vx || 0, o.vz || 0);
}
