/* 상장·증서 만들기 — 바탕(상태·양식·그리기·글자 맞춤) */
'use strict';
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const h = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PX_MM = 96 / 25.4;               // 화면 1mm = 3.78px
const PT_MM = 25.4 / 72;               // 1pt = 0.3528mm
const uid = () => Math.random().toString(36).slice(2, 9);
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

/* ---------- 저장소 (기기 안 IndexedDB) ---------- */
const DB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((ok, no) => {
    const rq = indexedDB.open('cert-maker', 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore('kv'); };
    rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error);
  }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode); const st = t.objectStore('kv'); const r = fn(st); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); };
  return {
    get: k => tx('readonly', s => s.get(k)),
    set: (k, v) => tx('readwrite', s => s.put(v, k)),
    del: k => tx('readwrite', s => s.delete(k)),
    keys: () => tx('readonly', s => s.getAllKeys())
  };
})();
const LS = {
  get(k, d) { try { const v = localStorage.getItem('cert_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cert_' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- 글꼴: 화면용(css) ↔ 한글 파일용(hwp) ---------- */
const FONTS = [
  { id: 'hbatang', name: '함초롬바탕', hwp: '함초롬바탕', css: '"함초롬바탕","HCR Batang","Noto Serif KR","Nanum Myeongjo",serif' },
  { id: 'hmj', name: '휴먼명조', hwp: '휴먼명조', css: '"휴먼명조","HumanMyeongjo","Nanum Myeongjo","Noto Serif KR",serif' },
  { id: 'hygmj', name: 'HY견명조', hwp: 'HY견명조', css: '"HY견명조","HYGyeonMyeongJo","Noto Serif KR",serif' },
  { id: 'hysmj', name: 'HY신명조', hwp: 'HY신명조', css: '"HY신명조","HYSinMyeongJo","Nanum Myeongjo",serif' },
  { id: 'batang', name: '바탕', hwp: '바탕', css: '"바탕","Batang","Nanum Myeongjo",serif' },
  { id: 'gungsuh', name: '궁서', hwp: '궁서', css: '"궁서","Gungsuh","Song Myung",serif' },
  { id: 'hygs', name: 'HY궁서', hwp: 'HY궁서', css: '"HY궁서","HY궁서B","HYGungSo","Song Myung",serif' },
  { id: 'nmj', name: '나눔명조', hwp: '나눔명조', css: '"나눔명조","Nanum Myeongjo",serif' },
  { id: 'hdotum', name: '함초롬돋움', hwp: '함초롬돋움', css: '"함초롬돋움","HCR Dotum","Noto Sans KR",sans-serif' },
  { id: 'malgun', name: '맑은 고딕', hwp: '맑은 고딕', css: '"맑은 고딕","Malgun Gothic","Noto Sans KR",sans-serif' },
  { id: 'hyhead', name: 'HY헤드라인M', hwp: 'HY헤드라인M', css: '"HY헤드라인M","HYHeadLine M","Black Han Sans",sans-serif' },
  { id: 'hygt', name: 'HY견고딕', hwp: 'HY견고딕', css: '"HY견고딕","HYGyeonGothic","Noto Sans KR",sans-serif' },
  { id: 'pen', name: '나눔손글씨 펜', hwp: '나눔손글씨 펜', css: '"나눔손글씨 펜","Nanum Pen Script",cursive' }
];
const fontOf = id => FONTS.find(f => f.id === id) || FONTS[0];
const fontHave = {};
function checkFonts() {
  const c = document.createElement('canvas').getContext('2d');
  const s = '가나다라마바사 상장 ABCabc 123';
  FONTS.forEach(f => {
    const first = f.css.split(',')[0];
    let have = false;
    ['monospace', 'serif', 'sans-serif'].forEach(b => {
      c.font = '40px ' + b; const w0 = c.measureText(s).width;
      c.font = '40px ' + first + ',' + b; const w1 = c.measureText(s).width;
      if (Math.abs(w0 - w1) > 0.5) have = true;
    });
    fontHave[f.id] = have;
  });
}

/* ---------- 용지 ---------- */
const PAPERS = [
  { id: 'A4', name: 'A4 (210×297)', w: 210, h: 297 },
  { id: 'B5', name: 'B5 (182×257)', w: 182, h: 257 },
  { id: 'B4', name: 'B4 (257×364)', w: 257, h: 364 },
  { id: 'A3', name: 'A3 (297×420)', w: 297, h: 420 },
  { id: 'A5', name: 'A5 (148×210)', w: 148, h: 210 },
  { id: 'L', name: '상장 용지 국배판 (216×303)', w: 216, h: 303 },
  { id: 'C', name: '직접 입력', w: 0, h: 0 }
];

/* ---------- 기본 테두리 배경 (캔버스로 그려 PNG) ---------- */
function makeFrame(wmm, hmm, style) {
  const dpi = 150, k = dpi / 25.4;
  const W = Math.round(wmm * k), H = Math.round(hmm * k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = style === 'ivory' ? '#fffaf0' : '#ffffff'; g.fillRect(0, 0, W, H);
  const col = { gold: ['#b8892b', '#e2c46c'], navy: ['#1e3a6e', '#8fa8d6'], green: ['#2f6b4f', '#9cc9a8'], ivory: ['#8a6a2a', '#d9bf7c'] }[style] || ['#b8892b', '#e2c46c'];
  const m = 9 * k;
  g.strokeStyle = col[0]; g.lineWidth = 2.2 * k; g.strokeRect(m, m, W - 2 * m, H - 2 * m);
  g.strokeStyle = col[1]; g.lineWidth = 0.9 * k; g.strokeRect(m + 3 * k, m + 3 * k, W - 2 * m - 6 * k, H - 2 * m - 6 * k);
  g.strokeStyle = col[0]; g.lineWidth = 0.35 * k; g.strokeRect(m + 5 * k, m + 5 * k, W - 2 * m - 10 * k, H - 2 * m - 10 * k);
  // 모서리 장식
  const corner = (x, y, sx, sy) => {
    g.save(); g.translate(x, y); g.scale(sx, sy); g.strokeStyle = col[0]; g.lineWidth = 0.6 * k;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, (7 + i * 3.2) * k, 0, Math.PI / 2); g.stroke(); }
    g.fillStyle = col[0]; g.beginPath(); g.arc(0, 0, 2.6 * k, 0, Math.PI * 2); g.fill(); g.restore();
  };
  const c = m + 5 * k;
  corner(c, c, 1, 1); corner(W - c, c, -1, 1); corner(c, H - c, 1, -1); corner(W - c, H - c, -1, -1);
  // 위 가운데 장식
  g.strokeStyle = col[1]; g.lineWidth = 0.5 * k;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(W / 2, m + 5 * k, (24 - i * 4) * k, (2.4 - i * 0.35) * k, 0, 0, Math.PI * 2); g.stroke(); }
  return cv.toDataURL('image/png');
}

/* ---------- 기본 양식 8종 (A4 세로, mm·pt) ---------- */
function T(o) { return Object.assign({ id: uid(), type: 'text', font: 'hmj', pt: 16, bold: false, color: '#000000', align: 'center', indent: 0, line: 160, spacing: 0, vAlign: 'top', wrap: false, minPct: 55 }, o); }
const COMMON_FIELDS = ['학교명', '학교장', '날짜', '대회명', '과정명', '행사명', '기간', '위원회'];
function preset(kind) {
  const title = { 상장: '상장', 졸업장: '졸업장', 수료증: '수료증', 임명장: '임명장', 표창장: '표창장', 감사장: '감사장', 위촉장: '위촉장', 참가증: '참가증' }[kind] || '증서';
  // 관례: 번호는 왼쪽 위, 제목은 가운데, 상 이름은 왼쪽, 인적 사항은 오른쪽(줄 시작을 맞춰 왼쪽 정렬), 본문은 양쪽 맞춤 + 들여쓰기
  const narrow = title.length === 2;           // 상 장 처럼 두 글자는 폭을 좁게
  const it = [];
  it.push(T({ name: '번호', x: 26, y: 26, w: 90, h: 8, pt: 12, align: 'left', font: 'hbatang', text: '제 {번호} 호' }));
  it.push(T({ name: '제목', x: narrow ? 78 : 60, y: 44, w: narrow ? 54 : 90, h: 26, pt: 42, bold: true, align: 'distribute', font: 'hygmj', vAlign: 'center', text: title }));
  let who, body, extra = null, whoY = 96;
  const cls = '{학년}학년 {반}반\n성명  {성명}';
  switch (kind) {
    case '상장':
      extra = T({ name: '상 이름', x: 30, y: 82, w: 90, h: 12, pt: 22, bold: true, align: 'left', font: 'hmj', vAlign: 'center', text: '{상명}' });
      who = cls; whoY = 98;
      body = '위 어린이는 {대회명}에서 위와 같이 우수한 성적을 거두었으므로 이 상장을 주어 칭찬합니다.'; break;
    case '졸업장':
      who = '성명  {성명}\n생년월일  {생년월일}';
      body = '위 어린이는 우리 학교에서 초등학교의 모든 교육 과정을 마쳤으므로 이 졸업장을 줍니다.'; break;
    case '수료증':
      who = cls;
      body = '위 어린이는 {과정명}의 모든 과정을 성실히 마쳤으므로 이 증서를 줍니다.'; break;
    case '임명장':
      extra = T({ name: '직책', x: 30, y: 82, w: 90, h: 12, pt: 22, bold: true, align: 'left', font: 'hmj', vAlign: 'center', text: '{직책}' });
      who = cls; whoY = 98;
      body = '위 어린이를 {기간} 우리 학교 {직책}(으)로 임명합니다.'; break;
    case '표창장':
      who = cls;
      body = '위 어린이는 평소 {공적} 다른 어린이의 본보기가 되었으므로 이에 표창합니다.'; break;
    case '감사장':
      who = '{성명} 님';
      body = '귀하께서는 {내용} 우리 학교 교육 발전에 큰 도움을 주셨기에 깊은 감사의 마음을 담아 이 감사장을 드립니다.'; break;
    case '위촉장':
      who = '성명  {성명}';
      body = '귀하를 {위원회} 위원으로 위촉합니다.\n위촉 기간: {기간}'; break;
    case '참가증':
      who = cls;
      body = '위 어린이는 {행사명}에 성실하게 참가하였으므로 이 증서를 줍니다.'; break;
    default:
      who = '성명  {성명}'; body = '본문을 쓰세요.';
  }
  if (extra) it.push(extra);
  const wide = /생년월일/.test(who);
  it.push(T({ name: '인적 사항', x: wide ? 104 : 120, y: whoY, w: wide ? 80 : 64, h: 24, pt: 18, align: 'left', font: 'hmj', line: 170, text: who }));
  it.push(T({ name: '본문', x: 30, y: 134, w: 150, h: 64, pt: 19, align: 'justify', font: 'hmj', indent: 1, line: 210, wrap: true, text: body }));
  it.push(T({ name: '날짜', x: 40, y: 212, w: 130, h: 10, pt: 16, align: 'center', font: 'hmj', text: '{날짜}' }));
  it.push(T({ name: '학교장', x: 25, y: 232, w: 160, h: 16, pt: 24, bold: true, align: 'center', font: 'hygmj', vAlign: 'center', text: '{학교명}장' }));
  return {
    id: uid(), name: kind, kind, numKey: kind, paper: 'A4', w: 210, h: 297,
    bgPrint: true, offX: 0, offY: 0, frame: 'gold',
    pages: [{ bg: null, items: it }], assets: {}
  };
}
const KINDS = ['상장', '졸업장', '수료증', '임명장', '표창장', '감사장', '위촉장', '참가증'];
function blankTpl() {
  return { id: uid(), name: '빈 양식', kind: '빈 양식', numKey: '기타', paper: 'A4', w: 210, h: 297, bgPrint: true, offX: 0, offY: 0, frame: null, pages: [{ bg: null, items: [] }], assets: {} };
}

/* ---------- 상태 ---------- */
const ST = {
  step: 1,
  mode: 'hwp',             // hwp(학교 한글 양식, 기본) | design(앱에서 꾸미기)
  tpl: null,               // 디자인 양식
  hwp: null,               // { name, bytes(ArrayBuffer), marks:[{text,field}] }
  form: null,              // HWPX.openForm 결과 (메모리)
  cols: [], rows: [],      // 명단
  common: {},              // 모두 같은 값
  src: {},                 // 칸별 값 출처: 'list' | 'common' | 'auto'
  opts: { nameSpace: 'two', nameSpaceHwp: 'none', numStart: '' },
  cur: 0, sel: null, page: 0, preview: true, zoom: 0
};
let saveTimer = null;
function saveWork() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    DB.set('work', { mode: ST.mode, tpl: ST.tpl, hwp: ST.hwp, cols: ST.cols, rows: ST.rows, common: ST.common, src: ST.src, opts: ST.opts, step: ST.step }).catch(() => {});
  }, 400);
}

/* ---------- 칸(필드) ---------- */
const FIELD_RE = /\{([^{}\n]{1,40})\}/g;
function fieldsOfText(t, out) { let m; FIELD_RE.lastIndex = 0; while ((m = FIELD_RE.exec(t || ''))) { const f = m[1].trim(); if (!out.includes(f)) out.push(f); } return out; }
function baseField(f) { const m = f.match(/^(.+?)=(.+)$/); return m ? m[1].trim() : f; }
function tplFields() {
  const out = [];
  if (ST.mode === 'hwp') { (ST.form ? ST.form.fields : []).forEach(f => { const b = baseField(f); if (!out.includes(b)) out.push(b); }); return out; }
  if (!ST.tpl) return out;
  ST.tpl.pages.forEach(p => p.items.forEach(it => {
    if (it.type === 'text') fieldsOfText(it.text, []).forEach(f => { const b = baseField(f); if (!out.includes(b)) out.push(b); });
    if ((it.type === 'chars' || it.type === 'check') && it.field && !out.includes(it.field)) out.push(it.field);
  }));
  return out;
}
function defaultSrc(f) {
  if (f === '번호') return 'auto';
  if (COMMON_FIELDS.includes(f) || /날짜|일자|수여일/.test(f) && !/생년/.test(f)) return 'common';
  return 'list';
}
function srcOf(f) { return ST.src[f] || defaultSrc(f); }
const ALIAS = { 성명: ['이름', '학생명', '성 명', '학생 이름'], 이름: ['성명'], 상명: ['상', '상 이름', '등위', '수상', '상훈', '등급'], 등위: ['상명', '등급', '순위'], 학년: ['학 년'], 반: ['학급'], 번호: ['상장번호', '증서번호'] };
function colFor(f) {
  if (ST.cols.includes(f)) return f;
  const n = s => s.replace(/\s/g, '');
  let c = ST.cols.find(c => n(c) === n(f)); if (c) return c;
  const al = ALIAS[f] || []; c = ST.cols.find(c => al.some(a => n(a) === n(c)));
  return c || null;
}
function isDateField(f) { return /날짜|일자|수여일|임명일|발급일|졸업일|입학일|신청일|제출일|기간|작성일/.test(f) && !/생년|기간/.test(f); }
function fmtDate(v) {
  if (v == null) return '';
  const s = String(v).trim();
  let m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/);
  if (m) return m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일';
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '년 ' + (+m[1]) + '월 ' + (+m[2]) + '일'; }
  m = s.match(/^((?:19|20)\d{2})(\d{2})(\d{2})$/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일';
  return s;
}
function todayKo() { const d = new Date(); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
function nsKey() { return ST.mode === 'hwp' ? 'nameSpaceHwp' : 'nameSpace'; }
function nsMode() { return ST.opts[nsKey()] || (ST.mode === 'hwp' ? 'none' : 'two'); }
function spaceName(v) {
  const s = String(v || '').trim();
  if (!/^[가-힣]+$/.test(s)) return s;
  const mode = nsMode();
  // 두 글자만: 김　민 (석 자 이름과 폭이 같아요)
  if (mode === 'two' && s.length === 2) return s[0] + '　' + s[1];
  // 모두: 석 자는 홍 길 동, 두 자는 김　　민 → 폭이 같아요
  if (mode === 'all') { if (s.length === 2) return s[0] + '　　' + s[1]; if (s.length <= 4) return s.split('').join(' '); }
  return s;
}
// 상장 번호: 넣은 모양 그대로 이어 가기 (2027-15 → 16, 2027-015 → 016)
function serial(i) {
  const st = String(ST.opts.numStart || '').trim();
  const m = st.match(/^(.*?)(\d+)(\D*)$/);
  if (!m) return st;
  const n = parseInt(m[2], 10) + i;
  return m[1] + String(n).padStart(m[2].length, '0') + m[3];
}
const YES = ['o', '○', 'ㅇ', '◯', 'v', '✓', '✔', '예', '네', '동의', '동의함', 'y', 'yes', '1', 'true', '참석', '해당'];
const NO = ['x', '×', '✕', '아니오', '아니요', '미동의', '동의안함', '비동의', 'n', 'no', '0', 'false', '불참', '해당없음'];
const yn = v => { const s = String(v || '').trim().toLowerCase().replace(/\s/g, ''); return YES.includes(s) ? 'Y' : NO.includes(s) ? 'N' : null; };
function eqVal(a, b) { a = String(a || '').trim(); b = String(b || '').trim(); if (a === b) return true; const x = yn(a), y = yn(b); return !!x && x === y; }

function rawVal(f, row, i) {
  const s = srcOf(f);
  if (f === '번호' && s === 'auto') return serial(i);
  if (s === 'common') return ST.common[f] != null ? ST.common[f] : '';
  const c = colFor(f);
  if (c && row) return row[c] == null ? '' : String(row[c]);
  if (ST.common[f] != null && ST.common[f] !== '') return ST.common[f];
  return '';
}
// 칸 값 (꾸밈 적용)
function valueOf(f, row, i) {
  const m = f.match(/^(.+?)=(.+)$/);
  if (m) return eqVal(rawVal(m[1].trim(), row, i), m[2]) ? '■' : '□';
  let v = rawVal(f, row, i);
  if (/^(성명|이름|학생명)$/.test(f)) v = spaceName(v);
  if (isDateField(f) || /생년월일|생일/.test(f)) v = fmtDate(v);
  return v;
}
function fillText(t, row, i) { return String(t || '').replace(FIELD_RE, (all, f) => valueOf(f.trim(), row, i)); }
function emptyFields(row, i) {
  return tplFields().filter(f => f !== '번호' && String(rawVal(f, row, i)).trim() === '');
}

/* ---------- 그리기 ---------- */
const ALIGN_CSS = { left: 'left', center: 'center', right: 'right', justify: 'justify', distribute: 'justify' };
function textStyle(it, pt) {
  return 'font-family:' + fontOf(it.font).css.replace(/"/g, "'") + ';font-size:' + pt + 'pt;font-weight:' + (it.bold ? 700 : 400) + ';color:' + (it.color || '#000') +
    ';line-height:' + (it.line || 160) + '%;letter-spacing:' + ((it.spacing || 0) / 100) + 'em;text-align:' + ALIGN_CSS[it.align || 'left'] +
    ';justify-content:' + ({ top: 'flex-start', center: 'center', bottom: 'flex-end' }[it.vAlign || 'top']) + ';';
}
// 글자 html (문단별 p). mark: 칸 표시용 함수
function paraHtml(it, text, pt) {
  const ind = (it.indent || 0) * pt * PT_MM;
  return String(text).split('\n').map(line => {
    if (it.align === 'distribute') {
      const chars = Array.from(line.replace(/\s+/g, ''));
      return '<p class="dist">' + (chars.length > 1 ? chars.map(c => '<span>' + h(c) + '</span>').join('') : '<span style="margin:auto">' + h(line) + '</span>') + '</p>';
    }
    return '<p style="text-indent:' + r1(ind) + 'mm">' + (line === '' ? '&#8203;' : h(line)) + '</p>';
  }).join('');
}
function itemText(it, row, i) {
  if (it.type === 'check') return eqVal(rawVal(it.field, row, i), it.match || 'O') ? (it.mark || '✔') : '';
  if (it.type === 'chars') return String(valueOf(it.field, row, i) || '').replace(/\s/g, '');
  return row === undefined ? it.text : fillText(it.text, row, i);
}

/* 글자 맞춤: 상자를 넘치면 줄이기 (결과는 기억) */
const fitCache = new Map();
function fitPt(it, text) {
  if (it.type !== 'text' && it.type !== 'check') return { pt: it.pt, cut: false };
  const key = [it.w, it.h, it.font, it.pt, it.bold, it.line, it.spacing, it.align, it.indent, it.wrap, it.minPct, text].join('|');
  if (fitCache.has(key)) return fitCache.get(key);
  const box = $('#measure');
  const W = it.w * 0.97, H = it.h * 0.97;     // 한글 프로그램과의 작은 차이를 위한 여유 3%
  box.innerHTML = '<div style="width:' + W + 'mm;height:' + H + 'mm;position:relative"><div class="tx' + (it.wrap ? '' : ' nw') + '" style="display:block;height:auto;' + textStyle(it, it.pt) + '"></div></div>';
  const outer = box.firstChild, tx = outer.firstChild;
  const fits = pt => {
    tx.style.fontSize = pt + 'pt';
    tx.innerHTML = paraHtml(it, text, pt);
    if (it.align === 'distribute') { tx.style.whiteSpace = 'nowrap'; }
    const ow = outer.clientWidth, oh = outer.clientHeight;
    let wide = tx.scrollWidth;
    if (it.align === 'distribute') { // 글자 사이를 벌리기 전 폭
      const sp = $$('span', tx); let sum = 0; sp.forEach(s => sum += s.getBoundingClientRect().width); wide = sum * 1.04;
    }
    return tx.scrollHeight <= oh + 0.5 && wide <= ow + 0.5;
  };
  let res;
  if (!text || fits(it.pt)) res = { pt: it.pt, cut: false };
  else {
    const min = Math.max(4, it.pt * (it.minPct || 55) / 100);
    let lo = min, hi = it.pt;
    if (!fits(lo)) res = { pt: r1(lo), cut: true };
    else {
      for (let k = 0; k < 12 && hi - lo > 0.1; k++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      res = { pt: Math.floor(lo * 10) / 10, cut: false };
    }
  }
  res.shrunk = res.pt < it.pt - 0.05;
  fitCache.set(key, res);
  box.innerHTML = '';
  return res;
}

function assetUrl(id) { const a = ST.tpl && ST.tpl.assets[id]; return a ? a.data : ''; }
const frameCache = {};
function bgUrl(pg) {
  if (pg.bg) return assetUrl(pg.bg);
  if (ST.tpl.frame) {
    const k = ST.tpl.frame + '_' + ST.tpl.w + 'x' + ST.tpl.h;
    return frameCache[k] || (frameCache[k] = makeFrame(ST.tpl.w, ST.tpl.h, ST.tpl.frame));
  }
  return '';
}
// 한 쪽 그리기. opt: {edit, row, i, print, showBg}
function pageHtml(pg, opt) {
  const tp = ST.tpl;
  const showBg = opt.print ? tp.bgPrint : true;
  const bg = showBg ? bgUrl(pg) : '';
  const off = opt.print ? 'transform:translate(' + (tp.offX || 0) + 'mm,' + (tp.offY || 0) + 'mm);' : '';
  let s = '<div class="page" style="width:' + tp.w + 'mm;height:' + tp.h + 'mm">';
  if (bg) s += '<img class="bgimg' + (!opt.print && !tp.bgPrint ? ' ghost' : '') + '" src="' + bg + '" alt="">';
  s += '<div style="position:absolute;inset:0;' + off + '">';
  pg.items.forEach(it => {
    const st = 'left:' + it.x + 'mm;top:' + it.y + 'mm;width:' + it.w + 'mm;height:' + it.h + 'mm;';
    const cls = 'it' + (opt.edit && ST.sel === it.id ? ' sel' : '');
    let inner = '', warn = false;
    if (it.type === 'image') inner = it.src ? '<img src="' + assetUrl(it.src) + '" alt="">' : '<div style="width:100%;height:100%;border:1px dashed #999;display:grid;place-items:center;font-size:9pt;color:#888">그림</div>';
    else if (it.type === 'chars') {
      const v = Array.from(opt.row === undefined ? (it.field || '') : (itemText(it, opt.row, opt.i) || ''));
      const n = it.cells || 6; let cells = '';
      for (let k = 0; k < n; k++) cells += '<span>' + h(v[k] || '') + '</span>';
      inner = '<div class="cells" style="' + textStyle(it, it.pt) + '">' + cells + '</div>';
      if (v.length > n) warn = true;
    } else {
      const usePrev = opt.row !== undefined;
      const text = usePrev ? itemText(it, opt.row, opt.i) : (it.type === 'check' ? (it.mark || '✔') : (it.text || ''));
      const f = usePrev ? fitPt(it, text) : { pt: it.pt };
      if (f.cut) warn = true;
      let html = paraHtml(it, text, f.pt);
      if (!usePrev && opt.edit) html = html.replace(/\{([^{}\n]{1,40})\}/g, '<span class="fld">{$1}</span>');
      inner = '<div class="tx' + (it.wrap ? '' : ' nw') + '" style="' + textStyle(it, f.pt) + '">' + html + '</div>';
    }
    if (opt.edit) inner += '<i class="h se" data-h="se"></i><i class="h e" data-h="e"></i><i class="h s" data-h="s"></i><span class="lab">' + h(it.name || labelOf(it)) + '</span>';
    s += '<div class="' + cls + (warn && opt.edit ? ' warn' : '') + '" data-id="' + it.id + '" style="' + st + '">' + inner + '</div>';
  });
  s += '</div></div>';
  return s;
}
function labelOf(it) { return { text: '글상자', image: '그림', chars: '한 칸 한 글자', check: '체크' }[it.type] || '상자'; }

/* 넘침 점검 (사람별) */
function overflowOf(row, i) {
  const out = [];
  if (ST.mode !== 'design' || !ST.tpl) return out;
  ST.tpl.pages.forEach(pg => pg.items.forEach(it => {
    if (it.type === 'text') { const f = fitPt(it, itemText(it, row, i)); if (f.cut) out.push(it.name || '글상자'); else if (f.pt < it.pt * 0.75) out.push((it.name || '글상자') + '(많이 작아짐)'); }
    if (it.type === 'chars') { const v = itemText(it, row, i); if (Array.from(v).length > (it.cells || 6)) out.push((it.name || '칸 글자') + '(칸 모자람)'); }
  }));
  return out;
}
