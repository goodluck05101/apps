/* =========================================================
   우리 앱 PWA 공통 껍데기 (모든 앱이 같이 써요)
   - 화면(HTML)과 데이터는 구글 앱스스크립트 웹앱(/exec)에서 받아 와요.
   - 앱스스크립트 편집기에서 고치고 배포하면 이 앱에도 그대로 반영돼요.
   - 각 앱 폴더의 index.html 에 window.APP = { ... } 설정이 있어요.
   ========================================================= */
(function () {
  'use strict';
  var C = window.APP || {};
  var VER = '2026-12-09m';
  var doc = document, root = doc.documentElement;
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  var KT = 'pwa_tk_' + C.id, KK = 'pwa_k_' + C.id, KN = 'pwa_nm_' + C.id;

  /* ---------- 테마 (미니멀 기본 + 4종) ---------- */
  var THEMES = { neon: '네온', glass: '글래스', minimal: '미니멀', pastel: '파스텔', retro: '레트로' };
  var TH_DOT = { neon: '#7c5cff', glass: '#7dd3fc', minimal: '#3b82f6', pastel: '#ff9ec7', retro: '#ffd23f' };
  function setTheme(t) { if (!THEMES[t]) t = 'minimal'; root.dataset.theme = t; LS.set('pwa_theme', t); paintDots(); }
  // 12-09: 기본을 미니멀(흰색·파랑)로 바꾸면서 한 번만 미니멀로 맞춰요. 그 뒤로 고른 테마는 그대로 기억해요.
  if (LS.get('pwa_th_v') !== '2') { LS.set('pwa_theme', 'minimal'); LS.set('pwa_th_v', '2'); }
  root.dataset.theme = THEMES[LS.get('pwa_theme')] ? LS.get('pwa_theme') : 'minimal';
  (function () { var m = doc.querySelector('meta[name=theme-color]'); var dark = /^(neon|glass|retro)$/.test(root.dataset.theme); if (m) m.content = dark ? '#070a14' : '#f6f8fb'; })();

  /* ---------- 서비스 워커 (껍데기 파일을 기억해서 빨리 열려요) ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  }

  /* ---------- 주소 ---------- */
  var BASE = location.origin + location.pathname.replace(/index\.html$/, '');
  var Q = {};
  Object.keys(C.q || {}).forEach(function (k) { Q[k] = C.q[k]; });
  new URLSearchParams(location.search).forEach(function (v, k) { Q[k] = v; });
  var HASH = location.hash.replace(/^#/, '');
  Q.pwa = BASE;
  var PAGE_KEY = 'page:' + C.id + ':' + Object.keys(Q).filter(function (k) { return k !== 'pwa'; }).sort().map(function (k) { return k + '=' + Q[k]; }).join('&');
  var NOZOOM = C.noZoom || /^(play|bingo|box|fun)$/.test(Q.mode || '');
  if (NOZOOM) { var vm = doc.querySelector('meta[name=viewport]'); if (vm) vm.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'; }

  /* ---------- 화면 틀 ---------- */
  var css = '' +
    ':root{--bg:#070a14;--card:#111729;--line:#24304f;--tx:#eef2ff;--mut:#9aa6c7;--ac:#7c5cff;--ac2:#22d3ee;--glow:0 0 22px rgba(124,92,255,.55)}' +
    '[data-theme=glass]{--bg:#0b1220;--card:rgba(255,255,255,.08);--line:rgba(255,255,255,.18);--tx:#f1f5f9;--mut:#a7b4c8;--ac:#7dd3fc;--ac2:#c4b5fd;--glow:0 8px 30px rgba(125,211,252,.25)}' +
    '[data-theme=minimal]{--bg:#f6f8fb;--card:#fff;--line:#e2e8f0;--tx:#0f172a;--mut:#64748b;--ac:#2563eb;--ac2:#0ea5e9;--glow:0 6px 20px rgba(37,99,235,.14)}' +
    '[data-theme=pastel]{--bg:#fff6fb;--card:#fff;--line:#f7d6e6;--tx:#4a3a48;--mut:#9b8597;--ac:#ff8fb8;--ac2:#9ad7ff;--glow:0 6px 20px rgba(255,143,184,.3)}' +
    '[data-theme=retro]{--bg:#1d1a14;--card:#2a251b;--line:#5a4a2a;--tx:#ffe9b0;--mut:#c9b07a;--ac:#ffd23f;--ac2:#ff6b35;--glow:0 0 0 2px #000,4px 4px 0 #000}' +
    'html,body{margin:0;height:100%;background:var(--bg);color:var(--tx);font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}' +
    '#app{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0);bottom:0;width:100%;height:calc(100% - env(safe-area-inset-top,0px));border:0;background:var(--bg);display:block}' +
    '.pw-cover{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:var(--bg);' +
    'background-image:radial-gradient(circle at 20% 15%,rgba(124,92,255,.18),transparent 45%),radial-gradient(circle at 85% 90%,rgba(34,211,238,.14),transparent 45%)}' +
    '[data-theme=minimal] .pw-cover,[data-theme=pastel] .pw-cover{background-image:none}' +
    '.pw-box{width:100%;max-width:380px;text-align:center;line-height:1.6}' +
    '.pw-ic{width:88px;height:88px;border-radius:24px;box-shadow:var(--glow);display:block;margin:0 auto 14px}' +
    '.pw-cover{transition:opacity .45s ease,visibility .45s}.pw-cover.out{opacity:0;visibility:hidden}' +
    '.pw-cover.fx{background-image:radial-gradient(circle at 20% 15%,color-mix(in srgb,var(--p1) 24%,transparent),transparent 48%),radial-gradient(circle at 85% 90%,color-mix(in srgb,var(--p3) 16%,transparent),transparent 48%)}' +
    '[data-theme=minimal] .pw-cover.fx,[data-theme=pastel] .pw-cover.fx{background-image:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--p2) 12%,transparent),transparent 55%)}' +
    '.pw-lg{position:relative;width:104px;height:104px;margin:0 auto 18px}' +
    '.pw-lg .pw-ic{width:104px;height:104px;border-radius:28px;margin:0;position:relative;z-index:1;box-shadow:0 16px 40px -8px var(--p1);animation:pwPop .6s cubic-bezier(.2,1.4,.4,1) both,pwFloat 2.6s ease-in-out .6s infinite}' +
    '.pw-lg::before{content:"";position:absolute;inset:-18px;border-radius:44px;background:radial-gradient(circle,var(--p2) 0,transparent 68%);opacity:.55;filter:blur(6px);animation:pwGlow 2.2s ease-in-out infinite}' +
    '.pw-ring{position:absolute;inset:-12px;border-radius:38px;padding:3px;z-index:0;background:conic-gradient(from 0deg,transparent 0 55%,var(--p1) 75%,var(--p2) 88%,var(--p3) 100%);' +
    '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);animation:pwsp 1.3s linear infinite}' +
    '.pw-orb{position:absolute;width:10px;height:10px;border-radius:50%;background:var(--p3);box-shadow:0 0 12px var(--p3);top:50%;left:50%;margin:-5px;z-index:2;animation:pwOrb 2.4s linear infinite}' +
    '.pw-orb.b{width:7px;height:7px;margin:-3.5px;background:var(--p2);box-shadow:0 0 10px var(--p2);animation-duration:3.4s;animation-direction:reverse}' +
    '.pw-nm{animation:pwUp .5s ease .15s both}.pw-msg{animation:pwUp .5s ease .25s both}' +
    '.pw-bar{width:200px;max-width:70%;height:4px;margin:20px auto 0;border-radius:99px;background:var(--line);overflow:hidden;position:relative}' +
    '.pw-bar i{position:absolute;top:0;bottom:0;left:0;width:38%;border-radius:inherit;background:linear-gradient(90deg,var(--p1),var(--p2),var(--p3));box-shadow:0 0 10px var(--p2);animation:pwSlide 1.15s ease-in-out infinite}' +
    '.pw-tip{color:var(--mut);font-size:12.5px;margin-top:14px;min-height:1.5em;opacity:.85;transition:opacity .3s}' +
    '@keyframes pwPop{from{transform:scale(.4) rotate(-12deg);opacity:0}to{transform:none;opacity:1}}' +
    '@keyframes pwFloat{50%{transform:translateY(-6px)}}' +
    '@keyframes pwGlow{50%{opacity:.9;transform:scale(1.08)}}' +
    '@keyframes pwOrb{from{transform:rotate(0) translateX(66px)}to{transform:rotate(360deg) translateX(66px)}}' +
    '@keyframes pwUp{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}' +
    '@keyframes pwSlide{0%{transform:translateX(-110%)}100%{transform:translateX(280%)}}' +
    '@media (prefers-reduced-motion:reduce){.pw-lg .pw-ic,.pw-lg::before,.pw-ring,.pw-orb,.pw-bar i{animation:none}}' +
    '.pw-nm{font-size:22px;font-weight:800;letter-spacing:-.3px}' +
    '.pw-sub{color:var(--mut);font-size:14px;margin-top:4px}' +
    '.pw-spin{width:34px;height:34px;margin:22px auto 0;border-radius:50%;border:3px solid var(--line);border-top-color:var(--ac);animation:pwsp 0.9s linear infinite}' +
    '@keyframes pwsp{to{transform:rotate(360deg)}}' +
    '.pw-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;margin-top:18px;text-align:left;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}' +
    '.pw-card label{display:block;font-size:13px;color:var(--mut);margin:10px 0 6px}' +
    '.pw-card input,.pw-card select{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--tx);outline:none}' +
    '.pw-card input:focus,.pw-card select:focus{border-color:var(--ac);box-shadow:var(--glow)}' +
    '.pw-btn{display:block;width:100%;margin-top:14px;padding:13px;border:0;border-radius:12px;font:inherit;font-weight:800;font-size:16px;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:var(--glow)}' +
    '[data-theme=minimal] .pw-btn{background:var(--ac)}[data-theme=retro] .pw-btn{color:#1d1a14}' +
    '.pw-btn.ghost{background:transparent;color:var(--tx);border:1px solid var(--line);box-shadow:none}' +
    '.pw-err{color:#ff6b8a;font-size:14px;margin-top:10px;min-height:1em}' +
    '.pw-dots{display:flex;gap:8px;justify-content:center;margin-top:22px}' +
    '.pw-dots b{width:18px;height:18px;border-radius:50%;cursor:pointer;border:2px solid transparent;opacity:.75}' +
    '.pw-dots b.on{border-color:var(--tx);opacity:1}' +
    '.pw-toast{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:30;max-width:92vw;' +
    'background:var(--card);color:var(--tx);border:1px solid var(--ac);border-radius:999px;padding:10px 16px;font-size:14px;box-shadow:var(--glow);display:flex;gap:10px;align-items:center}' +
    '.pw-toast button{border:0;border-radius:999px;padding:6px 12px;font:inherit;font-weight:800;color:#fff;background:var(--ac);cursor:pointer}' +
    '.pw-toast .x{background:transparent;color:var(--mut);padding:6px}';
  var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var cover = null;
  function showCover(inner, fancy) {
    if (!fancy) clearInterval(tipT);
    if (!cover) { cover = doc.createElement('div'); cover.className = 'pw-cover'; doc.body.appendChild(cover); }
    cover.classList.remove('out'); cover.classList.toggle('fx', !!fancy);
    var ic = '<img class="pw-ic" src="icon-192.png" alt="">';
    cover.innerHTML = '<div class="pw-box">' + (fancy ? '<div class="pw-lg"><span class="pw-ring"></span>' + ic + '<i class="pw-orb"></i><i class="pw-orb b"></i></div>' : ic) + '<div class="pw-nm">' + esc(C.name) + '</div>' + inner +
      '<div class="pw-dots" id="pwDots"></div></div>';
    paintDots();
    return cover;
  }
  function hideCover() {
    if (!cover) return;
    var c = cover; cover = null; clearInterval(tipT);
    var wait = Math.max(0, 700 - (Date.now() - coverT0));
    setTimeout(function () { c.classList.add('out'); setTimeout(function () { c.remove(); }, 500); }, wait);
  }
  function paintDots() {
    var d = doc.getElementById('pwDots'); if (!d) return;
    d.innerHTML = Object.keys(THEMES).map(function (k) {
      return '<b title="' + THEMES[k] + '" data-t="' + k + '" class="' + (root.dataset.theme === k ? 'on' : '') + '" style="background:' + TH_DOT[k] + '"></b>';
    }).join('');
    Array.prototype.forEach.call(d.children, function (b) { b.onclick = function () { setTheme(b.dataset.t); }; });
  }
  /* 앱마다 아이콘 색에 맞춘 로딩 화면 */
  var PAL = { hub: ['#6d5dfc', '#8b5cf6', '#22d3ee'], 'class': ['#2563eb', '#3b82f6', '#22d3ee'], fun: ['#e11d48', '#ec4899', '#f59e0b'],
    english: ['#047857', '#10b981', '#22d3ee'], car: ['#c2410c', '#f97316', '#facc15'], books: ['#15803d', '#22c55e', '#a3e635'], cert: ['#b45309', '#f59e0b', '#fde047'] };
  var TIPS = { hub: ['오늘 시간표와 행사를 모으는 중이에요', '공지·메일함을 확인하는 중이에요', '오른쪽 퀵버튼으로 바로 쓸 수 있어요'],
    'class': ['우리 반 화면을 준비하는 중이에요', '오늘 일정과 알림을 모으는 중이에요', '놀이터에서 반 친구들과 함께 놀 수 있어요'],
    fun: ['놀이터를 여는 중이에요', '카메라·게임을 준비하는 중이에요', '친구와 짝을 지어 함께 해 봐요'],
    english: ['오늘의 표현을 꺼내는 중이에요', '소리 내어 따라 하면 더 잘 외워져요', '틀려도 괜찮아요, 다시 말해 봐요'],
    car: ['교체 기록을 불러오는 중이에요', '다음 교체 시기를 계산하는 중이에요', '기록은 짧게 남겨도 충분해요'],
    books: ['책나무를 키우는 중이에요', '읽은 책 목록을 모으는 중이에요', '오늘도 한 권 읽어 볼까요?'] };
  var STEPS = ['서버를 깨우는 중이에요', '거의 다 왔어요', '조금만 더 기다려 주세요'];
  var tipT = null, coverT0 = 0;
  function pal() { var p = C.pal || PAL[C.id] || PAL.hub; root.style.setProperty('--p1', p[0]); root.style.setProperty('--p2', p[1]); root.style.setProperty('--p3', p[2]); }
  function splash(msg) {
    pal(); coverT0 = Date.now();
    showCover('<div class="pw-sub pw-msg" id="pwMsg">' + esc(msg || '불러오는 중…') + '</div><div class="pw-bar"><i></i></div><div class="pw-tip" id="pwTip"></div>', 1);
    var tips = (C.tips || TIPS[C.id] || []).slice(), i = 0, n = 0;
    var tp = doc.getElementById('pwTip'); if (tp && tips.length) tp.textContent = tips[0];
    clearInterval(tipT);
    tipT = setInterval(function () {
      var t = doc.getElementById('pwTip'), m = doc.getElementById('pwMsg'); if (!t) return clearInterval(tipT);
      n++;
      if (m && n % 2 === 0 && STEPS[n / 2 - 1]) m.textContent = STEPS[n / 2 - 1];
      if (!tips.length) return;
      t.style.opacity = 0; setTimeout(function () { i = (i + 1) % tips.length; t.textContent = tips[i]; t.style.opacity = ''; }, 300);
    }, 2400);
  }
  function fatal(msg) {
    showCover('<div class="pw-card"><b>열지 못했어요</b><div class="pw-sub" style="text-align:left">' + esc(msg) + '</div>' +
      '<button class="pw-btn" id="pwRetry">다시 해 보기</button></div>');
    doc.getElementById('pwRetry').onclick = function () { location.reload(); };
  }
  var toastEl = null;
  function toast(msg, btn, fn) {
    if (toastEl) toastEl.remove();
    toastEl = doc.createElement('div'); toastEl.className = 'pw-toast';
    toastEl.innerHTML = '<span>' + esc(msg) + '</span>' + (btn ? '<button>' + esc(btn) + '</button>' : '') + '<button class="x" aria-label="닫기">✕</button>';
    doc.body.appendChild(toastEl);
    var bs = toastEl.querySelectorAll('button');
    if (btn) bs[0].onclick = function () { toastEl.remove(); toastEl = null; fn(); };
    bs[bs.length - 1].onclick = function () { toastEl.remove(); toastEl = null; };
  }

  /* ---------- 서버와 이야기하기 ---------- */
  var loginWait = null;
  function post(fn, args, q) {
    var body = JSON.stringify({ fn: fn, args: args || [], q: q || null, tk: LS.get(KT) || '', k: LS.get(KK) || '' });
    return fetch(C.exec, { method: 'POST', body: body, redirect: 'follow', credentials: 'omit' })
      .catch(function () { throw new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'); })
      .then(function (r) {
        return r.text().then(function (t) {
          try { return JSON.parse(t); } catch (e) { throw new Error('서버 답을 읽지 못했어요. 웹앱 배포 설정(액세스: 모든 사용자)을 확인해 주세요.'); }
        });
      })
      .then(function (j) {
        if (j && j.ok) return j.r;
        if (j && j.login) return needLogin(j.login).then(function () { return post(fn, args, q); });
        throw new Error(String((j && j.e) || '잠시 후 다시 해 주세요.').replace(/^(Error|Exception):\s*/, ''));
      });
  }

  /* ---------- 로그인 (차계부 PIN · 영어 열쇠) ---------- */
  function needLogin(info) {
    if (loginWait) return loginWait;
    loginWait = new Promise(function (ok) {
      var pin = info.type === 'pin', names = info.names || [];
      showCover('<div class="pw-card"><b>' + esc(info.title || (pin ? '누구인지 알려 주세요' : '열쇠 글자를 넣어 주세요')) + '</b>' +
        '<div class="pw-sub" style="text-align:left">' + esc(info.msg || '') + '</div>' +
        (pin ? '<label>이름</label><select id="pwNm">' + names.map(function (n) { return '<option' + (LS.get(KN) === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>' : '') +
        '<label>' + (pin ? 'PIN (숫자 4~8자리)' : '열쇠 글자') + '</label>' +
        '<input id="pwPin" type="' + (pin ? 'password' : 'text') + '" ' + (pin ? 'inputmode="numeric" pattern="[0-9]*" ' : '') + 'autocomplete="off" autocapitalize="off">' +
        '<div class="pw-err" id="pwErr"></div><button class="pw-btn" id="pwGo">들어가기</button>' +
        (info.link ? '<a class="pw-btn ghost" style="text-decoration:none;text-align:center;box-sizing:border-box" href="' + esc(info.link) + '" target="_blank" rel="noopener">' + esc(info.linkText || '원래 주소로 열기') + '</a>' : '') +
        '</div>');
      var inp = doc.getElementById('pwPin'), err = doc.getElementById('pwErr'), go = doc.getElementById('pwGo');
      setTimeout(function () { inp.focus(); }, 50);
      inp.onkeydown = function (e) { if (e.key === 'Enter') go.click(); };
      go.onclick = function () {
        var v = inp.value.trim(); if (!v) { err.textContent = '비어 있어요.'; return; }
        err.textContent = ''; go.disabled = true; go.textContent = '확인하는 중…';
        var done = function () { hideCover(); var w = loginWait; loginWait = null; ok(); return w; };
        if (!pin) { LS.set(KK, v); done(); return; }
        var nm = doc.getElementById('pwNm').value;
        LS.set(KN, nm);
        fetch(C.exec, { method: 'POST', credentials: 'omit', body: JSON.stringify({ fn: '__login', args: [nm, v] }) })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (!j.ok) throw new Error(j.e || '맞지 않아요.');
            LS.set(KT, j.r.tk); done();
          })
          .catch(function (e) { err.textContent = String(e.message || e).replace(/^(Error|Exception):\s*/, ''); go.disabled = false; go.textContent = '들어가기'; });
      };
    });
    return loginWait;
  }

  /* ---------- google.script.run 흉내 (화면 코드는 그대로 둬요) ---------- */
  function makeGs(win) {
    function runner(h) {
      return new Proxy({}, {
        get: function (_, k) {
          if (k === 'then' || typeof k === 'symbol') return undefined;
          if (k === 'withSuccessHandler') return function (f) { return runner({ ok: f, no: h.no, uo: h.uo }); };
          if (k === 'withFailureHandler') return function (f) { return runner({ ok: h.ok, no: f, uo: h.uo }); };
          if (k === 'withUserObject') return function (o) { return runner({ ok: h.ok, no: h.no, uo: o }); };
          return function () {
            var a = Array.prototype.slice.call(arguments);
            post(String(k), a).then(function (r) { if (h.ok) h.ok(r, h.uo); },
              function (e) { if (h.no) h.no(new win.Error(e.message), h.uo); else win.console.error(e); });
          };
        }
      });
    }
    var params = {}, multi = {};
    Object.keys(Q).forEach(function (k) { if (k !== 'pwa') { params[k] = Q[k]; multi[k] = [Q[k]]; } });
    return {
      run: runner({}),
      url: { getLocation: function (cb) { setTimeout(function () { cb({ parameter: params, parameters: multi, hash: HASH }); }, 0); } },
      host: { close: function () { }, setHeight: function () { }, setWidth: function () { }, origin: location.origin, editor: { focus: function () { } } },
      history: { push: function () { }, replace: function () { }, setChangeHandler: function () { } }
    };
  }
  // 화면 코드가 웹앱 주소(=이 앱 주소)로 직접 fetch 하면 /exec 로 돌려 보내요
  function fixUrl(u) {
    if (typeof u !== 'string') return u;
    var b = u.split('#')[0].split('?')[0];
    if (b === BASE || b === BASE.replace(/\/$/, '') || b === BASE + 'index.html') return C.exec;
    return u;
  }
  window.__PWA = { gs: makeGs, fix: fixUrl, ver: VER, exec: C.exec, base: BASE };

  var SHIM = '<script>(function(){var P=parent.__PWA;window.google={script:P.gs(window)};' +
    'var F=window.fetch;if(F)window.fetch=function(u,o){return F.call(window,P.fix(u),o)};' +
    'window.__PWA_BASE=P.base;})();<\/script>';
  function inject(html) {
    html = String(html || '');
    var m = html.match(/<head[^>]*>/i);
    if (m) return html.replace(m[0], m[0] + SHIM);
    m = html.match(/<!doctype[^>]*>/i);
    if (m) return html.replace(m[0], m[0] + SHIM);
    return SHIM + html;
  }

  /* ---------- 화면 붙이기 ---------- */
  var frame = null;
  function mount(p) {
    doc.title = p.title || C.name;
    if (frame) frame.remove();
    frame = doc.createElement('iframe');
    frame.id = 'app';
    frame.title = C.name;
    frame.setAttribute('allow', 'camera *; microphone *; fullscreen *; clipboard-read *; clipboard-write *; geolocation *; autoplay *; screen-wake-lock *; web-share *; display-capture *; accelerometer *; gyroscope *');
    frame.setAttribute('allowfullscreen', '');
    frame.srcdoc = inject(p.html);
    doc.body.insertBefore(frame, doc.body.firstChild);
    frame.addEventListener('load', function () { hideCover(); }, { once: true });
    setTimeout(hideCover, 6000);
  }

  /* ---------- 지난 화면 기억 (다음엔 바로 열려요) ---------- */
  var CACHE = 'pwa-pages-v1';
  function cacheGet() {
    if (!window.caches) return Promise.resolve(null);
    return caches.open(CACHE).then(function (c) { return c.match(new Request(BASE + '__page/' + encodeURIComponent(PAGE_KEY))); })
      .then(function (r) { return r ? r.json() : null; }).catch(function () { return null; });
  }
  function cachePut(p) {
    if (!window.caches) return Promise.resolve();
    return caches.open(CACHE).then(function (c) {
      return c.put(new Request(BASE + '__page/' + encodeURIComponent(PAGE_KEY)), new Response(JSON.stringify(p), { headers: { 'Content-Type': 'application/json' } }));
    }).catch(function () { });
  }
  function getPage() { return post('__page', [], Q); }

  /* ---------- 열쇠로 잠긴 주소 (영어처럼 혼자 쓰는 앱: 공개 저장소에 주소가 그대로 드러나지 않게) ---------- */
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function unlock(key) {
    var e = C.execEnc, enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(key), 'PBKDF2', false, ['deriveKey'])
      .then(function (k) { return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(e.salt), iterations: e.iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); })
      .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, k, b64(e.data)); })
      .then(function (buf) { return new TextDecoder().decode(buf); });
  }
  function ensureExec() {
    if (!C.execEnc || C.exec) return Promise.resolve();
    var k = LS.get(KK);
    var ask = function (msg) {
      return needLogin({ type: 'key', title: '열쇠 글자를 넣어 주세요', msg: msg || '처음 한 번만 넣으면 이 기기에서 기억해요.' })
        .then(function () { return tryKey(LS.get(KK)); });
    };
    var tryKey = function (key) {
      return unlock(key || '').then(function (u) { C.exec = u; window.__PWA.exec = u; })
        .catch(function () { LS.del(KK); return ask('열쇠 글자가 맞지 않아요. 다시 넣어 주세요.'); });
    };
    return k ? tryKey(k) : ask();
  }

  function start() {
    if (C.execEnc && !C.exec) return ensureExec().then(start);
    if (!C.exec || /여기에/.test(C.exec)) return fatal('이 앱의 웹앱 주소(/exec)가 아직 설정되지 않았어요.');
    cacheGet().then(function (old) {
      if (old && old.html) {
        splash(C.wait || '여는 중…');
        mount(old);
        getPage().then(function (p) {
          if (!p || !p.html) return;
          cachePut(p);
          if (p.html !== old.html) toast('새 버전이 있어요', '바로 적용', function () { mount(p); });
        }).catch(function () { /* 오프라인이면 지난 화면 그대로 */ });
      } else {
        splash(C.first || '처음 한 번은 조금 걸려요');
        getPage().then(function (p) { cachePut(p); mount(p); })
          .catch(function (e) { fatal(e.message); });
      }
    });
  }
  window.addEventListener('online', function () { if (!frame) start(); });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
