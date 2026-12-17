// 우리 마을 짓기: 칠판과 폰이 같이 쓰는 카드·역할 정보와 카드 그림
export const KINDS = [['학교', '#facc15'], ['가게', '#22c55e'], ['공원', '#38bdf8'], ['놀이', '#f43f5e']];
const LIST = [
  [0, [['교실', 1, 4], ['도서관', 2, 3], ['과학실', 3, 3], ['강당', 4, 2], ['천문대', 5, 1]]],
  [1, [['문구점', 1, 4], ['분식집', 2, 3], ['빵집', 3, 3], ['서점', 4, 2], ['큰 마트', 5, 1]]],
  [2, [['꽃밭', 1, 4], ['연못', 2, 3], ['산책길', 3, 3], ['숲속 쉼터', 4, 2], ['전망대', 5, 1]]],
  [3, [['그네', 1, 4], ['미끄럼틀', 2, 3], ['수영장', 3, 3], ['회전목마', 4, 2], ['경기장', 5, 1]]],
];
export const DECK = [];
for (const [k, arr] of LIST) for (const [n, c, x] of arr) for (let i = 0; i < x; i++) DECK.push({ n, k, c });
export const GOAL = 6;   // 건물 6개를 먼저 지으면 그 판까지 하고 끝나요
// 역할: [이름, 색, 할 수 있는 일, 동전 받는 건물 종류(-1 없음)]
export const ROLES = [
  ['장난꾸러기', '#ef4444', '역할 하나를 골라 그 차례를 쉬게 해요.', -1],
  ['꾀돌이', '#f97316', '역할 하나를 골라요. 그 팀 차례가 오면 동전 절반을 받아 와요.', -1],
  ['마술사', '#a855f7', '다른 팀과 손에 든 카드를 통째로 바꾸거나, 내 카드를 골라 버리고 그만큼 새로 받아요. 공원마다 동전 1개.', 2],
  ['반장', '#eab308', '다음 판에 가장 먼저 골라요. 학교마다 동전 1개.', 0],
  ['상인', '#16a34a', '동전이나 카드를 받은 뒤 동전 1개를 더 받아요. 가게마다 동전 1개.', 1],
  ['건축가', '#0ea5e9', '카드 2장을 더 받고 건물을 3개까지 지어요.', -1],
  ['철거반', '#64748b', '동전을 내고 다른 팀 건물 하나를 부숴요(값보다 1 싸게). 놀이마다 동전 1개.', 3],
];
const ICON = [
  '<path d="M8 40V20l16-10 16 10v20z" fill="#fff8"/><path d="M24 10V2l9 4-9 3" fill="#fff"/><rect x="20" y="28" width="8" height="12" fill="#0005"/><rect x="12" y="22" width="5" height="5" fill="#0004"/><rect x="31" y="22" width="5" height="5" fill="#0004"/>',
  '<rect x="8" y="20" width="32" height="20" fill="#fff8"/><path d="M5 20l4-10h30l4 10z" fill="#fff"/><path d="M13 10l-2 10M21 10v10M27 10v10M35 10l2 10" stroke="#0003" stroke-width="3"/><rect x="20" y="28" width="8" height="12" fill="#0005"/>',
  '<circle cx="24" cy="17" r="12" fill="#fff8"/><circle cx="16" cy="24" r="8" fill="#fff6"/><circle cx="32" cy="24" r="8" fill="#fff6"/><rect x="22" y="26" width="4" height="14" fill="#0005"/><path d="M4 41h40" stroke="#fff" stroke-width="3"/>',
  '<circle cx="24" cy="20" r="14" fill="none" stroke="#fff" stroke-width="3"/><path d="M24 6v28M10 20h28M14 10l20 20M34 10L14 30" stroke="#fff9" stroke-width="2"/><path d="M24 20l-9 21h18z" fill="#fff8"/>',
];
export function cardHtml(id, cls = '', extra = '') {
  const d = DECK[id]; if (!d) return '';
  const col = KINDS[d.k][1];
  return `<div class="twc ${cls}" data-c="${id}" style="--k:${col}" ${extra}><i class="tco">${d.c}</i><svg viewBox="0 0 48 44">${ICON[d.k]}</svg><b>${d.n}</b><em>${KINDS[d.k][0]}</em></div>`;
}
export function roleHtml(r, cls = '', extra = '') {
  const R = ROLES[r];
  return `<div class="twr ${cls}" data-r="${r}" style="--r:${R[1]}" ${extra}><i>${r + 1}</i><b>${R[0]}</b><span>${R[2]}</span></div>`;
}
export const backHtml = (cls = '') => `<div class="twr back ${cls}"><i>?</i></div>`;
export function twCss() {
  if (document.getElementById('twcss')) return;
  const s = document.createElement('style'); s.id = 'twcss';
  s.textContent = `
.twc{position:relative;width:var(--w,96px);aspect-ratio:3/4;border-radius:12px;padding:6px;background:linear-gradient(160deg,color-mix(in srgb,var(--k) 85%,#fff),color-mix(in srgb,var(--k) 70%,#000));color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;box-shadow:0 6px 16px #0006,inset 0 0 0 2px #fff6;text-shadow:0 1px 3px #0008;flex:none;container-type:inline-size;overflow:hidden}
.twc svg{width:78%;margin:auto}
html[data-twd]{--bg:#f3f5f9;--card:#fff;--card2:#f3f4f6;--line:#e5e7eb;--tx:#111827;--mut:#6b7280;--ac:#2563eb;--ac2:#2563eb;--glow:0 10px 30px rgba(15,23,42,.08);--btx:#fff;color-scheme:light}
html[data-twd],html[data-twd] body{background:var(--bg)!important;color:var(--tx)}
html[data-twd] .panel,html[data-twd] .card{border:1px solid var(--line)!important;border-radius:22px!important;box-shadow:var(--glow)!important}
html[data-twd] .bt{border:1px solid var(--line)!important;border-radius:14px!important;box-shadow:none!important}
html[data-twd] .bt.main{background:#2563eb!important;color:#fff;border-color:#2563eb!important}
html[data-twd] .twt{background:#f9fafb}
html[data-twd] .tws{background:color-mix(in srgb,var(--s) 8%,#fff)}
html[data-twd] .tws.on{box-shadow:0 0 0 3px #111827,0 8px 24px color-mix(in srgb,var(--s) 45%,transparent)}
html[data-twd] .tws h4 small{color:#b45309}html[data-twd] .tws h4 small.ld{color:var(--mut)}
html[data-twd] .tws .crown{color:#d97706}
html[data-twd] .twslot.now .twr{box-shadow:0 0 0 4px #111827,0 0 24px var(--r)}
html[data-twd] .twsh,html[data-twd] .twsh2{background:#e0e7ff;color:#1e40af}
html[data-twd] .twhg{background:conic-gradient(#2563eb calc(var(--p,0)*360deg),#e5e7eb 0);color:#fff;text-shadow:0 0 3px #1e3a8a}
html[data-twd] .twhg.low{background:conic-gradient(#ef4444 calc(var(--p,0)*360deg),#e5e7eb 0)}
html[data-twd] .twc.sel{outline-color:#111827}html[data-twd] .twr.myv{outline-color:#111827}
html[data-twd] .twteam .bt.on{background:var(--s)!important;border-color:var(--s)!important;color:#fff}
.twp{text-align:center;display:flex;flex-direction:column;gap:10px}
.twme{display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:center;align-items:center;font-weight:800;border-bottom:3px solid var(--s);padding-bottom:6px}
.twme b{color:var(--s);font-size:20px}
.twme .coin::before{content:'';display:inline-block;width:14px;height:14px;border-radius:50%;background:#fbbf24;box-shadow:inset 0 -2px #b45309;margin-right:4px;vertical-align:-2px}
.twbig{font-size:clamp(20px,6vw,30px);margin:4px 0}
.twrow,.twhand,.twcity{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.twhand{--w:min(26vw,104px)}.twcity{--w:min(17vw,70px)}
.twbtns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.twbtns .bt{flex:1 1 40%;word-break:keep-all}
.twvw{position:relative}.twvc{position:absolute;top:-8px;right:-8px;min-width:26px;height:26px;border-radius:13px;background:#ef4444;color:#fff;font-style:normal;font-weight:900;display:grid;place-items:center;z-index:3;box-shadow:0 0 0 3px #0008}
.twr.myv{outline:4px dashed #fff}
.twsh2{display:inline-block;background:#334155;color:#e2e8f0;border-radius:99px;padding:4px 14px;font-weight:800;animation:twp2 1.6s ease-in-out infinite}
@keyframes twp2{50%{opacity:.5}}
.twrl2{text-align:left;padding-left:1.3em;line-height:1.5;word-break:keep-all;margin:0}
.twteam{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px}
.twteam .bt{border:3px solid var(--s);font-size:20px;font-weight:900}.twteam .bt.on{background:var(--s);color:#fff}
.twc b{font-size:clamp(10px,17cqi,20px);font-weight:900;word-break:keep-all;text-align:center;line-height:1.1}
.twc em{font-style:normal;font-size:clamp(8px,11cqi,13px);opacity:.85}
.twc .tco{position:absolute;left:5px;top:5px;width:26cqi;height:26cqi;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff3b0,#f59e0b 60%,#b45309);color:#4a2500;font-style:normal;font-weight:900;font-size:16cqi;display:grid;place-items:center;text-shadow:none;box-shadow:0 2px 4px #0006}
.twc.dim{filter:grayscale(.75) brightness(.7)}
.twc.sel{outline:4px solid #fff;transform:translateY(-8px) scale(1.04)}
.twr{position:relative;width:var(--w,120px);aspect-ratio:3/4;border-radius:14px;padding:10px 8px;background:radial-gradient(circle at 50% 18%,color-mix(in srgb,var(--r) 70%,#fff),var(--r) 45%,color-mix(in srgb,var(--r) 55%,#000));color:#fff;display:flex;flex-direction:column;align-items:center;gap:4px;box-shadow:0 8px 20px #0007,inset 0 0 0 3px #fff7;text-align:center;flex:none;container-type:inline-size;overflow:hidden}
.twr i{font-style:normal;font-weight:900;font-size:28cqi;line-height:1;margin-top:4cqi;text-shadow:0 3px 8px #0007}
.twr b{font-size:clamp(12px,15cqi,26px);font-weight:900;word-break:keep-all}
.twr span{font-size:clamp(9px,9.5cqi,15px);line-height:1.3;word-break:keep-all;opacity:.95}
.twr.back{--r:#312e81;background:repeating-linear-gradient(45deg,#3730a3 0 10px,#312e81 10px 20px);justify-content:center}
.twr.back i{font-size:40cqi;opacity:.8}
.twr.off{filter:grayscale(1) brightness(.45)}
.tw-in{animation:twin .6s cubic-bezier(.2,1.4,.4,1) both}
@keyframes twin{0%{transform:perspective(600px) rotateY(90deg) scale(.6);opacity:0}100%{transform:none;opacity:1}}
.tw-pop{animation:twpop .7s cubic-bezier(.2,1.6,.4,1) both}
@keyframes twpop{0%{transform:scale(0) rotate(-12deg)}60%{transform:scale(1.25) rotate(3deg)}100%{transform:none}}
.tw-shake{animation:twsh .5s}
@keyframes twsh{20%,60%{transform:translateX(-6px) rotate(-3deg)}40%,80%{transform:translateX(6px) rotate(3deg)}}
.tw-fly{position:fixed;z-index:50;pointer-events:none;font-weight:900;font-size:clamp(22px,4vw,48px);color:#fde047;text-shadow:0 3px 10px #000;animation:twfly 1.3s ease-out forwards}
@keyframes twfly{0%{transform:translate(-50%,0) scale(.6);opacity:0}20%{transform:translate(-50%,-10px) scale(1.2);opacity:1}100%{transform:translate(-50%,-90px) scale(1);opacity:0}}
.tw-spark{position:fixed;z-index:49;width:10px;height:10px;border-radius:50%;pointer-events:none;background:var(--c,#fde047);box-shadow:0 0 10px var(--c,#fde047);animation:twsp .8s ease-out forwards}
@keyframes twsp{to{transform:translate(var(--dx),var(--dy)) scale(.2);opacity:0}}
`;
  document.head.appendChild(s);
}
// 반짝 효과: 요소 위치에서 불꽃이 퍼지고 글자가 떠올라요
export function twFx(el, text, color = '#fde047', n = 16) {
  if (!el || !el.getBoundingClientRect) return;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'), a = (i / n) * Math.PI * 2, d = 50 + Math.random() * 70;
    s.className = 'tw-spark'; s.style.cssText = `left:${x}px;top:${y}px;--c:${color};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
    document.body.appendChild(s); setTimeout(() => s.remove(), 900);
  }
  if (text) { const t = document.createElement('div'); t.className = 'tw-fly'; t.textContent = text; t.style.left = x + 'px'; t.style.top = y - 20 + 'px'; t.style.color = color; document.body.appendChild(t); setTimeout(() => t.remove(), 1400); }
}
