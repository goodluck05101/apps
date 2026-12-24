// 레이싱 길 — 칠판 지도와 폰 3D가 같은 길을 써요 (Three.js 없이 계산만)
export const HALF = 8;          // 길 폭의 반
export const WALL = HALF + 5;   // 이 밖으로는 못 나가요
export const N = 720;           // 길을 몇 점으로 나눌지

// 코스: 선생님이 칠판에서 골라요
export const COURSES = ['숲속 마을', '바닷가', '눈 덮인 산', '사막 협곡', '밤의 도시', '우주 정거장'];
const ALL = [
  [[0, 0], [120, 0], [200, -30], [240, -110], [200, -190], [110, -200], [60, -150], [0, -170],
   [-80, -220], [-170, -190], [-200, -110], [-150, -60], [-190, 10], [-140, 70], [-60, 60]],
  Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [Math.round(Math.cos(a) * 240), Math.round(-Math.sin(a) * 125 - 100)]; }),
  [[0, 0], [100, -20], [170, 40], [250, 0], [270, -100], [190, -160], [110, -110], [30, -180],
   [-70, -140], [-160, -200], [-250, -130], [-230, -20], [-150, 30], [-70, -40]],
  [[0, 0], [110, 10], [190, -40], [170, -120], [90, -130], [40, -200], [-60, -230], [-150, -180], [-120, -110], [-200, -60], [-170, 30], [-80, 40]],
  [[0, 0], [130, 0], [180, -40], [180, -120], [130, -165], [70, -165], [30, -200], [25, -240], [-20, -275], [-140, -275], [-190, -235], [-190, -60], [-150, -20], [-50, -15]],
  Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.round(Math.cos(a) * 230 + Math.sin(3 * a) * 22), Math.round(-Math.sin(a) * 140 - 100 + Math.cos(2 * a) * 25)]; }),
];
let PTS = ALL[0], cur = 0;
export function setCourse(k) { k = ALL[k] ? k : 0; if (k !== cur) { cur = k; PTS = ALL[k]; cache = null; } }

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}

let cache = null;
export function track() {
  if (cache) return cache;
  // 1) 촘촘하게 곡선 위 점 만들기
  const dense = [];
  const L = PTS.length;
  for (let i = 0; i < L; i++) {
    const p0 = PTS[(i - 1 + L) % L], p1 = PTS[i], p2 = PTS[(i + 1) % L], p3 = PTS[(i + 2) % L];
    for (let s = 0; s < 60; s++) dense.push(cr(p0, p1, p2, p3, s / 60));
  }
  // 2) 같은 간격으로 다시 나누기
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const len = cum[cum.length - 1];
  const x = new Float32Array(N), z = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const d = (i / N) * len;
    while (cum[j + 1] < d) j++;
    const a = dense[j], b = dense[(j + 1) % dense.length];
    const f = (d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    x[i] = a[0] + (b[0] - a[0]) * f;
    z[i] = a[1] + (b[1] - a[1]) * f;
  }
  for (let i = 0; i < N; i++) {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    const dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l; tz[i] = dz / l;
  }
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < N; i++) { minX = Math.min(minX, x[i]); maxX = Math.max(maxX, x[i]); minZ = Math.min(minZ, z[i]); maxZ = Math.max(maxZ, z[i]); }
  cache = { x, z, tx, tz, len, step: len / N, box: [minX, maxX, minZ, maxZ] };
  return cache;
}

// 가장 가까운 길 위 점 찾기 (지난번 위치 근처만 살펴봐요)
export function nearest(T, px, pz, hint, span = 40) {
  let best = hint, bd = 1e12;
  const from = hint < 0 ? 0 : hint - span, to = hint < 0 ? N : hint + span;
  for (let k = from; k < to; k++) {
    const i = ((k % N) + N) % N;
    const dx = px - T.x[i], dz = pz - T.z[i], d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = i; }
  }
  // 길 가운데에서 왼쪽(+)·오른쪽(-) 거리
  const lat = (px - T.x[best]) * -T.tz[best] + (pz - T.z[best]) * T.tx[best];
  return { i: best, lat };
}

// 빨라지는 판 위치 (길 점 번호, 옆 위치)
export const PADS = [[130, 3.5], [345, -3.5], [560, 3.5]];
