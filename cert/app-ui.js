/* 상장·증서 만들기 — 화면 */
'use strict';

/* ---------- 공통 작은 도구 ---------- */
function toast(msg, act, fn, ms) {
  $$('.toast').forEach(t => t.remove());
  const d = document.createElement('div'); d.className = 'toast';
  d.innerHTML = '<span>' + msg + '</span>' + (act ? '<button class="btn sm">' + act + '</button>' : '');
  document.body.appendChild(d);
  if (act) d.querySelector('button').onclick = () => { d.remove(); fn && fn(); };
  setTimeout(() => d.remove(), ms || (act ? 9000 : 3200));
}
function busy(msg) { let b = $('.busy'); if (!msg) { b && b.remove(); return; } if (!b) { b = document.createElement('div'); b.className = 'busy'; document.body.appendChild(b); } b.innerHTML = '<div>⏳ ' + msg + '</div>'; }
function modal(html, onBind) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = '<div class="card">' + html + '</div>';
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); });
  document.body.appendChild(m); onBind && onBind(m); return m;
}
function pickFile(accept, multiple) {
  return new Promise(ok => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (multiple) i.multiple = true;
    i.onchange = () => ok(multiple ? Array.from(i.files) : i.files[0]); i.click();
  });
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const fileToDataURL = f => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
const stepper = (key, val, step, unit) => '<span class="stepper"><button data-st="' + key + '" data-d="-' + step + '">−</button><input type="number" data-k="' + key + '" value="' + val + '" step="' + step + '"><button data-st="' + key + '" data-d="' + step + '">+</button></span>' + (unit ? ' <span class="mut small">' + unit + '</span>' : '');
/* 슬라이더: 가로 선 위 점을 끌면 바로 미리보기가 바뀌고 옆 숫자도 같이 바뀜 (두 번 누르면 처음 값으로) */
const slider = (key, label, val, min, max, step, unit) => {
  val = +val || 0; const p = Math.max(0, Math.min(100, (val - min) / (max - min) * 100));
  return '<div class="sl"><div class="sl-h"><span>' + label + '</span><span class="sl-v"><input type="number" data-k="' + key + '" value="' + val + '" step="' + step + '"><i>' + (unit || '') + '</i></span></div>' +
    '<input type="range" data-r="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="--p:' + p + '%" title="끌어서 조절 · 두 번 누르면 처음 값"></div>';
};
const seg = (key, val, opts) => '<span class="seg">' + opts.map(o => '<button data-seg="' + key + '" data-v="' + o[0] + '" class="' + (String(val) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</span>';

/* ---------- 테마 ---------- */
const TH = { neon: '#7c5cff', glass: '#7dd3fc', minimal: '#3b82f6', pastel: '#ff9ec7', retro: '#ffd23f' }, TN = { neon: '네온', glass: '글래스', minimal: '미니멀', pastel: '파스텔', retro: '레트로' };
function paintDots() {
  const d = $('#dots'), cur = document.documentElement.dataset.theme;
  d.innerHTML = Object.keys(TH).map(k => '<b title="' + TN[k] + '" data-t="' + k + '" class="' + (cur === k ? 'on' : '') + '" style="background:' + TH[k] + '"></b>').join('');
  $$('b', d).forEach(b => b.onclick = () => { document.documentElement.dataset.theme = b.dataset.t; try { localStorage.setItem('pwa_theme', b.dataset.t); } catch (e) {} paintDots(); });
}

/* ---------- 단계 ---------- */
function go(s) {
  ST.step = s; ST.sel = null;
  $$('#steps button').forEach(b => {
    const n = +b.dataset.s; b.classList.toggle('on', n === s);
    b.classList.toggle('done', n < s || (n === 1 && ready1()) || (n === 2 && ST.rows.length > 0 && s !== 2));
  });
  render(); saveWork(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function ready1() { return ST.mode === 'design' ? !!ST.tpl : !!ST.form; }
function render() {
  const m = $('#main');
  if (ST.step === 1) m.innerHTML = step1Html();
  else if (ST.step === 2) m.innerHTML = step2Html();
  else m.innerHTML = step3Html();
  bindStep();
}
function bindStep() { if (ST.step === 1) bind1(); else if (ST.step === 2) bind2(); else bind3(); }

/* =========================================================
   1단계: 양식
   ========================================================= */
function step1Html() {
  let s = '<div class="modes">' +
    '<button class="mode ' + (ST.mode === 'hwp' ? 'on' : '') + '" data-mode="hwp"><b>📄 우리 학교 한글 양식으로 <span class="tag ok">추천</span></b><span>원서·동의서·상장 등 학교에서 쓰던 한글 파일을 그대로 올려요. 빈칸·체크 칸을 앱이 찾아 주고, 표·줄 간격·테두리·학교 마크는 원본 그대로 명단대로 채워요.</span></button>' +
    '<button class="mode ' + (ST.mode === 'design' ? 'on' : '') + '" data-mode="design"><b>🎨 앱에서 새로 꾸미기</b><span>학교 양식이 없을 때. 상장·졸업장·임명장 등 기본 양식 8가지에 배경·테두리·글상자를 끌어 옮겨 만들어요. PDF·사진 양식 위에 칸 찍기도 여기서.</span></button>' +
    '</div>';
  s += ST.mode === 'design' ? designHtml() : hwpHtml();
  return s;
}
function bind1() {
  $$('[data-mode]').forEach(b => b.onclick = () => { ST.mode = b.dataset.mode; render(); saveWork(); });
  if (ST.mode === 'design') bindDesign(); else bindHwp();
}

/* ----- 양식 고르기 갤러리 ----- */
function thumbHtml(tpl) {
  const keep = ST.tpl; ST.tpl = tpl;
  const sc = 140 / (tpl.w * PX_MM);
  const html = '<div style="transform:scale(' + sc + ');transform-origin:0 0;width:' + tpl.w + 'mm;height:' + tpl.h + 'mm">' + pageHtml(tpl.pages[0], {}) + '</div>';
  ST.tpl = keep;
  return '<div class="th" style="width:140px;height:' + Math.round(140 * tpl.h / tpl.w) + 'px;display:block">' + html + '</div>';
}
let presetCache = null;
function galleryHtml(saved) {
  if (!presetCache) presetCache = KINDS.map(k => preset(k));
  let s = '<div class="grid-t">';
  presetCache.forEach((t, i) => { s += '<div class="tcard" data-preset="' + i + '">' + thumbHtml(t) + '<b>' + t.kind + '</b><small>기본 양식</small></div>'; });
  s += '<div class="tcard" data-blank="1"><div class="th" style="font-size:40px;color:#999">＋</div><b>빈 양식</b><small>처음부터 꾸미기</small></div>';
  s += '<div class="tcard" data-overlay="1"><div class="th" style="font-size:36px;color:#999">📎</div><b>PDF·사진 양식 위에</b><small>받은 양식에 칸 찍기</small></div>';
  (saved || []).forEach(t => { s += '<div class="tcard" data-saved="' + h(t.key) + '"><button class="btn sm x danger" data-delsaved="' + h(t.key) + '" title="지우기">✕</button><div class="th" style="font-size:34px">⭐</div><b>' + h(t.name) + '</b><small>내 양식 · ' + h(t.date || '') + '</small></div>'; });
  s += '</div>';
  return s;
}
function designHtml() {
  let s = '<div class="card" style="margin-top:12px">';
  s += '<details ' + (ST.tpl ? '' : 'open') + ' id="gal"><summary style="cursor:pointer"><b style="font-size:17px">양식 고르기</b> <span class="mut small">' + (ST.tpl ? '지금: ' + h(ST.tpl.name) + ' · 눌러서 다른 양식 고르기' : '하나를 누르면 아래에 편집 화면이 열려요') + '</span></summary>';
  s += '<div id="galBody" style="margin-top:10px"><div class="mut small">불러오는 중…</div></div>';
  s += '<div class="row" style="margin-top:10px"><button class="btn sm" id="impTpl">📂 양식 파일 가져오기</button><span class="mut small">다른 기기에서 내보낸 양식(.json)을 가져와요.</span></div>';
  s += '</details></div>';
  if (ST.tpl) s += editorHtml();
  return s;
}
async function savedList() {
  const keys = (await DB.keys()).filter(k => String(k).startsWith('tpl:'));
  const out = [];
  for (const k of keys) { const v = await DB.get(k); if (v) out.push({ key: k, name: v.name, date: v.savedAt, mode: v.mode }); }
  return out;
}
function bindDesign() {
  savedList().then(list => {
    const g = $('#galBody'); if (!g) return;
    g.innerHTML = galleryHtml(list.filter(x => x.mode !== 'hwp'));
    $$('[data-preset]', g).forEach(c => c.onclick = () => useTpl(clone(presetCache[+c.dataset.preset])));
    $('[data-blank]', g).onclick = () => useTpl(blankTpl());
    $('[data-overlay]', g).onclick = async () => { const t = blankTpl(); t.name = '받은 양식'; t.bgPrint = false; useTpl(t); await uploadBg(); };
    $$('[data-saved]', g).forEach(c => c.onclick = async e => {
      if (e.target.closest('[data-delsaved]')) return;
      const v = await DB.get(c.dataset.saved); if (v) { v.tpl.id = v.tpl.id || uid(); useTpl(v.tpl, true); toast('“' + h(v.name) + '” 양식을 열었어요'); }
    });
    $$('[data-delsaved]', g).forEach(b => b.onclick = async e => { e.stopPropagation(); if (confirm('이 양식을 지울까요?')) { await DB.del(b.dataset.delsaved); bindDesign(); } });
  });
  const imp = $('#impTpl'); if (imp) imp.onclick = importTpl;
  if (ST.tpl) bindEditor();
}
function useTpl(t, keepNum) {
  ST.tpl = t; ST.sel = null; ST.page = 0; hist = []; histI = -1; pushHist();
  const mem = LS.get('num_' + (t.numKey || t.kind), null);
  if (mem) ST.opts.numStart = mem; else if (!ST.opts.numStart) ST.opts.numStart = new Date().getFullYear() + '-1';
  if (!ST.common['날짜']) ST.common['날짜'] = todayKo();
  if (!ST.common['학교명']) ST.common['학교명'] = LS.get('school', '○○초등학교');
  fitCache.clear();
  render(); saveWork();
  setTimeout(() => { const d = $('.desk'); d && d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
}

/* ----- 되돌리기 ----- */
let hist = [], histI = -1, histT = null;
function snap() { const t = ST.tpl; return JSON.stringify(Object.assign({}, t, { assets: Object.keys(t.assets) })); }
function pushHist() {
  if (!ST.tpl) return;
  const s = snap(); if (hist[histI] === s) return;
  hist = hist.slice(0, histI + 1); hist.push(s); if (hist.length > 60) hist.shift(); histI = hist.length - 1;
}
function pushHistLater() { clearTimeout(histT); histT = setTimeout(pushHist, 500); }
function undo(d) {
  pushHist();
  const ni = histI + d; if (ni < 0 || ni >= hist.length) return;
  histI = ni; const o = JSON.parse(hist[ni]); o.assets = ST.tpl.assets; ST.tpl = o; fitCache.clear(); drawStage(); drawSide(); saveWork();
}

/* ----- 편집기 ----- */
function editorHtml() {
  const t = ST.tpl;
  let s = '<div class="editor" style="margin-top:12px"><div class="desk">';
  s += '<div class="tools">' +
    '<button class="btn sm" data-add="text">＋ 글상자</button>' +
    '<button class="btn sm" data-add="chars" title="원서의 번호·생년월일처럼 한 칸에 한 글자씩">＋ 한 칸 한 글자</button>' +
    '<button class="btn sm" data-add="check" title="동의 O/X 에 따라 ✔ 표시">＋ 체크</button>' +
    '<button class="btn sm" data-add="seal" title="학교장 이름 끝에 직인을 겹쳐 놓아요. 한 번 올리면 기억해요.">＋ 직인</button>' +
    '<button class="btn sm" data-add="image" title="학교 마크·로고 등">＋ 그림</button>' +
    '<span class="grow"></span>' +
    '<button class="btn sm" id="undoB" title="되돌리기 (Ctrl+Z)">↶</button><button class="btn sm" id="redoB" title="다시 하기">↷</button>' +
    '<button class="btn sm" id="zoomOut">－</button><button class="btn sm" id="zoomFit">맞춤</button><button class="btn sm" id="zoomIn">＋</button>' +
    '</div>';
  s += '<div class="row small" style="margin-bottom:6px">';
  if (t.pages.length > 1 || t.pages.some(p => p.bg)) {
    s += t.pages.map((p, i) => '<button class="btn sm ' + (i === ST.page ? 'on' : '') + '" data-page="' + i + '">' + (i + 1) + '쪽</button>').join('');
  }
  s += '<span class="grow"></span><label class="sw"><input type="checkbox" id="pvChk" ' + (ST.preview ? 'checked' : '') + '><span>명단 첫 학생으로 보기</span></label>';
  if (ST.preview && ST.rows.length) s += '<button class="btn sm" id="pvPrev">◀</button><span id="pvName" class="tag">' + h(personName(ST.cur)) + '</span><button class="btn sm" id="pvNext">▶</button>';
  s += '</div>';
  s += '<div class="stage" id="stage"><div class="scaler ed" id="scaler"></div></div>';
  s += '<div class="mut small" style="text-align:center;margin-top:6px">상자를 눌러 고르고 끌어서 옮겨요 · 모서리 ■로 크기 · 키보드 <span class="kbd">←↑→↓</span> 0.5mm, <span class="kbd">Shift</span>+화살표 5mm · <span class="kbd">Delete</span> 지우기</div>';
  s += '</div><div class="side card panel" id="side"></div></div>';
  return s;
}
function personName(i) {
  const r = ST.rows[i]; if (!r) return '';
  const c = colFor('성명') || colFor('이름') || ST.cols[0];
  return (i + 1) + '. ' + (r[c] || '');
}
let zoomF = 1, scale = 1;
function drawStage() {
  const t = ST.tpl, sc = $('#scaler'); if (!sc || !t) return;
  const pg = t.pages[ST.page] || t.pages[0];
  const stage = $('#stage');
  const availW = stage.clientWidth - 16;
  const availH = Math.max(380, window.innerHeight - 230);
  const base = Math.min(availW / (t.w * PX_MM), window.innerWidth > 980 ? availH / (t.h * PX_MM) : 9);
  scale = Math.max(0.15, base * zoomF);
  const usePrev = ST.preview && ST.rows.length;
  sc.style.transform = 'scale(' + scale + ')';
  sc.style.width = t.w + 'mm'; sc.style.height = t.h + 'mm';
  sc.parentElement.style.height = (t.h * PX_MM * scale + 16) + 'px';
  sc.style.marginRight = (t.w * PX_MM * (scale - 1)) + 'px';
  sc.innerHTML = pageHtml(pg, usePrev ? { edit: true, row: ST.rows[ST.cur], i: ST.cur } : { edit: true });
}
function curItem() { const t = ST.tpl; if (!t || !ST.sel) return null; for (const p of t.pages) { const it = p.items.find(x => x.id === ST.sel); if (it) return it; } return null; }
function curPage() { return ST.tpl.pages[ST.page] || ST.tpl.pages[0]; }

function bindEditor() {
  drawStage(); drawSide();
  $$('[data-add]').forEach(b => b.onclick = () => addItem(b.dataset.add));
  $('#undoB').onclick = () => undo(-1); $('#redoB').onclick = () => undo(1);
  $('#zoomIn').onclick = () => { zoomF *= 1.2; drawStage(); };
  $('#zoomOut').onclick = () => { zoomF /= 1.2; drawStage(); };
  $('#zoomFit').onclick = () => { zoomF = 1; drawStage(); };
  $$('[data-page]').forEach(b => b.onclick = () => { ST.page = +b.dataset.page; ST.sel = null; render(); });
  $('#pvChk').onchange = e => { ST.preview = e.target.checked; render(); };
  if ($('#pvPrev')) {
    $('#pvPrev').onclick = () => { ST.cur = (ST.cur - 1 + ST.rows.length) % ST.rows.length; $('#pvName').textContent = personName(ST.cur); drawStage(); };
    $('#pvNext').onclick = () => { ST.cur = (ST.cur + 1) % ST.rows.length; $('#pvName').textContent = personName(ST.cur); drawStage(); };
  }
  bindDrag();
}
let resizeT; window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (ST.step === 1 && ST.mode === 'design') drawStage(); }, 150); });

function addItem(type) {
  const t = ST.tpl, pg = curPage();
  let it;
  if (type === 'text') it = T({ name: '글상자', x: t.w / 2 - 40, y: t.h / 2 - 8, w: 80, h: 14, pt: 16, text: '글자를 쓰세요' });
  if (type === 'chars') it = T({ type: 'chars', name: '한 칸 한 글자', x: t.w / 2 - 30, y: t.h / 2 - 5, w: 60, h: 9, pt: 13, cells: 6, field: '생년월일', font: 'hbatang' });
  if (type === 'check') it = T({ type: 'check', name: '체크', x: t.w / 2 - 4, y: t.h / 2 - 4, w: 8, h: 8, pt: 14, field: '동의', match: 'O', mark: '✔', font: 'malgun', vAlign: 'center' });
  if (type === 'image') { it = { id: uid(), type: 'image', name: '그림', x: t.w / 2 - 12, y: t.h / 2 - 12, w: 24, h: 24, src: null }; }
  if (type === 'seal') { addSeal(); return; }
  pg.items.push(it); ST.sel = it.id; pushHist(); drawStage(); drawSide(); saveWork();
  if (type === 'image') pickImageFor(it);
}
/* 직인: 학교장 글자 끝 '장'에 겹치게. 한 번 올린 직인은 기기에 기억 */
function sealSpot() {
  const t = ST.tpl, pg = curPage(), S = 24;
  const head = pg.items.find(x => x.type === 'text' && /장\s*$/.test(x.text || '') && /학교|교장/.test((x.name || '') + (x.text || '')));
  if (!head) return { x: t.w - 60, y: t.h - 60, w: S, h: S };
  const txt = fillText(head.text, ST.rows[0] || {}, 0) || head.text;
  const f = FONTS.find(z => z.id === head.font) || FONTS[0];
  const g = document.createElement('canvas').getContext('2d');
  g.font = (head.bold ? 'bold ' : '') + '100px ' + f.css;
  const tw = g.measureText(txt).width / 100 * head.pt * PT_MM;
  const ch = head.pt * PT_MM;                                  // 글자 한 칸 폭(대략)
  let endX = head.align === 'left' ? head.x + tw : head.align === 'right' ? head.x + head.w : head.x + (head.w + tw) / 2;
  const cx = Math.min(t.w - S / 2 - 4, endX + S * 0.18);      // 관례: 직인이 '장' 글자에 반쯤 걸치게
  const cy = head.y + head.h / 2;
  return { x: +(cx - S / 2).toFixed(1), y: +(cy - S / 2).toFixed(1), w: S, h: S };
}
async function addSeal() {
  const pg = curPage();
  let data = await DB.get('seal').catch(() => null);
  if (!data) {
    const f = await pickFile('image/*'); if (!f) return;
    data = await clearWhite(await shrinkImage(f, 600));
    await DB.set('seal', data).catch(() => {});
    toast('직인을 기억했어요. 다음부터는 버튼만 누르면 돼요.');
  }
  const old = pg.items.find(x => x.type === 'image' && x.name === '직인');
  const id = 'img_' + uid(); ST.tpl.assets[id] = { data, ext: 'png' };
  const it = old || Object.assign({ id: uid(), type: 'image', name: '직인' }, sealSpot());
  it.src = id; if (!old) pg.items.push(it);
  ST.sel = it.id; pushHist(); drawStage(); drawSide(); saveWork();
}
/* 흰 종이에 찍어 스캔한 직인도 배경을 투명하게 */
function clearWhite(url) {
  return new Promise(ok => {
    const im = new Image();
    im.onload = () => {
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
      const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      try {
        const d = g.getImageData(0, 0, cv.width, cv.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) {
          const r = a[i], gg = a[i + 1], b = a[i + 2], mn = Math.min(r, gg, b);
          if (mn > 235) a[i + 3] = 0;                                 // 거의 흰색 → 투명
          else if (mn > 200) a[i + 3] = Math.round(a[i + 3] * (235 - mn) / 35); // 가장자리 부드럽게
        }
        g.putImageData(d, 0, 0);
      } catch (e) {}
      ok(cv.toDataURL('image/png'));
    };
    im.onerror = () => ok(url);
    im.src = url;
  });
}
async function pickImageFor(it) {
  const f = await pickFile('image/*'); if (!f) return;
  let url = await shrinkImage(f, 1200);
  if (it.name === '직인') { url = await clearWhite(await shrinkImage(f, 600)); await DB.set('seal', url).catch(() => {}); }
  const id = 'img_' + uid(); ST.tpl.assets[id] = { data: url, ext: url.startsWith('data:image/jpeg') ? 'jpg' : 'png' };
  it.src = id; pushHist(); drawStage(); drawSide(); saveWork();
}
function shrinkImage(file, maxSide) {
  return new Promise(ok => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0, cv.width, cv.height);
      const isJpg = /jpe?g/i.test(file.type);
      ok(cv.toDataURL(isJpg ? 'image/jpeg' : 'image/png', 0.92)); URL.revokeObjectURL(u);
    };
    img.onerror = () => { URL.revokeObjectURL(u); fileToDataURL(file).then(ok); };
    img.src = u;
  });
}

/* 끌어 옮기기 · 크기 바꾸기 */
function bindDrag() {
  const sc = $('#scaler'); if (!sc) return;
  let drag = null;
  sc.addEventListener('pointerdown', e => {
    const el = e.target.closest('.it');
    if (!el) { if (ST.sel) { ST.sel = null; drawStage(); drawSide(); } return; }
    const id = el.dataset.id; const it = curPage().items.find(x => x.id === id); if (!it) return;
    if (ST.sel !== id) { ST.sel = id; $$('.it.sel', sc).forEach(x => x.classList.remove('sel')); el.classList.add('sel'); drawSide(); }
    drag = { it, el, h: e.target.dataset.h || null, sx: e.clientX, sy: e.clientY, x: it.x, y: it.y, w: it.w, hh: it.h, moved: false };
    el.setPointerCapture(e.pointerId); e.preventDefault();
  });
  sc.addEventListener('pointermove', e => {
    if (!drag) return;
    const k = 1 / (scale * PX_MM);
    const dx = (e.clientX - drag.sx) * k, dy = (e.clientY - drag.sy) * k;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 0.4) return;
    drag.moved = true;
    const it = drag.it, t = ST.tpl;
    $$('.guide', sc).forEach(g => g.remove());
    if (!drag.h) {
      let nx = r1(drag.x + dx), ny = r1(drag.y + dy);
      const cx = nx + it.w / 2;
      if (Math.abs(cx - t.w / 2) < 1.2) { nx = r1(t.w / 2 - it.w / 2); guide(sc, 'v', t.w / 2); }
      // 다른 상자 왼쪽·가운데 맞춤
      curPage().items.forEach(o => {
        if (o === it) return;
        if (Math.abs(nx - o.x) < 0.8) { nx = o.x; guide(sc, 'v', o.x); }
        if (Math.abs(ny - o.y) < 0.8) { ny = o.y; guide(sc, 'h', o.y); }
      });
      it.x = nx; it.y = ny;
    } else {
      if (drag.h === 'se' || drag.h === 'e') it.w = Math.max(3, r1(drag.w + dx));
      if (drag.h === 'se' || drag.h === 's') it.h = Math.max(3, r1(drag.hh + dy));
      drag.el.style.width = it.w + 'mm'; drag.el.style.height = it.h + 'mm';
    }
    drag.el.style.left = it.x + 'mm'; drag.el.style.top = it.y + 'mm';
    updatePosInputs();
  });
  const end = () => {
    if (!drag) return;
    const moved = drag.moved; drag = null; $$('.guide', sc).forEach(g => g.remove());
    if (moved) { pushHist(); drawStage(); saveWork(); }
  };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  sc.addEventListener('dblclick', e => { if (e.target.closest('.it')) { const ta = $('#side textarea'); ta && ta.focus(); } });
}
function guide(sc, dir, mm) {
  const g = document.createElement('div'); g.className = 'guide';
  if (dir === 'v') { g.style.cssText = 'left:' + mm + 'mm;top:0;width:0.3mm;height:100%'; } else { g.style.cssText = 'top:' + mm + 'mm;left:0;height:0.3mm;width:100%'; }
  sc.firstChild.appendChild(g);
}
document.addEventListener('keydown', e => {
  if (ST.step !== 1 || ST.mode !== 'design' || !ST.tpl) return;
  const tag = (document.activeElement || {}).tagName;
  if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(e.shiftKey ? 1 : -1); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); undo(1); return; }
  const it = curItem(); if (!it) return;
  const st = e.shiftKey ? 5 : 0.5;
  const mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
  if (mv) { e.preventDefault(); it.x = r1(it.x + mv[0]); it.y = r1(it.y + mv[1]); drawStage(); updatePosInputs(); pushHistLater(); saveWork(); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delItem(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); dupItem(); }
});
function delItem() { const pg = curPage(); pg.items = pg.items.filter(x => x.id !== ST.sel); ST.sel = null; pushHist(); drawStage(); drawSide(); saveWork(); }
function dupItem() { const it = curItem(); if (!it) return; const c = clone(it); c.id = uid(); c.x = r1(c.x + 4); c.y = r1(c.y + 4); curPage().items.push(c); ST.sel = c.id; pushHist(); drawStage(); drawSide(); saveWork(); }
function updatePosInputs() { const it = curItem(); if (!it) return; ['x', 'y', 'w', 'h'].forEach(k => syncSl(k, it[k])); markChg(); }
function syncSl(k, v, skip) {
  const n = $('#side [data-k="' + k + '"]'), r = $('#side [data-r="' + k + '"]');
  if (n && n !== skip && document.activeElement !== n) n.value = v;
  if (r && r !== skip) r.value = v;
  if (r) r.style.setProperty('--p', Math.max(0, Math.min(100, (v - r.min) / (r.max - r.min) * 100)) + '%');
}
/* 적용 / 원래대로: 상자를 고른 때의 값을 기억해 두고 비교 */
let base = null;
const SLK = ['pt', 'line', 'spacing', 'indent', 'minPct', 'x', 'y', 'w', 'h', 'font', 'bold', 'color', 'align', 'vAlign', 'text', 'wrap'];
function markChg() {
  const it = curItem(), lab = $('#chgN'); if (!it || !lab || !base || base.id !== it.id) return;
  const n = SLK.filter(k => JSON.stringify(base.v[k]) !== JSON.stringify(it[k])).length;
  lab.textContent = n ? '바뀐 설정 ' + n + '개 · 미리보기에 보이는 중' : '바꾼 것 없음';
  $('#applyBar').classList.toggle('dirty', !!n); $('#applyB').disabled = !n; $('#revB').disabled = !n;
}

/* ----- 오른쪽 설정판 ----- */
function fieldChips() {
  const base = ['성명', '학년', '반', '번호', '상명', '날짜', '학교명', '대회명', '생년월일'];
  const all = base.slice(); tplFields().concat(ST.cols).forEach(f => { if (!all.includes(f)) all.push(f); });
  return all.map(f => '<span class="chip" data-ins="' + h(f) + '">{' + h(f) + '}</span>').join(' ') + ' <span class="chip" data-ins="?">＋ 새 칸</span>';
}
function fontSelect(val) {
  return '<select data-k="font">' + FONTS.map(f => '<option value="' + f.id + '" ' + (f.id === val ? 'selected' : '') + '>' + h(f.name) + (fontHave[f.id] ? '' : ' (이 기기에 없음)') + '</option>').join('') + '</select>';
}
function drawSide() {
  const sd = $('#side'); if (!sd) return;
  const it = curItem();
  sd.innerHTML = it ? itemPanel(it) : pagePanel();
  bindSide(it);
}
function itemPanel(it) {
  let s = '<div class="row"><h3 class="grow" style="margin:0">✏️ ' + h(it.name || labelOf(it)) + '</h3><button class="btn sm" id="dupB" title="Ctrl+D">복제</button><button class="btn sm danger" id="delB">지우기</button><button class="btn sm" id="closeB">닫기</button></div>';
  s += '<label class="f" style="margin-top:8px">상자 이름 (알아보기용)<input type="text" data-k="name" value="' + h(it.name || '') + '"></label>';
  if (it.type === 'text') {
    s += '<h3>글자</h3><textarea data-k="text" rows="4">' + h(it.text) + '</textarea>';
    s += '<div class="small mut" style="margin:4px 0">칸 넣기 (누르면 글자 사이에 들어가요):</div><div class="row" style="gap:5px">' + fieldChips() + '</div>';
    s += '<div class="small mut" style="margin-top:4px">💡 {동의=O} 처럼 쓰면 명단 값이 O일 때 ■, 아니면 □ 로 나와요. Enter 로 문단을 나눠요.</div>';
  }
  if (it.type === 'chars' || it.type === 'check') {
    s += '<h3>어떤 칸</h3><div class="pgrid"><label class="f">명단 칸 이름<input type="text" data-k="field" value="' + h(it.field || '') + '" list="fldList"></label>';
    if (it.type === 'chars') s += '<label class="f">칸 수<input type="number" min="1" max="40" data-k="cells" value="' + (it.cells || 6) + '"></label>';
    else s += '<label class="f">이 값이면 표시<input type="text" data-k="match" value="' + h(it.match || 'O') + '"></label><label class="f">표시 모양' + '<select data-k="mark">' + ['✔', 'V', 'O', '○', '■', '●', '√'].map(m => '<option ' + (m === it.mark ? 'selected' : '') + '>' + m + '</option>').join('') + '</select></label>';
    s += '</div><datalist id="fldList">' + tplFields().concat(ST.cols).map(f => '<option value="' + h(f) + '">').join('') + '</datalist>';
    if (it.type === 'check') s += '<div class="small mut">O·예·동의·V 는 같은 뜻으로, X·아니오·미동의 는 같은 뜻으로 알아들어요.</div>';
  }
  if (it.type === 'image') {
    s += '<h3>' + (it.name === '직인' ? '직인' : '그림') + '</h3><button class="btn" id="imgB">🖼 ' + (it.name === '직인' ? '직인 바꾸기' : '그림 바꾸기') + '</button>' + (it.name === '직인' ? ' <button class="btn" id="sealPos">↘ 학교장 끝에 다시 맞추기</button><div class="small mut" style="margin-top:4px">흰 종이에 찍은 직인 사진도 흰 배경을 자동으로 지워요. 크기는 모서리를 끌어 바꾸세요(보통 2~2.5cm).</div>' : '<div class="small mut" style="margin-top:4px">배경이 투명한 PNG가 가장 깔끔해요.</div>');
  }
  if (it.type !== 'image') {
    s += '<h3>글씨</h3><div class="pgrid"><label class="f">글꼴' + fontSelect(it.font) + '</label></div>' + slider('pt', '글자 크기', it.pt, 6, 72, 0.5, 'pt');
    s += '<div class="row" style="margin-top:8px"><button class="btn sm ' + (it.bold ? 'on' : '') + '" id="boldB"><b>굵게</b></button><label class="row small mut">색 <input type="color" data-k="color" value="' + (it.color || '#000000') + '" style="width:44px;height:34px;padding:2px"></label></div>';
    if (!fontHave[it.font]) s += '<div class="small mut" style="margin-top:4px">이 기기에 없는 글꼴이라 화면에는 비슷한 글꼴로 보여요. 한글 파일에서는 원래 글꼴로 나와요.</div>';
  }
  if (it.type === 'text') {
    s += '<h3>문단</h3><div style="display:grid;gap:8px">';
    s += '<div>' + seg('align', it.align, [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽'], ['justify', '양쪽'], ['distribute', '균등']]) + '</div>';
    s += '<div class="small mut">양쪽: 본문처럼 좌우 끝을 맞춰요 · 균등: “상　　장”처럼 글자를 상자 폭에 고르게 벌려요</div>';
    s += '<div>' + seg('vAlign', it.vAlign, [['top', '위'], ['center', '가운데'], ['bottom', '아래']]) + ' <span class="small mut">상자 안 세로 위치</span></div>';
    s += '<div class="sls">' + slider('line', '줄 간격', it.line || 160, 80, 300, 5, '%') + slider('spacing', '자간', it.spacing || 0, -30, 30, 1, '%') +
      slider('indent', '첫 줄 들여쓰기', it.indent || 0, -2, 6, 0.5, '글자') + slider('minPct', '넘칠 때 최소 크기', it.minPct || 55, 30, 100, 5, '%') + '</div>';
    s += '<label class="sw"><input type="checkbox" data-k="wrap" ' + (it.wrap ? 'checked' : '') + '><span>여러 줄로 쓰기 (단어 단위로 줄바꿈)</span></label>';
    s += '<div class="small mut">끄면 한 줄로만 쓰고, 글이 길면 글자를 줄여서 맞춰요.</div></div>';
  }
  const T0 = ST.tpl;
  s += '<h3>위치·크기</h3><div class="sls">' + slider('x', '왼쪽에서', it.x, 0, T0.w, 0.5, 'mm') + slider('y', '위에서', it.y, 0, T0.h, 0.5, 'mm') +
    slider('w', '너비', it.w, 3, T0.w, 0.5, 'mm') + slider('h', '높이', it.h, 3, T0.h, 0.5, 'mm') + '</div>';
  s += '<div class="row" style="margin-top:8px"><button class="btn sm" id="centerB">↔ 가로 가운데로</button><button class="btn sm" id="fullB">↔ 좌우 여백 같게 넓히기</button></div>';
  s += '<div class="applybar" id="applyBar"><span class="grow small" id="chgN">바꾼 것 없음</span><button class="btn sm" id="revB" disabled>↺ 원래대로</button><button class="btn sm pri" id="applyB" disabled>✓ 적용</button></div>';
  return s;
}
function pagePanel() {
  const t = ST.tpl;
  const paper = PAPERS.find(p => (p.w === Math.min(t.w, t.h) && p.h === Math.max(t.w, t.h))) || PAPERS[PAPERS.length - 1];
  let s = '<h3>📄 용지 · 배경</h3><div class="small mut">상자를 누르면 그 상자 설정이 나와요.</div>';
  s += '<label class="f" style="margin-top:8px">양식 이름<input type="text" id="tplName" value="' + h(t.name) + '"></label>';
  s += '<h3>용지</h3><div class="pgrid"><label class="f">크기<select id="paperSel">' + PAPERS.map(p => '<option value="' + p.id + '" ' + (p === paper ? 'selected' : '') + '>' + p.name + '</option>').join('') + '</select></label>';
  s += '<label class="f">방향' + seg('orient', t.w > t.h ? 'L' : 'P', [['P', '세로'], ['L', '가로']]) + '</label></div>';
  s += '<div class="pgrid" style="margin-top:6px"><label class="f">너비(mm)<input type="number" id="pw" value="' + t.w + '"></label><label class="f">높이(mm)<input type="number" id="ph" value="' + t.h + '"></label></div>';
  s += '<div class="small mut">용지를 바꾸면 글상자도 비율에 맞춰 함께 옮겨져요.</div>';
  s += '<h3>배경</h3>';
  const pg = curPage();
  s += '<div class="row" style="gap:6px">' + [['gold', '금색 테두리'], ['navy', '남색 테두리'], ['green', '초록 테두리'], ['ivory', '미색 테두리'], ['', '없음']].map(f => '<button class="btn sm ' + (!pg.bg && (t.frame || '') === f[0] ? 'on' : '') + '" data-frame="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>';
  s += '<div class="row" style="margin-top:8px"><button class="btn" id="bgUp">🖼 배경 그림·PDF 올리기</button>' + (pg.bg ? '<button class="btn sm danger" id="bgDel">배경 지우기</button>' : '') + '</div>';
  s += '<div class="small mut" style="margin-top:4px">그림은 용지에 꽉 차게 들어가요. 상장 디자인 그림이나 받은 양식(PDF·사진·스캔)을 올리세요.</div>';
  s += '<h3>인쇄 방식</h3><div style="display:grid;gap:6px">' +
    '<label class="sw"><input type="radio" name="bgp" value="1" ' + (t.bgPrint ? 'checked' : '') + '><span><b>배경까지 인쇄</b> <span class="mut small">빈 종이에 뽑을 때</span></span></label>' +
    '<label class="sw"><input type="radio" name="bgp" value="0" ' + (!t.bgPrint ? 'checked' : '') + '><span><b>글자만 인쇄</b> <span class="mut small">테두리가 인쇄된 상장 용지·받은 원서 용지에 뽑을 때 (배경은 위치 맞추기용으로 흐리게만 보여요)</span></span></label></div>';
  s += '<div class="pgrid" style="margin-top:8px"><label class="f">인쇄 위치 보정 → (mm)<input type="number" step="0.5" id="offX" value="' + (t.offX || 0) + '"></label><label class="f">인쇄 위치 보정 ↓ (mm)<input type="number" step="0.5" id="offY" value="' + (t.offY || 0) + '"></label></div>';
  s += '<div class="small mut">시험 인쇄했더니 글자가 왼쪽으로 2mm 치우쳤다면 → 칸에 2를 넣어요. (바로 인쇄에만 적용)</div>';
  s += '<h3>쪽</h3><div class="row"><button class="btn sm" id="pgAdd">＋ 쪽 추가</button>' + (t.pages.length > 1 ? '<button class="btn sm danger" id="pgDel">이 쪽 지우기</button>' : '') + '<span class="small mut">한 사람에 여러 쪽인 양식(원서 앞·뒤)일 때</span></div>';
  s += '<h3>저장</h3><div class="row"><button class="btn pri" id="saveTpl">⭐ 내 양식으로 저장</button><button class="btn sm" id="expTpl">📤 양식 파일 내보내기</button></div>';
  s += '<div class="small mut" style="margin-top:4px">저장한 양식은 위 “양식 고르기”에 나와요. 내보낸 파일로 PC↔폰을 옮길 수 있어요.</div>';
  s += '<div class="row" style="margin-top:14px"><button class="btn pri big" id="toStep2">다음: 명단 넣기 →</button></div>';
  return s;
}
function bindSide(it) {
  const sd = $('#side'); const t = ST.tpl;
  const changed = (redraw) => { fitCache.clear(); pushHistLater(); if (redraw !== false) drawStage(); saveWork(); };
  if (it) {
    if (!base || base.id !== it.id) base = { id: it.id, v: JSON.parse(JSON.stringify(it)) };
    $$('[data-r]', sd).forEach(r => {
      const k = r.dataset.r;
      r.addEventListener('input', () => { const v = parseFloat(r.value); it[k] = v; syncSl(k, v, r); fitCache.clear(); drawStage(); markChg(); });
      r.addEventListener('change', () => { pushHistLater(); saveWork(); });
      r.addEventListener('dblclick', () => { const v = base.v[k]; if (v == null) return; it[k] = v; syncSl(k, v); changed(); markChg(); });
    });
    $('#applyB').onclick = () => { pushHist(); saveWork(); base = { id: it.id, v: JSON.parse(JSON.stringify(it)) }; markChg(); toast('적용했어요'); };
    $('#revB').onclick = () => { Object.assign(it, JSON.parse(JSON.stringify(base.v))); fitCache.clear(); pushHist(); drawStage(); drawSide(); saveWork(); toast('원래대로 돌렸어요'); };
    $('#closeB').onclick = () => { ST.sel = null; drawStage(); drawSide(); };
    $('#delB').onclick = delItem; $('#dupB').onclick = dupItem;
    $$('[data-k]', sd).forEach(inp => {
      const k = inp.dataset.k;
      const ev = inp.tagName === 'SELECT' || inp.type === 'checkbox' || inp.type === 'color' ? 'change' : 'input';
      inp.addEventListener(ev, () => {
        let v = inp.type === 'checkbox' ? inp.checked : inp.value;
        if (inp.type === 'number') { v = parseFloat(v); if (isNaN(v)) return; }
        it[k] = v; changed(); if ($('[data-r="' + k + '"]', sd)) syncSl(k, v, inp); markChg();
        if (k === 'font') drawSide();
      });
    });
    $$('[data-st]', sd).forEach(b => b.onclick = () => {
      const k = b.dataset.st, d = parseFloat(b.dataset.d);
      let v = r1((parseFloat(it[k]) || 0) + d);
      if (k === 'pt') v = Math.max(4, v); if (k === 'line') v = clamp(v, 60, 400); if (k === 'spacing') v = clamp(v, -50, 50); if (k === 'indent') v = clamp(v, -4, 8); if (k === 'minPct') v = clamp(v, 20, 100);
      it[k] = v; $('[data-k="' + k + '"]', sd).value = v; changed();
    });
    $$('[data-seg]', sd).forEach(b => b.onclick = () => { it[b.dataset.seg] = b.dataset.v; $$('[data-seg="' + b.dataset.seg + '"]', sd).forEach(x => x.classList.toggle('on', x === b)); changed(); });
    const bb = $('#boldB'); if (bb) bb.onclick = () => { it.bold = !it.bold; bb.classList.toggle('on', it.bold); changed(); };
    const ib = $('#imgB'); if (ib) ib.onclick = () => pickImageFor(it);
    const sp = $('#sealPos'); if (sp) sp.onclick = () => { const p = sealSpot(); it.x = p.x; it.y = p.y; pushHist(); drawStage(); drawSide(); saveWork(); };
    $('#centerB').onclick = () => { it.x = r1((t.w - it.w) / 2); changed(); updatePosInputs(); };
    $('#fullB').onclick = () => { const m = Math.min(it.x, t.w - it.x - it.w); it.x = r1(Math.max(5, m)); it.w = r1(t.w - 2 * it.x); changed(); updatePosInputs(); };
    $$('[data-ins]', sd).forEach(c => c.onclick = () => {
      let f = c.dataset.ins;
      if (f === '?') { f = prompt('새 칸 이름 (예: 학급, 부문, 보호자)'); if (!f) return; f = f.replace(/[{}]/g, '').trim(); if (!f) return; }
      const ta = $('textarea[data-k="text"]', sd); if (!ta) return;
      const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
      ta.value = ta.value.slice(0, a) + '{' + f + '}' + ta.value.slice(b);
      ta.focus(); ta.selectionStart = ta.selectionEnd = a + f.length + 2;
      it.text = ta.value; changed();
    });
    return;
  }
  // 용지·배경
  $('#tplName').oninput = e => { t.name = e.target.value; saveWork(); };
  const resizePaper = (nw, nh) => {
    if (!(nw > 20 && nh > 20)) return;
    const kx = nw / t.w, ky = nh / t.h, kf = Math.min(kx, ky);
    t.pages.forEach(p => p.items.forEach(i => { i.x = r1(i.x * kx); i.y = r1(i.y * ky); i.w = r1(i.w * kx); i.h = r1(i.h * ky); if (i.pt) i.pt = r1(i.pt * kf); }));
    t.w = nw; t.h = nh; changed(); drawSide();
  };
  $('#paperSel').onchange = e => { const p = PAPERS.find(x => x.id === e.target.value); if (!p || !p.w) return; const land = t.w > t.h; resizePaper(land ? p.h : p.w, land ? p.w : p.h); };
  $$('[data-seg="orient"]', sd).forEach(b => b.onclick = () => { const land = b.dataset.v === 'L'; if (land === (t.w > t.h)) return; resizePaper(t.h, t.w); });
  $('#pw').onchange = e => resizePaper(parseFloat(e.target.value), t.h);
  $('#ph').onchange = e => resizePaper(t.w, parseFloat(e.target.value));
  $$('[data-frame]', sd).forEach(b => b.onclick = () => { t.frame = b.dataset.frame || null; curPage().bg = null; changed(); drawSide(); });
  $('#bgUp').onclick = uploadBg;
  const bd = $('#bgDel'); if (bd) bd.onclick = () => { curPage().bg = null; changed(); drawSide(); };
  $$('input[name=bgp]', sd).forEach(r => r.onchange = () => { t.bgPrint = r.value === '1'; changed(); });
  $('#offX').oninput = e => { t.offX = parseFloat(e.target.value) || 0; saveWork(); };
  $('#offY').oninput = e => { t.offY = parseFloat(e.target.value) || 0; saveWork(); };
  $('#pgAdd').onclick = () => { t.pages.push({ bg: null, items: [] }); ST.page = t.pages.length - 1; pushHist(); render(); };
  const pd = $('#pgDel'); if (pd) pd.onclick = () => { if (!confirm('이 쪽을 지울까요?')) return; t.pages.splice(ST.page, 1); ST.page = 0; pushHist(); render(); };
  $('#saveTpl').onclick = saveTpl;
  $('#expTpl').onclick = exportTpl;
  $('#toStep2').onclick = () => go(2);
}

/* 배경 올리기: 그림 또는 PDF (PDF는 쪽마다 배경) */
async function uploadBg() {
  const f = await pickFile('image/*,.pdf,application/pdf'); if (!f) return;
  const t = ST.tpl;
  try {
    if (/pdf$/i.test(f.name) || f.type === 'application/pdf') {
      busy('PDF 양식을 그림으로 바꾸는 중…');
      const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
      const pdfjs = await import(PDFJS + 'pdf.min.mjs');
      if (!window.__pdfWorker) { const wb = await (await fetch(PDFJS + 'pdf.worker.min.mjs')).blob(); window.__pdfWorker = new Worker(URL.createObjectURL(new Blob([wb], { type: 'text/javascript' })), { type: 'module' }); }
      pdfjs.GlobalWorkerOptions.workerPort = window.__pdfWorker;
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
      const n = Math.min(doc.numPages, 20);
      for (let i = 1; i <= n; i++) {
        const p = await doc.getPage(i);
        const vp0 = p.getViewport({ scale: 1 });
        const wmm = r1(vp0.width * PT_MM), hmm = r1(vp0.height * PT_MM);
        if (i === 1) { t.w = wmm; t.h = hmm; }
        const vp = p.getViewport({ scale: 200 / 72 });
        const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        await p.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        const id = 'bg_' + uid(); t.assets[id] = { data: cv.toDataURL('image/jpeg', 0.9), ext: 'jpg' };
        const idx = ST.page + i - 1;
        if (!t.pages[idx]) t.pages[idx] = { bg: null, items: [] };
        t.pages[idx].bg = id;
      }
      busy();
      toast('PDF ' + n + '쪽을 배경으로 깔았어요. 용지 크기도 PDF에 맞췄어요.');
    } else {
      const url = await shrinkImage(f, 3508);
      const id = 'bg_' + uid(); t.assets[id] = { data: url, ext: url.startsWith('data:image/jpeg') ? 'jpg' : 'png' };
      curPage().bg = id;
      const img = new Image(); img.src = url; await img.decode().catch(() => {});
      const ratio = img.naturalWidth / img.naturalHeight, pr = t.w / t.h;
      if (img.naturalWidth && Math.abs(ratio - pr) > 0.03) toast('그림 비율이 용지와 달라서 조금 늘어나 보일 수 있어요. 용지 크기·방향을 확인해 주세요.');
    }
  } catch (e) { busy(); alert('배경을 못 읽었어요: ' + e.message); return; }
  fitCache.clear(); pushHist(); render(); saveWork();
}

/* 양식 저장·내보내기·가져오기 */
function cleanAssets(t) {
  const used = new Set();
  t.pages.forEach(p => { if (p.bg) used.add(p.bg); p.items.forEach(i => { if (i.src) used.add(i.src); }); });
  const a = {}; Object.keys(t.assets).forEach(k => { if (used.has(k)) a[k] = t.assets[k]; });
  return Object.assign({}, t, { assets: a });
}
async function saveTpl() {
  const t = ST.tpl;
  const name = prompt('양식 이름', t.name || t.kind); if (!name) return;
  t.name = name;
  const key = 'tpl:' + (t.savedKey || (t.savedKey = uid()));
  const d = new Date();
  await DB.set(key, { name, mode: 'design', tpl: cleanAssets(t), savedAt: (d.getMonth() + 1) + '/' + d.getDate() });
  toast('⭐ “' + h(name) + '” 저장했어요'); saveWork(); bindDesign();
}
function exportTpl() {
  const t = cleanAssets(ST.tpl);
  download(new Blob([JSON.stringify({ app: 'cert-maker', v: 1, tpl: t })], { type: 'application/json' }), (t.name || '양식') + '.양식.json');
}
async function importTpl() {
  const f = await pickFile('.json,application/json'); if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (o.hwp) { // 한글 양식 묶음
      const bytes = Uint8Array.from(atob(o.hwp.b64), c => c.charCodeAt(0)).buffer;
      ST.mode = 'hwp'; await loadHwp({ name: o.hwp.name, bytes, marks: o.hwp.marks || [] }); return;
    }
    if (!o.tpl || !o.tpl.pages) throw new Error('양식 파일이 아니에요');
    ST.mode = 'design'; o.tpl.id = uid(); delete o.tpl.savedKey; useTpl(o.tpl); toast('양식을 가져왔어요');
  } catch (e) { alert('가져오지 못했어요: ' + e.message); }
}

/* =========================================================
   1단계: 한글 양식
   ========================================================= */
const FIELD_SUGGEST = ['성명', '학년', '반', '번호', '생년월일', '등위', '상명', '날짜', '학교명', '보호자', '연락처', '주소', '동의'];
function hwpHtml() {
  let s = '<div class="card" style="margin-top:12px">';
  s += '<h2>📄 한글 양식</h2>';
  if (!ST.form) {
    s += '<div class="notice info"><b>이렇게 해요</b><br>① 학교에서 받은 한글 양식을 한글에서 열고 [파일 → 다른 이름으로 저장 → 파일 형식: <b>한글 표준 문서(*.hwpx)</b>]로 저장해요. (.hwp는 바로 못 읽어요)<br>' +
      '② 그 파일을 그대로 올려요. 앱이 <b>“성명” 옆 빈칸, □동의 □미동의, (    )초등학교, 년 월 일</b> 같은 빈자리를 찾아 칸으로 바꿀지 물어봐요.<br>' +
      '③ 작년 이름이 적힌 파일을 올려도 돼요. 날짜·번호·이름을 찾아 주고, 글자를 골라 직접 칸으로 바꿀 수도 있어요.<br>' +
      '④ 한글에서 미리 <b>{성명}</b>, <b>{동의=O}</b>처럼 칸을 써 두면 그대로 써요.<div style="margin-top:6px"><button class="btn sm pri" onclick="showHelp(\'hwp\')">🖼 그림으로 자세히 보기</button></div></div>';
  }
  s += '<div class="row"><button class="btn pri big" id="hwpUp">📤 한글 파일(.hwpx) 올리기</button><button class="btn" id="hwpSample">📥 예시 한글 양식 받기</button><button class="btn sm" id="impTpl2">📂 양식 파일 가져오기</button></div>';
  s += '<div id="hwpSaved" style="margin-top:10px"></div>';
  s += '</div>';
  if (ST.form) {
    const f = ST.form;
    s += '<div class="card"><div class="row"><h2 class="grow">📄 ' + h(ST.hwp.name) + '</h2><button class="btn sm" id="hwpSave">⭐ 내 양식으로 저장</button><button class="btn sm" id="hwpGet">📥 칸 넣은 한글 양식 받기</button></div>';
    s += '<div style="margin:8px 0"><b>찾은 칸 ' + f.fields.length + '개</b> ' + (f.fields.length ? f.fields.map(x => '<span class="chip">{' + h(x) + '}</span>').join(' ') : '<span class="tag warn">아직 칸이 없어요 → 아래에서 찾은 빈자리를 칸으로 바꾸거나 글자를 골라요</span>') + '</div>';
    const np = HWPX.pageCount(f);
    if (np > 1) {
      const cur = +ST.opts.hwpPages || 0;
      s += '<div class="notice warn" style="margin-bottom:8px"><b>이 양식은 ' + np + '쪽이에요.</b> 그대로 두면 한 사람당 ' + np + '쪽씩 나와요. 신청서 1쪽만 필요하면 아래에서 고르세요.' +
        '<div class="row" style="margin-top:6px"><span class="small">한 사람당</span><select id="hwpPages">' +
        '<option value="0"' + (cur ? '' : ' selected') + '>모든 쪽 (' + np + '쪽)</option>' +
        Array.from({ length: np - 1 }, (_, i) => '<option value="' + (i + 1) + '"' + (cur === i + 1 ? ' selected' : '') + '>앞의 ' + (i + 1) + '쪽만</option>').join('') +
        '</select></div></div>';
    }
    const sug = allSuggest();
    if (sug.length) {
      s += '<div class="notice info"><div class="row"><b class="grow">🔍 양식에서 빈자리 ' + sug.length + '곳을 찾았어요. 칸으로 바꿀까요?</b><button class="btn sm" id="sugNone">모두 끄기</button></div>' +
        '<div class="small mut" style="margin:4px 0 6px">칸 이름은 엑셀 열 제목이 돼요. 같은 이름은 한 번만 넣으면 여러 곳이 같이 채워져요. 이름을 고치거나 체크를 꺼도 돼요.</div>' +
        '<div class="sugl">' + sug.map((x, i) => '<label class="sugr"><input type="checkbox" data-sc="' + i + '" checked><span class="sw">' + h(x.where) + '</span><span class="mut">→</span><input type="text" data-sn="' + i + '" value="' + h(baseField(x.field)) + '">' + (/=/.test(x.field) ? '<span class="tag">' + h(x.field.split('=')[1]) + '이면 ■</span>' : '') + '</label>').join('') + '</div>' +
        '<div class="row" style="margin-top:8px"><button class="btn pri" id="sugApply">✅ 고른 것 칸으로 만들기</button></div></div>';
    }
    s += '<h3>문서 글자 <span class="mut small">— 바꿀 글자를 마우스로 끌어 고르거나(폰은 길게 눌러 고르기) 두 번 눌러요</span></h3>';
    s += '<div class="hwptext" id="hwpText">' + HWPX.formText(f).map(p => '<p>' + h(p).replace(/\{([^{}\n]{1,40})\}/g, '<span class="f">{$1}</span>') + '</p>').join('') + '</div>';
    s += '<div class="row" style="margin-top:8px"><button class="btn" id="markB">🏷 고른 글자를 칸으로</button><span class="mut small" id="selInfo">고른 글자: 없음</span>' + (ST.hwp.marks.length ? '<button class="btn sm" id="unmarkB">↶ 마지막 바꾸기 취소</button>' : '') + '</div>';
    s += '<div class="row" style="margin-top:14px"><button class="btn pri big" id="toStep2">다음: 명단 넣기 →</button></div></div>';
  }
  return s;
}
// 빈 양식 인식 + 채워진 예시 인식을 한 목록으로
function allSuggest() {
  if (!ST.form) return [];
  let a = [];
  try { a = HWPX.scanBlanks(ST.form); } catch (e) { console.warn(e); }
  autoSuggest().forEach(x => a.push({ kind: 'text', text: x.text, field: x.field, where: '채워진 글자 “' + x.text + '”' }));
  return a.slice(0, 60);
}
function autoSuggest() {
  if (!ST.form) return [];
  const txt = HWPX.formText(ST.form).join('\n');
  const out = [], seen = new Set();
  const add = (text, field) => { text = text.trim(); if (!text || seen.has(text) || /[{}]/.test(text)) return; seen.add(text); out.push({ text, field }); };
  let m;
  const dre = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g; while ((m = dre.exec(txt))) add(m[0], '날짜');
  const bre = /(생\s*년\s*월\s*일|생일)?\s*[:：]?\s*((?:19|20)\d{2}\s*[.\-\/]\s*\d{1,2}\s*[.\-\/]\s*\d{1,2}\.?)/g; while ((m = bre.exec(txt))) add(m[2], m[1] ? '생년월일' : '날짜');
  const nre = /제\s*([0-9]{2,4}\s*[-–]\s*[0-9]{1,4})\s*호/g; while ((m = nre.exec(txt))) add(m[1], '번호');
  const gre = /제?\s*(\d)\s*학년\s*(\d{1,2})\s*반/g; while ((m = gre.exec(txt))) add(m[0], '학년반');
  const LABELS = /^(서명|생년월일|생년|월일|주소|학교|학년|학년반|반|번호|전화|전화번호|연락처|보호자|관계|비고|서명|날짜|학력|지원자|학생|성명|이름|본인)$/;
  const sre = /(?:성[ \t]*명|이[ \t]*름)[ \t]*[:：]?[ \t]{0,2}([가-힣]{2,4}|[가-힣][ \t　]{1,2}[가-힣])(?![가-힣])/g; while ((m = sre.exec(txt))) { if (!LABELS.test(m[1].replace(/\s/g, ''))) add(m[1], '성명'); }
  const are = /(?<![가-힣])(최우수상|우수상|장려상|금상|은상|동상|대상|으뜸상|버금상|노력상|특별상|인기상)(?![가-힣])/g; while ((m = are.exec(txt))) add(m[1], '상명');
  return out.slice(0, 10);
}
async function loadHwp(h0) {
  try {
    busy('한글 파일을 읽는 중…');
    let form = await HWPX.openForm(h0.bytes);
    if (h0.marks && h0.marks.length) form = HWPX.markForm(form, h0.marks);
    ST.hwp = h0; ST.form = form; busy();
    render(); saveWork();
  } catch (e) { busy(); alert('한글 파일을 못 읽었어요: ' + e.message + '\n\n.hwp 파일이면 한글에서 [다른 이름으로 저장 → 한글 표준 문서(*.hwpx)]로 저장해서 올려 주세요.'); }
}
function bindHwp() {
  $('#hwpUp').onclick = async () => {
    const f = await pickFile('.hwpx,.hwp'); if (!f) return;
    if (/\.hwp$/i.test(f.name)) { alert('.hwp 파일은 바로 못 읽어요.\n한글에서 [파일 → 다른 이름으로 저장 → 파일 형식: 한글 표준 문서(*.hwpx)]로 저장해서 올려 주세요.'); return; }
    await loadHwp({ name: f.name.replace(/\.hwpx$/i, ''), bytes: await f.arrayBuffer(), marks: [] });
  };
  $('#hwpSample').onclick = async () => {
    const lines = [
      { text: '중학교 입학 배정 원서(예시)', align: 'CENTER', pt: 20, bold: true, font: 'HY견명조' }, { text: '' },
      { text: '학년 반 번호: {학년}학년 {반}반 {번}번' }, { text: '성명: {성명}      생년월일: {생년월일}' },
      { text: '보호자: {보호자}      연락처: {연락처}' }, { text: '주소: {주소}' }, { text: '' },
      { text: '개인정보 수집·이용 동의:  동의 {동의=O}   미동의 {동의=X}' }, { text: '' },
      { text: '위와 같이 원서를 제출합니다.', align: 'CENTER' }, { text: '{날짜}', align: 'CENTER' },
      { text: '보호자  {보호자}  (서명)', align: 'RIGHT' }, { text: '{학교명}장 귀하', align: 'LEFT', pt: 14, bold: true }
    ];
    download(await HWPX.simpleDoc(lines, { title: '예시 원서' }), '예시_원서_양식.hwpx');
    toast('예시 양식을 받았어요. 한글에서 열어 칸 쓰는 방법을 확인해 보세요.');
  };
  $('#impTpl2').onclick = importTpl;
  savedList().then(list => {
    const box = $('#hwpSaved'); if (!box) return;
    const hl = list.filter(x => x.mode === 'hwp');
    if (!hl.length) return;
    box.innerHTML = '<b class="small">내 한글 양식</b><div class="row" style="margin-top:6px">' + hl.map(x => '<span class="chip" data-hs="' + h(x.key) + '">⭐ ' + h(x.name) + ' <b data-hd="' + h(x.key) + '" title="지우기" style="color:var(--bad)">✕</b></span>').join('') + '</div>';
    $$('[data-hs]', box).forEach(c => c.onclick = async e => {
      if (e.target.dataset.hd) { if (confirm('지울까요?')) { await DB.del(e.target.dataset.hd); render(); } return; }
      const v = await DB.get(c.dataset.hs); if (v) await loadHwp(v.hwp);
    });
  });
  if (!ST.form) return;
  $('#toStep2').onclick = () => go(2);
  $('#hwpGet').onclick = async () => download(await HWPX.formFile(ST.form), ST.hwp.name + '_칸양식.hwpx');
  $('#hwpSave').onclick = async () => {
    const name = prompt('양식 이름', ST.hwp.name); if (!name) return;
    await DB.set('tpl:' + (ST.hwp.key || (ST.hwp.key = uid())), { name, mode: 'hwp', hwp: ST.hwp, savedAt: (new Date().getMonth() + 1) + '/' + new Date().getDate() });
    toast('⭐ 저장했어요'); saveWork(); render();
  };
  const sug = allSuggest();
  const sn = $('#sugNone'); if (sn) sn.onclick = () => $$('[data-sc]').forEach(c => c.checked = false);
  const hpSel = $('#hwpPages'); if (hpSel) hpSel.onchange = () => { ST.opts.hwpPages = +hpSel.value; saveWork(); toast(+hpSel.value ? '한 사람당 앞의 ' + hpSel.value + '쪽만 만들어요' : '모든 쪽을 만들어요'); };
  const sa = $('#sugApply'); if (sa) sa.onclick = () => {
    const batch = uid(); let n = 0;
    sug.forEach((x, i) => {
      if (!$('[data-sc="' + i + '"]').checked) return;
      const name = ($('[data-sn="' + i + '"]').value || '').replace(/[{}=]/g, '').trim(); if (!name) return;
      const old = baseField(x.field);
      const eq = x.field.indexOf('=') >= 0 ? '=' + x.field.split('=')[1] : '';
      const m = { batch, field: name + eq };
      if (x.cell) m.cell = x.cell; else { m.text = x.text; if (x.nth != null) m.nth = x.nth; }
      if (x.repl != null) m.repl = x.repl.split('{' + old + '=').join('{' + name + '=').split('{' + old + '}').join('{' + name + '}');
      ST.hwp.marks.push(m); n++;
    });
    if (!n) { toast('고른 것이 없어요'); return; }
    toast('🏷 ' + n + '곳을 칸으로 바꿨어요'); reMark();
  };
  hwpSel = '';
  $('#markB').onclick = () => { const selText = hwpSel; if (!selText) { alert('먼저 위 문서에서 칸으로 바꿀 글자를 끌어서 골라 주세요.'); return; } markText(selText); };
  const um = $('#unmarkB'); if (um) um.onclick = () => { const last = ST.hwp.marks.pop(); if (last && last.batch) ST.hwp.marks = ST.hwp.marks.filter(m => m.batch !== last.batch); reMark(); };
}
let hwpSel = '';
document.addEventListener('selectionchange', () => {
  const tx = $('#hwpText'); if (!tx) return;
  const sel = window.getSelection(); const s = String(sel || '').trim();
  if (s && tx.contains(sel.anchorNode)) { hwpSel = s.replace(/\n+/g, ' '); const si = $('#selInfo'); if (si) si.textContent = '고른 글자: “' + hwpSel.slice(0, 30) + '”'; }
});
function markText(text, field) {
  const guess = field || guessField(text);
  modal('<h2>“' + h(text.slice(0, 40)) + '” → 칸으로</h2><div class="mut small">문서 안의 같은 글자가 모두 이 칸으로 바뀌어요.</div>' +
    '<div class="row" style="margin:10px 0;gap:6px">' + FIELD_SUGGEST.map(f => '<span class="chip" data-f="' + f + '">' + f + '</span>').join('') + '</div>' +
    '<label class="f">칸 이름<input type="text" id="fname" value="' + h(guess) + '"></label>' +
    '<div class="row" style="margin-top:12px"><button class="btn pri" id="fok">바꾸기</button><button class="btn" data-close>취소</button></div>', m => {
    $$('[data-f]', m).forEach(c => c.onclick = () => { $('#fname', m).value = c.dataset.f; });
    $('#fok', m).onclick = () => { const f = $('#fname', m).value.replace(/[{}]/g, '').trim(); if (!f) return; ST.hwp.marks.push({ text, field: f }); m.remove(); reMark(); };
    setTimeout(() => $('#fname', m).focus(), 50);
  });
}
function guessField(t) {
  if (/^\d{4}\s*년/.test(t)) return '날짜';
  if (/^[가-힣]{2,4}$/.test(t.replace(/\s/g, ''))) return /상$/.test(t) ? '상명' : '성명';
  if (/학년/.test(t)) return '학년반';
  if (/^\d+\s*-\s*\d+$/.test(t)) return '번호';
  return '';
}
async function reMark() { await loadHwp(ST.hwp); }
