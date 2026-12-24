// 축구장·땅따먹기 판의 크기와 규칙 (칠판과 폰이 같이 써요, 3D 그림 없이 가벼워요)
// 축구: 빨강팀은 왼쪽 골대를 지키고 오른쪽 골대에 넣어요
export const FX = 34, FZ = 21, GW = 5, BR = 0.7, REACH = 3.2, BAR = 2.6, KICK = 24;
// 시작 자리: 앞줄 5명은 공을 둘러싼 반원 위(모두 공과 거리가 같아요), 뒷줄은 더 큰 반원
export function socSpawn(team, k) {
  const row = Math.floor(k / 5), col = k % 5, R = 11 + row * 6, M = Math.min(Math.PI / 3, Math.asin(Math.min(1, 19 / R))), a = (col - 2) / 2 * M;
  const x = (team ? 1 : -1) * R * Math.cos(a), z = R * Math.sin(a);
  return { x, z, h: Math.atan2(-x, -z) };
}
export const socClamp = (x, z) => [Math.max(-FX + 0.6, Math.min(FX - 0.6, x)), Math.max(-FZ + 0.6, Math.min(FZ - 0.6, z))];

// 땅따먹기: 64×64 판을 32×32 칸으로
export const PS = 32, PG = 32, CELL = (PS * 2) / PG, BOMB_R = 3.4, BOMB_CD = 6;
export const cellOf = (x, z) => Math.max(0, Math.min(PG - 1, Math.floor((x + PS) / CELL))) + Math.max(0, Math.min(PG - 1, Math.floor((z + PS) / CELL))) * PG;
export const paintClamp = (x, z) => [Math.max(-PS + 0.6, Math.min(PS - 0.6, x)), Math.max(-PS + 0.6, Math.min(PS - 0.6, z))];
const BASES = { 2: [[-22, 0], [22, 0]], 3: [[-22, -16], [22, -16], [0, 22]], 4: [[-22, -22], [22, 22], [22, -22], [-22, 22]] };
export function paintSpawn(team, nt, k) { const b = (BASES[nt] || BASES[2])[team] || [0, 0], a = k * 1.3; return { x: b[0] + Math.cos(a) * (2 + k * 0.6), z: b[1] + Math.sin(a) * (2 + k * 0.6), h: Math.atan2(-b[0], -b[1]) }; }
export function bombCells(x, z) { const out = []; for (let i = 0; i < PG; i++) for (let j = 0; j < PG; j++) { const cx = -PS + (i + 0.5) * CELL, cz = -PS + (j + 0.5) * CELL; if (Math.hypot(cx - x, cz - z) <= BOMB_R) out.push(i + j * PG); } return out; }


// 공놀이 제자리: 시작할 때와 점수 난 뒤 종목마다 서는 곳 (칠판의 시험용 친구도 같이 써요)
// side: 0이면 왼쪽을 지켜요. k: 우리 팀 안 순서. ko: 공을 갖고 시작하는 팀(-1이면 가운데 점프볼). sv: 내가 서브하는지
export function homePos(sp, side, k, ko, sv) {
  const d = side ? 1 : -1, h = side ? -Math.PI / 2 : Math.PI / 2;
  if (sp === 'soc') {
    if (ko === side && k === 0) return [d * 1.2, 0, h];
    const F = [[7.5, 0], [8, -8], [8, 8], [FX - 2, 0], [18, -10], [18, 10], [15, 0], [25, -6], [25, 6], [12, -16], [12, 16], [28, -14], [28, 14]];
    const q = F[k % F.length]; return [d * q[0], q[1] + (k >= F.length ? 2 : 0), h];
  }
  if (sp === 'foot') {
    const o = ko < 0 ? 0 : ko, od = o ? 1 : -1, X = od * (FX - 20);   // 실제 경기처럼 공격 팀 쪽 진영에서, 두 팀이 공 줄을 사이에 두고 마주 봐요
    if (side === o) return k === 0 ? [X + od * 1.5, 0, -od * Math.PI / 2] : [X + od * (3 + Math.floor((k - 1) / 4) * 3), ((k - 1) % 4 - 1.5) * 5, -od * Math.PI / 2];
    return [X - od * (5 + Math.floor(k / 5) * 5), (k % 5 - 2) * 5, od * Math.PI / 2];
  }
  if (sp === 'bask') {
    if (ko < 0) return k === 0 ? [d * 2, 0, h] : [d * 10, ((k - 1) % 5 - 2) * 6, h];
    const kd = ko ? 1 : -1;   // 공을 받는 팀은 자기 골대 쪽 끝선에서 던져 넣어요
    if (side === ko) return k === 0 ? [kd * (FX - 1.5), 0, -kd * Math.PI / 2] : [kd * (FX - 10), ((k - 1) % 5 - 2) * 6, -kd * Math.PI / 2];
    return [-kd * (FX - 9), (k % 5 - 2) * 6, kd * Math.PI / 2];
  }
  if (sp === 'volley') {
    if (sv) return [d * (FX - 1.5), 0, h];
    const r = Math.floor(k / 3) % 3, c = k % 3;
    return [d * [4, 13, 22][r], (c - 1) * 11, h];
  }
  return null;
}
