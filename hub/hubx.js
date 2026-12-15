/* 학년 업무 허브 — 더하기 화면: 자료함
   허브 화면(구글 웹앱) 안에 붙어서 돌아요. 앱스 스크립트를 다시 배포하지 않아도 돼요.
   저장: 허브의 '수합' 자료에 숨김 항목(hx-…)으로 넣고, 큰 자료는 허브 드라이브 폴더에 JSON 파일로 둬요.
   그래서 허브의 [되돌리기] 기록에도 남아요. */
(function () {
  'use strict';
  if (window.__hubx) return;
  window.__hubx = '2026-12-16c';

  const doc0 = document;
  const T = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { return d; } };

  /* ---------- 작은 도구 ---------- */
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const I = n => T(() => ic(n), '') || '';
  const P2 = n => String(n).padStart(2, '0');
  const YMD = d => d.getFullYear() + '-' + P2(d.getMonth() + 1) + '-' + P2(d.getDate());
  const PD = s => { const m = String(s || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(NaN); };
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

  /* ---------- 허브와 이어지는 곳 ---------- */
  const gD = () => T(() => D, null);
  const tok = () => T(() => ME.token, '') || '';
  const myName = () => T(() => ME.name, '') || '';
  function call(name, ...args) {
    const f = T(() => api0, null) || T(() => api, null);
    if (!f) return Promise.reject(new Error('허브와 연결되지 않았어요'));
    return Promise.resolve().then(() => f(name, tok(), ...args));
  }

  function pick(accept, multiple) {
    return new Promise(res => {
      const i = doc0.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multiple;
      i.style.display = 'none'; doc0.body.appendChild(i);
      i.onchange = () => { res([...i.files]); i.remove(); }; i.click();
    });
  }
  const readB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('파일을 읽지 못했어요')); r.readAsDataURL(f); });
  function saveBlob(name, blob) {
    const u = URL.createObjectURL(blob); const a = doc0.createElement('a'); a.href = u; a.download = name;
    doc0.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 4000);
  }
  function b64Bytes(b) { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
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
    open: false, tab: 'files', items: {}, cache: {}, docs: {}, loading: {}, saving: 0, saveErr: '', everSaved: false,
    sheet: null, fq: '', ff: '', after: [], wantPaint: false, dragging: false, seen: false, cleanAt: 0
  };
  const INLINE = 24000;
  const FID = 'hx-files', OLD = /^hx-(plan-|tt-|tgt$)/;
  function META(id) { return { kind: 'files', title: '[업무허브] 자료함', name: '자료함' }; }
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
        const w = function (d) { if (d && Array.isArray(d.collects)) { const has = new Set(d.collects.map(c => String(c && c.id))); Object.keys(S.items).forEach(k => { if (OLD.test(k) && !has.has(k)) delete S.items[k]; }); d.collects = grab(d.collects); S.seen = true; } return o.apply(this, arguments); };
        w.__hx = 1; useData = w;
      }
    } catch (e) { }
    try {
      const o = fbApply;
      if (typeof o === 'function' && !o.__hx) {
        const w = function (op) {
          if (op && op.coll === 'collects' && ((op.item && op.item.hx && /^hx-/.test(String(op.item.id))) || (op.del && /^hx-/.test(String(op.id))))) { if (op.item) grab([op.item]); else if (OLD.test(String(op.id))) delete S.items[op.id]; return; }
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
    const it = { id, title: m.title, mode: 'check', perCls: false, closed: true, desc: '업무허브 자료함이 쓰는 자료예요. 지우지 말아 주세요.', hx: m.kind, hxCls: m.cls || '', ver, data: '', file: null, olds: [] };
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

  /* ---------- 큰 틀 ---------- */
  function paintSave() {
    const el = doc0.getElementById('hxsave'); if (!el) return;
    const dirty = Object.values(S.docs).some(d => d.dirty);
    el.textContent = S.saving ? '저장 중…' : (S.saveErr && dirty) ? '저장 못 함 · 다시 해 볼게요' : dirty ? '곧 저장해요' : S.everSaved ? '저장됨 ✓' : '';
    el.className = 'hx-save' + (S.saveErr && dirty ? ' bad' : '');
  }
  const TABX = [['files', '자료함', 'folder']];
  function openX(tab) {
    if (!tok()) { say('먼저 업무허브에 들어와 주세요'); return; }
    strip();
    S.tab = 'files';
    let o = doc0.getElementById('hx');
    if (!o) {
      o = doc0.createElement('div'); o.id = 'hx'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '업무 도구');
      o.innerHTML = `<div class="hx-top"><button class="ib" data-x="close" aria-label="닫기" title="허브로 돌아가기">${I('left') || '←'}</button><b class="hx-ttl">자료함</b><span class="hx-save" id="hxsave"></span><span class="hx-sp"></span></div>
        <div class="hx-tabs" id="hxtabs"></div><div id="hxb"></div><div id="hxs" hidden></div>`;
      doc0.body.appendChild(o); bind(o);
    }
    o.hidden = false; S.open = true; doc0.documentElement.classList.add('hx-on');
    if (!S.pushed) { try { history.pushState({ hx: 1 }, ''); S.pushed = true; } catch (e) { S.pushed = false; } }
    paint(); paintSave();
  }
  function closeX(fromPop) {
    const o = doc0.getElementById('hx'); flushAll();
    closeSheet(); S.open = false;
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
    tabs.hidden = TABX.length < 2;
    tabs.innerHTML = TABX.map(t => `<button class="hx-tab ${S.tab === t[0] ? 'on' : ''}" data-x="tab" data-v="${t[0]}">${I(t[2])}<span>${t[1]}</span></button>`).join('');
    const y = b.scrollTop, keep = S.tab === S.lastTab;
    let html = '';
    try { html = vFiles(); }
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
    o.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); if (S.sheet) closeSheet(); else closeX(); return; }
      if (e.key === 'Enter' && !e.isComposing) { const t = e.target.closest('[data-xe]'); if (t && X[t.dataset.xe]) { e.preventDefault(); const r = X[t.dataset.xe](t, e); if (r && r.catch) r.catch(err => say(err.message, 4500)); } }
    });
    o.addEventListener('focusout', () => setTimeout(() => { if (S.wantPaint && !inputFocused() && !S.dragging) paint(); }, 80));
  }
  X.close = () => closeX();
  X.shClose = () => closeSheet();
  X.askY = () => { const r = S.askRes; S.askRes = null; closeSheet(); if (r) r(true); };
  X.tab = t => { S.tab = t.dataset.v; closeSheet(); paint(); };
  X.undo = t => undoLocal(t.dataset.id);
  X.cfMine = t => { const id = t.dataset.id, d = S.docs[id]; S.conflictOpen = null; closeSheet(); if (d) { d.base = (S.items[id] || {}).ver || 0; flush(id, true); } };
  X.cfTheirs = t => { const id = t.dataset.id, d = S.docs[id]; S.conflictOpen = null; closeSheet(); if (d) clearTimeout(d.t); delete S.docs[id]; lsDel('hxd:' + id); paintSave(); paint(); };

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
  const STRIP = () => `<div class="hx-strip-h"><b>자료함</b><span>학년이 함께 쓰는 파일을 올리고 받아요</span></div><div class="hx-strip-b"><button type="button" data-xo="files">${I('folder')}<span>자료함 열기</span></button></div>`;
  /* 수합 화면 맨 아래에 자료함 입구를 달아요 */
  function colKey() { const L = T(() => TABS, []) || []; const t = L.find(x => Array.isArray(x) && /수합/.test(String(x[1]))); return t ? t[0] : 'collect'; }
  function decorate() {
    const root = doc0.getElementById('root'); if (!root) return;
    fixWords(root); fixWords(doc0.getElementById('mdl'));
    const view = doc0.getElementById('view');
    const tb = T(() => TAB, '');
  if (view && (tb === colKey() || tb === 'col') && !view.querySelector('.hx-strip')) {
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
.hx-strip-b{display:grid;grid-template-columns:1fr;gap:8px}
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
#hx .hx-tabs{display:none!important;display:flex;gap:6px;padding:8px 12px;overflow-x:auto;background:var(--panel);border-bottom:1px solid var(--line);scrollbar-width:none}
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

  /* ---------- 예전 진도표·시간표 자료 지우기 (한 번만) ---------- */
  let cleaning = false;
  async function cleanOld() {
    if (cleaning || !S.seen || !tok() || Date.now() - S.cleanAt < 60000) return;
    const ids = Object.keys(S.items).filter(id => OLD.test(id)); if (!ids.length) return;
    cleaning = true; S.cleanAt = Date.now();
    try {
      const fids = [];
      for (const id of ids) {
        const it = S.items[id] || {};
        if (it.file && it.file.fid) fids.push(it.file.fid);
        (it.olds || []).forEach(f => fids.push(f));
        if (/^hx-plan-/.test(id)) { try { const d = await loadData(id); if (d && d.orig && d.orig.fid) fids.push(d.orig.fid); } catch (e) { } }
      }
      const r = await call('removeMany', 'collects', ids, myName() || '업무허브');
      for (const f of uniq(fids.map(String))) { try { await call('deleteFile', f); } catch (e) { } }
      ids.forEach(id => { delete S.items[id]; delete S.cache[id]; delete S.docs[id]; lsDel('hxf:' + id); lsDel('hxd:' + id); });
      lsDel('hx:rec'); onItems();
      if (r && r.rev != null) T(() => { REV = r.rev; }, 0);
      ids.forEach(id => T(() => fbPush({ coll: 'collects', del: true, id }), 0));
    } catch (e) { } finally { cleaning = false; }
  }

  /* ---------- 시작 ---------- */
  function start() {
    if (!doc0.getElementById('hx-css')) { const st = doc0.createElement('style'); st.id = 'hx-css'; st.textContent = CSS; doc0.head.appendChild(st); }
    const saved = lsGet('hx:items'); if (saved && typeof saved === 'object') Object.keys(saved).forEach(k => { if (!S.items[k]) S.items[k] = saved[k]; });
    hookHub(); strip(); queueDeco();
    new MutationObserver(muts => { if (muts.some(m => !(m.target && m.target.closest && m.target.closest('#hx')))) queueDeco(); }).observe(doc0.body, { childList: true, subtree: true });
    setInterval(() => { strip(); cleanOld(); if (S.open && (!tok() || doc0.getElementById('gpw'))) closeX(); }, 1500);
    doc0.addEventListener('visibilitychange', () => { if (doc0.visibilityState === 'hidden') flushAll(); });
    window.addEventListener('pagehide', flushAll);
  }
  start();

  /* 시험용 (화면에는 쓰이지 않아요) */
  window.__hubxT = { S, X, XI, XC, openX, closeX, paint, flush, edit, need, grab, fixWords, decorate, cleanOld };
})();
