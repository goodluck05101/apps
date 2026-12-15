/* =========================================================
   우리 앱 설치 화면 (모든 앱이 같이 써요)
   - 링크를 브라우저로 열면 설치 화면이 바로 떠요. '설치하기' 한 번이면 끝.
   - 안드로이드 크롬·삼성 인터넷, PC 크롬·엣지: 진짜 설치 창을 바로 띄워요.
   - 아이폰·아이패드: 공유 단추 → 홈 화면에 추가, 그림으로 안내해요.
   - 카카오톡·네이버·밴드 안에서 열면: 크롬·사파리로 옮겨서 열어요.
   - '그냥 웹에서 쓰기'를 누르면 그 버전에서는 다시 안 떠요.
     앱을 고쳐서 버전(ver)을 바꾸면 다시 떠요.

   쓰는 법 (앱 폴더의 index.html <head> 안, core.js 다음 줄):
     <script>window.INSTALL = { ver: '2026-12-14' };</script>
     <script src="../install.js?v=2"></script>
   manifest.webmanifest 의 id 는 앱마다 달라야 해요 (예: "/apps/hub/"). 같으면 한 앱이 다른 앱으로 바뀌어요.
   설정(모두 고르기): ver, name, desc, icon, pal:[색1,색2,색3], id
   다시 열기: 주소 뒤에 ?install 을 붙이거나 PWAInstall.open()
   ========================================================= */
(function () {
  'use strict';
  if (window.PWAInstall) return;
  var W = window, D = document, R = D.documentElement, N = navigator;
  var A = W.APP || {}, I = W.INSTALL || {};
  var ID = I.id || A.id || (location.pathname.replace(/\/(index\.html)?$/, '').split('/').pop() || 'home');
  var VER = String(I.ver || '1');
  var UA = N.userAgent || '';
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  var K_SKIP = 'pi_skip_' + ID, K_DONE = 'pi_done_' + ID;

  /* ---------- 어디서 열었는지 ---------- */
  var IOS = /iPhone|iPad|iPod/i.test(UA) || (N.platform === 'MacIntel' && N.maxTouchPoints > 1);
  var IPAD = /iPad/i.test(UA) || (N.platform === 'MacIntel' && N.maxTouchPoints > 1);
  var ANDROID = /Android/i.test(UA);
  var MOBILE = IOS || ANDROID || /Mobi/i.test(UA);
  var KAKAO = /KAKAOTALK/i.test(UA);
  var LINE = /\bLine\//i.test(UA);
  var INAPP = KAKAO || LINE || /NAVER\(|BAND\/|Instagram|FBAN|FBAV|FB_IAB|DaumApps|everytimeApp|; wv\)/i.test(UA);
  var SAMSUNG = /SamsungBrowser/i.test(UA);
  var IOS_OTHER = IOS && /CriOS|FxiOS|EdgiOS|Whale|OPiOS|YaBrowser/i.test(UA);
  var IOS_CHROME = IOS && /CriOS/i.test(UA);
  var MAC_SAFARI = !IOS && /Macintosh/.test(UA) && /Safari/.test(UA) && !/Chrome|Chromium|Edg|Firefox|Whale/.test(UA);
  var FIREFOX = !IOS && /Firefox/i.test(UA);
  var EDGE = !IOS && /Edg\//.test(UA);
  function standalone() {
    try { if (N.standalone === true) return true; } catch (e) { }
    if (!W.matchMedia) return false;
    return ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(function (m) { return matchMedia('(display-mode: ' + m + ')').matches; });
  }
  var INFRAME = false; try { INFRAME = W.top !== W.self; } catch (e) { INFRAME = true; }
  var FORCE = /[?&]install\b/.test(location.search);

  /* ---------- 진짜 설치 창 (크롬·엣지·삼성 인터넷) ---------- */
  var evt = null, waiters = [];
  W.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); evt = e;
    waiters.splice(0).forEach(function (f) { f(); });
  });
  W.addEventListener('appinstalled', function () {
    evt = null; LS.set(K_DONE, '1');
    if (box) view('done');
  });

  /* ---------- 모양 ---------- */
  var PAL = {
    home: ['#7c5cff', '#a78bfa', '#22d3ee'], hub: ['#6d5dfc', '#8b5cf6', '#22d3ee'], 'class': ['#2563eb', '#3b82f6', '#22d3ee'],
    fun: ['#e11d48', '#ec4899', '#f59e0b'], car: ['#c2410c', '#f97316', '#facc15'],
    books: ['#15803d', '#22c55e', '#a3e635'], cert: ['#b45309', '#f59e0b', '#fde047']
  };
  var THEMES = { neon: '네온', glass: '글래스', minimal: '미니멀', pastel: '파스텔', retro: '레트로' };
  var TH_DOT = { neon: '#7c5cff', glass: '#7dd3fc', minimal: '#3b82f6', pastel: '#ff9ec7', retro: '#ffd23f' };
  function theme() { var t = R.dataset.theme || LS.get('pwa_theme'); return THEMES[t] ? t : 'neon'; }

  var css = '' +
    '.pi{--bg:#070a14;--card:#111729;--line:#24304f;--tx:#eef2ff;--mut:#9aa6c7;--btx:#fff}' +
    '.pi[data-t=glass]{--bg:#0b1220;--card:rgba(255,255,255,.08);--line:rgba(255,255,255,.18);--tx:#f1f5f9;--mut:#a7b4c8}' +
    '.pi[data-t=minimal]{--bg:#f6f8fb;--card:#fff;--line:#e2e8f0;--tx:#0f172a;--mut:#64748b}' +
    '.pi[data-t=pastel]{--bg:#fff6fb;--card:#fff;--line:#f7d6e6;--tx:#4a3a48;--mut:#9b8597}' +
    '.pi[data-t=retro]{--bg:#1d1a14;--card:#2a251b;--line:#5a4a2a;--tx:#ffe9b0;--mut:#c9b07a;--btx:#1d1a14}' +
    '.pi{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;box-sizing:border-box;overflow:auto;' +
    'padding:calc(24px + env(safe-area-inset-top,0px)) 20px calc(24px + env(safe-area-inset-bottom,0px));background:var(--bg);color:var(--tx);' +
    'font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere;' +
    '-webkit-text-size-adjust:100%;opacity:0;transition:opacity .35s ease}' +
    '.pi.on{opacity:1}.pi.out{opacity:0;pointer-events:none}' +
    '.pi *{box-sizing:border-box}' +
    '.pi::before{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle at 18% 12%,color-mix(in srgb,var(--p1) 28%,transparent),transparent 46%),' +
    'radial-gradient(circle at 86% 88%,color-mix(in srgb,var(--p3) 20%,transparent),transparent 48%)}' +
    '.pi[data-t=minimal]::before,.pi[data-t=pastel]::before{background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--p2) 14%,transparent),transparent 58%)}' +
    '.pi-box{position:relative;width:100%;max-width:400px;text-align:center;margin:auto}' +
    '.pi-lg{position:relative;width:112px;height:112px;margin:8px auto 22px}' +
    '.pi-lg img{position:relative;z-index:1;width:112px;height:112px;border-radius:28px;display:block;box-shadow:0 18px 44px -10px var(--p1);animation:piPop .65s cubic-bezier(.2,1.4,.4,1) both,piFloat 3s ease-in-out .7s infinite}' +
    '.pi-lg::before{content:"";position:absolute;inset:-22px;border-radius:50%;background:radial-gradient(circle,var(--p2) 0,transparent 66%);opacity:.5;filter:blur(8px);animation:piGlow 2.4s ease-in-out infinite}' +
    '.pi-ring{position:absolute;inset:-12px;border-radius:38px;padding:3px;background:conic-gradient(from 0deg,transparent 0 55%,var(--p1) 75%,var(--p2) 88%,var(--p3) 100%);' +
    '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);animation:piSpin 2.4s linear infinite}' +
    '.pi-nm{font-size:25px;font-weight:800;letter-spacing:-.4px;animation:piUp .5s ease .12s both}' +
    '.pi-ds{color:var(--mut);font-size:15px;margin-top:4px;animation:piUp .5s ease .2s both}' +
    '.pi-pts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:18px 0 4px;animation:piUp .5s ease .28s both}' +
    '.pi-pts span{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--tx);background:var(--card);border:1px solid var(--line);border-radius:99px;padding:6px 12px}' +
    '.pi-pts svg{width:15px;height:15px;color:var(--p1)}' +
    '.pi-go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:22px;padding:17px 18px;border:0;border-radius:18px;cursor:pointer;' +
    'font:inherit;font-size:18px;font-weight:800;color:var(--btx);background:linear-gradient(135deg,var(--p1),var(--p2));box-shadow:0 14px 30px -10px var(--p1);' +
    'position:relative;overflow:hidden;animation:piUp .5s ease .34s both;-webkit-tap-highlight-color:transparent;transition:transform .12s}' +
    '.pi-go:active{transform:scale(.97)}.pi-go[disabled]{opacity:.7;cursor:default}' +
    '.pi-go::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);animation:piShine 2.8s ease-in-out 1s infinite}' +
    '.pi-go svg{width:22px;height:22px}' +
    '.pi[data-t=retro] .pi-go{box-shadow:4px 4px 0 #000;border:2px solid #000}' +
    '.pi-sk{display:inline-block;margin-top:14px;padding:8px 14px;border:0;background:none;color:var(--mut);font:inherit;font-size:14px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}' +
    '.pi-card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px 18px 8px;margin-top:20px;text-align:left;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:piUp .4s ease both}' +
    '.pi-card h3{margin:0 0 10px;font-size:16px}' +
    '.pi-st{list-style:none;margin:0;padding:0;counter-reset:s}' +
    '.pi-st li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;margin:0 0 12px;font-size:15px}' +
    '.pi-st li::before{content:counter(s);flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;color:var(--btx);background:var(--p1)}' +
    '.pi-st b{font-weight:800}' +
    '.pi-k{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);font-weight:700;white-space:nowrap;vertical-align:1px}' +
    '.pi-k svg{width:15px;height:15px}' +
    '.pi-note{color:var(--mut);font-size:13px;margin:4px 0 10px}' +
    '.pi-arrow{position:fixed;z-index:2147483001;left:50%;bottom:calc(8px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;' +
    'color:var(--p1);font-size:13px;font-weight:800;animation:piBob 1.2s ease-in-out infinite;pointer-events:none}' +
    '.pi-arrow.top{bottom:auto;top:calc(6px + env(safe-area-inset-top,0px));left:auto;right:18px;transform:none;flex-direction:column-reverse;animation-name:piBobUp}' +
    '.pi-arrow svg{width:34px;height:34px;filter:drop-shadow(0 4px 10px color-mix(in srgb,var(--p1) 60%,transparent))}' +
    '.pi-ok{width:72px;height:72px;margin:6px auto 14px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--p1),var(--p2));color:#fff;animation:piPop .5s cubic-bezier(.2,1.4,.4,1) both}' +
    '.pi-ok svg{width:38px;height:38px}' +
    '.pi-dots{display:flex;gap:8px;justify-content:center;margin-top:18px}' +
    '.pi-dots b{width:16px;height:16px;border-radius:50%;cursor:pointer;border:2px solid transparent;opacity:.7}.pi-dots b.on{border-color:var(--tx);opacity:1}' +
    '@keyframes piPop{from{transform:scale(.4) rotate(-10deg);opacity:0}to{transform:none;opacity:1}}' +
    '@keyframes piFloat{50%{transform:translateY(-6px)}}' +
    '@keyframes piGlow{50%{opacity:.85;transform:scale(1.08)}}' +
    '@keyframes piSpin{to{transform:rotate(360deg)}}' +
    '@keyframes piUp{from{transform:translateY(10px);opacity:0}to{transform:none;opacity:1}}' +
    '@keyframes piShine{0%{left:-60%}60%,100%{left:130%}}' +
    '@keyframes piBob{50%{transform:translate(-50%,6px)}}' +
    '@keyframes piBobUp{50%{transform:translateY(-6px)}}' +
    '@media (prefers-reduced-motion:reduce){.pi *,.pi *::before,.pi *::after,.pi-arrow{animation:none!important}}';

  var SVG = {
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 7.5v6m-2.6-2.6L12 13.5l2.6-2.6M10.5 18h3"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    vmore: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15M6 13l6 6 6-6"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5M6 11l6-6 6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>'
  };
  function k(icon, txt) { return '<span class="pi-k">' + (icon ? SVG[icon] : '') + (txt || '') + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 앱 정보 ---------- */
  function appName() { return I.name || A.name || ((D.querySelector('meta[name=apple-mobile-web-app-title]') || {}).content) || D.title || '앱'; }
  function appIcon() {
    if (I.icon) return I.icon;
    var l = D.querySelector('link[rel=apple-touch-icon]') || D.querySelector('link[rel=icon]');
    return l ? l.getAttribute('href') : 'icon-192.png';
  }

  /* ---------- 화면 ---------- */
  var box = null, arrow = null, lockOv = '';
  function mount() {
    if (box) return;
    if (!D.getElementById('pi-css')) { var s = D.createElement('style'); s.id = 'pi-css'; s.textContent = css; D.head.appendChild(s); }
    var p = I.pal || A.pal || PAL[ID] || PAL.home;
    box = D.createElement('div'); box.className = 'pi'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', appName() + ' 설치');
    box.dataset.t = theme();
    box.style.setProperty('--p1', p[0]); box.style.setProperty('--p2', p[1]); box.style.setProperty('--p3', p[2]);
    D.body.appendChild(box);
    lockOv = R.style.overflow; R.style.overflow = 'hidden';
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (box) box.classList.add('on'); }); });
  }
  function close(remember) {
    if (remember) LS.set(K_SKIP, VER);
    if (arrow) { arrow.remove(); arrow = null; }
    if (!box) return;
    R.style.overflow = lockOv;
    var b = box; box = null; b.classList.add('out'); setTimeout(function () { b.remove(); }, 400);
  }
  function head(sub) {
    return '<div class="pi-lg"><span class="pi-ring"></span><img src="' + esc(appIcon()) + '" alt=""></div>' +
      '<div class="pi-nm">' + esc(appName()) + '</div>' +
      '<div class="pi-ds">' + (sub || esc(I.desc || '홈 화면에 설치하면 앱처럼 바로 열려요')) + '</div>';
  }
  var PTS = '<div class="pi-pts"><span>' + SVG.bolt + '바로 열려요</span><span>' + SVG.full + '화면 가득</span><span>' + SVG.home + '아이콘 하나로</span></div>';
  function dots() {
    return '<div class="pi-dots">' + Object.keys(THEMES).map(function (t) {
      return '<b title="' + THEMES[t] + '" data-t="' + t + '" class="' + (box.dataset.t === t ? 'on' : '') + '" style="background:' + TH_DOT[t] + '"></b>';
    }).join('') + '</div>';
  }
  function paint(html, after) {
    mount();
    if (arrow) { arrow.remove(); arrow = null; }
    box.innerHTML = '<div class="pi-box">' + html + dots() + '</div>';
    Array.prototype.forEach.call(box.querySelectorAll('.pi-dots b'), function (b) {
      b.onclick = function () {
        var t = b.dataset.t; box.dataset.t = t; R.dataset.theme = t; LS.set('pwa_theme', t);
        Array.prototype.forEach.call(box.querySelectorAll('.pi-dots b'), function (x) { x.classList.toggle('on', x === b); });
        try { W.dispatchEvent(new CustomEvent('pwa-theme', { detail: t })); } catch (e) { }
      };
    });
    var sk = box.querySelector('[data-skip]'); if (sk) sk.onclick = function () { close(true); };
    var bk = box.querySelector('[data-back]'); if (bk) bk.onclick = function () { view('main'); };
    if (after) after(box);
  }
  function point(top, label) {
    arrow = D.createElement('div'); arrow.className = 'pi-arrow' + (top ? ' top' : '');
    arrow.innerHTML = '<span>' + esc(label) + '</span>' + (top ? SVG.up : SVG.down);
    box.appendChild(arrow);
  }

  /* 브라우저별 따라 하기 */
  function steps() {
    if (IOS && !IOS_OTHER) return {
      t: '아이폰·아이패드는 이렇게 설치해요',
      li: [IPAD ? '오른쪽 위 ' + k('share', '공유') + ' 단추를 눌러요' : '화면 아래 ' + k('share', '공유') + ' 단추를 눌러요<div class="pi-note">공유 단추가 안 보이면 ' + k('more') + ' 단추를 먼저 눌러요</div>',
        '<b>‘홈 화면에 추가’</b>를 눌러요 ' + k('plus') + '<div class="pi-note">안 보이면 목록을 아래로 조금 내려 보세요</div>',
        '오른쪽 위 <b>‘추가’</b>를 누르면 끝!'],
      arrow: IPAD ? [true, '공유 단추'] : [false, '아래 단추에서']
    };
    if (IOS_CHROME) return {
      t: '아이폰 크롬은 이렇게 설치해요',
      li: ['주소창 오른쪽 ' + k('share', '공유') + ' 단추를 눌러요', '<b>‘홈 화면에 추가’</b>를 눌러요 ' + k('plus'), '<b>‘추가’</b>를 누르면 끝!'],
      arrow: [true, '공유 단추']
    };
    if (IOS_OTHER) return {
      t: '사파리에서 열면 설치할 수 있어요',
      li: ['아래 <b>‘주소 복사’</b>를 눌러요', '<b>사파리</b>를 열고 주소창에 붙여 넣어요', '이 화면이 다시 뜨면 안내대로 설치해요'], copy: true
    };
    if (SAMSUNG) return {
      t: '삼성 인터넷은 이렇게 설치해요',
      li: ['화면 아래 ' + k(null, '≡') + ' 메뉴를 눌러요', '<b>‘현재 페이지 추가’</b> → <b>‘홈 화면’</b>을 눌러요', '<b>‘추가’</b>를 누르면 끝!'],
      arrow: [false, '메뉴']
    };
    if (ANDROID) return {
      t: '크롬은 이렇게 설치해요',
      li: ['오른쪽 위 ' + k('vmore') + ' 단추를 눌러요', '<b>‘앱 설치’</b> 또는 <b>‘홈 화면에 추가’</b>를 눌러요', '<b>‘설치’</b>를 누르면 끝!'],
      arrow: [true, '여기 단추']
    };
    if (MAC_SAFARI) return {
      t: '맥 사파리는 이렇게 설치해요',
      li: ['위 메뉴에서 <b>파일</b>을 눌러요', '<b>‘Dock에 추가’</b>를 눌러요', '<b>‘추가’</b>를 누르면 끝!']
    };
    if (FIREFOX) return {
      t: '크롬이나 엣지에서 열면 설치할 수 있어요',
      li: ['아래 <b>‘주소 복사’</b>를 눌러요', '<b>크롬</b>이나 <b>엣지</b>를 열고 주소창에 붙여 넣어요', '이 화면이 다시 뜨면 <b>‘설치하기’</b>를 눌러요'], copy: true
    };
    if (EDGE) return {
      t: '엣지는 이렇게 설치해요',
      li: ['주소창 오른쪽 끝의 ' + k('dl', '앱 설치') + ' 아이콘을 눌러요<div class="pi-note">안 보이면 오른쪽 위 ' + k('more') + ' → <b>‘앱’</b> → <b>‘이 사이트를 앱으로 설치’</b></div>', '<b>‘설치’</b>를 누르면 끝!'],
      arrow: [true, '여기 메뉴']
    };
    return {
      t: 'PC 크롬은 이렇게 설치해요',
      li: ['오른쪽 위 ' + k('vmore') + ' 단추를 눌러요<div class="pi-note">맨 위의 구글 계정 칸은 그냥 두고 아래로 내려가요</div>',
        '<b>‘전송, 저장 및 공유’</b>에 마우스를 올려요',
        '<b>‘페이지를 앱으로 설치’</b>(또는 ‘앱 설치’)를 누르고 <b>‘설치’</b>를 누르면 끝!'],
      note: '주소창 오른쪽 끝에 ' + k('dl', '설치') + ' 아이콘이 보이면 그걸 눌러도 돼요. ' + k(null, '앱에서 열기') + '가 보이면 이미 설치된 거예요.',
      arrow: [true, '여기 단추']
    };
  }
  function copyBtn() {
    return '<button class="pi-go" data-copy>' + SVG.copy + '주소 복사</button>';
  }
  function bindCopy(b) {
    var c = b.querySelector('[data-copy]'); if (!c) return;
    c.onclick = function () {
      var u = location.href.split('#')[0];
      var done = function () { c.innerHTML = SVG.check + '복사했어요'; };
      if (N.clipboard && N.clipboard.writeText) N.clipboard.writeText(u).then(done, function () { prompt('주소를 길게 눌러 복사해요', u); });
      else prompt('주소를 길게 눌러 복사해요', u);
    };
  }

  /* 다른 브라우저로 옮기기 (카카오톡·네이버·밴드 등) */
  function external() {
    var u = location.href.split('#')[0];
    if (KAKAO) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u); return true; }
    if (LINE) { location.href = u + (u.indexOf('?') < 0 ? '?' : '&') + 'openExternalBrowser=1'; return true; }
    if (ANDROID) {
      location.href = 'intent://' + u.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u) + ';end';
      return true;
    }
    return false;
  }

  function view(name) {
    if (name === 'inapp') {
      var can = KAKAO || LINE || ANDROID;
      paint(head(esc(KAKAO ? '카카오톡' : '이 앱') + ' 안에서는 설치가 안 돼요.<br>' + (IOS ? '사파리' : '크롬') + '로 열어서 설치해요.') +
        (can ? '<button class="pi-go" data-ext>' + SVG.out + (IOS ? '사파리로 열기' : '크롬으로 열기') + '</button>'
          : '<div class="pi-card"><h3>이렇게 옮겨요</h3><ol class="pi-st"><li>오른쪽 위(또는 아래) ' + k('more') + ' 단추를 눌러요</li><li><b>‘Safari로 열기’</b> 또는 <b>‘다른 브라우저로 열기’</b>를 눌러요</li></ol></div>' + copyBtn()) +
        '<br><button class="pi-sk" data-skip>여기서 그냥 쓰기</button>', function (b) {
          var e = b.querySelector('[data-ext]');
          if (e) e.onclick = function () {
            external();
            setTimeout(function () { if (box && !D.hidden) e.insertAdjacentHTML('afterend', '<div class="pi-note" style="margin-top:12px">안 넘어가면 ' + k('more') + ' 단추 → <b>‘다른 브라우저로 열기’</b>를 눌러요</div>'); e.onclick = external; }, 1800);
          };
          bindCopy(b);
        });
      return;
    }
    if (name === 'steps') {
      var s = steps();
      paint(head('') + '<div class="pi-card"><h3>' + s.t + '</h3><ol class="pi-st">' + s.li.map(function (x) { return '<li><div>' + x + '</div></li>'; }).join('') + '</ol>' + (s.note ? '<div class="pi-note">' + s.note + '</div>' : '') + '</div>' +
        (s.copy ? copyBtn() : '') +
        '<button class="pi-sk" data-back>← 처음 화면</button> <button class="pi-sk" data-skip>그냥 웹에서 쓰기</button>', function (b) {
          bindCopy(b); if (s.arrow) point(s.arrow[0], s.arrow[1]);
        });
      return;
    }
    if (name === 'done') {
      paint('<div class="pi-ok">' + SVG.check + '</div><div class="pi-nm">설치했어요!</div>' +
        '<div class="pi-ds">이제 ' + (MOBILE ? '홈 화면' : '바탕화면·시작 메뉴') + '의 <b>' + esc(appName()) + '</b> 아이콘으로 열면 돼요.</div>' +
        '<button class="pi-go" data-skip>여기서 계속 쓰기</button>');
      return;
    }
    if (name === 'already') {
      paint(head('이미 설치한 앱이에요.<br>' + (MOBILE ? '홈 화면' : '바탕화면') + ' 아이콘으로 열면 새 버전이 바로 열려요.') +
        '<button class="pi-go" data-skip>' + SVG.check + '여기서 계속 쓰기</button>' +
        '<br><button class="pi-sk" data-again>다시 설치하기</button>', function (b) {
          b.querySelector('[data-again]').onclick = function () { view('main'); };
        });
      return;
    }
    /* main */
    paint(head() + PTS + '<button class="pi-go" data-go>' + SVG.dl + '<span>설치하기</span></button>' +
      '<br><button class="pi-sk" data-skip>그냥 웹에서 쓰기</button>', function (b) {
        var go = b.querySelector('[data-go]');
        go.onclick = function () {
          if (evt) return real();
          if (IOS || MAC_SAFARI || FIREFOX) return view('steps');
          // 크롬·엣지·삼성: 설치 창이 준비되는 걸 잠깐 기다려요
          go.disabled = true; go.querySelector('span').textContent = '설치 준비 중…';
          var t = setTimeout(function () { waiters.length = 0; if (box) view('steps'); }, 2500);
          waiters.push(function () { clearTimeout(t); if (box) { go.disabled = false; real(); } });
        };
      });
  }
  function real() {
    var e = evt; if (!e) return view('steps');
    try { e.prompt(); } catch (x) { return view('steps'); }
    var c = e.userChoice;
    evt = null;
    if (c && c.then) c.then(function (r) {
      if (r && r.outcome === 'accepted') { LS.set(K_DONE, '1'); view('done'); }
    }, function () { });
  }

  function open() {
    if (INAPP) return view('inapp');
    view('main');
  }
  function start() {
    if (standalone()) { LS.set(K_DONE, '1'); return; }   // 설치한 앱으로 열었어요
    if (INFRAME) return;
    if (!FORCE && LS.get(K_SKIP) === VER) return;           // 이 버전에서는 '그냥 쓰기'를 골랐어요
    if (INAPP) {
      // 카카오톡이면 이 버전에서 한 번은 자동으로 크롬·사파리로 넘겨요
      if (KAKAO && !FORCE) { var kk = 'pi_kt_' + ID; var sv = null; try { sv = sessionStorage.getItem(kk); } catch (e) { } if (sv !== VER) { try { sessionStorage.setItem(kk, VER); } catch (e) { } external(); } }
      return view('inapp');
    }
    if (!FORCE && LS.get(K_DONE) === '1') {
      // 전에 설치했어요. 크롬이 지금 설치 창을 준비하면 지운 거라서 다시 설치 화면을 보여요
      var t = setTimeout(function () { view('already'); }, 1500);
      waiters.push(function () { clearTimeout(t); LS.set(K_DONE, ''); view('main'); });
      return;
    }
    if (N.getInstalledRelatedApps) {
      N.getInstalledRelatedApps().then(function (l) { if (l && l.length) view('already'); else view('main'); }, function () { view('main'); });
    } else view('main');
  }

  W.PWAInstall = { open: open, close: function () { close(false); }, canPrompt: function () { return !!evt; }, standalone: standalone };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
