/* 학년 업무 허브 — 더하기 화면: 진도표 · 시간표 맞추기 · 자료함 · 찾기
   허브 화면(구글 웹앱) 안에 붙어서 돌아요. 앱스 스크립트를 다시 배포하지 않아도 돼요.
   저장: 허브의 '수합' 자료에 숨김 항목(hx-…)으로 넣고, 큰 자료는 허브 드라이브 폴더에 JSON 파일로 둬요.
   그래서 허브의 [되돌리기] 기록에도 남아요. */
(function () {
  'use strict';
  if (window.__hubx) return;
  window.__hubx = '2026-12-15b';

  const doc0 = document;
  const T = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };

  /* ---------- 작은 도구 ---------- */
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const I = n => T(() => ic(n), '') || '';
  const P2 = n => String(n).padStart(2, '0');
  const YMD = d => d.getFullYear() + '-' + P2(d.getMonth() + 1) + '-' + P2(d.getDate());
  const PD = s => { const m = String(s || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(NaN); };
  const WDK = '일월화수목금토';
  const MD = s => { const d = PD(s); return isNaN(d) ? String(s) : (d.getMonth() + 1) + '/' + d.getDate() + '(' + WDK[d.getDay()] + ')'; };
  const TODAY = () => YMD(new Date());
  const addD = (s, n) => { const d = PD(s); d.setDate(d.getDate() + n); return YMD(d); };
  const monOf = s => { const d = PD(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return YMD(d); };
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const uniq = a => [...new Set(a)];
  const norm = s => String(s == null ? '' : s).trim();
  const nowTxt = () => { const d = new Date(); return YMD(d) + ' ' + P2(d.getHours()) + ':' + P2(d.getMinutes()); };
  const lsGet = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { } };
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  const unb64 = b => decodeURIComponent(escape(atob(b)));
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round((n || 0) / 1024)) + 'KB';
  const val = id => { const el = doc0.getElementById(id); return el ? el.value : ''; };
  const terms = q => String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const match = (txt, tm) => { const s = String(txt).toLowerCase(); return tm.every(t => s.includes(t)); };
  function hl(s, tm) {
    const t = E(s); if (!tm.length) return t;
    const re = new RegExp(tm.map(x => E(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
    return t.replace(re, m => '<mark>' + m + '</mark>');
  }
  function weekdays(a, b) {
    const out = []; if (!a || !b || a > b) return out;
    let d = PD(a); const end = PD(b);
    for (let i = 0; i < 800 && d <= end; i++) { const w = d.getDay(); if (w > 0 && w < 6) out.push(YMD(d)); d.setDate(d.getDate() + 1); }
    return out;
  }
  function monthChunks(a, b) {
    const out = []; let s = a;
    while (s <= b) { const d = PD(s); const last = YMD(new Date(d.getFullYear(), d.getMonth() + 1, 0)); const e = last < b ? last : b; out.push([s, e]); s = addD(e, 1); }
    return out;
  }
  function normDate(v) {
    const s = String(v || ''); let m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
    return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
  }

  /* ---------- 허브와 이어지는 곳 ---------- */
  const gD = () => T(() => D, null);
  const tok = () => T(() => ME.token, '') || '';
  const myName = () => T(() => ME.name, '') || '';
  const CLS = () => (T(() => classes(), []) || []).map(x => String(x && typeof x === 'object' ? (x.cls || x.n || x.name || '') : x)).filter(Boolean);
  const MYC = () => String(T(() => myCls(), '') || '');
  const PER = () => Math.min(9, Math.max(4, Number(T(() => MAXP(), 0)) || Number((T(() => cfg(), {}) || {}).periods) || 6));
  const NEIS = () => !!T(() => neisOn(), false);
  function call(name, ...args) {
    const f = T(() => api0, null) || T(() => api, null);
    if (!f) return Promise.reject(new Error('허브와 연결되지 않았어요'));
    return Promise.resolve().then(() => f(name, tok(), ...args));
  }

  /* 공휴일 */
  const HOLS = {};
  function holN(date) {
    const y = String(date).slice(0, 4);
    const hub = T(() => HOL['_' + y], null);
    if (hub && typeof hub === 'object') return hub[date] || '';
    if (!HOLS[y]) { HOLS[y] = {}; call('holidays', +y).then(r => { HOLS[y] = r || {}; if (S.open) softPaint(); }).catch(() => { }); }
    return HOLS[y][date] || '';
  }
  async function loadHol(a, b) {
    const ys = uniq([String(a).slice(0, 4), String(b).slice(0, 4)]);
    for (const y of ys) { if (T(() => HOL['_' + y], null)) continue; try { HOLS[y] = (await call('holidays', +y)) || {}; } catch (e) { HOLS[y] = HOLS[y] || {}; } }
  }

  /* 엑셀 도구 */
  function needXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((res, rej) => {
      const s = doc0.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('엑셀 도구를 불러오지 못했어요. 인터넷을 확인해 주세요.'));
      doc0.head.appendChild(s);
    });
  }
  function pick(accept, multiple) {
    return new Promise(res => {
      const i = doc0.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multiple;
      i.style.display = 'none'; doc0.body.appendChild(i);
      i.onchange = () => { res([...i.files]); i.remove(); }; i.click();
    });
  }
  const readBuf = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('파일을 읽지 못했어요')); r.readAsArrayBuffer(f); });
  const readB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('파일을 읽지 못했어요')); r.readAsDataURL(f); });
  function saveBlob(name, blob) {
    const u = URL.createObjectURL(blob); const a = doc0.createElement('a'); a.href = u; a.download = name;
    doc0.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 4000);
  }
  function b64Bytes(b) { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function saveBook(X_, wb, name, type) {
    const t = type || 'xlsx';
    let out = X_.write(wb, { bookType: t, type: 'array' });
    if (typeof out === 'string') out = '﻿' + out;
    saveBlob(name, new Blob([out], { type: 'application/octet-stream' }));
  }
  const cellVal = v => { const s = String(v == null ? '' : v); return /^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) ? Number(s) : s; };
  const cellText = c => c == null ? '' : String(c.w != null ? c.w : c.v != null ? c.v : '');

  /* 알림 */
  let toastT = null;
  function say(msg, ms) {
    let t = doc0.getElementById('hxt');
    if (!t) { t = doc0.createElement('div'); t.id = 'hxt'; t.setAttribute('role', 'status'); doc0.body.appendChild(t); }
    t.textContent = msg; t.className = 'on'; clearTimeout(toastT);
    toastT = setTimeout(() => { t.className = ''; }, ms || 2600);
  }

  /* ---------- 상태 ---------- */
  const S = {
    open: false, tab: 'plan', cls: '', items: {}, cache: {}, docs: {}, loading: {}, saving: 0, saveErr: '', everSaved: false,
    sheet: null, ttView: 'week', week: '', swap: null, hit: null, planQ: '', planF: '', fq: '', ff: '', q: '', scope: 'all',
    copySel: [], up: null, orig: {}, clip: null, after: [], wantPaint: false, dragging: false, ttRange: null
  };
  const INLINE = 24000;
  const planId = c => 'hx-plan-' + c, ttId = c => 'hx-tt-' + c, TGT = 'hx-tgt', FID = 'hx-files';
  function META(id) {
    let m = id.match(/^hx-plan-(.+)$/); if (m) return { kind: 'plan', cls: m[1], title: '[업무허브] 진도표 ' + m[1] + '반', name: m[1] + '반 진도표' };
    m = id.match(/^hx-tt-(.+)$/); if (m) return { kind: 'tt', cls: m[1], title: '[업무허브] 시간표 ' + m[1] + '반', name: m[1] + '반 시간표' };
    if (id === TGT) return { kind: 'tgt', title: '[업무허브] 학년 시수 목표', name: '학년 시수 목표' };
    return { kind: 'files', title: '[업무허브] 자료함', name: '자료함' };
  }
  const NEIS_EXPLAIN = '나이스에서 가져온다는 건, 허브가 교육청 \'나이스 교육정보 개방 포털\'에 올라와 있는 우리 학교 시간표를 대신 읽어 온다는 뜻이에요. 나이스에 로그인하지 않아도 되고, 읽기만 해요. 앱에서 고친 시간표를 나이스에 바로 넣지는 못하니, [나이스와 비교] 목록이나 엑셀 파일을 보고 나이스에서 한 번에 맞춰 주세요.';
  const NEIS_OFF = '<p class="hx-warn">허브의 나이스 연결이 꺼져 있어요. 관리자가 허브 [설정]에서 나이스를 켜면 가져올 수 있어요.</p>';
  const LOADING = '<div class="hx-card hx-empty2">불러오는 중…</div>';

  /* 허브 자료에서 내 항목(hx-…)만 골라 따로 둬요 */
  function grab(arr) {
    if (!Array.isArray(arr)) return arr;
    const out = []; let any = false, changed = false;
    for (const c of arr) {
      if (c && c.hx && /^hx-/.test(String(c.id))) {
        any = true; const old = S.items[c.id];
        if (!old || String(old.ver) !== String(c.ver)) { S.items[c.id] = c; changed = true; }
      } else out.push(c);
    }
    if (changed) onItems();
    return any ? out : arr;
  }
  function strip() { const d = gD(); if (d && Array.isArray(d.collects)) { const a = grab(d.collects); if (a !== d.collects) d.collects = a; } }
  function onItems() {
    const slim = {}; Object.keys(S.items).forEach(k => { slim[k] = S.items[k]; });
    lsSet('hx:items', slim);
    if (S.open) softPaint();
  }
  function inputFocused() { const a = doc0.activeElement; return !!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest && a.closest('#hx')); }
  function softPaint() { if (inputFocused() || S.dragging) { S.wantPaint = true; return; } paint(); }

  function hookHub() {
    try {
      const o = useData;
      if (typeof o === 'function' && !o.__hx) {
        const w = function (d) { if (d && Array.isArray(d.collects)) d.collects = grab(d.collects); return o.apply(this, arguments); };
        w.__hx = 1; useData = w;
      }
    } catch (e) { }
    try {
      const o = fbApply;
      if (typeof o === 'function' && !o.__hx) {
        const w = function (op) {
          if (op && op.coll === 'collects' && ((op.item && op.item.hx && /^hx-/.test(String(op.item.id))) || (op.del && /^hx-/.test(String(op.id))))) { if (op.item) grab([op.item]); return; }
          return o.apply(this, arguments);
        };
        w.__hx = 1; fbApply = w;
      }
    } catch (e) { }
    ['render', 'paintView'].forEach(n => {
      try {
        const o = window[n];
        if (typeof o === 'function' && !o.__hx) {
          const w = function () { strip(); const r = o.apply(this, arguments); queueDeco(); return r; };
          w.__hx = 1; window[n] = w;
        }
      } catch (e) { }
    });
  }

  /* ---------- 자료 읽기·저장 ---------- */
  async function loadData(id) {
    const it = S.items[id]; if (!it) return null;
    const c = S.cache[id]; if (c && String(c.ver) === String(it.ver)) return c.json ? JSON.parse(c.json) : null;
    let json = typeof it.data === 'string' ? it.data : '';
    if (!json && it.file && it.file.fid) {
      const k = 'hxf:' + id, ls = lsGet(k);
      if (ls && String(ls.ver) === String(it.ver)) json = ls.json;
      else { const f = await call('downloadFile', it.file.fid); json = unb64(f.b64); lsSet(k, { ver: it.ver, json }); }
    }
    S.cache[id] = { ver: it.ver, json };
    return json ? JSON.parse(json) : null;
  }
  async function saveData(id, json) {
    const m = META(id), prev = S.items[id] || null, ver = Date.now();
    const it = { id, title: m.title, mode: 'check', perCls: false, closed: true, desc: '업무허브 진도표·시간표·자료함이 쓰는 자료예요. 지우지 말아 주세요.', hx: m.kind, hxCls: m.cls || '', ver, data: '', file: null, olds: [] };
    if (json.length <= INLINE) it.data = json;
    else { const f = await call('uploadFile', id + '-' + ver + '.json', 'application/json', b64(json), myName()); it.file = { fid: f.fid }; }
    const olds = (prev && Array.isArray(prev.olds) ? prev.olds : []).slice();
    if (prev && prev.file && prev.file.fid) olds.unshift(prev.file.fid);
    it.olds = olds.slice(0, 5);
    const r = await call('saveItem', 'collects', it, myName());
    const item = (r && r.item) || it;
    if (item.ver == null) item.ver = ver;
    S.items[id] = item; onItems();
    if (r && r.rev != null) T(() => { REV = r.rev; }, 0);
    T(() => fbPush({ coll: 'collects', item }), 0);
    olds.slice(5).forEach(f => call('deleteFile', f).catch(() => { }));
    return item;
  }
  function ensureDoc(id) { return S.docs[id] || (S.docs[id] = { id, data: null, base: (S.items[id] || {}).ver || 0, dirty: false, undo: [] }); }
  function restoreDraft(d) {
    const dr = lsGet('hxd:' + d.id); if (!dr || dr.json == null) return;
    if (dr.json === JSON.stringify(d.data)) { lsDel('hxd:' + d.id); return; }
    d.data = JSON.parse(dr.json); d.base = dr.base; d.dirty = true; d.at = Date.now(); schedule(d, 1500);
  }
  function need(id) {
    const it = S.items[id] || null; let d = S.docs[id];
    if (d && (d.dirty || d.saving || (it ? String(d.base) === String(it.ver) : true))) return d;
    if (!it) { d = S.docs[id] = { id, data: null, base: 0, dirty: false, undo: [] }; restoreDraft(d); return d; }
    if (!S.loading[id]) {
      S.loading[id] = loadData(id).then(data => {
        if (S.docs[id] && S.docs[id].dirty) return;
        const nd = { id, data, base: it.ver, dirty: false, undo: (S.docs[id] && S.docs[id].undo) || [] };
        S.docs[id] = nd; restoreDraft(nd);
      }).catch(e => {
        say('자료를 불러오지 못했어요: ' + e.message, 4000);
        const nd = S.docs[id] || { id, data: null, undo: [] }; nd.base = it.ver; nd.dirty = false; nd.err = e.message; S.docs[id] = nd;
      }).then(() => { delete S.loading[id]; softPaint(); });
    }
    return d || null;
  }
  function schedule(d, ms) { clearTimeout(d.t); d.t = setTimeout(() => { d.t = null; flush(d.id); }, ms); }
  function edit(id, f, quiet, key) {
    const d = S.docs[id]; if (!d) return;
    const now = Date.now();
    if (!(key && d.lastKey === key && now - (d.at || 0) < 4000)) { d.undo.push(JSON.stringify(d.data)); if (d.undo.length > 40) d.undo.shift(); }
    d.lastKey = key || '';
    f(d);
    if (d.data && typeof d.data === 'object' && !Array.isArray(d.data)) { d.data.at = nowTxt(); d.data.by = myName(); }
    d.dirty = true; d.at = now;
    lsSet('hxd:' + id, { base: d.base, json: JSON.stringify(d.data) });
    schedule(d, 1800); paintSave(); if (!quiet) paint();
  }
  function undoLocal(id) {
    const d = S.docs[id]; if (!d || !d.undo.length) { say('되돌릴 것이 없어요'); return; }
    d.data = JSON.parse(d.undo.pop()); d.dirty = true; d.at = Date.now(); d.lastKey = '';
    lsSet('hxd:' + id, { base: d.base, json: JSON.stringify(d.data) });
    schedule(d, 1200); paintSave(); paint(); say('방금 고친 것을 되돌렸어요');
  }
  async function flush(id, force) {
    const d = S.docs[id]; if (!d || !d.dirty) return;
    if (d.saving) { d.again = true; return; }
    clearTimeout(d.t); d.t = null;
    const it = S.items[id];
    if (!force && it && String(it.ver) !== String(d.base)) { conflict(id); return; }
    d.saving = true; S.saving++; paintSave();
    const at = d.at, json = JSON.stringify(d.data); let ok = false;
    try {
      const item = await saveData(id, json);
      d.base = item.ver; S.cache[id] = { ver: item.ver, json };
      if (d.at === at) { d.dirty = false; lsDel('hxd:' + id); }
      else lsSet('hxd:' + id, { base: d.base, json: JSON.stringify(d.data) });
      S.saveErr = ''; S.everSaved = true; ok = true;
    } catch (e) {
      S.saveErr = (e && e.message) || '저장 실패';
      say('저장하지 못했어요. 조금 뒤 다시 저장할게요. (' + S.saveErr + ')', 4000);
    } finally {
      d.saving = false; S.saving = Math.max(0, S.saving - 1); d.again = false;
      if (d.dirty) schedule(d, ok ? 1200 : 20000);
      paintSave();
    }
  }
  function flushAll() { Object.keys(S.docs).forEach(id => { if (S.docs[id].dirty) flush(id); }); }
  function conflict(id) {
    if (S.conflictOpen === id) return; S.conflictOpen = id;
    sheet(`<h3>다른 선생님이 먼저 고쳤어요</h3><p class="hx-p">${E(META(id).name)}를 다른 선생님이 방금 저장했어요. 어느 것을 남길까요?</p>
      <div class="hx-col"><button class="btn pri" data-x="cfMine" data-id="${E(id)}">내가 고친 것으로 저장</button><button class="btn" data-x="cfTheirs" data-id="${E(id)}">그 선생님 것 불러오기 (내가 고친 것은 버려요)</button></div>`,
      { onClose: () => { S.conflictOpen = null; } });
  }
  async function loadKind(prefix) {
    for (const id of Object.keys(S.items)) {
      if (!id.startsWith(prefix)) continue;
      const d = S.docs[id], it = S.items[id];
      if (d && (d.dirty || String(d.base) === String(it.ver))) continue;
      try { const data = await loadData(id); if (S.docs[id] && S.docs[id].dirty) continue; S.docs[id] = { id, data, base: it.ver, dirty: false, undo: (d && d.undo) || [] }; } catch (e) { }
    }
  }

  /* ---------- 큰 틀 ---------- */
  function paintSave() {
    const el = doc0.getElementById('hxsave'); if (!el) return;
    const dirty = Object.values(S.docs).some(d => d.dirty);
    el.textContent = S.saving ? '저장 중…' : (S.saveErr && dirty) ? '저장 못 함 · 다시 해 볼게요' : dirty ? '곧 저장해요' : S.everSaved ? '저장됨 ✓' : '';
    el.className = 'hx-save' + (S.saveErr && dirty ? ' bad' : '');
  }
  const TABX = [['plan', '진도표', 'note'], ['tt', '시간표', 'tt'], ['files', '자료함', 'folder'], ['find', '찾기', 'search']];
  function openX(tab) {
    if (!tok()) { say('먼저 업무허브에 들어와 주세요'); return; }
    strip();
    S.tab = tab || S.tab || 'plan';
    const cl = CLS(); if (!S.cls || (cl.length && !cl.includes(S.cls))) S.cls = MYC() || cl[0] || '1';
    let o = doc0.getElementById('hx');
    if (!o) {
      o = doc0.createElement('div'); o.id = 'hx'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '업무 도구');
      o.innerHTML = `<div class="hx-top"><button class="ib" data-x="close" aria-label="닫기" title="허브로 돌아가기">${I('left') || '←'}</button><b class="hx-ttl">업무 도구</b><span class="hx-save" id="hxsave"></span><span class="hx-sp"></span><button class="ib" data-x="tab" data-v="find" aria-label="찾기" title="찾기">${I('search') || '🔍'}</button></div>
        <div class="hx-tabs" id="hxtabs"></div><div id="hxb"></div><div id="hxs" hidden></div>`;
      doc0.body.appendChild(o); bind(o);
    }
    o.hidden = false; S.open = true; doc0.documentElement.classList.add('hx-on');
    if (!S.pushed) { try { history.pushState({ hx: 1 }, ''); S.pushed = true; } catch (e) { S.pushed = false; } }
    paint(); paintSave();
    if (S.tab === 'find') setTimeout(() => { const i = doc0.getElementById('hxq'); if (i) i.focus(); }, 80);
  }
  function closeX(fromPop) {
    const o = doc0.getElementById('hx'); flushAll();
    closeSheet(); S.open = false; S.swap = null; S.hit = null;
    if (o) o.hidden = true; doc0.documentElement.classList.remove('hx-on');
    if (S.pushed && !fromPop) { S.pushed = false; try { history.back(); } catch (e) { } }
    S.pushed = false;
  }
  window.addEventListener('popstate', () => {
    if (!S.open) return;
    if (S.sheet) { closeSheet(); try { history.pushState({ hx: 1 }, ''); S.pushed = true; } catch (e) { } return; }
    S.pushed = false; closeX(true);
  });
  function paint() {
    if (!S.open) return;
    const tabs = doc0.getElementById('hxtabs'), b = doc0.getElementById('hxb'); if (!b) return;
    S.wantPaint = false;
    tabs.innerHTML = TABX.map(t => `<button class="hx-tab ${S.tab === t[0] ? 'on' : ''}" data-x="tab" data-v="${t[0]}">${I(t[2])}<span>${t[1]}</span></button>`).join('');
    const y = b.scrollTop, keep = S.tab === S.lastTab;
    let html = '';
    try { html = ({ plan: vPlan, tt: vTT2, files: vFiles, find: vFind })[S.tab](); }
    catch (e) { html = `<div class="hx-card hx-err">화면을 그리다 문제가 생겼어요: ${E(e.message)}</div>`; T(() => console.error(e), 0); }
    b.innerHTML = `<div class="hx-wrap">${html}</div>`;
    b.scrollTop = keep ? y : 0; S.lastTab = S.tab;
    S.after.splice(0).forEach(f => { try { f(); } catch (e) { } });
  }
  function part(id, fn) { const el = doc0.getElementById(id); if (el) el.innerHTML = fn(); }
  function sheet(html, opt) {
    const s = doc0.getElementById('hxs'); if (!s) return;
    s.innerHTML = `<div class="hx-sh-bg" data-x="shClose"></div><div class="hx-sh-in ${opt && opt.wide ? 'wide' : ''}" role="dialog"><button class="ib hx-sh-x" data-x="shClose" aria-label="닫기">${I('x') || '✕'}</button>${html}</div>`;
    s.hidden = false; S.sheet = opt || {};
  }
  function closeSheet() {
    const s = doc0.getElementById('hxs'); if (!s || s.hidden) return;
    const cb = S.sheet && S.sheet.onClose; s.hidden = true; s.innerHTML = ''; S.sheet = null;
    if (S.askRes) { const r = S.askRes; S.askRes = null; r(false); }
    if (cb) cb();
  }
  function ask(title, msgHtml, ok, danger) {
    return new Promise(res => {
      if (S.askRes) { const r = S.askRes; S.askRes = null; r(false); }
      sheet(`<h3>${E(title)}</h3>${msgHtml ? `<p class="hx-p">${msgHtml}</p>` : ''}<div class="hx-row hx-end"><button class="btn" data-x="shClose">아니요</button><button class="btn ${danger ? 'bad' : 'pri'}" data-x="askY">${E(ok || '네')}</button></div>`);
      S.askRes = res;
    });
  }

  const X = {}, XI = {}, XC = {};
  function bind(o) {
    o.addEventListener('click', e => {
      const t = e.target.closest('[data-x]'); if (!t || !o.contains(t) || t.disabled) return;
      const f = X[t.dataset.x]; if (!f) return;
      e.preventDefault();
      try { const r = f(t, e); if (r && r.catch) r.catch(err => say((err && err.message) || String(err), 4500)); }
      catch (err) { say((err && err.message) || String(err), 4500); }
    });
    o.addEventListener('input', e => { const t = e.target.closest('[data-xi]'); if (t && XI[t.dataset.xi]) XI[t.dataset.xi](t, e); });
    o.addEventListener('change', e => { const t = e.target.closest('[data-xc]'); if (t && XC[t.dataset.xc]) XC[t.dataset.xc](t, e); });
    o.addEventListener('pointerdown', e => { const h = e.target.closest('.hx-h'); if (h && o.contains(h)) dragStart(e, h); });
    o.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); if (S.sheet) closeSheet(); else closeX(); return; }
      if (e.key === 'Enter' && !e.isComposing) { const t = e.target.closest('[data-xe]'); if (t && X[t.dataset.xe]) { e.preventDefault(); const r = X[t.dataset.xe](t, e); if (r && r.catch) r.catch(err => say(err.message, 4500)); } }
    });
    o.addEventListener('focusout', () => setTimeout(() => { if (S.wantPaint && !inputFocused() && !S.dragging) paint(); }, 80));
  }
  X.close = () => closeX();
  X.shClose = () => closeSheet();
  X.askY = () => { const r = S.askRes; S.askRes = null; closeSheet(); if (r) r(true); };
  X.tab = t => { S.tab = t.dataset.v; S.hit = null; S.swap = null; closeSheet(); paint(); if (S.tab === 'find') setTimeout(() => { const i = doc0.getElementById('hxq'); if (i) i.focus(); }, 60); };
  X.cls = t => { S.cls = t.dataset.v; S.planQ = ''; S.planF = ''; S.swap = null; S.hit = null; S.week = ''; paint(); };
  X.undo = t => undoLocal(t.dataset.id);
  X.cfMine = t => { const id = t.dataset.id, d = S.docs[id]; S.conflictOpen = null; closeSheet(); if (d) { d.base = (S.items[id] || {}).ver || 0; flush(id, true); } };
  X.cfTheirs = t => { const id = t.dataset.id, d = S.docs[id]; S.conflictOpen = null; closeSheet(); if (d) clearTimeout(d.t); delete S.docs[id]; lsDel('hxd:' + id); paintSave(); paint(); };

  function clsBar(kind) {
    const f = kind === 'plan' ? planId : ttId;
    return `<div class="hx-cls" role="tablist" aria-label="반 고르기">${CLS().map(c => `<button class="chip ${S.cls === c ? 'on' : ''}" data-x="cls" data-v="${E(c)}">${E(c)}반${S.items[f(c)] ? '<i class="hx-dot" title="자료 있음"></i>' : ''}</button>`).join('')}</div>`;
  }

  /* =========================================================
     진도표
     ========================================================= */
  const KEYS = /날짜|일자|요일|교시|과목|교과|편제|단원|차시|내용|주제|학습|시수|주차|비고|쪽수|준비물|순번|학년|학기/;
  const hc = h => String(h == null ? '' : h).replace(/[\s*]/g, '');
  const SLOTRE = /날짜|일자|요일|교시|주차|^주$|^월$|^일$|시간|기간/;
  const CNTRE = /^(순번|번호|no\.?)$/i;
  const GRPRE = /^(학년|학기|편제|과목|교과|교과목|과목명|교과명)$/;
  const hn = (p, j) => norm(p.head[j]) || ('열' + (j + 1));
  function kindOf(h) { const x = hc(h); if (CNTRE.test(x)) return 'cnt'; if (GRPRE.test(x)) return 'grp'; if (SLOTRE.test(x)) return 'slot'; return 'con'; }
  const colKind = (p, j) => kindOf(p.head[j]);
  const subjCol = p => p.head.findIndex(h => /^(편제|과목|교과|교과목|과목명|교과명)$/.test(hc(h)));
  const defFixed = head => head.map(h => kindOf(h) !== 'con');
  /* 날짜·교시처럼 '자리'를 뜻하는 고정 칸이 있으면 내용만 옮기고, 없으면(스쿨마스터 서식) 줄을 통째로 옮겨요 */
  const slotLike = (p, j) => !!p.fixed[j] && !/cnt|grp/.test(colKind(p, j));
  const anyFix = p => p.head.some((h, j) => slotLike(p, j));
  const grpCols = p => p.head.map((h, j) => colKind(p, j) === 'grp' ? j : -1).filter(j => j >= 0);
  const gkey = (p, r) => grpCols(p).map(j => norm(r.c[j])).join('|');
  function groups(p) {
    const G = grpCols(p), m = new Map();
    p.rows.forEach(r => { const k = gkey(p, r); const g = m.get(k); if (g) g.n++; else m.set(k, { k, n: 1, r }); });
    const L = [...m.values()];
    if (L.length < 2) { L.forEach(g => { g.label = ''; }); return L; }
    const vary = G.filter(j => new Set(L.map(g => norm(g.r.c[j]))).size > 1);
    L.forEach(g => { g.label = vary.map(j => { const v = norm(g.r.c[j]), h = hc(p.head[j]); return !v ? '(빈 칸)' : h === '학기' ? v + '학기' : h === '학년' ? v + '학년' : v; }).join(' ') || '(빈 칸)'; });
    return L;
  }
  function curGroup(p) { const L = groups(p); if (L.length < 2) return null; if (!L.some(g => g.k === S.planF)) S.planF = L[0].k; return S.planF; }
  const groupRows = (p, k) => { const out = []; p.rows.forEach((r, i) => { if (k == null || gkey(p, r) === k) out.push(i); }); return out; };
  function planVis(p) {
    const tm = terms(S.planQ);
    if (tm.length) { const out = []; p.rows.forEach((r, i) => { if (match(r.c.join(' '), tm)) out.push(i); }); return out; }
    return groupRows(p, curGroup(p));
  }
  const moveSet = (p, i) => groups(p).length < 2 ? groupRows(p, null) : groupRows(p, gkey(p, p.rows[i]));
  /* 순번을 과목마다(또는 파일 전체로) 다시 매겨요 */
  function cntMode(p) {
    const j = p.head.findIndex(h => kindOf(h) === 'cnt'); if (j < 0 || !p.rows.length) return '';
    const num = r => parseInt(norm(r.c[j]), 10), seen = {}; let okG = true;
    p.rows.forEach(r => { const k = gkey(p, r); seen[k] = (seen[k] || 0) + 1; if (num(r) !== seen[k]) okG = false; });
    if (okG && Object.keys(seen).length > 1) return 'group';
    const s0 = num(p.rows[0]); if (!isNaN(s0) && p.rows.every((r, i) => num(r) === s0 + i)) { p.cnt0 = s0; return 'global'; }
    return '';
  }
  function renumber(p) {
    if (!p.cnt) return; const j = p.head.findIndex(h => kindOf(h) === 'cnt'); if (j < 0) return;
    if (p.cnt === 'group') { const seen = {}; p.rows.forEach(r => { const k = gkey(p, r); seen[k] = (seen[k] || 0) + 1; r.c[j] = String(seen[k]); }); }
    else { let n = p.cnt0 || 1; p.rows.forEach(r => { r.c[j] = String(n++); }); }
  }
  const takeC = (p, r) => ({ o: r.o, v: p.fixed.map((f, j) => f ? null : r.c[j]) });
  const putC = (p, r, x) => { p.fixed.forEach((f, j) => { if (!f) r.c[j] = x ? (x.v[j] == null ? '' : x.v[j]) : ''; }); r.o = x ? x.o : -1; };
  const blankLike = (p, ref) => ({ c: p.head.map((h, j) => ref && colKind(p, j) === 'grp' ? ref.c[j] : ''), o: -1 });
  function moveIn(p, V, a, b) {
    if (a === b || a < 0 || b < 0 || a >= V.length || b >= V.length) return;
    if (!anyFix(p)) { const items = V.map(i => p.rows[i]); const [x] = items.splice(a, 1); items.splice(b, 0, x); V.forEach((i, k) => { p.rows[i] = items[k]; }); renumber(p); return; }
    const parts = V.map(i => takeC(p, p.rows[i])); const [x] = parts.splice(a, 1); parts.splice(b, 0, x);
    V.forEach((i, k) => putC(p, p.rows[i], parts[k]));
  }
  /* k번째(같은 과목 안에서)에 빈 줄을 끼워요. 새 줄 번호를 돌려줘요. */
  function shiftIn(p, V, k) {
    const ref = p.rows[V[Math.min(k, V.length - 1)]] || p.rows[p.rows.length - 1];
    const after = V.length ? V[V.length - 1] + 1 : p.rows.length;
    if (!anyFix(p) || k >= V.length) { const at = k < V.length ? V[k] : after; p.rows.splice(at, 0, blankLike(p, ref)); renumber(p); return at; }
    const parts = V.map(i => takeC(p, p.rows[i])); parts.splice(k, 0, null);
    const last = parts.pop();
    V.forEach((i, n) => putC(p, p.rows[i], parts[n]));
    if (last && last.v.some(x => norm(x))) { const r = blankLike(p, p.rows[V[V.length - 1]]); putC(p, r, last); p.rows.splice(after, 0, r); renumber(p); S.grew = true; }
    return V[k];
  }
  function shiftOut(p, V, k) {
    if (!anyFix(p)) { p.rows.splice(V[k], 1); renumber(p); return; }
    const parts = V.map(i => takeC(p, p.rows[i])); parts.splice(k, 1); parts.push(null);
    V.forEach((i, n) => putC(p, p.rows[i], parts[n]));
  }
  /* 목록에 보여 줄 모양: 작은 글씨(자리·순번·차시), 굵은 글씨(학습 내용), 옅은 글씨(단원·쪽수) */
  function rowView(p, r) {
    const H = p.head.map(hc), f = re => H.findIndex(h => re.test(h)), g = j => j >= 0 ? norm(r.c[j]) : '';
    const jm = f(/학습내용|^내용$|주제|제재|활동내용/), ju = f(/단원/), jp = f(/^쪽수$|^쪽$/), ja = f(/해당차시|^차시$/), jt = f(/전체차시/), jc = f(CNTRE);
    const meta = p.head.map((h, j) => slotLike(p, j) ? g(j) : '').filter(Boolean);
    if (!meta.length && g(jc)) meta.push(g(jc) + '.');
    if (g(ja)) meta.push(g(ja) + (g(jt) ? '/' + g(jt) : '') + '차시');
    if (jm < 0) { const con = p.head.map((h, j) => !p.fixed[j] && j !== ja && j !== jt ? g(j) : '').filter(Boolean); return { meta: meta.join(' · '), main: con[0] || '', sub: con.slice(1).join(' · ') }; }
    return { meta: meta.join(' · '), main: g(jm), sub: [g(ju), g(jp) ? g(jp) + '쪽' : ''].filter(Boolean).join(' · ') };
  }

  function vPlan() {
    const id = planId(S.cls), d = need(id);
    const head = `<div class="hx-h1"><h2>진도표</h2><p>반과 과목을 고르고, 줄을 위아래로 끌어 순서를 바꿔요. 다 맞추면 엑셀로 받아 나이스에 올려요.</p></div>` + clsBar('plan');
    if (!d) return head + LOADING;
    const p = d.data;
    if (!p || !Array.isArray(p.rows)) {
      const others = CLS().filter(c => c !== S.cls && S.items[planId(c)]);
      return head + `<div class="hx-card"><b>${E(S.cls)}반 진도표가 아직 없어요</b>
        <p class="hx-p">스쿨마스터나 나이스에서 받은 진도표 엑셀 파일을 올려 주세요. 과목과 창체가 한 파일에 모두 들어 있으면 과목별로 나눠서 보여 줘요. 파일이 여러 개면 한꺼번에 골라 올리면 돼요. 한 사람이 모든 반에 한꺼번에 넣을 수도 있어요.</p>
        <div class="hx-col"><button class="btn pri" data-x="planUp">${I('up')}진도표 파일 올리기</button>
        ${others.length ? `<button class="btn" data-x="copyFrom" data-k="plan">${I('copy')}다른 반 진도표 복사해 오기</button>` : ''}
        <button class="btn" data-x="planBlank">${I('down')}빈 서식 받기</button></div>
        <p class="hx-tip">한글 파일은 한글에서 [다른 이름으로 저장 → 엑셀]로 바꿔서 올려 주세요.</p></div>`;
    }
    const L = groups(p), cur = curGroup(p);
    return head + `<div class="hx-card hx-tool">
      <div class="hx-row"><button class="btn pri" data-x="planDown">${I('down')}엑셀로 받기</button><button class="btn" data-x="undo" data-id="${E(id)}" ${d.undo.length ? '' : 'disabled'}>${I('undo')}되돌리기</button><button class="btn" data-x="planMore">더 보기</button></div>
      <div class="hx-meta">${E(p.name || '진도표')} · ${L.length > 1 ? L.length + '개 과목 · ' : ''}${p.rows.length}줄${p.at ? ` · ${E(p.by || '')} ${E(p.at)} 고침` : ''}</div>
      ${L.length > 1 ? `<div class="chips hx-scroll">${L.map((g, n) => `<button class="chip ${g.k === cur && !S.planQ ? 'on' : ''}" data-x="planF" data-v="${n}">${E(g.label)} <small class="hx-n">${g.n}</small></button>`).join('')}</div>` : ''}
      <input class="in hx-search" id="hxpq" data-xi="planQ" placeholder="이 반 진도표 모든 과목에서 찾기 (예: 3단원)" value="${E(S.planQ)}" autocomplete="off">
      <p class="hx-tip">${anyFix(p) ? '왼쪽 ⋮⋮ 손잡이를 잡고 위아래로 끌면 순서가 바뀌어요. 🔒 날짜·교시 같은 칸은 제자리에 있고 내용만 움직여요.' : '왼쪽 ⋮⋮ 손잡이를 잡고 위아래로 끌면 그 과목 안에서 순서가 바뀌고, 순번은 저절로 다시 매겨져요.'} 줄을 누르면 바로 고쳐요.</p>
      </div><div class="hx-list" id="hxlist">${planList(d)}</div>`;
  }
  function planList(d) {
    if (!d || !d.data || !d.data.rows) return '';
    const p = d.data, V = planVis(p), searching = terms(S.planQ).length > 0, G = groups(p), lab = {};
    G.forEach(g => { lab[g.k] = g.label; });
    if (!V.length) return '<div class="hx-empty2">맞는 줄이 없어요</div>';
    return V.map(i => {
      const r = p.rows[i], v = rowView(p, r), tag = searching && G.length > 1 ? lab[gkey(p, r)] : '';
      const sm = [tag, v.meta].filter(Boolean).join(' · ');
      return `<div class="hx-r ${S.hit === i ? 'hit' : ''}" data-i="${i}"><span class="hx-h ${searching ? 'off' : ''}" aria-hidden="true">⋮⋮</span><button class="hx-rb" data-x="rowEd" data-i="${i}">${sm ? `<small>${E(sm)}</small>` : ''}<span>${v.main ? `<b>${E(v.main)}</b>` : '<em>(빈 칸)</em>'}${v.sub ? ` <i class="hx-sub">${E(v.sub)}</i>` : ''}</span></button></div>`;
    }).join('');
  }
  XI.planQ = t => { const was = !!S.planQ; S.planQ = t.value; if (was !== !!S.planQ) { [...doc0.querySelectorAll('#hx [data-x="planF"]')].forEach(b => b.classList.toggle('on', false)); } part('hxlist', () => planList(S.docs[planId(S.cls)])); };
  X.planF = t => { const d = S.docs[planId(S.cls)]; if (!d || !d.data) return; const g = groups(d.data)[+t.dataset.v]; if (g) S.planF = g.k; S.planQ = ''; S.hit = null; paint(); };

  /* 끌어서 옮기기 (손가락·마우스 모두) */
  function dragStart(e, h) {
    if (e.button && e.button !== 0) return;
    const row = h.closest('.hx-r'), list = row && row.parentElement; if (!list) return;
    const id = planId(S.cls), d = S.docs[id]; if (!d || !d.data) return;
    e.preventDefault();
    if (terms(S.planQ).length) { say('찾는 중에는 끌 수 없어요. 줄을 누르면 위로·아래로로 옮길 수 있어요.', 3000); return; }
    const rows = [...list.children].filter(x => x.classList.contains('hx-r'));
    const from = rows.indexOf(row); if (from < 0) return;
    const sc = doc0.getElementById('hxb'), st0 = sc.scrollTop, scR = sc.getBoundingClientRect();
    const rects = rows.map(r => r.getBoundingClientRect());
    const gap = rects.length > 1 ? Math.max(0, rects[1].top - rects[0].bottom) : 6;
    const hgt = rects[from].height + gap;
    const mids = rects.map(r => r.top + r.height / 2 + st0);
    const y0 = e.clientY; let y = y0, to = from, run = true;
    S.dragging = true;
    try { h.setPointerCapture(e.pointerId); } catch (_) { }
    row.classList.add('drag'); list.classList.add('dragging');
    const move = ev => { y = ev.clientY; if (ev.cancelable) ev.preventDefault(); };
    const tick = () => {
      if (!run) return;
      if (y < scR.top + 60) sc.scrollTop -= Math.ceil((scR.top + 60 - y) / 5);
      else if (y > scR.bottom - 60) sc.scrollTop += Math.ceil((y - scR.bottom + 60) / 5);
      const dy = y - y0 + sc.scrollTop - st0;
      row.style.transform = `translateY(${dy}px)`;
      const c = mids[from] + dy; let t = from;
      for (let i = from + 1; i < rows.length; i++) if (mids[i] < c) t = i;
      for (let i = from - 1; i >= 0; i--) if (mids[i] > c) t = i;
      if (t !== to) {
        to = t;
        rows.forEach((r, i) => {
          if (i === from) return;
          r.style.transform = (from < to && i > from && i <= to) ? `translateY(${-hgt}px)` : (to < from && i >= to && i < from) ? `translateY(${hgt}px)` : '';
        });
      }
      requestAnimationFrame(tick);
    };
    const end = () => {
      run = false; S.dragging = false;
      h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end);
      rows.forEach(r => { r.style.transform = ''; }); row.classList.remove('drag'); list.classList.remove('dragging');
      if (to !== from) { const V = planVis(d.data); edit(id, dd => moveIn(dd.data, V, from, to)); say(`${from + 1}번째 줄을 ${to + 1}번째로 옮겼어요`, 1600); }
      else if (S.wantPaint) paint();
    };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    requestAnimationFrame(tick);
  }

  /* 줄 고치기 */
  X.rowEd = t => rowSheet(+t.dataset.i);
  function rowSheet(i) {
    const id = planId(S.cls), d = S.docs[id]; if (!d || !d.data || !d.data.rows[i]) return;
    const p = d.data, r = p.rows[i], M = moveSet(p, i), k = M.indexOf(i), G = groups(p);
    const lab = G.length > 1 ? ((G.find(g => g.k === gkey(p, r)) || {}).label || '') : '';
    S.hit = i;
    sheet(`<h3>${E(lab ? lab + ' ' : '')}${k + 1}번째 줄 고치기</h3>${anyFix(p) ? '<p class="hx-tip">🔒 칸(날짜·교시 등)은 그 자리에 남고, 나머지 칸만 움직여요.</p>' : '<p class="hx-tip">위로·아래로를 누르면 한 줄이 통째로 움직이고, 순번은 저절로 맞춰져요.</p>'}
      <div class="hx-fields">${p.head.map((h, j) => `<label class="hx-f"><span>${slotLike(p, j) ? '🔒 ' : ''}${E(hn(p, j))}</span><input class="in" data-xi="cell" data-i="${i}" data-j="${j}" value="${E(r.c[j])}" ${colKind(p, j) === 'cnt' && p.cnt ? 'readonly title="저절로 매겨져요"' : ''}></label>`).join('')}</div>
      <div class="hx-row"><button class="btn s" data-x="rowMv" data-i="${i}" data-v="-1" ${k > 0 ? '' : 'disabled'}>${I('up')}위로</button><button class="btn s" data-x="rowMv" data-i="${i}" data-v="1" ${k >= 0 && k < M.length - 1 ? '' : 'disabled'}>${I('down')}아래로</button></div>
      <div class="hx-row"><button class="btn s" data-x="rowIns" data-i="${i}" data-v="0">위에 빈 줄 끼우기</button><button class="btn s" data-x="rowIns" data-i="${i}" data-v="1">아래에 빈 줄 끼우기</button></div>
      <div class="hx-row"><button class="btn s" data-x="rowClr" data-i="${i}">내용 비우기</button><button class="btn s bad" data-x="rowOut" data-i="${i}">${anyFix(p) ? '빼고 뒤를 당기기' : '이 줄 지우기'}</button><span class="hx-sp"></span><button class="btn pri" data-x="shClose">다 됐어요</button></div>`,
      { onClose: () => { S.hit = null; paint(); } });
  }
  XI.cell = t => { const i = +t.dataset.i, j = +t.dataset.j; edit(planId(S.cls), d => { if (d.data.rows[i]) d.data.rows[i].c[j] = t.value; }, true, 'c' + i + '-' + j); };
  X.rowMv = t => {
    const id = planId(S.cls), d = S.docs[id], i = +t.dataset.i, dir = +t.dataset.v;
    const M = moveSet(d.data, i), k = M.indexOf(i), nk = k + dir; if (k < 0 || nk < 0 || nk >= M.length) return;
    edit(id, dd => moveIn(dd.data, M, k, nk), true);
    if (S.sheet) S.sheet.onClose = null; rowSheet(M[nk]); paint(); scrollHit();
  };
  X.rowIns = t => {
    const id = planId(S.cls), d = S.docs[id], i = +t.dataset.i, below = t.dataset.v === '1';
    const M = moveSet(d.data, i), k = M.indexOf(i); let ni = -1; S.grew = false;
    edit(id, dd => { ni = shiftIn(dd.data, M, below ? k + 1 : k); }, true);
    if (S.grew) say('맨 끝 내용이 밀려서 마지막에 한 줄이 늘었어요', 3500);
    if (S.sheet) S.sheet.onClose = null;
    if (ni >= 0) rowSheet(ni); paint(); scrollHit();
  };
  X.rowClr = t => {
    const id = planId(S.cls), i = +t.dataset.i;
    edit(id, d => { const p = d.data, r = p.rows[i]; if (!r) return; p.head.forEach((h, j) => { if (!p.fixed[j]) r.c[j] = ''; }); }, true);
    if (S.sheet) S.sheet.onClose = null; rowSheet(i);
  };
  X.rowOut = t => {
    const id = planId(S.cls), d = S.docs[id], i = +t.dataset.i, M = moveSet(d.data, i), k = M.indexOf(i);
    if (k < 0) return; const slot = anyFix(d.data);
    edit(id, dd => shiftOut(dd.data, M, k), true);
    closeSheet(); say(slot ? '빼고 뒤 내용을 한 칸씩 당겼어요' : '줄을 지웠어요. [되돌리기]로 돌아갈 수 있어요.');
  };
  function scrollHit() { setTimeout(() => { const el = doc0.querySelector('#hx .hx-r.hit, #hx .hx-c.hit'); if (el) el.scrollIntoView({ block: 'center' }); }, 30); }

  /* 진도표 올리기 — 파일 여러 개를 한꺼번에 골라도 돼요 (스쿨마스터·나이스 서식) */
  const headScore = h => h.filter(v => KEYS.test(hc(v))).length;
  const sameHead = (A, B) => A.head.map(hc).join('|') === B.head.map(hc).join('|');
  async function readPlanFile(f, X_) {
    const wb = X_.read(await readBuf(f), { type: 'array' });
    const F = { file: f, wb, name: f.name }; let best = null;
    wb.SheetNames.forEach(sn => { F.sheet = sn; upParse(F); const sc = headScore(F.head), body = F.aoa.length - F.hr - 1; if (body > 0 && (!best || sc > best.sc)) best = { sn, sc }; });
    F.sheet = best ? best.sn : wb.SheetNames[0]; upParse(F); return F;
  }
  X.planUp = async () => {
    const fs = await pick('.xlsx,.xls,.xlsm,.csv', true); if (!fs.length) return;
    const isH = f => /\.(hwp|hwpx)$/i.test(f.name), list = fs.filter(f => !isH(f));
    if (!list.length) { say('한글 파일은 바로 못 읽어요. 한글에서 [다른 이름으로 저장 → 엑셀(xlsx)]로 바꿔서 올려 주세요.', 6000); return; }
    sheet('<h3>파일을 읽는 중…</h3>');
    const X_ = await needXLSX(), files = [], bad = fs.filter(isH).map(f => f.name);
    for (const f of list) { try { files.push(await readPlanFile(f, X_)); } catch (e) { bad.push(f.name); } }
    if (!files.length) { closeSheet(); say('엑셀로 읽을 수 없는 파일이에요. 엑셀(xlsx) 파일인지 확인해 주세요.', 5000); return; }
    S.up = { files, bad, targets: [S.cls] }; upSheet();
  };
  function upParse(u, hr) {
    const X_ = window.XLSX, ws = u.wb.Sheets[u.sheet];
    const rg = ws && ws['!ref'] ? X_.utils.decode_range(ws['!ref']) : { s: { r: 0, c: 0 } };
    const aoa = ws ? X_.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: true }).map(r => (r || []).map(v => String(v == null ? '' : v))) : [];
    while (aoa.length && !aoa[aoa.length - 1].some(v => v.trim())) aoa.pop();
    u.aoa = aoa; u.r0 = rg.s.r; u.c0 = rg.s.c;
    if (hr == null) {
      let best = -1, bs = 0;
      for (let i = 0; i < Math.min(25, aoa.length); i++) {
        const sc = aoa[i].filter(v => v.trim() && v.trim().length <= 12 && KEYS.test(hc(v))).length;
        if (sc > bs) { bs = sc; best = i; }
      }
      if (best < 0) best = Math.max(0, aoa.findIndex(r => r.some(v => v.trim())));
      hr = best;
    }
    u.hr = Math.max(0, Math.min(hr, Math.max(0, aoa.length - 1)));
    u.ncol = Math.max(1, ...aoa.map(r => r.length));
    const head = (aoa[u.hr] || []).slice(); while (head.length < u.ncol) head.push('');
    u.head = head; u.fixed = defFixed(head);
  }
  function upSheet(busy) {
    const U0 = S.up; if (!U0) return;
    const u = U0.files[0], more = U0.files.slice(1), ok = more.filter(F => sameHead(u, F));
    const tmp = buildPlan(u, null, ok), G = groups(tmp), slot = anyFix(tmp);
    const prev = u.aoa.slice(u.hr + 1, u.hr + 6);
    const hd = j => norm(u.head[j]) || ('열' + (j + 1));
    sheet(`<h3>진도표 파일 확인</h3><p class="hx-p">${more.length ? `파일 ${U0.files.length}개 · ` : ''}${E(u.name)} · 모두 ${tmp.rows.length}줄</p>
      ${more.length ? `<div class="hx-mini">${more.map(F => `<span class="tag ${sameHead(u, F) ? '' : 'bad'}">${E(F.name)} ${sameHead(u, F) ? '· 함께 넣어요' : '· 칸 모양이 달라 빼요'}</span>`).join('')}</div>` : ''}
      ${U0.bad.length ? `<p class="hx-warn">읽지 못한 파일: ${E(U0.bad.join(', '))}</p>` : ''}
      ${G.length > 1 ? `<div class="hx-lab">과목별로 나눠서 넣어요 (${G.length}개)</div><div class="hx-mini">${G.map(g => `<span class="tag">${E(g.label)} ${g.n}</span>`).join('')}</div>` : ''}
      ${u.wb.SheetNames.length > 1 ? `<div class="hx-lab">어느 시트예요?</div><div class="chips">${u.wb.SheetNames.map(n => `<button class="chip ${n === u.sheet ? 'on' : ''}" data-x="upSh" data-v="${E(n)}">${E(n)}</button>`).join('')}</div>` : ''}
      <div class="hx-lab">머리글 줄 <span class="mut sm">(순번·편제처럼 칸 이름이 있는 줄)</span></div>
      <div class="hx-row"><button class="btn s" data-x="upHr" data-v="-1" ${u.hr > 0 ? '' : 'disabled'}>${I('up')}윗줄</button><b>${u.hr + 1}번째 줄</b><button class="btn s" data-x="upHr" data-v="1">${I('down')}아랫줄</button></div>
      ${slot ? `<div class="hx-lab">칸마다 정해 주세요 <span class="mut sm">🔒 고정 = 날짜·교시처럼 제자리에 남는 칸 · ↕ = 끌면 같이 움직이는 칸</span></div>
      <div class="hx-colset">${u.head.map((h, j) => `<button class="chip ${u.fixed[j] ? 'on' : ''}" data-x="upFix" data-j="${j}">${u.fixed[j] ? '🔒 ' : '↕ '}${E(hd(j))}</button>`).join('')}</div>` : `<p class="hx-tip">줄을 끌면 한 줄이 통째로 움직이고, ${tmp.cnt ? '순번은 ' + (tmp.cnt === 'group' ? '과목마다 ' : '') + '저절로 다시 매겨져요.' : '다른 칸은 그대로예요.'} 받을 때는 이 파일과 똑같은 칸 모양으로 받아요.</p>`}
      <div class="hx-prev"><table><tr>${u.head.map((h, j) => `<th>${E(hd(j))}</th>`).join('')}</tr>${prev.map(r => `<tr>${u.head.map((_, j) => `<td>${E(r[j] || '')}</td>`).join('')}</tr>`).join('')}</table></div>
      <div class="hx-lab">어느 반에 넣을까요?</div>
      <div class="chips">${CLS().map(c => `<button class="chip ${U0.targets.includes(c) ? 'on' : ''}" data-x="upT" data-v="${E(c)}">${E(c)}반${S.items[planId(c)] ? ' •' : ''}</button>`).join('')}<button class="chip" data-x="upTAll">모든 반</button></div>
      ${U0.targets.some(c => S.items[planId(c)]) ? '<p class="hx-warn">• 표시 반은 이미 진도표가 있어서 새 파일 내용으로 바뀌어요. 바꾼 뒤 그 반에서 [되돌리기]를 누르면 돌아가요.</p>' : ''}
      <div class="hx-row hx-end"><button class="btn" data-x="shClose">그만두기</button><button class="btn pri" data-x="upGo" ${busy || !U0.targets.length ? 'disabled' : ''}>${busy ? E(busy) : U0.targets.length + '개 반에 넣기'}</button></div>`, { wide: true });
  }
  X.upSh = t => { const u = S.up.files[0]; u.sheet = t.dataset.v; upParse(u); upSheet(); };
  X.upHr = t => { const u = S.up.files[0]; upParse(u, u.hr + (+t.dataset.v)); S.up.files.slice(1).forEach(F => { if (F.hr !== u.hr && F.aoa.length > u.hr) upParse(F, u.hr); }); upSheet(); };
  X.upFix = t => { const j = +t.dataset.j, u = S.up.files[0]; u.fixed[j] = !u.fixed[j]; upSheet(); };
  X.upT = t => { const v = t.dataset.v, u = S.up; u.targets = u.targets.includes(v) ? u.targets.filter(x => x !== v) : u.targets.concat(v); upSheet(); };
  X.upTAll = () => { const u = S.up, all = CLS(); u.targets = u.targets.length === all.length ? [S.cls] : all; upSheet(); };
  function buildPlan(u, orig, extra) {
    const row = r => u.head.map((_, j) => String(r[j] == null ? '' : r[j]));
    const body = u.aoa.slice(u.hr + 1).map(row);
    const rows = body.map((c, i) => ({ c, o: i }));
    (extra || []).forEach(F => F.aoa.slice(F.hr + 1).forEach(r => { const c = row(r); if (c.some(v => norm(v))) rows.push({ c, o: -1 }); }));
    const ext = ((String(u.name).match(/\.(\w+)$/) || [])[1] || 'xlsx').toLowerCase();
    const p = {
      v: 2, name: u.name, sheet: u.sheet, type: /^(xls|xlsx|xlsm|csv)$/.test(ext) ? ext : 'xlsx', orig: orig || null,
      r0: u.r0 || 0, c0: u.c0 || 0, top: u.aoa.slice(0, u.hr), head: u.head.slice(), fixed: u.fixed.slice(), n0: body.length, rows
    };
    p.cnt = cntMode(p);
    return p;
  }
  X.upGo = async () => {
    const U0 = S.up; if (!U0 || !U0.targets.length) { say('반을 하나 이상 골라 주세요'); return; }
    const u = U0.files[0], extra = U0.files.slice(1).filter(F => sameHead(u, F));
    upSheet('원래 파일을 보관하는 중…');
    let orig = null;
    try {
      if (u.file && u.file.size <= 10 * 1048576) {
        const f = await call('uploadFile', u.name, u.file.type || 'application/octet-stream', await readB64(u.file), myName());
        orig = { fid: f.fid, name: u.name };
      }
    } catch (e) { say('원래 파일은 보관하지 못했어요. 내용만 넣을게요. 엑셀로 받을 때는 새 서식으로 만들어져요.', 4500); }
    const data = buildPlan(u, orig, extra), G = groups(data).length, list = U0.targets.slice();
    for (let n = 0; n < list.length; n++) {
      const c = list[n], id = planId(c);
      upSheet(`${c}반 저장 중 (${n + 1}/${list.length})`);
      const d = ensureDoc(id); d.base = (S.items[id] || {}).ver || 0;
      edit(id, dd => { dd.data = clone(data); }, true);
      await flush(id);
    }
    S.up = null; closeSheet(); S.planQ = ''; S.planF = ''; S.hit = null; paint();
    say(`${list.length}개 반에 진도표를 넣었어요${G > 1 ? ` (${G}개 과목·${data.rows.length}줄)` : ''}`, 3500);
  };
  X.planBlank = async () => {
    const X_ = await needXLSX(); const wb = X_.utils.book_new();
    const ws = X_.utils.aoa_to_sheet([['순번', '*학년', '*학기', '*편제', '단원', '학습내용', '쪽수', '보조쪽수', '해당차시', '전체차시', '준비물'], [1, 1, 1, '국어', '1. (예시) 단원 이름', '(예시) 이 줄은 지우고 써요', '8~15', '', 1, 10, '']]);
    ws['!cols'] = [5, 5, 5, 12, 30, 36, 8, 8, 7, 7, 16].map(w => ({ wch: w }));
    X_.utils.book_append_sheet(wb, ws, 'Sheet1'); saveBook(X_, wb, '진도표_빈서식.xlsx');
  };
  async function origBuf(fid) {
    if (S.orig[fid]) return S.orig[fid];
    const r = await call('downloadFile', fid); return (S.orig[fid] = b64Bytes(r.b64));
  }
  function writeInto(X_, ws, p) {
    const U = X_.utils, start = (p.r0 || 0) + p.top.length + 1, c0 = p.c0 || 0, ncol = p.head.length, n0 = p.n0 || 0;
    const O = {}; Object.keys(ws).forEach(k => { if (k[0] !== '!') O[k] = ws[k]; });
    const n = Math.max(n0, p.rows.length);
    for (let i = 0; i < n; i++) for (let j = 0; j < ncol; j++) delete ws[U.encode_cell({ r: start + i, c: c0 + j })];
    p.rows.forEach((r, i) => r.c.forEach((v, j) => {
      const s = String(v == null ? '' : v), addr = U.encode_cell({ r: start + i, c: c0 + j });
      for (const src of (slotLike(p, j) ? [i] : [r.o, i])) {
        const oc = src >= 0 && src < n0 ? O[U.encode_cell({ r: start + src, c: c0 + j })] : null;
        if (oc && cellText(oc) === s) { ws[addr] = Object.assign({}, oc); return; }
      }
      if (s === '') return;
      ws[addr] = /^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) ? { t: 'n', v: Number(s) } : { t: 's', v: s };
    }));
    let sr = Infinity, sc = Infinity, er = 0, ec = 0;
    Object.keys(ws).forEach(k => { if (k[0] === '!') return; const a = U.decode_cell(k); sr = Math.min(sr, a.r); sc = Math.min(sc, a.c); er = Math.max(er, a.r); ec = Math.max(ec, a.c); });
    if (isFinite(sr)) ws['!ref'] = U.encode_range({ s: { r: sr, c: sc }, e: { r: er, c: ec } });
  }
  function planAoa(p) { return p.top.concat([p.head], p.rows.map(r => r.c.map(cellVal))); }
  X.planDown = async () => {
    const d = S.docs[planId(S.cls)]; if (!d || !d.data) return;
    const X_ = await needXLSX(), p = d.data; say('엑셀 파일을 만드는 중…', 1500);
    let wb = null, ws = null, type = p.type || 'xlsx';
    if (p.orig && p.orig.fid) {
      try { wb = X_.read(await origBuf(p.orig.fid), { type: 'array' }); ws = wb.Sheets[p.sheet] || wb.Sheets[wb.SheetNames[0]]; }
      catch (e) { wb = null; say('보관한 원래 파일을 못 불러와서 새 서식으로 만들게요', 3000); }
    }
    if (wb && ws) writeInto(X_, ws, p);
    else { wb = X_.utils.book_new(); X_.utils.book_append_sheet(wb, X_.utils.aoa_to_sheet(planAoa(p)), String(p.sheet || '진도표').slice(0, 31)); type = 'xlsx'; }
    const base = String(p.name || '진도표').replace(/\.\w+$/, '');
    saveBook(X_, wb, `${base}_${S.cls}반_${TODAY().replace(/-/g, '')}.${type}`, type);
  };
  X.planMore = () => {
    const d = S.docs[planId(S.cls)]; if (!d || !d.data) return; const p = d.data;
    sheet(`<h3>${E(S.cls)}반 진도표</h3><div class="hx-col">
      <button class="btn" data-x="planUp">${I('up')}새 파일 올리기 (바꾸기)</button>
      ${anyFix(p) || groups(p).length < 2 ? `<button class="btn" data-x="planCols">🔒 고정 칸 정하기</button>` : ""}
      <button class="btn" data-x="copyTo" data-k="plan">${I('copy')}다른 반에 복사하기</button>
      <button class="btn" data-x="planAll">${I('down')}모든 반 한 파일로 받기 (반마다 시트)</button>
      ${p.orig ? `<button class="btn" data-x="planReset">${I('undo')}처음 올린 파일 그대로 되돌리기</button>` : ''}
      <button class="btn" data-x="planBlank">${I('down')}빈 서식 받기</button></div>
      <p class="hx-tip">엑셀로 받으면 처음 올린 파일과 같은 칸 모양 그대로 내용만 바뀌어요. 그 파일을 나이스 진도표 올리기에 쓰면 돼요.</p>`);
  };
  X.planCols = () => {
    const d = S.docs[planId(S.cls)]; if (!d || !d.data) return; const p = d.data;
    sheet(`<h3>고정 칸 정하기</h3><p class="hx-p">🔒 고정 칸은 줄을 옮겨도 그 자리에 남아요 (날짜·교시·과목처럼). 나머지 칸이 같이 움직여요. 모두 풀면 줄이 통째로 움직여요.</p>
      <div class="hx-colset">${p.head.map((h, j) => `<button class="chip ${p.fixed[j] ? 'on' : ''}" data-x="colFix" data-j="${j}">${p.fixed[j] ? '🔒 ' : '↕ '}${E(hn(p, j))}</button>`).join('')}</div>
      <div class="hx-row hx-end"><button class="btn pri" data-x="shClose">다 됐어요</button></div>`, { onClose: paint });
  };
  X.colFix = t => { const j = +t.dataset.j; edit(planId(S.cls), d => { d.data.fixed[j] = !d.data.fixed[j]; }, true); X.planCols(); };
  X.planReset = async () => {
    const id = planId(S.cls), d = S.docs[id], p = d && d.data; if (!p || !p.orig) return;
    if (!await ask('처음 올린 파일로 되돌릴까요?', `${E(S.cls)}반에서 고친 순서와 내용이 모두 처음 파일대로 돌아가요.`, '되돌리기', true)) return;
    const X_ = await needXLSX(); const wb = X_.read(await origBuf(p.orig.fid), { type: 'array' });
    const F = { wb, name: p.name, sheet: wb.Sheets[p.sheet] ? p.sheet : wb.SheetNames[0] };
    upParse(F, p.top.length); F.fixed = p.fixed.slice();
    const data = buildPlan(F, p.orig);
    edit(id, dd => { dd.data = data; }); say('처음 올린 파일대로 되돌렸어요');
  };
  X.planAll = async () => {
    closeSheet(); say('모든 반 진도표를 모으는 중…'); await loadKind('hx-plan-');
    const X_ = await needXLSX(), wb = X_.utils.book_new(); let n = 0;
    CLS().forEach(c => { const d = S.docs[planId(c)]; if (!d || !d.data || !d.data.rows) return; X_.utils.book_append_sheet(wb, X_.utils.aoa_to_sheet(planAoa(d.data)), (c + '반').slice(0, 31)); n++; });
    if (!n) { say('진도표가 있는 반이 없어요'); return; }
    saveBook(X_, wb, `진도표_모든반_${TODAY().replace(/-/g, '')}.xlsx`);
  };

  /* 다른 반에 복사 · 다른 반에서 가져오기 */
  const kName = k => k === 'plan' ? '진도표' : '시간표';
  const kId = k => k === 'plan' ? planId : ttId;
  X.copyTo = t => { S.copySel = []; copySheet(t.dataset.k); };
  function copySheet(kind) {
    const others = CLS().filter(c => c !== S.cls), f = kId(kind);
    sheet(`<h3>${E(S.cls)}반 ${kName(kind)}를 다른 반에 복사</h3><p class="hx-p">고른 반의 ${kName(kind)}가 이것으로 바뀌어요.${kind === 'tt' ? ' 나이스 비교 자료는 반마다 달라서 복사하지 않아요.' : ''}</p>
      <div class="chips">${others.map(c => `<button class="chip ${S.copySel.includes(c) ? 'on' : ''}" data-x="copyPick" data-k="${kind}" data-v="${E(c)}">${E(c)}반${S.items[f(c)] ? ' •' : ''}</button>`).join('')}<button class="chip" data-x="copyPick" data-k="${kind}" data-v="*">모두</button></div>
      <p class="hx-tip">• 표시는 이미 자료가 있는 반이에요.</p>
      <div class="hx-row hx-end"><button class="btn" data-x="shClose">그만두기</button><button class="btn pri" data-x="copyGo" data-k="${kind}" ${S.copySel.length ? '' : 'disabled'}>${S.copySel.length}개 반에 복사</button></div>`);
  }
  X.copyPick = t => { const v = t.dataset.v; if (v === '*') S.copySel = CLS().filter(c => c !== S.cls); else S.copySel = S.copySel.includes(v) ? S.copySel.filter(x => x !== v) : S.copySel.concat(v); copySheet(t.dataset.k); };
  X.copyGo = t => {
    const kind = t.dataset.k, f = kId(kind), src = S.docs[f(S.cls)]; if (!src || !src.data) return;
    const list = S.copySel.slice();
    list.forEach(c => {
      const id = f(c), d = ensureDoc(id); d.base = (S.items[id] || {}).ver || 0;
      edit(id, dd => { dd.data = clone(src.data); if (kind === 'tt') { dd.data.neis = {}; dd.data.nAt = ''; } }, true); flush(id);
    });
    closeSheet(); say(list.length + '개 반에 복사했어요');
  };
  X.copyFrom = t => {
    const kind = t.dataset.k, f = kId(kind), have = CLS().filter(c => c !== S.cls && S.items[f(c)]);
    sheet(`<h3>어느 반 ${kName(kind)}를 가져올까요?</h3><div class="chips">${have.map(c => `<button class="chip" data-x="copyFromGo" data-k="${kind}" data-v="${E(c)}">${E(c)}반</button>`).join('')}</div>`);
  };
  X.copyFromGo = async t => {
    const kind = t.dataset.k, f = kId(kind), from = t.dataset.v;
    const data = await loadData(f(from)); if (!data) { say('그 반 자료가 비어 있어요'); return; }
    const id = f(S.cls), d = ensureDoc(id); d.base = (S.items[id] || {}).ver || 0;
    edit(id, dd => { dd.data = clone(data); if (kind === 'tt') { dd.data.neis = {}; dd.data.nAt = ''; } }, true); flush(id);
    closeSheet(); paint(); say(from + '반 ' + kName(kind) + '를 가져왔어요');
  };

  /* =========================================================
     시간표 맞추기
     ========================================================= */
  const cellV = (t, dt, p) => norm((t.days[dt] || [])[p]);
  function setV(t, dt, p, v) { const a = (t.days[dt] || []).slice(); while (a.length < (t.P || PER())) a.push(''); a[p] = v; t.days[dt] = a; }
  function diffs(t) {
    const out = [];
    Object.keys(t.neis || {}).sort().forEach(dt => {
      if (dt < t.from || dt > t.to) return;
      const n = t.neis[dt] || [];
      for (let p = 0; p < (t.P || PER()); p++) { const a = cellV(t, dt, p), b = norm(n[p]); if (a !== b) out.push({ date: dt, p, a, n: b }); }
    });
    return out;
  }
  function countHours(t, until) {
    const c = {};
    Object.keys(t.days || {}).forEach(dt => {
      if (dt < t.from || dt > t.to || (until && dt > until)) return;
      (t.days[dt] || []).slice(0, t.P || PER()).forEach(s => { s = norm(s); if (s) c[s] = (c[s] || 0) + 1; });
    });
    return c;
  }
  function tgtData() { const d = need(TGT); return (d && d.data && d.data.t) || {}; }
  function subjects(t) {
    const cnt = countHours(t); const hub = T(() => subjList(), []) || [];
    const fromHub = hub.map(x => typeof x === 'string' ? x : (x && (x.s || x.name)) || '').filter(Boolean);
    return uniq(Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).concat(Object.keys(tgtData()), fromHub)).filter(Boolean);
  }
  function baseRow(cls, date, P) {
    const out = [];
    for (let p = 1; p <= P; p++) {
      let s = '';
      try { const c = cellOn(cls, date, p); s = (c && c.c && c.c.s) || ''; }
      catch (e) { try { const g = ttOf(cls).grid, wd = PD(date).getDay() - 1; s = ((g[wd] || [])[p - 1] || {}).s || ''; } catch (e2) { } }
      out.push(norm(s));
    }
    return out;
  }
  function semRange() {
    const n = new Date(), y = n.getFullYear(), m = n.getMonth() + 1;
    if (m >= 3 && m <= 7) return [y + '-03-02', y + '-07-31'];
    if (m >= 8) return [y + '-08-16', (y + 1) + '-02-28'];
    return [(y - 1) + '-08-16', y + '-02-28'];
  }

  function vTT2() {
    const id = ttId(S.cls), d = need(id);
    const head = `<div class="hx-h1"><h2>시간표 맞추기</h2><p>나이스 시간표를 가져와서 폰에서 바로 고치고, 시수를 맞춘 뒤 엑셀로 받아요.</p></div>` + clsBar('tt');
    if (!d) return head + LOADING;
    const t = d.data;
    if (!t || !t.days) return head + ttSetup();
    if (!t.neis) t.neis = {};
    const nd = diffs(t).length;
    const sub = `<div class="chips hx-scroll">${[['week', '주별 시간표'], ['hours', '시수'], ['diff', '나이스와 비교']].map(m => `<button class="chip ${S.ttView === m[0] ? 'on' : ''}" data-x="ttView" data-v="${m[0]}">${m[1]}${m[0] === 'diff' && nd ? ` <b class="hx-badge">${nd}</b>` : ''}</button>`).join('')}</div>`;
    const tools = `<div class="hx-row"><button class="btn pri" data-x="ttDown">${I('down')}엑셀로 받기</button><button class="btn" data-x="undo" data-id="${E(id)}" ${d.undo.length ? '' : 'disabled'}>${I('undo')}되돌리기</button><button class="btn" data-x="ttMore">더 보기</button></div>
      <div class="hx-meta">${MD(t.from)} ~ ${MD(t.to)} · 하루 ${t.P}교시${t.nAt ? ` · 나이스 ${E(t.nAt)} 받음` : ''}${t.at ? ` · ${E(t.by || '')} ${E(t.at)} 고침` : ''}</div>`;
    return head + `<div class="hx-card hx-tool">${tools}${sub}</div>` + (S.ttView === 'hours' ? ttHours(t) : S.ttView === 'diff' ? ttDiff(t) : ttWeek(t));
  }
  function ttSetup() {
    const [a, b] = S.ttRange || semRange();
    const others = CLS().filter(c => c !== S.cls && S.items[ttId(c)]);
    return `<div class="hx-card"><b>${E(S.cls)}반 시간표를 만들어요</b><p class="hx-p">기간을 정하고 어디서 가져올지 골라 주세요. 가져온 뒤에 칸을 눌러 바로 고칠 수 있어요.</p>
      <div class="hx-row"><label class="hx-f2">시작 날<input class="in" type="date" id="hxfrom" value="${a}"></label><label class="hx-f2">끝 날<input class="in" type="date" id="hxto" value="${b}"></label></div>
      <div class="hx-col">${NEIS() ? `<button class="btn pri" data-x="ttMake" data-v="neis">${I('down')}나이스 시간표 가져오기</button>` : NEIS_OFF}
      <button class="btn" data-x="ttMake" data-v="base">${I('tt')}허브 기본 시간표로 채우기</button>
      <button class="btn" data-x="ttMake" data-v="file">${I('up')}엑셀 파일 올리기</button>
      ${others.length ? `<button class="btn" data-x="copyFrom" data-k="tt">${I('copy')}다른 반 시간표 복사해 오기</button>` : ''}
      <button class="btn" data-x="ttMake" data-v="empty">빈 시간표로 시작</button></div>
      <p class="hx-tip">${NEIS_EXPLAIN}</p></div>`;
  }
  X.ttView = t => { S.ttView = t.dataset.v; S.swap = null; paint(); };
  function ttCur() { const d = S.docs[ttId(S.cls)]; return d && d.data && d.data.days ? d : null; }
  function ttWeek(t) {
    const dates = weekdays(t.from, t.to); if (!dates.length) return '<div class="hx-card">기간 안에 평일이 없어요. [더 보기 → 기간 바꾸기]로 고쳐 주세요.</div>';
    const lo = monOf(t.from), hi = monOf(t.to);
    let w = S.week;
    if (!w || w < lo || w > hi) { const td = TODAY(); w = S.week = (td >= t.from && td <= t.to) ? monOf(td) : lo; }
    const days = [0, 1, 2, 3, 4].map(i => addD(w, i)), P = t.P || PER(), sw = S.swap, td = TODAY();
    let g = `<div class="hx-wk"><button class="ib" data-x="wk" data-v="-7" ${w <= lo ? 'disabled' : ''} aria-label="지난주">${I('left') || '◀'}</button><b>${MD(days[0])} ~ ${MD(days[4])}</b><button class="ib" data-x="wk" data-v="7" ${w >= hi ? 'disabled' : ''} aria-label="다음 주">${I('right') || '▶'}</button><button class="btn s" data-x="wk" data-v="0">이번 주</button><input class="in hx-date" type="date" data-xc="wkDate" value="${days[0]}" aria-label="날짜로 가기"></div>`;
    if (sw) g += `<div class="hx-swapbar">맞바꿀 칸을 누르세요 · ${MD(sw.date)} ${sw.p + 1}교시 <b>${E(cellV(t, sw.date, sw.p) || '빈 칸')}</b><span class="hx-sp"></span><button class="btn s" data-x="swapOff">그만</button></div>`;
    g += `<div class="hx-grid"><div class="hx-gh"></div>${days.map(dt => { const h = holN(dt), inR = dt >= t.from && dt <= t.to; return `<div class="hx-gh ${dt === td ? 'today' : ''}">${WDK[PD(dt).getDay()]}<small>${PD(dt).getMonth() + 1}/${PD(dt).getDate()}</small>${h ? `<em>${E(h)}</em>` : ''}${!inR ? '<em>기간 밖</em>' : ''}</div>`; }).join('')}`;
    for (let p = 0; p < P; p++) {
      g += `<div class="hx-gp">${p + 1}</div>` + days.map(dt => {
        const inR = dt >= t.from && dt <= t.to, v = cellV(t, dt, p);
        const nv = t.neis[dt] ? norm(t.neis[dt][p]) : null, df = nv != null && nv !== v;
        const cl = ['hx-c', !inR ? 'out' : '', df ? 'diff' : '', sw && sw.date === dt && sw.p === p ? 'sel' : '', S.hit && S.hit.date === dt && S.hit.p === p ? 'hit' : '', holN(dt) ? 'hol' : ''].filter(Boolean).join(' ');
        return `<button class="${cl}" ${inR ? `data-x="ttCell" data-d="${dt}" data-p="${p}"` : 'disabled'} aria-label="${MD(dt)} ${p + 1}교시 ${E(v || '빈 칸')}">${E(v)}${df ? `<small>${E(nv || '빈 칸')}</small>` : ''}</button>`;
      }).join('');
    }
    g += `</div><div class="hx-legend"><span class="hx-lg"></span>노란 칸은 나이스와 달라요 (작은 글씨가 나이스)</div>
      <div class="hx-row"><button class="btn s" data-x="wkFill" data-v="neis" ${days.some(dt => t.neis[dt]) ? '' : 'disabled'}>이 주를 나이스대로</button><button class="btn s" data-x="wkFill" data-v="base">이 주를 기본 시간표로</button><button class="btn s" data-x="wkCopy">이 주 복사</button>${S.clip ? `<button class="btn s" data-x="wkPaste">여기에 붙여넣기 (${MD(S.clip.from)} 주)</button>` : ''}</div>
      <p class="hx-tip">칸을 누르면 과목을 바꾸거나 다른 칸과 맞바꿔요. 다른 주의 칸과도 맞바꿀 수 있어요.</p>`;
    return `<div class="hx-card">${g}</div>` + hoursMini(t);
  }
  function hoursMini(t) {
    const tg = tgtData(); if (!Object.keys(tg).length) return `<div class="hx-card hx-row" style="margin:0"><span class="mut sm">목표 시수를 정해 두면 여기에서 모자라거나 남는 과목이 보여요.</span><span class="hx-sp"></span><button class="btn s" data-x="tgtEdit">목표 시수 정하기</button></div>`;
    const all = countHours(t);
    const L = Object.keys(tg).map(s => ({ s, df: (all[s] || 0) - (Number(tg[s]) || 0) })).filter(x => x.df).sort((a, b) => Math.abs(b.df) - Math.abs(a.df)).slice(0, 8);
    return `<div class="hx-card"><div class="hx-row" style="margin:0"><b>시수 차이</b><span class="hx-sp"></span><button class="btn s" data-x="ttView" data-v="hours">자세히</button></div>
      ${L.length ? `<div class="hx-mini">${L.map(x => `<span class="tag ${x.df > 0 ? 'warn' : 'bad'}">${E(x.s)} ${x.df > 0 ? '+' : ''}${x.df}</span>`).join('')}</div>` : '<p class="hx-tip">모든 과목 시수가 목표와 맞아요.</p>'}</div>`;
  }
  X.wk = t => { const v = +t.dataset.v; S.week = v ? addD(S.week || monOf(TODAY()), v) : monOf(TODAY()); S.hit = null; paint(); };
  XC.wkDate = t => { if (t.value) { S.week = monOf(t.value); S.hit = null; paint(); } };
  X.swapOff = () => { S.swap = null; paint(); };
  X.ttCell = t => {
    const dt = t.dataset.d, p = +t.dataset.p, id = ttId(S.cls); if (!ttCur()) return;
    if (S.swap) {
      const a = S.swap; S.swap = null;
      if (a.date === dt && a.p === p) { paint(); return; }
      edit(id, dd => { const tt = dd.data, va = cellV(tt, a.date, a.p), vb = cellV(tt, dt, p); setV(tt, a.date, a.p, vb); setV(tt, dt, p, va); });
      say(`${MD(a.date)} ${a.p + 1}교시 ↔ ${MD(dt)} ${p + 1}교시를 맞바꿨어요`); return;
    }
    cellSheet(dt, p);
  };
  function cellSheet(dt, p) {
    const d = ttCur(); if (!d) return; const t = d.data;
    const v = cellV(t, dt, p), nv = t.neis[dt] ? norm(t.neis[dt][p]) : null, h = holN(dt);
    S.hit = { date: dt, p };
    const A = `data-d="${dt}" data-p="${p}"`;
    sheet(`<h3>${E(S.cls)}반 ${MD(dt)} ${p + 1}교시${h ? ` <span class="tag bad">${E(h)}</span>` : ''}</h3><p class="hx-p">지금: <b>${E(v || '빈 칸')}</b>${nv != null ? ` · 나이스: <b>${E(nv || '빈 칸')}</b>` : ''}</p>
      <div class="hx-lab">과목 고르기</div><div class="chips">${subjects(t).map(s => `<button class="chip ${s === v ? 'on' : ''}" data-x="cellSet" ${A} data-v="${E(s)}">${E(s)}</button>`).join('')}</div>
      <div class="hx-row"><input class="in hx-grow" id="hxcv" placeholder="직접 쓰기 (예: 현장체험학습)" data-xe="cellType" ${A}><button class="btn pri" data-x="cellType" ${A}>넣기</button></div>
      <div class="hx-row"><button class="btn s" data-x="swapOn" ${A}>${I('swap')}다른 칸과 맞바꾸기</button>${nv != null && nv !== v ? `<button class="btn s" data-x="cellSet" ${A} data-v="${E(nv)}">나이스대로 (${E(nv || '빈 칸')})</button>` : ''}</div>
      <div class="hx-row"><button class="btn s" data-x="cellPush" ${A}>여기 비우고 뒤 교시 밀기</button><button class="btn s" data-x="cellPull" ${A}>빼고 뒤 교시 당기기</button><button class="btn s bad" data-x="cellSet" ${A} data-v="">비우기</button></div>`,
      { onClose: () => { S.hit = null; softPaint(); } });
  }
  X.cellSet = t => { const dt = t.dataset.d, p = +t.dataset.p, v = norm(t.dataset.v); if (!ttCur()) return; closeSheet(); edit(ttId(S.cls), d => setV(d.data, dt, p, v)); };
  X.cellType = t => { const v = norm(val('hxcv')); if (!v) { say('넣을 과목을 써 주세요'); return; } const dt = t.dataset.d, p = +t.dataset.p; closeSheet(); edit(ttId(S.cls), d => setV(d.data, dt, p, v)); };
  X.swapOn = t => { S.swap = { date: t.dataset.d, p: +t.dataset.p }; closeSheet(); S.ttView = 'week'; paint(); say('맞바꿀 칸을 누르세요'); };
  X.cellPush = async t => {
    const dt = t.dataset.d, p = +t.dataset.p, d = ttCur(); if (!d) return; const P = d.data.P;
    const last = cellV(d.data, dt, P - 1);
    if (last && !await ask('마지막 교시가 밀려나요', `${MD(dt)} ${P}교시 <b>${E(last)}</b>가 하루 밖으로 밀려서 사라져요. 계속할까요?`, '계속')) return;
    closeSheet();
    edit(ttId(S.cls), dd => { const a = []; for (let i = 0; i < P; i++) a.push(cellV(dd.data, dt, i)); a.splice(p, 0, ''); dd.data.days[dt] = a.slice(0, P); });
  };
  X.cellPull = t => {
    const dt = t.dataset.d, p = +t.dataset.p, d = ttCur(); if (!d) return; const P = d.data.P;
    closeSheet();
    edit(ttId(S.cls), dd => { const a = []; for (let i = 0; i < P; i++) a.push(cellV(dd.data, dt, i)); a.splice(p, 1); a.push(''); dd.data.days[dt] = a; });
  };
  X.wkFill = async t => {
    const how = t.dataset.v, d = ttCur(); if (!d) return; const days = [0, 1, 2, 3, 4].map(i => addD(S.week, i)).filter(dt => dt >= d.data.from && dt <= d.data.to);
    if (how === 'base') await loadHol(days[0] || S.week, days[days.length - 1] || S.week);
    let n = 0;
    edit(ttId(S.cls), dd => days.forEach(dt => {
      if (how === 'neis') { if (dd.data.neis[dt]) { dd.data.days[dt] = dd.data.neis[dt].slice(); n++; } }
      else if (!holN(dt)) { dd.data.days[dt] = baseRow(S.cls, dt, dd.data.P); n++; }
    }));
    say(n + '일을 ' + (how === 'neis' ? '나이스' : '기본 시간표') + '대로 바꿨어요. [되돌리기]를 누르면 돌아가요.', 3500);
  };
  X.wkCopy = () => { const d = ttCur(); if (!d) return; S.clip = { from: S.week, rows: [0, 1, 2, 3, 4].map(i => (d.data.days[addD(S.week, i)] || []).slice()) }; paint(); say('이 주를 복사했어요. 다른 주로 가서 [여기에 붙여넣기]를 누르세요.', 3500); };
  X.wkPaste = () => {
    const d = ttCur(); if (!d || !S.clip) return; const clip = S.clip;
    edit(ttId(S.cls), dd => [0, 1, 2, 3, 4].forEach(i => { const dt = addD(S.week, i); if (dt >= dd.data.from && dt <= dd.data.to) dd.data.days[dt] = clip.rows[i].slice(); }));
    say(MD(clip.from) + ' 주를 붙여넣었어요');
  };

  function ttHours(t) {
    const tg = tgtData(), all = countHours(t), past = countHours(t, TODAY());
    const subs = uniq(Object.keys(tg).concat(Object.keys(all))).sort((a, b) => ((Number(tg[b]) || 0) - (Number(tg[a]) || 0)) || ((all[b] || 0) - (all[a] || 0)));
    const rows = subs.map(s => {
      const g = tg[s] != null && tg[s] !== '' ? Number(tg[s]) : null, n = all[s] || 0, df = g == null ? null : n - g;
      return `<tr data-x="hourFind" data-v="${E(s)}"><td class="b">${E(s)}</td><td>${g == null ? '<span class="mut">-</span>' : g}</td><td>${n}<small class="mut"> (${past[s] || 0})</small></td><td class="${df == null ? '' : df === 0 ? 'ok' : df > 0 ? 'over' : 'under'}">${df == null ? '' : df === 0 ? '맞음' : (df > 0 ? '+' : '') + df}</td></tr>`;
    }).join('');
    const tot = Object.values(all).reduce((a, b) => a + b, 0), totG = Object.values(tg).reduce((a, b) => a + (Number(b) || 0), 0);
    return `<div class="hx-card"><div class="hx-row" style="margin-top:0"><b>${E(S.cls)}반 시수</b><span class="hx-sp"></span><button class="btn s" data-x="tgtEdit">${I('edit')}목표 시수 정하기</button><button class="btn s" data-x="hoursAll">모든 반 보기</button></div>
      <p class="hx-tip">목표는 학년이 함께 써요. 괄호 안은 오늘까지 한 시수예요. 차이가 +면 많고 -면 모자라요. 줄을 누르면 그 과목이 있는 칸을 찾아 줘요.</p>
      <div class="hx-tw"><table class="hx-t"><tr><th>과목</th><th>목표</th><th>지금</th><th>차이</th></tr>${rows || '<tr><td colspan="4" class="mut">아직 과목이 없어요</td></tr>'}
      <tr class="sum"><td>모두</td><td>${totG || '-'}</td><td>${tot}</td><td>${totG ? (tot - totG > 0 ? '+' : '') + (tot - totG) : ''}</td></tr></table></div></div>`;
  }
  X.hourFind = t => { S.tab = 'find'; S.scope = 'tt'; S.q = S.cls + '반 ' + t.dataset.v; paint(); };
  X.tgtEdit = () => {
    const td = need(TGT); if (!td) { say('목표 시수를 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
    const d = ttCur(), tg = tgtData();
    const subs = uniq(Object.keys(tg).concat(d ? Object.keys(countHours(d.data)) : []));
    sheet(`<h3>목표 시수 (학년 공통)</h3><p class="hx-p">이 기간에 과목마다 몇 시간을 해야 하는지 적어 주세요. 모든 반이 같이 써요. 빈칸이면 목표 없음이에요.</p>
      <div class="hx-fields">${subs.map(s => `<label class="hx-f"><span>${E(s)}</span><input class="in" type="number" inputmode="numeric" min="0" data-xi="tgt" data-v="${E(s)}" value="${tg[s] != null ? E(tg[s]) : ''}"></label>`).join('')}</div>
      ${S.items[planId(S.cls)] ? `<div class="hx-row"><button class="btn s" data-x="tgtPlan">${I('note')}${E(S.cls)}반 진도표 줄 수로 채우기</button></div><p class="hx-tip">진도표의 과목(편제)마다 줄 수를 목표 시수로 넣어요. 시간표의 과목 이름과 다르면 그 과목은 따로 적어 주세요.</p>` : ''}
      <div class="hx-lab">과목 더하기</div><div class="hx-row"><input class="in hx-grow" id="hxns" placeholder="과목 이름"><input class="in" id="hxnn" type="number" inputmode="numeric" min="0" placeholder="시수" style="width:90px"><button class="btn" data-x="tgtAdd">더하기</button></div>
      <div class="hx-row hx-end"><button class="btn pri" data-x="shClose">다 됐어요</button></div>`, { onClose: paint });
  };
  function tgtSet(s, v) {
    ensureDoc(TGT);
    edit(TGT, d => { if (!d.data || !d.data.t) d.data = { t: {} }; if (v === '' || v == null || isNaN(Number(v))) delete d.data.t[s]; else d.data.t[s] = Number(v); }, true, 'tgt-' + s);
  }
  XI.tgt = t => tgtSet(t.dataset.v, t.value.trim());
  X.tgtPlan = async () => {
    const id = planId(S.cls); let p = S.docs[id] && S.docs[id].data; if (!p) { try { p = await loadData(id); } catch (e) { } }
    if (!p || !p.rows) { say('진도표를 불러오지 못했어요'); return; }
    const j = subjCol(p); if (j < 0) { say('진도표에 과목(편제) 칸이 없어요'); return; }
    const cnt = {}; p.rows.forEach(r => { const v = norm(r.c[j]); if (v) cnt[v] = (cnt[v] || 0) + 1; });
    Object.keys(cnt).forEach(k => tgtSet(k, cnt[k])); X.tgtEdit(); say(Object.keys(cnt).length + '개 과목의 목표 시수를 넣었어요');
  };
  X.tgtAdd = () => { const s = norm(val('hxns')), n = val('hxnn').trim(); if (!s) { say('과목 이름을 써 주세요'); return; } tgtSet(s, n === '' ? 0 : n); X.tgtEdit(); };
  X.hoursAll = async () => {
    sheet('<h3>모든 반 시간표를 불러오는 중…</h3>'); await loadKind('hx-tt-');
    const tg = tgtData(), C = CLS(), cnt = {};
    C.forEach(c => { const d = S.docs[ttId(c)]; cnt[c] = d && d.data && d.data.days ? countHours(d.data) : null; });
    const subs = uniq(Object.keys(tg).concat(...C.map(c => Object.keys(cnt[c] || {}))));
    sheet(`<h3>모든 반 시수</h3><p class="hx-tip">숫자는 지금 시수, 괄호는 목표와의 차이예요. 반 이름을 누르면 그 반으로 가요.</p>
      <div class="hx-tw"><table class="hx-t"><tr><th>과목</th><th>목표</th>${C.map(c => `<th><button class="linkb" data-x="goCls" data-v="${E(c)}">${E(c)}반</button></th>`).join('')}</tr>
      ${subs.map(s => `<tr><td class="b">${E(s)}</td><td>${tg[s] != null ? E(tg[s]) : '-'}</td>${C.map(c => { if (!cnt[c]) return '<td class="mut">없음</td>'; const n = cnt[c][s] || 0, g = tg[s] != null ? Number(tg[s]) : null, df = g == null ? null : n - g; return `<td class="${df == null ? '' : df === 0 ? 'ok' : df > 0 ? 'over' : 'under'}">${n}${df ? ` <small>(${df > 0 ? '+' : ''}${df})</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</table></div>`, { wide: true });
  };
  X.goCls = t => { S.cls = t.dataset.v; closeSheet(); S.ttView = 'hours'; paint(); };

  function ttDiff(t) {
    if (!Object.keys(t.neis || {}).length) return `<div class="hx-card"><b>아직 나이스 시간표를 받지 않았어요</b><p class="hx-p">${NEIS_EXPLAIN}</p>${NEIS() ? `<button class="btn pri" data-x="ttNeisOpen">${I('down')}나이스 시간표 받기</button>` : NEIS_OFF}</div>`;
    const L = diffs(t);
    return `<div class="hx-card"><div class="hx-row" style="margin-top:0"><b>나이스와 다른 칸 ${L.length}개</b><span class="hx-sp"></span>${NEIS() ? `<button class="btn s" data-x="ttNeisOpen">${I('refresh')}나이스 다시 받기</button>` : ''}${L.length ? '<button class="btn s" data-x="diffAll">모두 나이스대로</button>' : ''}</div>
      <p class="hx-tip">이 목록이 나이스에서 고쳐야 할 칸이에요. 앱에서 맞춘 뒤 엑셀로 받아 두면 나이스에 옮길 때 편해요. 줄을 누르면 그 주로 가요.</p>
      ${L.length ? `<div class="hx-dl">${L.map(x => `<div class="hx-di"><button class="hx-rb" data-x="diffGo" data-d="${x.date}" data-p="${x.p}"><small>${MD(x.date)} ${x.p + 1}교시</small><span>앱 <b>${E(x.a || '빈 칸')}</b> · 나이스 <b>${E(x.n || '빈 칸')}</b></span></button><button class="btn s" data-x="cellSet" data-d="${x.date}" data-p="${x.p}" data-v="${E(x.n)}">나이스대로</button></div>`).join('')}</div>` : '<div class="hx-empty2">나이스와 모두 같아요</div>'}</div>`;
  }
  X.diffGo = t => { S.ttView = 'week'; S.week = monOf(t.dataset.d); S.hit = { date: t.dataset.d, p: +t.dataset.p }; paint(); scrollHit(); };
  X.diffAll = async () => {
    const d = ttCur(); if (!d) return; const L = diffs(d.data);
    if (!await ask('모두 나이스대로 바꿀까요?', `${L.length}칸이 나이스와 같아져요. [되돌리기]로 돌아갈 수 있어요.`, '바꾸기')) return;
    edit(ttId(S.cls), dd => L.forEach(x => setV(dd.data, x.date, x.p, x.n))); say(L.length + '칸을 나이스대로 바꿨어요');
  };

  /* 나이스에서 받기 */
  async function neisFetch(cls, from, to, prog) {
    const out = {}; let P = 0; const ch = monthChunks(from, to);
    for (let i = 0; i < ch.length; i++) {
      if (prog) prog(i, ch.length);
      const rows = await call('getNeis', 'timetable', ch[i][0], ch[i][1], { cls: String(cls), fresh: true });
      (Array.isArray(rows) ? rows : []).forEach(r => {
        if (r.cls != null && r.cls !== '' && String(r.cls) !== String(cls)) return;
        const dt = normDate(r.date), p = Number(r.period); if (!dt || !(p >= 1 && p <= 9)) return;
        (out[dt] = out[dt] || [])[p - 1] = norm(r.s); P = Math.max(P, p);
      });
    }
    Object.keys(out).forEach(k => { const a = out[k]; for (let i = 0; i < a.length; i++) if (a[i] == null) a[i] = ''; });
    return { map: out, P };
  }
  async function neisRun(cls, a, b) {
    try {
      const r = await neisFetch(cls, a, b, (i, n) => sheet(`<h3>나이스에서 가져오는 중…</h3><p class="hx-p">${E(cls)}반 · ${n}달 중 ${i + 1}번째</p><div class="hx-bar"><i style="width:${Math.round((i + 1) / n * 100)}%"></i></div>`));
      closeSheet(); return r;
    } catch (e) { closeSheet(); say('나이스에서 가져오지 못했어요: ' + e.message, 5000); return null; }
  }
  function rangeOk(a, b) {
    if (!a || !b || a > b) { say('시작 날과 끝 날을 확인해 주세요'); return false; }
    if ((PD(b) - PD(a)) / 864e5 > 400) { say('기간은 400일까지 정할 수 있어요'); return false; }
    return true;
  }
  X.ttMake = async t => {
    const how = t.dataset.v, a = val('hxfrom'), b = val('hxto'); if (!rangeOk(a, b)) return;
    S.ttRange = [a, b];
    const id = ttId(S.cls), data = { v: 1, from: a, to: b, P: PER(), days: {}, neis: {}, nAt: '' };
    if (how === 'neis') {
      const r = await neisRun(S.cls, a, b); if (!r) return;
      if (!Object.keys(r.map).length) { say('나이스에 그 기간 시간표가 아직 없어요. 다른 방법을 골라 주세요.', 5000); return; }
      data.neis = r.map; data.P = Math.max(data.P, r.P); Object.keys(r.map).forEach(dt => { data.days[dt] = r.map[dt].slice(); }); data.nAt = nowTxt();
    } else if (how === 'base') {
      await loadHol(a, b); weekdays(a, b).forEach(dt => { if (!holN(dt)) data.days[dt] = baseRow(S.cls, dt, data.P); });
    } else if (how === 'file') {
      const r = await ttImportFile(a); if (!r) return;
      data.days = r.days; data.P = Math.max(data.P, r.P); data.from = r.from < a ? r.from : a; data.to = r.to > b ? r.to : b;
    }
    const d = ensureDoc(id); d.base = (S.items[id] || {}).ver || 0;
    edit(id, dd => { dd.data = data; }, true); flush(id);
    S.ttView = 'week'; S.week = ''; paint(); say(S.cls + '반 시간표를 만들었어요');
  };
  X.ttNeisOpen = () => {
    const d = ttCur(); if (!d) return; const t = d.data;
    if (!NEIS()) { sheet(`<h3>나이스 시간표</h3>${NEIS_OFF}<p class="hx-tip">${NEIS_EXPLAIN}</p>`); return; }
    sheet(`<h3>나이스 시간표 받기</h3><p class="hx-p">${NEIS_EXPLAIN}</p>
      <div class="hx-row"><label class="hx-f2">시작 날<input class="in" type="date" id="hxnf" value="${t.from}"></label><label class="hx-f2">끝 날<input class="in" type="date" id="hxnt" value="${t.to}"></label></div>
      <div class="hx-lab">받아서 어떻게 할까요?</div>
      <div class="hx-col"><button class="btn pri" data-x="ttNeisGo" data-v="compare">비교만 하기 (내 시간표는 그대로)</button><button class="btn" data-x="ttNeisGo" data-v="empty">빈 칸만 나이스로 채우기</button><button class="btn" data-x="ttNeisGo" data-v="all">모두 나이스대로 바꾸기</button></div>`);
  };
  X.ttNeisGo = async t => {
    const mode = t.dataset.v, a = val('hxnf'), b = val('hxnt'); if (!rangeOk(a, b)) return;
    const r = await neisRun(S.cls, a, b); if (!r) return;
    const ds = Object.keys(r.map); if (!ds.length) { say('나이스에 그 기간 시간표가 아직 없어요', 4500); return; }
    let n = 0;
    edit(ttId(S.cls), dd => {
      const tt = dd.data; tt.neis = tt.neis || {};
      ds.forEach(dt => {
        tt.neis[dt] = r.map[dt].slice();
        if (mode === 'all') { tt.days[dt] = r.map[dt].slice(); n++; }
        else if (mode === 'empty') { r.map[dt].forEach((s, p) => { if (!cellV(tt, dt, p) && s) { setV(tt, dt, p, s); n++; } }); }
      });
      if (a < tt.from) tt.from = a; if (b > tt.to) tt.to = b;
      tt.P = Math.max(tt.P || PER(), r.P); tt.nAt = nowTxt();
    });
    S.ttView = mode === 'compare' ? 'diff' : 'week';
    paint();
    say(mode === 'compare' ? '나이스 시간표를 받았어요. 다른 칸을 보여 드릴게요.' : mode === 'all' ? n + '일을 나이스대로 바꿨어요' : n + '칸을 나이스로 채웠어요', 3500);
  };
  X.ttMore = () => {
    if (!ttCur()) return;
    sheet(`<h3>${E(S.cls)}반 시간표</h3><div class="hx-col">
      ${NEIS() ? `<button class="btn" data-x="ttNeisOpen">${I('down')}나이스 시간표 받기</button>` : ''}
      <button class="btn" data-x="ttUp">${I('up')}엑셀 파일 올리기</button>
      <button class="btn" data-x="ttBaseEmpty">${I('tt')}빈 날을 기본 시간표로 채우기</button>
      <button class="btn" data-x="ttRange">기간·하루 교시 수 바꾸기</button>
      <button class="btn" data-x="copyTo" data-k="tt">${I('copy')}다른 반에 복사하기</button>
      <button class="btn" data-x="ttAll">${I('down')}모든 반 한 파일로 받기</button>
      <button class="btn bad" data-x="ttReset">이 반 시간표 지우고 새로 만들기</button></div>
      ${NEIS() ? '' : NEIS_OFF}<p class="hx-tip">엑셀로 받은 파일을 고쳐서 [엑셀 파일 올리기]로 다시 올려도 돼요. 날짜와 1교시, 2교시… 칸만 맞으면 돼요.</p>`);
  };
  X.ttBaseEmpty = async () => {
    const d = ttCur(); if (!d) return; const t = d.data; closeSheet(); await loadHol(t.from, t.to); let n = 0;
    edit(ttId(S.cls), dd => weekdays(dd.data.from, dd.data.to).forEach(dt => {
      if (holN(dt)) return; const a = dd.data.days[dt];
      if (!a || !a.some(x => norm(x))) { dd.data.days[dt] = baseRow(S.cls, dt, dd.data.P); n++; }
    }));
    say(n + '일을 기본 시간표로 채웠어요');
  };
  X.ttRange = () => {
    const d = ttCur(); if (!d) return; const t = d.data;
    sheet(`<h3>기간·하루 교시 수</h3><div class="hx-row"><label class="hx-f2">시작 날<input class="in" type="date" id="hxrf" value="${t.from}"></label><label class="hx-f2">끝 날<input class="in" type="date" id="hxrt" value="${t.to}"></label></div>
      <div class="hx-lab">하루 몇 교시까지</div><div class="chips">${[4, 5, 6, 7, 8, 9].map(n => `<button class="chip ${t.P === n ? 'on' : ''}" data-x="ttP" data-v="${n}">${n}교시</button>`).join('')}</div>
      <div class="hx-row hx-end"><button class="btn" data-x="shClose">그만두기</button><button class="btn pri" data-x="ttRangeGo">바꾸기</button></div>`);
  };
  X.ttP = t => { S.newP = +t.dataset.v; [...doc0.querySelectorAll('#hxs [data-x="ttP"]')].forEach(b => b.classList.toggle('on', b === t)); };
  X.ttRangeGo = () => {
    const a = val('hxrf'), b = val('hxrt'); if (!rangeOk(a, b)) return; const P = S.newP; S.newP = null;
    closeSheet(); edit(ttId(S.cls), dd => { dd.data.from = a; dd.data.to = b; if (P) dd.data.P = P; }); S.week = '';
  };
  X.ttReset = async () => {
    if (!await ask('이 반 시간표를 지울까요?', `${E(S.cls)}반 시간표가 비고, 처음 만들기 화면으로 가요. 바로 뒤라면 [되돌리기]로 돌아갈 수 있어요.`, '지우기', true)) return;
    edit(ttId(S.cls), dd => { dd.data = null; });
  };
  function anyDate(v, X_, yearOf) {
    if (typeof v === 'number' && v > 20000 && v < 80000) { const o = X_.SSF.parse_date_code(v); if (o && o.y) return YMD(new Date(o.y, o.m - 1, o.d)); }
    const s = String(v == null ? '' : v).trim(); if (!s) return '';
    let m = s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); if (m) return YMD(new Date(+m[1], +m[2] - 1, +m[3]));
    m = s.match(/^(\d{4})(\d{2})(\d{2})$/); if (m) return YMD(new Date(+m[1], +m[2] - 1, +m[3]));
    m = s.match(/(\d{1,2})\s*[\/.월-]\s*(\d{1,2})/); if (m) return YMD(new Date(yearOf(+m[1]), +m[1] - 1, +m[2]));
    return '';
  }
  async function ttImportFile(hintFrom) {
    const [f] = await pick('.xlsx,.xls,.csv', false); if (!f) return null;
    const X_ = await needXLSX(); let wb;
    try { wb = X_.read(await readBuf(f), { type: 'array' }); } catch (e) { throw new Error('엑셀로 읽을 수 없는 파일이에요'); }
    const base = PD(hintFrom || TODAY()); const sy = base.getFullYear(), sm = base.getMonth() + 1;
    const yearOf = m => (sm >= 3 && m < 3) ? sy + 1 : (sm < 3 && m >= 3 ? sy - 1 : sy);
    let got = null;
    for (const n of wb.SheetNames) {
      const aoa = X_.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
      const hr = aoa.findIndex(r => (r || []).some(v => /날짜|일자/.test(String(v)))); if (hr < 0) continue;
      const h = aoa[hr].map(v => String(v)); const dc = h.findIndex(v => /날짜|일자/.test(v));
      const pc = h.map((v, j) => { const m = v.match(/^\s*(\d)\s*(교시)?\s*$/) || v.match(/(\d)\s*교시/); return m ? [j, +m[1]] : null; }).filter(Boolean);
      if (!pc.length) continue; got = { aoa, hr, dc, pc }; break;
    }
    if (!got) throw new Error('"날짜"와 "1교시, 2교시…" 칸이 있는 시트를 찾지 못했어요. [엑셀로 받기]로 받은 파일 모양대로 올려 주세요.');
    const days = {}; let P = 0;
    got.aoa.slice(got.hr + 1).forEach(r => {
      const dt = anyDate((r || [])[got.dc], X_, yearOf); if (!dt) return;
      const a = []; got.pc.forEach(([j, p]) => { a[p - 1] = norm(r[j]); P = Math.max(P, p); });
      for (let i = 0; i < a.length; i++) if (a[i] == null) a[i] = '';
      days[dt] = a;
    });
    const ds = Object.keys(days).sort(); if (!ds.length) throw new Error('날짜를 읽지 못했어요. 날짜를 2027-03-02처럼 써 주세요.');
    return { days, P, from: ds[0], to: ds[ds.length - 1] };
  }
  X.ttUp = async () => {
    const d = ttCur(); if (!d) return; closeSheet();
    const r = await ttImportFile(d.data.from); if (!r) return;
    const n = Object.keys(r.days).length;
    if (!await ask('파일 내용으로 바꿀까요?', `${MD(r.from)} ~ ${MD(r.to)}, ${n}일의 시간표가 파일 내용으로 바뀌어요. 다른 날은 그대로예요.`, '바꾸기')) return;
    edit(ttId(S.cls), dd => { Object.assign(dd.data.days, r.days); if (r.from < dd.data.from) dd.data.from = r.from; if (r.to > dd.data.to) dd.data.to = r.to; dd.data.P = Math.max(dd.data.P, r.P); });
    say(n + '일을 파일대로 바꿨어요');
  };
  function ttBook(X_, wb, t, suffix) {
    const P = t.P || PER(), dates = weekdays(t.from, t.to);
    const a1 = [['날짜', '요일'].concat(Array.from({ length: P }, (_, i) => (i + 1) + '교시'))]
      .concat(dates.map(dt => [dt, WDK[PD(dt).getDay()]].concat(Array.from({ length: P }, (_, p) => cellV(t, dt, p)))));
    const ws1 = X_.utils.aoa_to_sheet(a1); ws1['!cols'] = [{ wch: 11 }, { wch: 4 }].concat(Array.from({ length: P }, () => ({ wch: 9 })));
    const tg = tgtData(), all = countHours(t), subs = uniq(Object.keys(tg).concat(Object.keys(all)));
    const a2 = [['과목', '목표', '지금', '차이']].concat(subs.map(s => [s, tg[s] != null ? Number(tg[s]) : '', all[s] || 0, tg[s] != null ? (all[s] || 0) - Number(tg[s]) : '']));
    const L = diffs(t), a3 = [['날짜', '요일', '교시', '앱', '나이스']].concat(L.map(x => [x.date, WDK[PD(x.date).getDay()], x.p + 1, x.a, x.n]));
    const sx = suffix || '';
    X_.utils.book_append_sheet(wb, ws1, ('시간표' + sx).slice(0, 31));
    X_.utils.book_append_sheet(wb, X_.utils.aoa_to_sheet(a2), ('시수' + sx).slice(0, 31));
    if (!sx || L.length) X_.utils.book_append_sheet(wb, X_.utils.aoa_to_sheet(a3), ('나이스와 다른 칸' + sx).slice(0, 31));
  }
  X.ttDown = async () => {
    const d = ttCur(); if (!d) return; const X_ = await needXLSX(), wb = X_.utils.book_new();
    ttBook(X_, wb, d.data, ''); saveBook(X_, wb, `${S.cls}반_시간표_${TODAY().replace(/-/g, '')}.xlsx`);
  };
  X.ttAll = async () => {
    closeSheet(); say('모든 반 시간표를 모으는 중…'); await loadKind('hx-tt-');
    const X_ = await needXLSX(), wb = X_.utils.book_new(); let n = 0;
    CLS().forEach(c => { const d = S.docs[ttId(c)]; if (!d || !d.data || !d.data.days) return; ttBook(X_, wb, d.data, ' ' + c + '반'); n++; });
    if (!n) { say('시간표가 있는 반이 없어요'); return; }
    saveBook(X_, wb, `시간표_모든반_${TODAY().replace(/-/g, '')}.xlsx`);
  };

  /* =========================================================
     자료함
     ========================================================= */
  const fileIcon = n => { const m = String(n).match(/\.(\w+)$/); return E(((m && m[1]) || 'FILE').toUpperCase().slice(0, 4)); };
  function filesData() { const d = need(FID); return d ? (d.data && d.data.files ? d.data : { folders: ['기본'], files: [] }) : null; }
  function vFiles() {
    const head = `<div class="hx-h1"><h2>자료함</h2><p>학년 선생님들이 함께 쓰는 자료 보관함이에요. 파일 하나에 10MB까지 올릴 수 있어요.</p></div>`;
    const fd = filesData(); if (!fd) return head + LOADING;
    const files = fd.files || [];
    const folders = uniq(['기본'].concat(fd.folders || [], files.map(f => f.folder || '기본')));
    return head + `<div class="hx-card hx-tool"><div class="hx-row" style="margin-top:0"><button class="btn pri" data-x="fUp">${I('up')}파일 올리기</button><button class="btn" data-x="fFolder">${I('folder')}새 폴더</button>${S.ff && S.ff !== '기본' ? `<button class="btn s" data-x="fFolderEd">폴더 이름 바꾸기·지우기</button>` : ''}</div>
      <div class="chips hx-scroll"><button class="chip ${!S.ff ? 'on' : ''}" data-x="ff" data-v="">전체 ${files.length}</button>${folders.map(f => `<button class="chip ${S.ff === f ? 'on' : ''}" data-x="ff" data-v="${E(f)}">${E(f)} ${files.filter(x => (x.folder || '기본') === f).length}</button>`).join('')}</div>
      <input class="in hx-search" id="hxfq" data-xi="fq" placeholder="파일 이름으로 찾기" value="${E(S.fq)}" autocomplete="off"></div>
      <div id="hxfl">${filesList(fd)}</div>`;
  }
  function filesList(fd) {
    fd = fd || filesData(); if (!fd) return '';
    const tm = terms(S.fq), all = fd.files || [];
    const L = all.filter(f => (!S.ff || (f.folder || '기본') === S.ff) && (!tm.length || match(f.name + ' ' + (f.folder || '') + ' ' + (f.by || ''), tm)))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (!L.length) return `<div class="hx-empty2">${all.length ? '맞는 파일이 없어요' : '아직 올린 파일이 없어요. [파일 올리기]를 눌러 보세요.'}</div>`;
    return `<div class="hx-fl">${L.map(f => `<div class="hx-fi"><span class="hx-ficon">${fileIcon(f.name)}</span><button class="hx-rb" data-x="fMenu" data-id="${E(f.id)}"><b>${hl(f.name, tm)}</b><small>${E(f.folder || '기본')} · ${kb(f.size)} · ${E(f.by || '')} · ${E(String(f.at || '').slice(0, 10))}</small></button><button class="btn s" data-x="fGet" data-id="${E(f.id)}">${I('down')}받기</button></div>`).join('')}</div>`;
  }
  XI.fq = t => { S.fq = t.value; part('hxfl', () => filesList()); };
  X.ff = t => { S.ff = t.dataset.v; paint(); };
  const fileById = id => ((filesData() || {}).files || []).find(f => f.id === id);
  async function filesOp(fn) {
    let base = null; try { base = await loadData(FID); } catch (e) { }
    if (!base || !Array.isArray(base.files)) base = { folders: ['기본'], files: [] };
    fn(base); base.at = nowTxt(); base.by = myName();
    const json = JSON.stringify(base); S.saving++; paintSave();
    try {
      const it = await saveData(FID, json);
      S.cache[FID] = { ver: it.ver, json }; S.docs[FID] = { id: FID, data: base, base: it.ver, dirty: false, undo: [] }; S.everSaved = true;
    } catch (e) { say('자료함을 저장하지 못했어요: ' + e.message, 4500); throw e; }
    finally { S.saving = Math.max(0, S.saving - 1); paintSave(); paint(); }
  }
  X.fUp = async () => {
    const fs = await pick('', true); if (!fs.length) return;
    const big = fs.filter(f => f.size > 10 * 1048576), list = fs.filter(f => f.size <= 10 * 1048576);
    if (big.length) say(big.map(f => f.name).join(', ') + ': 10MB가 넘어서 못 올려요', 5000);
    const folder = S.ff || '기본', ok = [];
    for (let i = 0; i < list.length; i++) {
      sheet(`<h3>올리는 중 ${i + 1}/${list.length}</h3><p class="hx-p">${E(list[i].name)}</p><div class="hx-bar"><i style="width:${Math.round(i / list.length * 100)}%"></i></div>`);
      try {
        const r = await call('uploadFile', list[i].name, list[i].type || 'application/octet-stream', await readB64(list[i]), myName());
        ok.push({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), fid: r.fid, name: r.name || list[i].name, size: r.size || list[i].size, mime: r.mime || list[i].type, by: myName(), at: nowTxt(), folder });
      } catch (e) { say(list[i].name + ' 올리기 실패: ' + e.message, 4500); }
    }
    closeSheet();
    if (ok.length) { await filesOp(fd => { fd.files = fd.files.concat(ok); }); say(ok.length + '개 파일을 올렸어요'); }
  };
  X.fGet = async t => {
    const f = fileById(t.dataset.id); if (!f) return; say('받는 중…', 1500);
    const r = await call('downloadFile', f.fid);
    saveBlob(r.name || f.name, new Blob([b64Bytes(r.b64)], { type: r.mime || f.mime || 'application/octet-stream' }));
  };
  X.fMenu = t => {
    const f = fileById(t.dataset.id); if (!f) return; const fd = filesData();
    const folders = uniq(['기본'].concat(fd.folders || [], fd.files.map(x => x.folder || '기본')));
    sheet(`<h3>${E(f.name)}</h3><p class="hx-tip">${E(f.folder || '기본')} · ${kb(f.size)} · ${E(f.by || '')} · ${E(f.at || '')}</p>
      <div class="hx-row"><button class="btn pri" data-x="fGet" data-id="${E(f.id)}">${I('down')}받기</button></div>
      <div class="hx-lab">이름 바꾸기</div><div class="hx-row"><input class="in hx-grow" id="hxfn" value="${E(f.name)}"><button class="btn" data-x="fRen" data-id="${E(f.id)}">바꾸기</button></div>
      <div class="hx-lab">다른 폴더로 옮기기</div><div class="chips">${folders.map(x => `<button class="chip ${(f.folder || '기본') === x ? 'on' : ''}" data-x="fMv" data-id="${E(f.id)}" data-v="${E(x)}">${E(x)}</button>`).join('')}</div>
      <div class="hx-row hx-end"><button class="btn bad" data-x="fDel" data-id="${E(f.id)}">${I('trash')}지우기</button></div>`);
  };
  X.fRen = async t => { const id = t.dataset.id, n = norm(val('hxfn')); if (!n) return; closeSheet(); await filesOp(fd => { const f = fd.files.find(x => x.id === id); if (f) f.name = n; }); say('이름을 바꿨어요'); };
  X.fMv = async t => { const id = t.dataset.id, v = t.dataset.v; closeSheet(); await filesOp(fd => { const f = fd.files.find(x => x.id === id); if (f) f.folder = v; }); say(v + ' 폴더로 옮겼어요'); };
  X.fDel = async t => {
    const id = t.dataset.id, f = fileById(id); if (!f) return;
    if (!await ask('이 파일을 지울까요?', `<b>${E(f.name)}</b>이(가) 자료함에서 빠지고 드라이브 휴지통으로 가요.`, '지우기', true)) return;
    try { await call('deleteFile', f.fid); } catch (e) { }
    await filesOp(fd => { fd.files = fd.files.filter(x => x.id !== id); }); say('지웠어요');
  };
  X.fFolder = () => sheet(`<h3>새 폴더</h3><div class="hx-row"><input class="in hx-grow" id="hxnf2" placeholder="예: 체험학습, 학년 협의" data-xe="fFolderGo"><button class="btn pri" data-x="fFolderGo">만들기</button></div>`);
  X.fFolderGo = async () => { const n = norm(val('hxnf2')); if (!n) return; closeSheet(); await filesOp(fd => { fd.folders = uniq((fd.folders || ['기본']).concat(n)); }); S.ff = n; paint(); say(n + ' 폴더를 만들었어요'); };
  X.fFolderEd = () => {
    const fd = filesData(), n = fd.files.filter(f => (f.folder || '기본') === S.ff).length;
    sheet(`<h3>${E(S.ff)} 폴더</h3><div class="hx-row"><input class="in hx-grow" id="hxfr" value="${E(S.ff)}"><button class="btn" data-x="fFolderRen">이름 바꾸기</button></div>
      <div class="hx-row hx-end"><button class="btn bad" data-x="fFolderDel" ${n ? 'disabled' : ''}>폴더 지우기</button></div>${n ? `<p class="hx-tip">파일이 ${n}개 있어서 지울 수 없어요. 파일을 먼저 옮기거나 지워 주세요.</p>` : ''}`);
  };
  X.fFolderRen = async () => { const old = S.ff, n = norm(val('hxfr')); if (!n || n === old) return; closeSheet(); await filesOp(fd => { fd.folders = uniq((fd.folders || []).map(x => x === old ? n : x).concat(n)); fd.files.forEach(f => { if ((f.folder || '기본') === old) f.folder = n; }); }); S.ff = n; paint(); };
  X.fFolderDel = async () => { const old = S.ff; closeSheet(); await filesOp(fd => { fd.folders = (fd.folders || []).filter(x => x !== old); }); S.ff = ''; paint(); };

  /* =========================================================
     찾기
     ========================================================= */
  function vFind() {
    loadAllForFind();
    const rec = lsGet('hx:rec') || [];
    return `<div class="hx-h1"><h2>찾기</h2><p>진도표·시간표·자료함·일정·협의록을 한 번에 찾아요. 찾은 것을 누르면 바로 고칠 수 있어요.</p></div>
      <div class="hx-card hx-tool"><input class="in hx-search big" id="hxq" data-xi="q" data-xe="qSave" placeholder="예: 3반 체육, 4단원, 현장체험, 3/2" value="${E(S.q)}" autocomplete="off" enterkeyhint="search">
      <div class="chips hx-scroll">${[['all', '전체'], ['plan', '진도표'], ['tt', '시간표'], ['files', '자료함'], ['hub', '일정·협의록']].map(s => `<button class="chip ${S.scope === s[0] ? 'on' : ''}" data-x="scope" data-v="${s[0]}">${s[1]}</button>`).join('')}</div>
      ${rec.length ? `<div class="hx-rec"><span class="mut sm">최근</span>${rec.map(q => `<button class="chip" data-x="recQ" data-v="${E(q)}">${E(q)}</button>`).join('')}</div>` : ''}</div>
      <div id="hxres">${findRes()}</div>`;
  }
  let findLoading = false;
  async function loadAllForFind() {
    if (findLoading) return; findLoading = true; let n = 0;
    try {
      for (const id of Object.keys(S.items)) {
        const d = S.docs[id], it = S.items[id];
        if (d && (d.dirty || String(d.base) === String(it.ver))) continue;
        try { const data = await loadData(id); if (S.docs[id] && S.docs[id].dirty) continue; S.docs[id] = { id, data, base: it.ver, dirty: false, undo: (d && d.undo) || [] }; n++; } catch (e) { }
      }
    } finally { findLoading = false; }
    if (n && S.open && S.tab === 'find') part('hxres', findRes);
  }
  function findRes() {
    const tm = terms(S.q);
    if (!tm.length) return '<div class="hx-empty2">찾을 말을 써 주세요. 띄어 쓰면 그 말이 모두 들어간 것만 찾아요.</div>';
    const sc = S.scope; let out = '';
    const sec = (title, items, extra) => items.length ? `<div class="hx-card"><h3>${title} <span class="mut">${extra || items.length}</span></h3>${items.join('')}</div>` : '';
    if (sc === 'all' || sc === 'plan') {
      const L = []; let n = 0;
      CLS().forEach(c => {
        const d = S.docs[planId(c)]; if (!d || !d.data || !d.data.rows) return; const p = d.data, G = groups(p), lab = {};
        G.forEach(g => { lab[g.k] = g.label; });
        p.rows.forEach((r, i) => {
          const gl = G.length > 1 ? lab[gkey(p, r)] : '';
          if (!match(c + '반 ' + gl + ' ' + r.c.join(' '), tm)) return; n++; if (L.length >= 80) return;
          const v = rowView(p, r), sm = [gl, v.meta].filter(Boolean).join(' · ');
          L.push(`<button class="hx-res" data-x="goPlan" data-c="${E(c)}" data-i="${i}"><small>${E(c)}반${sm ? ' · ' + hl(sm, tm) : ''}</small><span>${hl(v.main || '(빈 칸)', tm)}${v.sub ? ` <i class="hx-sub">${hl(v.sub, tm)}</i>` : ''}</span></button>`);
        });
      });
      out += sec('진도표', L.length ? [`<div class="hx-fl">${L.join('')}</div>`] : [], n > L.length ? `${L.length}개만 보여요 (모두 ${n}개)` : n);
    }
    if (sc === 'all' || sc === 'tt') {
      const L = []; let n = 0;
      CLS().forEach(c => {
        const d = S.docs[ttId(c)]; if (!d || !d.data || !d.data.days) return; const t = d.data;
        Object.keys(t.days).sort().forEach(dt => {
          if (dt < t.from || dt > t.to) return;
          (t.days[dt] || []).slice(0, t.P).forEach((s, p) => {
            s = norm(s); if (!s) return;
            const dd = PD(dt), txt = `${c}반 ${dt} ${MD(dt)} ${dd.getMonth() + 1}월 ${dd.getDate()}일 ${WDK[dd.getDay()]}요일 ${p + 1}교시 ${s}`;
            if (!match(txt, tm)) return; n++; if (L.length >= 60) return;
            L.push(`<button class="hx-res sm" data-x="goTT" data-c="${E(c)}" data-d="${dt}" data-p="${p}"><small>${E(c)}반 · ${MD(dt)} ${p + 1}교시</small><span>${hl(s, tm)}</span></button>`);
          });
        });
      });
      out += sec('시간표', L.length ? [`<div class="hx-fl wrap">${L.join('')}</div>`] : [], n > L.length ? `${L.length}개만 보여요 (모두 ${n}칸)` : n + '칸');
    }
    if (sc === 'all' || sc === 'files') {
      const fd = S.docs[FID] && S.docs[FID].data; const L = [];
      ((fd && fd.files) || []).forEach(f => { if (match(f.name + ' ' + (f.folder || '') + ' ' + (f.by || ''), tm) && L.length < 50) L.push(`<div class="hx-fi"><span class="hx-ficon">${fileIcon(f.name)}</span><button class="hx-rb" data-x="goFile" data-id="${E(f.id)}"><b>${hl(f.name, tm)}</b><small>자료함 · ${E(f.folder || '기본')} · ${E(f.by || '')}</small></button><button class="btn s" data-x="fGet" data-id="${E(f.id)}">${I('down')}받기</button></div>`); });
      out += sec('자료함', L.length ? [`<div class="hx-fl">${L.join('')}</div>`] : [], L.length);
    }
    if (sc === 'all' || sc === 'hub') {
      const Dd = gD() || {}, L = [];
      (Dd.events || []).forEach(e => { if (L.length < 40 && match([e.title, e.date, MD(e.date), e.kind, e.place, e.note, e.time, e.by].join(' '), tm)) L.push(`<button class="hx-res" data-x="goEv" data-id="${E(e.id)}"><small>일정 · ${MD(e.date)}${e.kind ? ' · ' + E(e.kind) : ''}</small><span>${hl(e.title, tm)}</span></button>`); });
      (Dd.minutes || []).forEach(m => { const txt = Object.keys(m).map(k => typeof m[k] === 'string' ? m[k] : '').join(' '); if (L.length < 60 && match(txt, tm)) L.push(`<button class="hx-res" data-x="goMeet" data-id="${E(m.id)}"><small>협의록${m.date ? ' · ' + MD(m.date) : ''}</small><span>${hl(m.title || '협의록', tm)}</span></button>`); });
      out += sec('일정·협의록', L.length ? [`<div class="hx-fl">${L.join('')}</div>`] : [], L.length);
    }
    return out || `<div class="hx-empty2">찾은 것이 없어요.${findLoading ? ' 다른 반 자료를 불러오는 중이에요.' : ' 다른 말로 찾아보세요.'}</div>`;
  }
  let qT = null;
  XI.q = t => { S.q = t.value; clearTimeout(qT); qT = setTimeout(() => part('hxres', findRes), 120); };
  function saveRec() { const q = norm(S.q); if (!q) return; const r = (lsGet('hx:rec') || []).filter(x => x !== q); r.unshift(q); lsSet('hx:rec', r.slice(0, 6)); }
  X.qSave = () => { saveRec(); const i = doc0.getElementById('hxq'); if (i) i.blur(); };
  X.recQ = t => { S.q = t.dataset.v; paint(); };
  X.scope = t => { S.scope = t.dataset.v; [...doc0.querySelectorAll('#hx [data-x="scope"]')].forEach(b => b.classList.toggle('on', b === t)); part('hxres', findRes); };
  X.goPlan = t => { saveRec(); S.tab = 'plan'; S.cls = t.dataset.c; S.planQ = ''; const i = +t.dataset.i, d = S.docs[planId(S.cls)]; S.planF = d && d.data && d.data.rows[i] ? gkey(d.data, d.data.rows[i]) : ''; S.hit = i; paint(); scrollHit(); setTimeout(() => rowSheet(i), 60); };
  X.goTT = t => { saveRec(); S.tab = 'tt'; S.cls = t.dataset.c; S.ttView = 'week'; S.week = monOf(t.dataset.d); const dt = t.dataset.d, p = +t.dataset.p; S.hit = { date: dt, p }; paint(); scrollHit(); setTimeout(() => cellSheet(dt, p), 60); };
  X.goFile = t => { saveRec(); const f = fileById(t.dataset.id); S.tab = 'files'; S.ff = ''; S.fq = f ? f.name : ''; paint(); if (f) X.fMenu(t); };
  X.goEv = t => {
    saveRec(); const Dd = gD() || {}, e = (Dd.events || []).find(x => String(x.id) === t.dataset.id); closeX();
    if (!e) return;
    T(() => { TAB = 'cal'; }, 0); T(() => { const d = PD(e.date); if (SUB && SUB.cal) { SUB.cal.y = d.getFullYear(); SUB.cal.m = d.getMonth(); } }, 0);
    T(() => render(), 0); setTimeout(() => { if (typeof window.evForm === 'function') T(() => window.evForm(e), 0); }, 80);
  };
  X.goMeet = () => { saveRec(); closeX(); T(() => { TAB = 'meet'; }, 0); T(() => render(), 0); };

  /* =========================================================
     허브 화면에 입구 달기 · 학년부장 → 관리자
     ========================================================= */
  function fixWords(el) {
    if (!el) return;
    const w = doc0.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; const list = [];
    while ((n = w.nextNode())) if (/학년\s*부장/.test(n.nodeValue)) list.push(n);
    list.forEach(x => { x.nodeValue = x.nodeValue.replace(/학년\s*부장\s*님께/g, '관리자에게').replace(/학년\s*부장\s*님/g, '관리자').replace(/학년\s*부장/g, '관리자'); });
    el.querySelectorAll('[placeholder],[title],[aria-label]').forEach(x => ['placeholder', 'title', 'aria-label'].forEach(a => {
      const v = x.getAttribute(a); if (v && /학년\s*부장/.test(v)) x.setAttribute(a, v.replace(/학년\s*부장\s*님께/g, '관리자에게').replace(/학년\s*부장(\s*님)?/g, '관리자'));
    }));
  }
  const STRIP = () => `<div class="hx-strip-h"><b>업무 도구</b><span>진도표·시간표를 폰에서 바로 고치고 엑셀로 받아요</span></div><div class="hx-strip-b">${[['plan', '진도표', 'note'], ['tt', '시간표 맞추기', 'tt'], ['files', '자료함', 'folder'], ['find', '찾기', 'search']].map(t => `<button type="button" data-xo="${t[0]}">${I(t[2])}<span>${t[1]}</span></button>`).join('')}</div>`;
  function decorate() {
    const root = doc0.getElementById('root'); if (!root) return;
    fixWords(root); fixWords(doc0.getElementById('mdl'));
    const top = root.querySelector('header.top');
    if (top && !top.querySelector('.hx-in')) {
      const ref = top.querySelector('[data-act="hist"]');
      const box = doc0.createElement('span'); box.className = 'hx-in';
      box.innerHTML = `<button type="button" class="ib" data-xo="find" title="찾기 · 업무 도구" aria-label="찾기">${I('search') || '🔍'}</button>`;
      top.insertBefore(box, ref || null);
    }
    const view = doc0.getElementById('view');
    if (view && T(() => TAB, '') === 'home' && !view.querySelector('.hx-strip')) {
      const s = doc0.createElement('div'); s.className = 'hx-strip'; s.innerHTML = STRIP(); view.insertBefore(s, view.firstChild);
    }
  }
  let decoQ = false;
  function queueDeco() { if (decoQ) return; decoQ = true; requestAnimationFrame(() => { decoQ = false; try { decorate(); } catch (e) { } }); }
  doc0.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-xo]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); openX(b.dataset.xo);
  }, true);

  /* ---------- 모양 ---------- */
  const CSS = `
.hx-in{display:inline-flex;align-items:center}
.hx-strip{margin:0 0 14px;padding:14px;border:1px solid var(--line);border-radius:var(--r,16px);background:var(--panel);word-break:keep-all}
.hx-strip-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:10px}
.hx-strip-h b{font-size:16px}.hx-strip-h span{color:var(--mute);font-size:13px}
.hx-strip-b{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.hx-strip-b button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 4px;border-radius:14px;border:1px solid var(--line);background:var(--panel2,var(--field));color:var(--ink);font:inherit;font-size:13px;font-weight:700;cursor:pointer;word-break:keep-all;text-align:center}
.hx-strip-b button svg{width:22px;height:22px;color:var(--acc)}
.hx-strip-b button:hover,.hx-strip-b button:focus-visible{border-color:var(--acc);outline:none}
html.hx-on,html.hx-on body{overflow:hidden}
#hx{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
#hx[hidden]{display:none}
#hx .hx-top{display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));background:var(--panel);border-bottom:1px solid var(--line)}
#hx .hx-ttl{font-size:17px;white-space:nowrap}
#hx .hx-sp{flex:1}
#hx .hx-save{font-size:12px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hx .hx-save.bad{color:var(--bad)}
#hx .hx-tabs{display:flex;gap:6px;padding:8px 12px;overflow-x:auto;background:var(--panel);border-bottom:1px solid var(--line);scrollbar-width:none}
#hx .hx-tabs::-webkit-scrollbar{display:none}
#hx .hx-tab{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-weight:700;font-size:14px;white-space:nowrap;cursor:pointer;flex:none}
#hx .hx-tab svg{width:18px;height:18px}
#hx .hx-tab.on{background:var(--acc);color:var(--on,#fff);border-color:var(--acc)}
#hxb{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 12px calc(40px + env(safe-area-inset-bottom))}
#hx .hx-wrap{max-width:1000px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
#hx .hx-h1 h2{margin:0;font-size:20px}#hx .hx-h1 p{margin:4px 0 0;color:var(--mute);font-size:14px;line-height:1.5}
#hx .hx-card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r,16px);padding:14px}
#hx .hx-card h3{margin:0 0 10px;font-size:15px}
#hx .hx-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
#hx .hx-col{display:flex;flex-direction:column;gap:8px;margin:8px 0}
#hx .hx-col .btn{justify-content:flex-start;width:100%}
#hx .hx-end{justify-content:flex-end}
#hx .hx-grow{flex:1;min-width:140px}
#hx .hx-meta{font-size:12px;color:var(--mute);margin:4px 0}
#hx .hx-tip{font-size:12.5px;color:var(--mute);margin:8px 0 0;line-height:1.55}
#hx .hx-p{margin:6px 0;line-height:1.6}
#hx .hx-warn{margin:8px 0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--warn) 15%,transparent);font-size:13px;line-height:1.5}
#hx .hx-lab{margin:14px 0 6px;font-weight:700;font-size:13px}
#hx .hx-cls,#hx .hx-scroll{display:flex;gap:6px;overflow-x:auto;padding:2px 0 4px;scrollbar-width:thin}
#hx .hx-cls .chip,#hx .hx-scroll .chip{flex:none}
#hx .hx-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ok,var(--acc));margin-left:5px;vertical-align:middle}
#hx .hx-search{width:100%;margin-top:8px;box-sizing:border-box}
#hx .hx-search.big{font-size:17px;padding:13px 14px}
#hx .hx-empty2{padding:26px 12px;text-align:center;color:var(--mute);line-height:1.6}
#hx .hx-list{display:flex;flex-direction:column;gap:6px}
#hx .hx-r{display:flex;align-items:stretch;background:var(--panel);border:1px solid var(--line);border-radius:12px;position:relative}
#hx .hx-list.dragging .hx-r{transition:transform .15s}
#hx .hx-r.drag{transition:none!important;z-index:5;box-shadow:0 10px 30px rgba(0,0,0,.35);border-color:var(--acc)}
#hx .hx-r.hit{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)}
#hx .hx-h{flex:none;display:flex;align-items:center;justify-content:center;width:44px;color:var(--mute);font-size:17px;letter-spacing:-4px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;border-right:1px solid var(--line)}
#hx .hx-r.drag .hx-h{cursor:grabbing;color:var(--acc)}
#hx .hx-rb{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;text-align:left;padding:10px 12px;background:transparent;border:0;color:var(--ink);font:inherit;cursor:pointer;word-break:keep-all;overflow-wrap:anywhere}
#hx .hx-rb small{color:var(--mute);font-size:12px}
#hx .hx-rb span{font-size:14px;line-height:1.45}
#hx .hx-rb em{color:var(--mute);font-style:normal}
#hx .hx-sub{font-style:normal;color:var(--mute);font-size:12.5px}
#hx .hx-h.off{visibility:hidden}
#hx .hx-n{opacity:.7;font-size:11px;margin-left:2px}
#hx .tag.bad{color:var(--bad)}
#hx .hx-wk{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px}
#hx .hx-date{width:auto;max-width:170px}
#hx .hx-grid{display:grid;grid-template-columns:30px repeat(5,minmax(0,1fr));gap:4px}
#hx .hx-gh{text-align:center;font-weight:800;font-size:13px;padding:2px 0 4px;display:flex;flex-direction:column;align-items:center;gap:1px}
#hx .hx-gh small{font-weight:500;color:var(--mute);font-size:11px}
#hx .hx-gh em{font-style:normal;color:var(--bad);font-size:10.5px;line-height:1.2}
#hx .hx-gh.today{color:var(--acc)}
#hx .hx-gp{display:flex;align-items:center;justify-content:center;color:var(--mute);font-size:12px;font-weight:800}
#hx .hx-c{min-height:50px;padding:4px 2px;border-radius:10px;border:1px solid var(--line);background:var(--field,var(--panel2));color:var(--ink);font:inherit;font-size:14px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;word-break:keep-all;overflow-wrap:anywhere;line-height:1.2;text-align:center}
#hx .hx-c small{font-size:10.5px;font-weight:600;color:var(--warn)}
#hx .hx-c.diff{border-color:var(--warn);background:color-mix(in srgb,var(--warn) 13%,var(--field,var(--panel2)))}
#hx .hx-c.sel{outline:3px solid var(--acc);outline-offset:-2px}
#hx .hx-c.hit{box-shadow:0 0 0 3px var(--acc)}
#hx .hx-c.out{opacity:.3;cursor:default}
#hx .hx-c.hol{background:color-mix(in srgb,var(--bad) 9%,var(--field,var(--panel2)))}
#hx .hx-swapbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;margin-bottom:10px;border-radius:12px;background:color-mix(in srgb,var(--acc) 18%,transparent)}
#hx .hx-legend{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mute);margin-top:10px}
#hx .hx-lg{width:14px;height:14px;border-radius:4px;border:1px solid var(--warn);background:color-mix(in srgb,var(--warn) 13%,transparent)}
#hx .hx-mini{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
#hx .hx-tw{overflow-x:auto}
#hx .hx-t{width:100%;border-collapse:collapse;font-size:14px}
#hx .hx-t th,#hx .hx-t td{padding:9px 8px;border-bottom:1px solid var(--line);text-align:center;white-space:nowrap}
#hx .hx-t th:first-child,#hx .hx-t td:first-child{text-align:left}
#hx .hx-t tr[data-x]{cursor:pointer}
#hx .hx-t tr[data-x]:hover td{background:color-mix(in srgb,var(--acc) 8%,transparent)}
#hx .hx-t .ok{color:var(--ok);font-weight:800}#hx .hx-t .over{color:var(--warn);font-weight:800}#hx .hx-t .under{color:var(--bad);font-weight:800}
#hx .hx-t .sum td{font-weight:800}
#hx .linkb{background:none;border:0;color:var(--acc);font:inherit;font-weight:800;cursor:pointer;padding:0}
#hx .hx-badge{display:inline-block;min-width:18px;padding:0 5px;border-radius:9px;background:var(--warn);color:#111;font-size:11px;line-height:18px;text-align:center;margin-left:2px}
#hx .hx-dl,#hx .hx-fl{display:flex;flex-direction:column;gap:6px}
#hx .hx-fl.wrap{flex-direction:row;flex-wrap:wrap}
#hx .hx-di,#hx .hx-fi{display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:12px;padding-right:8px;background:var(--field,var(--panel2))}
#hx .hx-ficon{flex:none;width:46px;text-align:center;font-size:11px;font-weight:900;color:var(--acc);letter-spacing:.3px}
#hx .hx-res{display:flex;flex-direction:column;gap:2px;text-align:left;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--field,var(--panel2));color:var(--ink);font:inherit;cursor:pointer;word-break:keep-all;overflow-wrap:anywhere}
#hx .hx-res small{color:var(--mute);font-size:12px}
#hx .hx-res span{font-size:14px;line-height:1.45}
#hx .hx-res.sm{padding:8px 10px}
#hx mark{background:color-mix(in srgb,var(--acc) 35%,transparent);color:inherit;border-radius:3px;padding:0 1px}
#hx .hx-rec{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}
#hxs{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-end;justify-content:center}
#hxs[hidden]{display:none}
#hx .hx-sh-bg{position:absolute;inset:0;background:rgba(0,0,0,.55)}
#hx .hx-sh-in{position:relative;width:100%;max-width:560px;max-height:88vh;max-height:88dvh;overflow:auto;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.35);box-sizing:border-box}
#hx .hx-sh-in.wide{max-width:920px}
#hx .hx-sh-in h3{margin:0 44px 8px 0;font-size:17px;line-height:1.4}
#hx .hx-sh-x{position:absolute;right:10px;top:10px}
@media(min-width:700px){#hxs{align-items:center}#hx .hx-sh-in{border-radius:20px}}
#hx .hx-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(max-width:520px){#hx .hx-fields{grid-template-columns:1fr}}
#hx .hx-f{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--mute);font-weight:700}
#hx .hx-f .in{color:var(--ink);font-weight:400;width:100%;box-sizing:border-box}
#hx .hx-f2{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--mute);flex:1;min-width:140px;font-weight:700}
#hx .hx-colset{display:flex;flex-wrap:wrap;gap:6px}
#hx .hx-prev{overflow:auto;max-height:220px;margin-top:12px;border:1px solid var(--line);border-radius:10px}
#hx .hx-prev table{border-collapse:collapse;font-size:12px}
#hx .hx-prev th,#hx .hx-prev td{padding:5px 8px;border-bottom:1px solid var(--line);white-space:nowrap;text-align:left}
#hx .hx-prev th{background:var(--field,var(--panel2));position:sticky;top:0}
#hx .hx-bar{height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:12px}
#hx .hx-bar i{display:block;height:100%;background:var(--acc);transition:width .3s}
#hx .hx-err{border-color:var(--bad)}
#hx .btn[disabled]{opacity:.45;pointer-events:none}
#hxt{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translate(-50%,20px);z-index:90;max-width:min(92vw,520px);padding:12px 16px;border-radius:14px;background:var(--ink);color:var(--bg);font-size:14px;line-height:1.45;opacity:0;pointer-events:none;transition:.2s;word-break:keep-all;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.3)}
#hxt.on{opacity:1;transform:translate(-50%,0)}
@media(min-width:900px){#hx .hx-c{min-height:56px;font-size:15px}}
`;

  /* ---------- 시작 ---------- */
  function start() {
    if (!doc0.getElementById('hx-css')) { const st = doc0.createElement('style'); st.id = 'hx-css'; st.textContent = CSS; doc0.head.appendChild(st); }
    const saved = lsGet('hx:items'); if (saved && typeof saved === 'object') Object.keys(saved).forEach(k => { if (!S.items[k]) S.items[k] = saved[k]; });
    hookHub(); strip(); queueDeco();
    new MutationObserver(muts => { if (muts.some(m => !(m.target && m.target.closest && m.target.closest('#hx')))) queueDeco(); }).observe(doc0.body, { childList: true, subtree: true });
    setInterval(() => { strip(); if (S.open && (!tok() || doc0.getElementById('gpw'))) closeX(); }, 1500);
    doc0.addEventListener('visibilitychange', () => { if (doc0.visibilityState === 'hidden') flushAll(); });
    window.addEventListener('pagehide', flushAll);
  }
  start();

  /* 시험용 (화면에는 쓰이지 않아요) */
  window.__hubxT = { S, X, XI, XC, groups, gkey, rowView, cntMode, renumber, moveSet, readPlanFile, slotLike, anyFix, openX, closeX, paint, flush, edit, need, moveIn, shiftIn, shiftOut, writeInto, buildPlan, upParse, diffs, countHours, ttBook, findRes, planVis, grab, anyDate, monthChunks, weekdays, neisFetch, fixWords, decorate };
})();
