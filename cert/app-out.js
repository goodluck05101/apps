/* 상장·증서 만들기 — 명단 · 받기 · 시작 */
'use strict';

/* =========================================================
   2단계: 명단
   ========================================================= */
function listFields() { return tplFields().filter(f => srcOf(f) === 'list'); }
function step2Html() {
  if (!ready1()) return '<div class="card"><h2>먼저 1단계에서 양식을 골라 주세요</h2><button class="btn pri" onclick="go(1)">← 1단계로</button></div>';
  const fs = tplFields();
  let s = '<div class="card"><h2>📋 명단</h2><div class="mut small">엑셀 서식을 받아 채운 뒤 올리면 끝이에요. 앱에서는 빈칸 고치기 정도만 해요.</div>';
  s += '<div class="row" style="margin-top:12px"><button class="btn pri big bigbtn" id="xlsGet"><span>📥 엑셀 서식 받기</span><span class="hint">이 양식에 맞는 칸이 첫 줄에 들어 있어요</span></button>' +
    '<button class="btn pri big bigbtn" id="xlsUp"><span>📤 채운 엑셀 올리기</span><span class="hint">.xlsx · .xls · .csv</span></button></div>';
  s += '<details class="more"><summary>다른 방법 (붙여넣기 · 예시 명단 · 비우기)</summary><div class="row" style="margin-top:8px"><button class="btn sm" id="pasteB">📋 엑셀에서 복사해 붙여넣기</button><button class="btn sm" id="sampleB">🧪 예시 명단으로 해 보기</button>' + (ST.rows.length ? '<button class="btn sm danger" id="clearB">명단 비우기</button>' : '') + '</div></details>';
  s += '</div>';
  // 칸 설정
  s += '<div class="card"><h2>🧩 칸마다 값 넣는 곳</h2><div class="mut small">학교명·날짜처럼 모두 같은 값은 여기서 한 번만 넣어요. (엑셀 서식의 “공통” 시트에서 넣어도 돼요)</div>';
  s += '<div class="tbl-wrap" style="margin-top:8px;max-height:none"><table class="t"><tr><th>칸</th><th>값 넣는 곳</th><th>값 / 엑셀 열</th></tr>';
  fs.forEach(f => {
    const src = srcOf(f);
    const opts = [['list', '명단'], ['common', '모두 같은 값']]; if (f === '번호') opts.push(['auto', '자동 번호']);
    let v = '';
    if (src === 'common') {
      if (isDateField(f)) v = '<input type="text" data-cm="' + h(f) + '" value="' + h(ST.common[f] || '') + '" placeholder="2027년 2월 14일" style="min-width:160px"> <input type="date" data-cmd="' + h(f) + '" style="width:44px;padding:4px" title="달력에서 고르기">';
      else v = '<input type="text" data-cm="' + h(f) + '" value="' + h(ST.common[f] || '') + '" style="min-width:180px" placeholder="모두에게 같이 들어갈 값">';
      if (!String(ST.common[f] || '').trim()) v += ' <span class="tag warn">비어 있음</span>';
    } else if (src === 'auto') v = '<span class="mut small">아래 “상장 번호”에서 시작 번호를 정해요</span>';
    else { const c = colFor(f); v = ST.rows.length ? (c ? '<span class="tag ok">엑셀 “' + h(c) + '” 열</span>' : '<span class="tag bad">엑셀에 이 열이 없어요</span> ' + (ST.cols.length ? '<select data-map="' + h(f) + '"><option value="">열 고르기…</option>' + ST.cols.map(c => '<option>' + h(c) + '</option>').join('') + '</select>' : '')) : '<span class="mut small">엑셀에서 채워요</span>'; }
    s += '<tr><td><b>{' + h(f) + '}</b></td><td>' + seg('src:' + f, src, opts) + '</td><td>' + v + '</td></tr>';
  });
  s += '</table></div>';
  // 옵션
  s += '<div class="pgrid" style="margin-top:12px;align-items:end">';
  s += '<div><div class="small mut">이름 띄우기 (성명 칸)</div>' + seg(nsKey(), nsMode(), [['none', '안 함'], ['two', '두 글자만 (김　민)'], ['all', '모두 (홍 길 동 · 김　　민)']]) + '</div>';
  if (fs.includes('번호')) {
    const nk = numKey(); const mem = LS.get('num_' + nk, null);
    s += '<div><label class="f">상장 번호 시작 (넣은 모양 그대로 이어져요)<input type="text" id="numStart" value="' + h(ST.opts.numStart || '') + '" placeholder="2027-15 또는 2027-015"></label>' +
      '<div class="small mut">→ ' + h(serial(0)) + ', ' + h(serial(1)) + ', ' + h(serial(2)) + ' … ' + (mem ? '· “' + h(nk) + '” 다음 번호 ' + h(mem) + ' 기억 중' : '') + '</div></div>';
  }
  s += '</div></div>';
  // 명단 표
  s += '<div class="card"><div class="row"><h2 class="grow">👥 명단 ' + ST.rows.length + '명</h2>' + warnSummary() + '</div>';
  if (!ST.rows.length) s += '<div class="notice info">아직 명단이 없어요. 위에서 <b>엑셀 서식 받기</b> → 채우기 → <b>채운 엑셀 올리기</b> 순서로 해 주세요.</div>';
  else s += tableHtml();
  s += '<div class="row" style="margin-top:12px"><button class="btn" onclick="go(1)">← 양식</button><span class="grow"></span><button class="btn pri big" id="toStep3" ' + (ST.rows.length || !listFields().length ? '' : 'disabled') + '>다음: 미리보기·파일 받기 →</button></div></div>';
  return s;
}
function numKey() { return ST.mode === 'design' ? (ST.tpl.numKey || ST.tpl.kind || '기타') : ('한글:' + (ST.hwp ? ST.hwp.name : '')); }
let warnCache = null;
function warnings() {
  if (warnCache) return warnCache;
  warnCache = ST.rows.map((r, i) => ({ empty: emptyFields(r, i).filter(f => srcOf(f) === 'list'), over: overflowOf(r, i) }));
  return warnCache;
}
function commonEmpty() { return tplFields().filter(f => srcOf(f) === 'common' && !String(ST.common[f] || '').trim()); }
function warnSummary() {
  if (!ST.rows.length) return '';
  const w = warnings(); const e = w.filter(x => x.empty.length).length, o = w.filter(x => x.over.length).length;
  if (!e && !o) return '<span class="tag ok">✔ 빈칸·넘침 없음</span>';
  return (e ? '<span class="tag warn">빈칸 ' + e + '명</span> ' : '') + (o ? '<span class="tag warn">글 넘침 ' + o + '명</span>' : '');
}
function tableHtml() {
  const w = warnings();
  const cols = ST.cols;
  let s = '<div class="tbl-wrap" style="margin-top:8px"><table class="t"><tr><th>#</th>' + cols.map(c => '<th>' + h(c) + '</th>').join('') + '<th>알림</th><th></th></tr>';
  ST.rows.forEach((r, i) => {
    const ww = w[i]; const bad = ww.empty.length || ww.over.length;
    const emptyCols = ww.empty.map(f => colFor(f));
    s += '<tr class="' + (bad ? 'w' : '') + '"><td>' + (i + 1) + '</td>' + cols.map(c => '<td class="' + (emptyCols.includes(c) ? 'empty' : '') + '"><input data-r="' + i + '" data-c="' + h(c) + '" value="' + h(r[c] == null ? '' : r[c]) + '"></td>').join('');
    let note = '';
    if (ww.empty.length) note += '<span class="chip warn" data-go="' + i + '">빈칸: ' + h(ww.empty.join(', ')) + '</span> ';
    if (ww.over.length) note += '<span class="chip warn" data-go="' + i + '">넘침: ' + h(ww.over.join(', ')) + '</span>';
    s += '<td>' + (note || '<span class="tag ok">✔</span>') + '</td><td><button class="btn sm danger" data-delr="' + i + '" title="이 줄 지우기">✕</button></td></tr>';
  });
  s += '</table></div><div class="small mut" style="margin-top:6px">노란 칸은 비어 있어요. 바로 고치거나 엑셀에서 고쳐 다시 올려도 돼요. 넘침은 글자를 자동으로 줄였는데 많이 작아진 경우예요 → 문구를 줄이거나 1단계에서 글상자를 넓혀 주세요. 알림을 누르면 그 학생 미리보기로 가요.</div>';
  return s;
}
function bind2() {
  if (!ready1()) return;
  const refresh = () => { warnCache = null; render(); saveWork(); };
  $('#xlsGet').onclick = xlsTemplate;
  $('#xlsUp').onclick = async () => { const f = await pickFile('.xlsx,.xls,.csv,.xlsm'); if (f) { await readXls(f); refresh(); } };
  $('#pasteB').onclick = () => modal('<h2>엑셀에서 복사해 붙여넣기</h2><div class="mut small">첫 줄은 칸 이름(성명, 학년 …)이어야 해요.</div><textarea id="pt" rows="10" style="margin-top:8px"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="ptOk">넣기</button><button class="btn" data-close>취소</button></div>', m => {
    $('#ptOk', m).onclick = () => { const aoa = $('#pt', m).value.replace(/\r/g, '').split('\n').filter(l => l.trim()).map(l => l.split('\t')); setRows(aoa); m.remove(); refresh(); };
  });
  $('#sampleB').onclick = () => { setRows(sampleAoa()); refresh(); toast('예시 명단 5명을 넣었어요'); };
  const cb = $('#clearB'); if (cb) cb.onclick = () => { if (confirm('명단을 비울까요?')) { ST.rows = []; ST.cols = []; refresh(); } };
  $$('[data-seg]').forEach(b => b.onclick = () => {
    const k = b.dataset.seg;
    if (k.startsWith('src:')) ST.src[k.slice(4)] = b.dataset.v;
    else ST.opts[k] = b.dataset.v;
    refresh();
  });
  $$('[data-cm]').forEach(i => i.oninput = () => { ST.common[i.dataset.cm] = i.value; if (i.dataset.cm === '학교명') LS.set('school', i.value); warnCache = null; saveWork(); });
  $$('[data-cmd]').forEach(i => i.onchange = () => { const v = fmtDate(i.value); ST.common[i.dataset.cmd] = v; $('[data-cm="' + i.dataset.cmd + '"]').value = v; saveWork(); });
  $$('[data-map]').forEach(sl => sl.onchange = () => { const f = sl.dataset.map, c = sl.value; if (!c) return; ST.rows.forEach(r => { r[f] = r[c]; }); if (!ST.cols.includes(f)) ST.cols.push(f); refresh(); });
  const ns = $('#numStart'); if (ns) ns.onchange = () => { ST.opts.numStart = ns.value.trim(); refresh(); };
  $$('[data-r]').forEach(i => i.onchange = () => { ST.rows[+i.dataset.r][i.dataset.c] = i.value; warnCache = null; saveWork(); const sc = window.scrollY; render(); window.scrollTo(0, sc); });
  $$('[data-delr]').forEach(b => b.onclick = () => { ST.rows.splice(+b.dataset.delr, 1); refresh(); });
  $$('[data-go]').forEach(c => c.onclick = () => { ST.cur = +c.dataset.go; go(3); });
  const t3 = $('#toStep3'); if (t3) t3.onclick = () => go(3);
}
function setRows(aoa) {
  aoa = aoa.filter(r => r.some(c => String(c == null ? '' : c).trim() !== ''));
  if (!aoa.length) { alert('읽을 내용이 없어요'); return; }
  const head = aoa[0].map(c => String(c == null ? '' : c).trim());
  const cols = []; head.forEach((c, i) => { let n = c || ('열' + (i + 1)); while (cols.includes(n)) n += '_'; cols.push(n); });
  ST.cols = cols;
  ST.rows = aoa.slice(1).map(r => { const o = {}; cols.forEach((c, i) => { let v = r[i]; o[c] = v == null ? '' : String(v).trim(); }); return o; });
  ST.cur = 0; warnCache = null;
}
async function readXls(file) {
  try {
    let wb;
    if (/\.csv$/i.test(file.name)) {
      const buf = new Uint8Array(await file.arrayBuffer()); let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { text = new TextDecoder('euc-kr').decode(buf); }
      wb = XLSX.read(text.replace(/^﻿/, ''), { type: 'string' });
    } else wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: true });
    const name = wb.SheetNames.find(n => n === '명단') || wb.SheetNames[0];
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' });
    setRows(aoa);
    // 공통 시트
    const cs = wb.SheetNames.find(n => n === '공통');
    if (cs) {
      XLSX.utils.sheet_to_json(wb.Sheets[cs], { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' }).slice(1).forEach(r => {
        const k = String(r[0] || '').replace(/[{}]/g, '').trim(), v = String(r[1] || '').trim();
        if (!k) return;
        if (k === '상장 시작 번호' || k === '시작 번호') { if (v) ST.opts.numStart = v; return; }
        ST.common[k] = isDateField(k) ? fmtDate(v) : v;
        if (!ST.src[k] && defaultSrc(k) !== 'common' && v) ST.src[k] = 'common';
      });
    }
    // 엑셀 열이 있으면 명단에서 가져오기로
    tplFields().forEach(f => { if (srcOf(f) === 'common' && colFor(f) && !(cs && ST.common[f])) ST.src[f] = 'list'; });
    toast('📤 ' + ST.rows.length + '명을 읽었어요');
  } catch (e) { alert('엑셀을 못 읽었어요: ' + e.message); }
}
function xlsTemplate() {
  const lf = listFields();
  const wb = XLSX.utils.book_new();
  const head = lf.length ? lf : ['성명'];
  const ws = XLSX.utils.aoa_to_sheet([head]);
  ws['!cols'] = head.map(f => ({ wch: Math.max(10, f.length * 2 + 4) }));
  XLSX.utils.book_append_sheet(wb, ws, '명단');
  const common = tplFields().filter(f => srcOf(f) === 'common');
  const cm = [['항목', '값']].concat(common.map(f => [f, ST.common[f] || '']));
  if (tplFields().includes('번호')) cm.push(['상장 시작 번호', ST.opts.numStart || '']);
  const ws2 = XLSX.utils.aoa_to_sheet(cm); ws2['!cols'] = [{ wch: 16 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, ws2, '공통');
  const help = [['쓰는 법'], ['1. “명단” 시트 첫 줄(칸 이름)은 그대로 두고, 둘째 줄부터 한 사람씩 채워요.'], ['2. “공통” 시트에는 모두 같은 값(학교명, 날짜 등)을 넣어요. 비워 두면 앱에서 넣은 값이 쓰여요.'],
    ['3. 동의 같은 체크 칸은 O 또는 X 로 써요. (예, 동의, V 도 알아들어요)'], ['4. 날짜는 2027-02-14 처럼 써도 “2027년 2월 14일”로 바뀌어 들어가요.'], ['5. 저장한 뒤 앱의 [채운 엑셀 올리기]로 올려요.']];
  const ws3 = XLSX.utils.aoa_to_sheet(help); ws3['!cols'] = [{ wch: 80 }];
  XLSX.utils.book_append_sheet(wb, ws3, '쓰는 법');
  const name = (ST.mode === 'design' ? ST.tpl.name : ST.hwp.name) + '_명단서식.xlsx';
  XLSX.writeFile(wb, name);
  toast('📥 엑셀 서식을 받았어요. 채워서 [채운 엑셀 올리기]로 올려 주세요.');
}
function sampleAoa() {
  const lf = listFields(); const head = lf.length ? lf : ['성명'];
  const S = { 성명: ['김민', '이서연', '박지호', '최하늘', '정우진'], 이름: ['김민', '이서연', '박지호', '최하늘', '정우진'], 학년: ['6', '6', '6', '6', '6'], 반: ['1', '1', '2', '2', '3'], 번: ['3', '12', '7', '21', '15'],
    상명: ['최우수상', '우수상', '우수상', '장려상', '장려상'], 등위: ['1등', '2등', '2등', '3등', '3등'], 생년월일: ['2014-03-02', '2014-05-19', '2014-07-07', '2014-10-30', '2015-01-12'],
    직책: ['전교 어린이 회장', '전교 어린이 부회장', '학급 회장', '학급 부회장', '선도 위원'], 동의: ['O', 'O', 'X', 'O', 'O'], 보호자: ['김철수', '이영희', '박민수', '최수진', '정대호'],
    연락처: ['010-1234-5678', '010-2345-6789', '010-3456-7890', '010-4567-8901', '010-5678-9012'], 주소: ['○○시 ○○로 1', '○○시 ○○로 22', '○○시 ○○길 3', '○○시 ○○로 45', '○○시 ○○길 67'],
    공적: ['친구를 배려하고 봉사 활동에 앞장서', '학급 일을 책임감 있게 맡아', '바른 생활 태도로', '어려운 친구를 도와', '환경 보호에 힘써'],
    내용: ['녹색어머니회 활동으로 학생들의 안전한 등굣길을 지켜 주셨고', '도서관 봉사로 책 읽는 학교를 만들어 주셨고', '재능 기부 수업으로', '학교 행사에 아낌없이 도와주셔서', '방과후 활동을 지원해 주셔서'] };
  const aoa = [head];
  for (let i = 0; i < 5; i++) aoa.push(head.map(f => (S[f] || S[baseField(f)] || [])[i] || (f + (i + 1))));
  return aoa;
}

/* =========================================================
   3단계: 미리보기 · 받기
   ========================================================= */
function people() { return ST.rows.length ? ST.rows : (listFields().length ? [] : [{}]); }
function step3Html() {
  if (!ready1()) return '<div class="card"><h2>먼저 1단계에서 양식을 골라 주세요</h2><button class="btn pri" onclick="go(1)">← 1단계로</button></div>';
  const ps = people();
  if (!ps.length) return '<div class="card"><h2>명단이 없어요</h2><button class="btn pri" onclick="go(2)">← 2단계에서 명단 넣기</button></div>';
  if (ST.cur >= ps.length) ST.cur = 0;
  const w = ST.rows.length ? warnings() : [];
  let s = '<div class="editor"><div class="desk">';
  s += '<div class="prevbar"><button class="btn" id="p0">◀</button><select id="psel">' + ps.map((r, i) => '<option value="' + i + '" ' + (i === ST.cur ? 'selected' : '') + '>' + h(personName(i) || ('#' + (i + 1))) + (w[i] && (w[i].empty.length || w[i].over.length) ? ' ⚠' : '') + '</option>').join('') + '</select><button class="btn" id="p1">▶</button><span class="tag">' + (ST.cur + 1) + ' / ' + ps.length + '</span></div>';
  const ce = commonEmpty();
  if (ce.length) s += '<div class="notice">모두에게 들어갈 값이 비어 있어요: <b>' + h(ce.join(', ')) + '</b> <button class="btn sm" onclick="go(2)">2단계에서 넣기</button></div>';
  if (w[ST.cur] && (w[ST.cur].empty.length || w[ST.cur].over.length)) s += '<div class="notice">' + (w[ST.cur].empty.length ? '빈칸: <b>' + h(w[ST.cur].empty.join(', ')) + '</b> ' : '') + (w[ST.cur].over.length ? '글 넘침: <b>' + h(w[ST.cur].over.join(', ')) + '</b>' : '') + ' <button class="btn sm" onclick="go(2)">명단에서 고치기</button> <button class="btn sm" onclick="go(1)">양식 고치기</button></div>';
  s += '<div class="stage" id="pstage"></div></div>';
  s += '<div class="side card"><h2>📦 파일 받기</h2><div class="mut small">' + ps.length + '명 · ' + (ST.mode === 'design' ? h(ST.tpl.name) : h(ST.hwp.name)) + '</div>';
  s += '<div style="display:grid;gap:8px;margin-top:12px">';
  s += '<button class="btn pri big bigbtn" id="outAll"><span>📄 한글 파일 받기 (전원 한 파일)</span><span class="hint">1명 = 1쪽. 행정실에 그대로 드리면 돼요</span></button>';
  s += '<button class="btn big bigbtn" id="outZip"><span>🗂 사람별 한글 파일 (ZIP)</span><span class="hint">“번호_이름.hwpx” 로 한 사람씩</span></button>';
  if (ST.mode === 'design') {
    s += '<button class="btn big bigbtn" id="outPrint"><span>🖨 바로 인쇄 · PDF 저장</span><span class="hint">인쇄 창에서 “PDF로 저장”을 고르면 PDF 파일</span></button>';
    s += '<details class="more"><summary>더 보기</summary><div style="display:grid;gap:8px;margin-top:8px">';
    s += '<button class="btn bigbtn" id="outImg"><span>🖼 그림 고정형 한글 파일</span><span class="hint">한글에서 글자 위치가 조금 어긋날 때. 화면과 똑같이 찍히지만 글자는 못 고쳐요</span></button>';
    s += '<button class="btn bigbtn" id="outOne"><span>📄 지금 보는 사람만 한글 파일</span></button>';
    s += '</div></details>';
  } else s += '<div class="small mut">인쇄는 받은 한글 파일을 한글에서 열어 해 주세요.</div>';
  if (tplFields().includes('번호') && ST.rows.length) s += '<div class="notice info small" style="margin:6px 0 0">상장 번호: <b>' + h(serial(0)) + '</b> ~ <b>' + h(serial(ps.length - 1)) + '</b><br>파일을 받으면 다음 시작 번호 <b>' + h(serial(ps.length)) + '</b>를 기억해요.</div>';
  s += '</div><div class="row" style="margin-top:14px"><button class="btn" onclick="go(2)">← 명단</button><button class="btn" onclick="go(1)">← 양식 고치기</button></div></div></div>';
  return s;
}
function bind3() {
  const ps = people(); if (!ready1() || !ps.length) return;
  const show = () => {
    const st = $('#pstage'); if (!st) return;
    if (ST.mode === 'design') {
      const t = ST.tpl;
      const k = Math.min((st.clientWidth - 16) / (t.w * PX_MM), window.innerWidth > 980 ? (window.innerHeight - 200) / (t.h * PX_MM) : 9);
      st.innerHTML = t.pages.map(pg => '<div style="width:' + (t.w * PX_MM * k) + 'px;height:' + (t.h * PX_MM * k) + 'px;margin:0 auto 12px"><div style="transform:scale(' + k + ');transform-origin:0 0;width:' + t.w + 'mm">' + pageHtml(pg, { row: ps[ST.cur], i: ST.cur, print: true }) + '</div></div>').join('');
      st.style.display = 'block';
    } else {
      const fn = f => valueOf(f, ps[ST.cur], ST.cur);
      st.innerHTML = '<div class="textprev">' + HWPX.formText(ST.form).map(p => h(p).replace(/\{([^{}\n]{1,40})\}/g, (a, f) => { const v = fn(f.trim()); return '<span class="v' + (String(v).trim() ? '' : ' empty') + '">' + (String(v).trim() ? h(v) : '{' + h(f) + '}') + '</span>'; })).join('\n') + '</div><div class="small mut" style="text-align:center;margin-top:6px">글자만 미리 보여 줘요. 표·서식은 한글 파일에서 원래 모양 그대로 나와요.</div>';
      st.style.display = 'block';
    }
  };
  show();
  $('#psel').onchange = e => { ST.cur = +e.target.value; render(); };
  $('#p0').onclick = () => { ST.cur = (ST.cur - 1 + ps.length) % ps.length; render(); };
  $('#p1').onclick = () => { ST.cur = (ST.cur + 1) % ps.length; render(); };
  $('#outAll').onclick = () => outHwp('all');
  $('#outZip').onclick = () => outHwp('zip');
  if (ST.mode === 'design') {
    $('#outPrint').onclick = doPrint;
    $('#outImg').onclick = () => outHwp('img');
    $('#outOne').onclick = () => outHwp('one');
  }
}

/* ---------- 한글 파일 만들기 ---------- */
const ALIGN_HWP = { left: 'LEFT', center: 'CENTER', right: 'RIGHT', justify: 'JUSTIFY', distribute: 'DISTRIBUTE' };
const VAL_HWP = { top: 'TOP', center: 'CENTER', bottom: 'BOTTOM' };
function b64ToBytes(dataUrl) { const b = atob(dataUrl.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function extOf(dataUrl) { return /^data:image\/jpe?g/.test(dataUrl) ? 'jpg' : 'png'; }
function designPages(row, i, images) {
  const t = ST.tpl, out = [];
  t.pages.forEach(pg => {
    const items = [];
    if (t.bgPrint) { const u = bgUrl(pg); if (u) { const k = 'bg:' + (pg.bg || 'frame'); if (!images[k]) images[k] = { data: b64ToBytes(u), ext: extOf(u) }; items.push({ type: 'image', key: k, x: 0, y: 0, w: t.w, h: t.h, behind: true }); } }
    pg.items.forEach(it => {
      if (it.type === 'image') { if (it.src && t.assets[it.src]) { const k = 'img:' + it.src; if (!images[k]) images[k] = { data: b64ToBytes(t.assets[it.src].data), ext: extOf(t.assets[it.src].data) }; items.push({ type: 'image', key: k, x: it.x, y: it.y, w: it.w, h: it.h }); } return; }
      const font = fontOf(it.font).hwp;
      if (it.type === 'chars') {
        const v = Array.from(itemText(it, row, i)); const n = it.cells || 6, cw = it.w / n;
        for (let k = 0; k < n; k++) items.push({ type: 'text', x: r1(it.x + k * cw), y: it.y, w: r1(cw), h: it.h, vAlign: 'CENTER', paras: [{ text: v[k] || '', align: 'CENTER', font, pt: it.pt, bold: it.bold, color: it.color, line: 100 }] });
        return;
      }
      const text = itemText(it, row, i);
      const f = fitPt(it, text);
      const pt = f.pt, line = it.line || 160;
      // 한글은 줄 간격을 글자 아래에 두므로, 화면(위아래 반씩)과 맞추려고 반만큼 내려 줘요
      const dy = (line / 100 - 1) / 2 * pt * PT_MM;
      const paras = String(text).split('\n').map(p => ({
        text: it.align === 'distribute' ? p.replace(/\s+/g, '') : p,
        align: ALIGN_HWP[it.align || 'left'], indentMm: (it.indent || 0) * pt * PT_MM, line,
        font, pt, bold: it.bold, color: it.color, spacing: it.spacing || 0
      }));
      items.push({ type: 'text', x: it.x, y: r1(it.y + Math.max(0, dy)), w: it.w, h: it.h, vAlign: VAL_HWP[it.vAlign || 'top'], paras });
    });
    out.push({ items });
  });
  return out;
}
function fileBase() { return (ST.mode === 'design' ? ST.tpl.name : ST.hwp.name).replace(/[\\/:*?"<>|]/g, '_'); }
function personFile(r, i) {
  const n = valueOf('성명', r, i) || valueOf('이름', r, i) || ('사람' + (i + 1));
  return String(i + 1).padStart(2, '0') + '_' + String(n).replace(/[\s　]/g, '').replace(/[\\/:*?"<>|]/g, '_') + '.hwpx';
}
async function outHwp(kind) {
  const ps = people();
  try {
    busy('한글 파일을 만드는 중… (' + ps.length + '명)');
    await new Promise(r => setTimeout(r, 30));
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    if (ST.mode === 'design') {
      const t = ST.tpl;
      if (kind === 'img') {
        const images = {}, pages = [];
        for (let i = 0; i < ps.length; i++) for (const pg of t.pages) {
          const url = await renderCanvas(pg, ps[i], i);
          const k = 'p' + pages.length; images[k] = { data: b64ToBytes(url), ext: 'png' };
          pages.push({ items: [{ type: 'image', key: k, x: 0, y: 0, w: t.w, h: t.h, behind: true }] });
          busy('그림으로 만드는 중… ' + (i + 1) + '/' + ps.length);
        }
        download(await HWPX.design({ pageW: t.w, pageH: t.h, title: t.name, images, pages }), fileBase() + '_그림고정_' + stamp + '.hwpx');
      } else if (kind === 'zip') {
        const zip = new JSZip();
        for (let i = 0; i < ps.length; i++) {
          const images = {}; const pages = designPages(ps[i], i, images);
          zip.file(personFile(ps[i], i), await HWPX.design({ pageW: t.w, pageH: t.h, title: t.name, images, pages }));
        }
        download(await zip.generateAsync({ type: 'blob' }), fileBase() + '_사람별_' + stamp + '.zip');
      } else {
        const list = kind === 'one' ? [ST.cur] : ps.map((r, i) => i);
        const images = {}; let pages = [];
        list.forEach(i => { pages = pages.concat(designPages(ps[i], i, images)); });
        const name = kind === 'one' ? personFile(ps[ST.cur], ST.cur).replace('.hwpx', '') + '_' + fileBase() + '.hwpx' : fileBase() + '_' + ps.length + '명_' + stamp + '.hwpx';
        download(await HWPX.design({ pageW: t.w, pageH: t.h, title: t.name, images, pages, preview: list.map(i => itemsPlain(ps[i], i)).join('\n') }), name);
      }
    } else {
      const fns = ps.map((r, i) => f => valueOf(f, r, i));
      const form = HWPX.keepPages(ST.form, +ST.opts.hwpPages || 0);
      if (kind === 'zip') {
        const zip = new JSZip();
        for (let i = 0; i < ps.length; i++) zip.file(personFile(ps[i], i), await HWPX.fillOne(form, fns[i]));
        download(await zip.generateAsync({ type: 'blob' }), fileBase() + '_사람별_' + stamp + '.zip');
      } else download(await HWPX.fillMany(form, fns), fileBase() + '_' + ps.length + '명_' + stamp + '.hwpx');
    }
    busy();
    afterOut(ps.length);
  } catch (e) { busy(); console.error(e); alert('만들다가 문제가 생겼어요: ' + e.message); }
}
function itemsPlain(r, i) { return ST.tpl.pages.map(pg => pg.items.filter(x => x.type === 'text').map(x => itemText(x, r, i)).join(' ')).join(' '); }
function afterOut(n) {
  if (!tplFields().includes('번호') || srcOf('번호') !== 'auto' || !ST.rows.length) { toast('✅ 파일을 받았어요. 다운로드 폴더를 확인해 주세요.'); return; }
  const key = 'num_' + numKey(), prev = LS.get(key, null), next = serial(n);
  LS.set(key, next);
  toast('✅ 파일을 받았어요. 다음 상장 번호는 ' + h(next) + '부터 이어져요.', '번호 기억 취소', () => { if (prev) LS.set(key, prev); else localStorage.removeItem('cert_' + key); toast('번호 기억을 되돌렸어요'); });
}

/* ---------- 바로 인쇄 ---------- */
async function doPrint() {
  const ps = people(), t = ST.tpl;
  busy('인쇄 준비 중…');
  await new Promise(r => setTimeout(r, 30));
  const pa = $('#printArea');
  let html = '';
  ps.forEach((r, i) => t.pages.forEach(pg => { html += pageHtml(pg, { row: r, i, print: true }); }));
  pa.innerHTML = html;
  $('#pageStyle').textContent = '@page{size:' + t.w + 'mm ' + t.h + 'mm;margin:0}';
  await Promise.all($$('img', pa).map(im => im.decode ? im.decode().catch(() => {}) : 0));
  if (document.fonts) await document.fonts.ready;
  busy();
  setTimeout(() => { window.print(); afterOut(ps.length); }, 60);
}
window.addEventListener('afterprint', () => { $('#printArea').innerHTML = ''; });

/* ---------- 그림 고정형: 캔버스로 직접 그리기 ---------- */
function loadImg(src) { return new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }); }
async function renderCanvas(pg, row, i) {
  const t = ST.tpl, dpi = 200, k = dpi / 25.4;
  const cv = document.createElement('canvas'); cv.width = Math.round(t.w * k); cv.height = Math.round(t.h * k);
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  if (t.bgPrint) { const u = bgUrl(pg); if (u) { const im = await loadImg(u); im && g.drawImage(im, 0, 0, cv.width, cv.height); } }
  for (const it of pg.items) {
    if (it.type === 'image') { if (it.src) { const im = await loadImg(assetUrl(it.src)); if (im) { const s = Math.min(it.w / im.width, it.h / im.height); const w = im.width * s, hh = im.height * s; g.drawImage(im, (it.x + (it.w - w) / 2) * k, (it.y + (it.h - hh) / 2) * k, w * k, hh * k); } } continue; }
    if (it.type === 'chars') {
      const v = Array.from(itemText(it, row, i)); const n = it.cells || 6, cw = it.w / n;
      g.font = (it.bold ? '700 ' : '400 ') + (it.pt * PT_MM * k) + 'px ' + fontOf(it.font).css; g.fillStyle = it.color || '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let q = 0; q < n; q++) if (v[q]) g.fillText(v[q], (it.x + cw * q + cw / 2) * k, (it.y + it.h / 2) * k);
      continue;
    }
    const text = itemText(it, row, i); const f = fitPt(it, text);
    drawTextBox(g, it, text, f.pt, k);
  }
  return cv.toDataURL('image/png');
}
function drawTextBox(g, it, text, pt, k) {
  const fpx = pt * PT_MM * k, lh = fpx * (it.line || 160) / 100;
  g.font = (it.bold ? '700 ' : '400 ') + fpx + 'px ' + fontOf(it.font).css;
  g.fillStyle = it.color || '#000'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const ls = (it.spacing || 0) / 100 * fpx;
  try { g.letterSpacing = ls + 'px'; } catch (e) {}
  const W = it.w * k, ind = (it.indent || 0) * fpx;
  const lines = [];
  String(text).split('\n').forEach(para => {
    if (it.align === 'distribute') { lines.push({ words: [para.replace(/\s+/g, '')], last: true, first: true, dist: true }); return; }
    const words = para.split(' ');
    let cur = [], first = true;
    const width = ws => g.measureText(ws.join(' ')).width;
    words.forEach(w => {
      const lim = W - (first ? ind : 0);
      if (!cur.length) { cur = [w]; return; }
      if (it.wrap && width(cur.concat(w)) > lim) { lines.push({ words: cur, first }); first = false; cur = [w]; }
      else cur.push(w);
    });
    lines.push({ words: cur, first, last: true });
  });
  const total = lines.length * lh, H = it.h * k;
  let y0 = it.y * k + (it.vAlign === 'center' ? (H - total) / 2 : it.vAlign === 'bottom' ? H - total : 0);
  lines.forEach((ln, n) => {
    const base = y0 + n * lh + (lh - fpx) / 2 + fpx * 0.86;
    const x0 = it.x * k + (ln.first ? ind : 0), avail = W - (ln.first ? ind : 0);
    if (ln.dist) {
      const ch = Array.from(ln.words[0]); if (!ch.length) return;
      if (ch.length === 1) { g.textAlign = 'center'; g.fillText(ch[0], it.x * k + W / 2, base); g.textAlign = 'left'; return; }
      const ws = ch.map(c => g.measureText(c).width), sum = ws.reduce((a, b) => a + b, 0), gap = (W - sum) / (ch.length - 1);
      let x = it.x * k; ch.forEach((c, q) => { g.fillText(c, x, base); x += ws[q] + gap; }); return;
    }
    const s = ln.words.join(' '), w = g.measureText(s).width;
    if (it.align === 'justify' && !ln.last && ln.words.length > 1) {
      const ww = ln.words.map(x => g.measureText(x).width), sum = ww.reduce((a, b) => a + b, 0), gap = (avail - sum) / (ln.words.length - 1);
      let x = x0; ln.words.forEach((x1, q) => { g.fillText(x1, x, base); x += ww[q] + gap; }); return;
    }
    const x = it.align === 'center' ? x0 + (avail - w) / 2 : it.align === 'right' ? x0 + avail - w : x0;
    g.fillText(s, x, base);
  });
  try { g.letterSpacing = '0px'; } catch (e) {}
}

/* ---------- 쓰는 법 ---------- */
/* ---------- 쓰는 법 (그림 설명) ---------- */
const HELP_CSS = '<style>' +
  '.hp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px}.hp-tabs button{flex:1 1 auto}' +
  '.hp-sec{display:none}.hp-sec.on{display:block}' +
  '.hp-step{display:flex;gap:10px;align-items:flex-start;margin:10px 0}.hp-n{flex:0 0 28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:800;background:var(--ac);color:#000}' +
  '.hp-doc{background:#fff;color:#111;border-radius:6px;padding:10px 12px;font-family:"Nanum Myeongjo",serif;font-size:13px;line-height:1.7;border:1px solid #ccc;word-break:keep-all}' +
  '.hp-doc b.f{background:#fde68a;color:#7c2d12;padding:0 3px;border-radius:3px;font-family:monospace;font-weight:700}' +
  '.hp-doc table{border-collapse:collapse;width:100%}.hp-doc td{border:1px solid #888;padding:3px 6px;word-break:keep-all}.hp-doc td.lb{white-space:nowrap;background:#f3f4f6;width:1%}' +
  '.hp-arrow{text-align:center;font-size:20px;margin:4px 0}' +
  '.hp-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}@media(max-width:560px){.hp-two{grid-template-columns:1fr}}' +
  '.hp-win{border:1px solid #999;border-radius:6px;overflow:hidden;background:#f3f4f6;color:#111;font-size:12px}.hp-win .bar{background:#2b5797;color:#fff;padding:4px 8px;font-weight:700}' +
  '.hp-win .bd{padding:8px}.hp-win .sel{background:#2563eb;color:#fff;padding:1px 4px;border-radius:3px}.hp-win .box{border:1px solid #9ca3af;background:#fff;padding:2px 6px;border-radius:3px;display:inline-block}' +
  '.hp-xl{border-collapse:collapse;font-size:12px;background:#fff;color:#111}.hp-xl td,.hp-xl th{border:1px solid #a3a3a3;padding:2px 8px}.hp-xl th{background:#e5e7eb}.hp-xl .hd{background:#dcfce7;font-weight:700}' +
  '.hp-rule{width:100%;border-collapse:collapse;font-size:13px}.hp-rule td{border-bottom:1px solid var(--line);padding:6px 4px;vertical-align:top}.hp-rule td:first-child{white-space:nowrap;font-family:monospace;color:var(--ac2);font-weight:700}' +
  '.hp-modal .card{max-width:720px}' +
  '</style>';
function showHelp(tab) {
  const T1 = '<div class="hp-sec" data-hs="start">' +
    '<p>이 앱은 <b>엑셀 명단 한 장</b>으로 상장·증서·원서를 <b>한 사람에 한 쪽씩</b> 한꺼번에 만들어 <b>한글 파일(.hwpx)</b>로 줘요. 교무행정사님께 그대로 드리면 돼요.</p>' +
    '<div class="hp-step"><div class="hp-n">1</div><div><b>양식 고르기</b><br><span class="small">· 학교에서 쓰던 <b>한글 양식</b>(원서·동의서·상장)이 있으면 → “📄 우리 학교 한글 양식으로” (추천)<br>· 학교 양식이 없으면 → “🎨 앱에서 새로 꾸미기”</span></div></div>' +
    '<div class="hp-step"><div class="hp-n">2</div><div><b>명단 넣기</b><br><span class="small"><b>엑셀 서식 받기</b> → 엑셀에서 채우기 → <b>채운 엑셀 올리기</b>. 앱에서 하나하나 치지 않아도 돼요.</span></div></div>' +
    '<div class="hp-step"><div class="hp-n">3</div><div><b>미리 보고 파일 받기</b><br><span class="small">학생별로 넘겨 보며 빈칸·넘침을 확인하고 <b>한글 파일 받기</b>. 바로 인쇄나 PDF도 돼요.</span></div></div>' +
    '<div class="notice info small">위 단계 버튼(① ② ③)을 누르면 언제든 앞 단계로 돌아가 고칠 수 있어요. 하던 일은 이 기기에 자동 저장돼요.</div></div>';

  const T2 = '<div class="hp-sec" data-hs="design">' +
    '<div class="hp-step"><div class="hp-n">1</div><div><b>기본 양식 고르기</b><br><span class="small">상장·졸업장·수료증·임명장·표창장·감사장·위촉장·참가증 8가지가 있어요. 학교 상장 PDF나 사진을 배경으로 깔고 그 위에 글상자만 놓을 수도 있어요.</span></div></div>' +
    '<div class="hp-step"><div class="hp-n">2</div><div><b>글상자 옮기고 고치기</b><br><span class="small">· 글상자를 끌어서 옮겨요. 가운데에 오면 안내선이 보여요.<br>· 방향키로 0.5mm, Shift+방향키로 5mm씩 움직여요.<br>· 오른쪽 칸에서 문구·글꼴·크기·굵게·정렬·줄 간격·자간을 고쳐요.<br>· 본문은 <b>양쪽 맞춤 + 어절 단위 줄바꿈 + 첫 줄 들여쓰기</b>예요. 넘치면 글자가 알아서 작아져요.</span></div></div>' +
    '<div class="hp-step"><div class="hp-n">3</div><div><b>명단 칸 넣기</b><br><span class="small">문구 안에 <b>{성명}</b>, <b>{상명}</b>처럼 중괄호로 쓰면 그 자리에 엑셀 값이 들어가요. 오른쪽의 칸 단추를 눌러도 넣어져요.</span></div></div>' +
    '<div class="hp-doc" style="text-align:center">제 <b class="f">{번호}</b> 호<div style="font-size:22px;font-weight:800;letter-spacing:18px;margin:6px 0">상장</div><div style="text-align:left;font-weight:700"><b class="f">{상명}</b></div><div style="text-align:left;margin-left:55%"><b class="f">{학년}</b>학년 <b class="f">{반}</b>반<br>성명 <b class="f">{성명}</b></div><div style="text-align:justify;text-indent:1em;margin:6px 0">위 어린이는 <b class="f">{대회명}</b>에서 위와 같이 우수한 성적을 거두었으므로 이 상장을 주어 칭찬합니다.</div><b class="f">{날짜}</b><div style="font-weight:800;margin-top:4px"><b class="f">{학교명}</b>장</div></div>' +
    '<div class="hp-step"><div class="hp-n">4</div><div><b>테두리·학교 마크·직인</b><br><span class="small">“그림 넣기”로 학교 마크나 직인 그림을 놓아요. 테두리는 기본 4가지가 있고 내 그림도 깔 수 있어요. 이미 테두리가 인쇄된 상장 용지라면 배경을 <b>“화면에만 (글자만 인쇄)”</b>으로 두세요.</span></div></div>' +
    '<div class="hp-step"><div class="hp-n">5</div><div><b>⭐ 내 양식으로 저장</b><br><span class="small">한 번 맞춰 두면 내년에도 그대로 써요. “양식 파일 내보내기”로 다른 컴퓨터에 옮길 수 있어요.</span></div></div></div>';

  const T3 = '<div class="hp-sec" data-hs="hwp">' +
    '<p class="small">학교마다, 해마다 다른 원서·동의서·상장은 <b>학교에서 쓰던 한글 파일을 그대로</b> 써요. 표·줄 간격·테두리·학교 마크 그림은 원본 그대로 두고 <b>글자만</b> 학생마다 바꿔 넣어요.</p>' +
    '<div class="hp-step"><div class="hp-n">1</div><div><b>한글에서 HWPX로 저장하기</b> <span class="tag warn">중요</span><br><span class="small">예전 .hwp 파일은 앱이 읽을 수 없어요. 한 번만 .hwpx로 저장해 주세요.</span></div></div>' +
    '<div class="hp-win"><div class="bar">한글 — 다른 이름으로 저장하기</div><div class="bd">① 위 메뉴 <span class="sel">파일</span> → <span class="sel">다른 이름으로 저장하기</span> (단축키 <b>Alt+V</b>)<br>② 아래쪽 <b>파일 형식</b> 상자를 눌러 <span class="sel">한글 표준 문서 (*.hwpx)</span> 고르기<div style="margin:6px 0">파일 이름: <span class="box">2027 배정원서</span>&nbsp; 파일 형식: <span class="box">한글 표준 문서 (*.hwpx) ▾</span></div>③ <b>저장</b></div></div>' +
    '<div class="small mut" style="margin-top:4px">원서 말고 다른 서식(명부·안내문)이 같은 파일에 들어 있으면, 원서 쪽만 남기고 저장하면 더 깔끔해요.</div>' +
    '<div class="hp-step"><div class="hp-n">2</div><div><b>그대로 올리면 앱이 빈자리를 찾아요</b><br><span class="small">📤 한글 파일 올리기 → 앱이 아래 같은 빈자리를 찾아 “칸으로 바꿀까요?” 하고 보여 줘요. 칸 이름을 고치거나 체크를 끄고 <b>✅ 고른 것 칸으로 만들기</b>.</span></div></div>' +
    '<div class="hp-two"><div><div class="small mut">학교 양식 (빈칸 그대로)</div><div class="hp-doc"><table><tr><td class="lb">성 명</td><td></td><td class="lb">성별</td><td>남 · 여</td></tr><tr><td class="lb">생년월일</td><td colspan="3">년 &nbsp;&nbsp; 월 &nbsp;&nbsp; 일생</td></tr></table><div style="margin-top:6px">동의 여부 □동의 □미동의</div><div style="margin-top:4px">(&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)초등학교장</div></div></div>' +
    '<div><div class="small mut">앱이 찾은 빈자리</div><div class="hp-doc" style="font-family:inherit;font-size:12px"><div>☑ “성 명” 옆 빈칸 → <b class="f">성명</b></div><div>☑ 성별 고르기 “남 · 여” → <b class="f">성별</b></div><div>☑ “생년월일” 칸의 날짜 빈칸 → <b class="f">생년월일</b></div><div>☑ 체크 칸 “□동의” → <b class="f">동의</b> (O이면 ■)</div><div>☑ 체크 칸 “□미동의” → <b class="f">동의</b> (X이면 ■)</div><div>☑ 괄호 빈칸 “( )초등학교” → <b class="f">초등학교명</b></div></div></div></div>' +
    '<div class="hp-arrow">⬇ 학생마다</div>' +
    '<div class="hp-doc"><table><tr><td class="lb">성 명</td><td>홍길동</td><td class="lb">성별</td><td>■남 · □여</td></tr><tr><td class="lb">생년월일</td><td colspan="3">2014년 3월 2일생</td></tr></table><div style="margin-top:6px">동의 여부 ■동의 □미동의</div><div style="margin-top:4px">고흥동초등학교장</div></div>' +
    '<div class="notice small">못 찾은 곳은 아래 “문서 글자”에서 글자를 끌어 골라 <b>🏷 고른 글자를 칸으로</b>. 작년 이름이 적힌 파일이면 이름·날짜·번호를 골라 칸으로 바꾸면 돼요. 잘못 바꿨으면 <b>↶ 마지막 바꾸기 취소</b>.</div>' +
    '<div class="hp-step"><div class="hp-n">3</div><div><b>(직접 하고 싶으면) 한글에서 {칸 이름} 쓰기</b><br><span class="small">한글에서 바뀔 자리에 중괄호로 칸 이름을 써서 저장해 올려도 돼요. 칸 이름이 곧 엑셀의 열 제목이에요.</span></div></div>' +
    '<table class="hp-rule">' +
    '<tr><td>{성명}</td><td>엑셀 “성명” 열의 값. 같은 칸을 여러 군데 써도 <b>모두</b> 바뀌어요.</td></tr>' +
    '<tr><td>{생년월일}</td><td>2014-03-02, 2014.3.2, 20140302 어떻게 적어도 “2014년 3월 2일”로 맞춰요. 날짜·졸업일·신청일 칸도 같아요.</td></tr>' +
    '<tr><td>{동의=O}</td><td>엑셀 “동의” 값이 O(예·동의·V)면 <b>■</b>, 아니면 <b>□</b>. 반대 칸은 <b>{동의=X}</b>.</td></tr>' +
    '<tr><td>{성별=남}</td><td>값이 “남”일 때만 ■. 여러 개 중 고르는 칸에 써요.</td></tr>' +
    '<tr><td>{학교명}</td><td>모두에게 똑같은 값은 2단계에서 “모두 같은 값”으로 한 번만 넣어요.</td></tr></table>' +
    '<div class="small mut">중괄호는 반각 { }로, 칸 이름 안에는 띄어쓰기를 넣지 마세요.</div>' +
    '<div class="hp-step"><div class="hp-n">4</div><div><b>받는 파일</b><br><span class="small">· <b>전원 한 파일</b>: 한 사람에 원서 한 벌씩 이어 붙인 한글 파일 하나<br>· <b>사람별 파일(ZIP)</b>: “01_홍길동.hwpx”처럼 한 사람에 한 파일을 묶은 ZIP<br>· ⭐ <b>내 양식으로 저장</b>해 두면 내년엔 올리기만 하면 돼요. <b>📥 칸 넣은 한글 양식 받기</b>로 칸이 들어간 한글 파일도 받을 수 있어요.</span></div></div></div>';

  const T4 = '<div class="hp-sec" data-hs="excel">' +
    '<div class="hp-step"><div class="hp-n">1</div><div><b>📥 엑셀 서식 받기</b><br><span class="small">양식에 쓴 칸 이름이 그대로 열 제목이 된 엑셀이 내려받아져요.</span></div></div>' +
    '<table class="hp-xl"><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th></tr><tr><th>1</th><td class="hd">학년</td><td class="hd">반</td><td class="hd">성명</td><td class="hd">상명</td><td class="hd">생년월일</td></tr><tr><th>2</th><td>6</td><td>1</td><td>홍길동</td><td>최우수상</td><td>2014-03-02</td></tr><tr><th>3</th><td>6</td><td>1</td><td>김민</td><td>우수상</td><td>2014.5.7</td></tr></table>' +
    '<div class="hp-step"><div class="hp-n">2</div><div><b>채우기</b><br><span class="small">· <b>명단</b> 시트: 한 줄에 한 사람. 나이스에서 복사해 붙여도 돼요.<br>· <b>공통</b> 시트: 학교명·날짜·대회명·상장 시작 번호처럼 모두 같은 값.<br>· 열 순서는 바꿔도 되고, 필요 없는 열이 더 있어도 괜찮아요.</span></div></div>' +
    '<div class="hp-step"><div class="hp-n">3</div><div><b>📤 채운 엑셀 올리기</b><br><span class="small">빈칸은 노랗게 보이고 “빈칸·넘침” 알림을 누르면 그 학생으로 바로 가요. 빈칸만 앱 표에서 고쳐도 돼요.</span></div></div>' +
    '<h3>상장 번호</h3><p class="small">시작 번호를 <b>2027-15</b>로 쓰면 16, 17…로, <b>2027-015</b>로 쓰면 016, 017…로 넣은 모양 그대로 이어져요. 파일을 받으면 다음 번호를 양식 종류별로 기억해서 다음에 자동으로 채워 줘요(고칠 수 있어요).</p>' +
    '<h3>이름 띄우기</h3><p class="small">상장에서는 흔히 두 글자 이름을 “김　민”처럼 띄워 석 자 이름과 폭을 맞춰요. 2단계에서 <b>안 함 / 두 글자만 / 모두</b>를 고를 수 있어요. 원서(한글 양식)는 기본이 “안 함”이에요.</p></div>';

  const T5 = '<div class="hp-sec" data-hs="faq">' +
    '<h3>한글에서 열었더니 글자 밑에 파란 점선이 있어요</h3><p class="small">한글의 맞춤법 표시예요. 화면에만 보이고 인쇄되지 않아요. 보기 싫으면 한글의 [도구 → 맞춤법 도우미]를 끄세요.</p>' +
    '<h3>테두리가 인쇄된 상장 용지에 뽑고 싶어요</h3><p class="small">1단계 오른쪽 “종이·배경”에서 배경을 <b>화면에만</b>으로 바꾸면 글자만 인쇄돼요. 프린터마다 조금 밀리면 <b>인쇄 위치 보정</b>(mm)으로 맞춰요.</p>' +
    '<h3>글꼴이 다르게 보여요</h3><p class="small">한글 파일에는 고른 글꼴 이름이 들어가요. 교무행정사님 컴퓨터에 그 글꼴이 있으면 똑같이 나와요. 함초롬바탕·HY견명조처럼 한글에 기본으로 있는 글꼴이 가장 안전해요.</p>' +
    '<h3>한글 파일을 고치지 않고 그대로 뽑고 싶어요</h3><p class="small">3단계의 <b>그림 고정형</b>은 쪽 전체를 그림으로 넣어서 어느 컴퓨터에서나 화면과 똑같이 나와요. 대신 글자를 고칠 수 없어요.</p>' +
    '<h3>다른 컴퓨터에서도 쓰고 싶어요</h3><p class="small">자료는 이 기기에만 저장돼요. “양식 파일 내보내기”로 저장해 옮기고 “양식 파일 가져오기”로 열어요.</p></div>';

  const tabs = [['start', '🚀 처음'], ['design', '🎨 상장 꾸미기'], ['hwp', '📄 한글 원서 양식'], ['excel', '📋 엑셀 명단'], ['faq', '💬 자주 묻는 것']];
  const m = modal(HELP_CSS + '<div class="row"><h2 class="grow">❓ 사용 방법</h2><button class="btn sm" data-close>닫기 ✕</button></div>' +
    '<div class="hp-tabs">' + tabs.map(t => '<button class="btn sm" data-ht="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    T1 + T2 + T3 + T4 + T5 +
    '<div class="row" style="margin-top:12px"><span class="grow"></span><button class="btn pri" data-close>알겠어요</button></div>', mm => {
    const show = k => { mm.querySelectorAll('.hp-sec').forEach(x => x.classList.toggle('on', x.dataset.hs === k)); mm.querySelectorAll('[data-ht]').forEach(b => b.classList.toggle('pri', b.dataset.ht === k)); mm.querySelector('.card').scrollTop = 0; };
    mm.querySelectorAll('[data-ht]').forEach(b => b.onclick = () => show(b.dataset.ht));
    show(typeof tab === 'string' ? tab : (ST.mode === 'hwp' && ST.step === 1 ? 'hwp' : ST.step === 2 ? 'excel' : 'start'));
  });
  m.classList.add('hp-modal');
}

/* ---------- 시작 ---------- */
(async function init() {
  paintDots(); checkFonts();
  if (document.fonts) document.fonts.ready.then(() => { checkFonts(); fitCache.clear(); if (ST.step === 1 && ST.tpl) { drawStage(); } });
  $$('#steps button').forEach(b => b.onclick = () => go(+b.dataset.s));
  $('#helpBtn').onclick = () => showHelp();
  try {
    const w = await DB.get('work');
    if (w) {
      Object.assign(ST, { mode: w.mode || 'hwp', tpl: w.tpl || null, hwp: w.hwp || null, cols: w.cols || [], rows: w.rows || [], common: w.common || {}, src: w.src || {}, opts: Object.assign(ST.opts, w.opts || {}) });
      if (ST.tpl) { hist = []; histI = -1; pushHist(); }
      if (ST.hwp && ST.hwp.bytes) { try { let f = await HWPX.openForm(ST.hwp.bytes); if (ST.hwp.marks && ST.hwp.marks.length) f = HWPX.markForm(f, ST.hwp.marks); ST.form = f; } catch (e) {} }
      go(w.step && ready1() ? w.step : 1); return;
    }
  } catch (e) {}
  if (!ST.common['날짜']) ST.common['날짜'] = todayKo();
  go(1);
  if (!LS.get('seenHelp', false)) { LS.set('seenHelp', true); setTimeout(() => showHelp('start'), 400); }
})();
