// 배틀로얄 섬 — 칠판 지도와 폰 3D가 같은 섬을 써요 (Three.js 없이 계산만)
export const R = 100;            // 섬 반지름 (이 밖으로는 못 나가요)
export const PR = 0.9;           // 사람 몸 반지름
export const HP = 160, DMG = 20, RANGE = 42, SPEED = 11, SHOT_V = 75, FIRE_GAP = 0.33;
// 총 종류: 쏘는 간격·피해·거리·총알 속도·한 번에 나가는 총알 수·퍼짐 (1초 피해가 비슷하게 맞춰 둠, 저격총은 두 방)
export const GUNS = {
  p: { n: '권총', gap: 1, dmg: 1, rng: 1, v: 1, k: 1, sp: 0, f: 780 },
  m: { n: '기관총', gap: 0.45, dmg: 0.5, rng: 0.85, v: 1.1, k: 1, sp: 0.1, f: 900 },
  s: { n: '산탄총', gap: 2.2, dmg: 0.45, rng: 0.55, v: 0.9, k: 5, sp: 0.3, f: 220 },
  r: { n: '저격총', gap: 3.2, dmg: 4.2, rng: 2.8, v: 2.2, k: 1, sp: 0, f: 1400 },
};
export const TEAMS = [
  ['빨강', '#ef4444'], ['파랑', '#3b82f6'], ['초록', '#22c55e'], ['노랑', '#facc15'],
];
export const teamName = (t) => (TEAMS[t] || TEAMS[0])[0] + '팀';
export const teamColor = (t) => (TEAMS[t] || TEAMS[0])[1];

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// 숨을 곳: [x, z, 반지름, 종류(0 바위, 1 상자, 2 나무)]
let OBS = null;
export function obstacles() {
  if (OBS) return OBS;
  const r = rnd(11), out = [];
  // 가운데 큰 바위 셋
  out.push([0, 0, 6, 0], [-14, 9, 3.5, 0], [12, -10, 4, 1]);
  for (let t = 0; t < 2000 && out.length < 46; t++) {
    const a = r() * Math.PI * 2, d = 14 + Math.sqrt(r()) * (R - 20);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, k = r() < 0.4 ? 2 : (r() < 0.5 ? 1 : 0);
    const rad = k === 2 ? 1.6 : k === 1 ? 2.2 + r() * 0.8 : 2.6 + r() * 2.6;
    if (out.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + rad + 6)) continue;
    out.push([+x.toFixed(1), +z.toFixed(1), +rad.toFixed(1), k]);
  }
  OBS = out;
  return out;
}

// 나오는 자리: 팀마다 섬 가장자리 한쪽, 팀원은 옆으로 나란히
export function spawn(team, nTeams, k) {
  const a = (team / nTeams) * Math.PI * 2 + Math.PI / 4, d = R - 16;
  const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
  const side = a + Math.PI / 2, off = ((k % 2) ? 1 : -1) * Math.ceil(k / 2) * 3.2, back = Math.floor(k / 6) * 3.5;
  let x = cx + Math.cos(side) * off - Math.cos(a) * back, z = cz + Math.sin(side) * off - Math.sin(a) * back;
  [x, z] = push(x, z, PR);
  return { x, z, h: Math.atan2(-cx, -cz) };
}

// 안전 구역: 처음 15%는 그대로, 그 뒤로 dur초에 걸쳐 작아져요
export function zone(t, dur, seed = 1) {
  const r = rnd(seed * 7 + 3); const a = r() * Math.PI * 2, d = r() * 35;
  const fx = Math.cos(a) * d, fz = Math.sin(a) * d;
  const k = Math.max(0, Math.min(1, (t - dur * 0.15) / (dur * 0.85)));
  const e = k * k * (3 - 2 * k);
  return { x: fx * e, z: fz * e, r: R + 4 - (R + 4 - 7) * e, k };
}
export function zoneDps(k) { return 5 + k * 12; }

// 벽·바위 밖으로 밀어내기
export function push(x, z, rad) {
  for (const o of obstacles()) {
    const dx = x - o[0], dz = z - o[1], d = Math.hypot(dx, dz), m = o[2] + rad;
    if (d < m) { const s = d > 0.001 ? m / d : 1; x = o[0] + (d > 0.001 ? dx : m) * s; z = o[1] + (d > 0.001 ? dz : 0) * s; }
  }
  const d = Math.hypot(x, z), lim = R - rad;
  if (d > lim) { x *= lim / d; z *= lim / d; }
  return [x, z];
}

// a→b 사이에 바위가 있으면 그 거리(0~1), 없으면 2
export function blocked(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
  let best = 2;
  for (const o of obstacles()) {
    if (o[3] === 2 && o[2] < 2) { /* 나무는 줄기만 */ }
    const rad = o[3] === 2 ? 0.7 : o[2];
    const t = Math.max(0, Math.min(1, ((o[0] - ax) * dx + (o[1] - az) * dz) / L2));
    const px = ax + dx * t - o[0], pz = az + dz * t - o[1];
    if (px * px + pz * pz < rad * rad && t < best) best = t;
  }
  return best;
}
