// 칠판·폰 같이 쓰는 것: 테마 5종, 차 색깔, 작은 도움 함수
export const THEMES = { dash: '대시보드', neon: '네온', glass: '글래스', minimal: '미니멀', pastel: '파스텔', retro: '레트로' };
const DOT = { dash: '#2563eb', neon: '#7c5cff', glass: '#7dd3fc', minimal: '#3b82f6', pastel: '#ff9ec7', retro: '#ffd23f' };

export function theme() {
  const t = localStorage.getItem('cg_theme3');   // 기본은 학급 대시보드와 같은 밝은 모양
  return THEMES[t] ? t : 'dash';
}
export function setTheme(t) {
  if (!THEMES[t]) t = 'dash';
  localStorage.setItem('cg_theme3', t);
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f3f5f9';
  document.querySelectorAll('.thm b').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  window.dispatchEvent(new CustomEvent('theme', { detail: t }));
}
export function themeDots() {
  return '<span class="thm" title="테마">' + Object.keys(THEMES).map((k) =>
    `<b data-t="${k}" title="${THEMES[k]}" style="background:${DOT[k]}"></b>`).join('') + '</span>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.thm b');
  if (b) setTheme(b.dataset.t);
});
document.documentElement.dataset.theme = theme();

// 차 색깔 8가지
export const CARS = [
  ['빨강', '#ef4444'], ['주황', '#f97316'], ['노랑', '#facc15'], ['초록', '#22c55e'],
  ['하늘', '#38bdf8'], ['파랑', '#3b6cf6'], ['보라', '#a855f7'], ['분홍', '#f472b6'],
];
export function carColor(c) { return (CARS[c] || CARS[0])[1]; }

// 위에서 본 작은 차 그림 (이모지 대신 직접 그린 그림)
export function carSvg(c, size = 40) {
  const col = carColor(c);
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
  <rect x="9" y="3" width="22" height="34" rx="8" fill="${col}"/>
  <rect x="12" y="10" width="16" height="9" rx="3" fill="#0b1222" opacity=".75"/>
  <rect x="12" y="25" width="16" height="6" rx="2.5" fill="#0b1222" opacity=".55"/>
  <rect x="6" y="7" width="4" height="8" rx="2" fill="#111"/><rect x="30" y="7" width="4" height="8" rx="2" fill="#111"/>
  <rect x="6" y="25" width="4" height="8" rx="2" fill="#111"/><rect x="30" y="25" width="4" height="8" rx="2" fill="#111"/>
  <rect x="13" y="4" width="4" height="2.4" rx="1" fill="#fff7c2"/><rect x="23" y="4" width="4" height="2.4" rx="1" fill="#fff7c2"/>
</svg>`;
}

export const $ = (s, el = document) => el.querySelector(s);
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
export function fmtTime(ms) {
  if (!(ms > 0)) return '-';
  const s = ms / 1000, m = Math.floor(s / 60);
  return (m ? m + '분 ' : '') + (s - m * 60).toFixed(1) + '초';
}

// 아주 짧은 효과음 (파일 없이 소리 만들기)
let ac = null;
export function beep(f = 660, d = 0.08, type = 'square', vol = 0.06) {
  if (localStorage.getItem('cg_mute') === '1') return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d + 0.02);
  } catch (e) {}
}
export function vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
