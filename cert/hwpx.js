/* 한글(HWPX) 파일 만들기 · 채우기
   - HWPX.design(doc)  : 앱에서 꾸민 증서를 한글 파일로 (글상자·배경 그림·양쪽 정렬·어절 줄바꿈)
   - HWPX.fill(...)    : 선생님 한글 양식의 {칸}을 명단으로 채우기
   필요: JSZip, window.HWPX_SKEL (hwpx-skel.js) */
(function () {
  'use strict';
  const S = () => window.HWPX_SKEL;
  const MM = 7200 / 25.4;               // 1mm = 283.46 HWPUNIT
  const hu = mm => Math.round(mm * MM);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let idSeq = 1000000 + Math.floor(Math.random() * 100000);
  const nid = () => String(++idSeq);
  const LANGS = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'];

  /* ---------- 머리(header.xml) 고치기: 글꼴·글자 모양·문단 모양 더하기 ---------- */
  function Header() {
    this.xml = S()['Contents/header.xml'];
    this.fonts = ['함초롬돋움', '함초롬바탕'];
    this.char = new Map(); this.charXml = []; this.charBase = 7;
    this.para = new Map(); this.paraXml = []; this.paraBase = 20;
    this.bins = [];
  }
  Header.prototype.font = function (face) {
    let i = this.fonts.indexOf(face);
    if (i < 0) { this.fonts.push(face); i = this.fonts.length - 1; }
    return i;
  };
  // o: {font, pt, bold, italic, color, spacing(%), ratio(%)}
  Header.prototype.charPr = function (o) {
    const f = this.font(o.font || '함초롬바탕');
    const h = Math.max(100, Math.round((o.pt || 10) * 100));
    const sp = Math.max(-50, Math.min(50, Math.round(o.spacing || 0)));
    const ra = Math.max(50, Math.min(200, Math.round(o.ratio || 100)));
    const col = /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color.toUpperCase() : '#000000';
    const key = [f, h, o.bold ? 1 : 0, o.italic ? 1 : 0, col, sp, ra].join('|');
    if (this.char.has(key)) return this.char.get(key);
    const id = this.charBase + this.charXml.length;
    const all = v => LANGS.map(l => l.toLowerCase() + '="' + v + '"').join(' ');
    this.charXml.push('<hh:charPr id="' + id + '" height="' + h + '" textColor="' + col + '" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2">' +
      '<hh:fontRef ' + all(f) + '/><hh:ratio ' + all(ra) + '/><hh:spacing ' + all(sp) + '/><hh:relSz ' + all(100) + '/><hh:offset ' + all(0) + '/>' +
      (o.italic ? '<hh:italic/>' : '') + (o.bold ? '<hh:bold/>' : '') +
      '<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/><hh:outline type="NONE"/><hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/></hh:charPr>');
    this.char.set(key, id);
    return id;
  };
  // o: {align: LEFT|CENTER|RIGHT|JUSTIFY|DISTRIBUTE, indentMm, line(%), leftMm, rightMm}
  Header.prototype.paraPr = function (o) {
    const al = o.align || 'JUSTIFY';
    const ind = hu(o.indentMm || 0), lft = hu(o.leftMm || 0), rgt = hu(o.rightMm || 0);
    const ln = Math.max(50, Math.round(o.line || 160));
    const key = [al, ind, lft, rgt, ln].join('|');
    if (this.para.has(key)) return this.para.get(key);
    const id = this.paraBase + this.paraXml.length;
    const mg = k => '<hh:margin><hc:intent value="' + ind * k + '" unit="HWPUNIT"/><hc:left value="' + lft * k + '" unit="HWPUNIT"/><hc:right value="' + rgt * k + '" unit="HWPUNIT"/><hc:prev value="0" unit="HWPUNIT"/><hc:next value="0" unit="HWPUNIT"/></hh:margin><hh:lineSpacing type="PERCENT" value="' + ln + '" unit="HWPUNIT"/>';
    this.paraXml.push('<hh:paraPr id="' + id + '" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="0" suppressLineNumbers="0" checked="0" textDir="LTR">' +
      '<hh:align horizontal="' + al + '" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/>' +
      '<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>' +
      '<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>' +
      '<hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">' + mg(1) + '</hp:case><hp:default>' + mg(2) + '</hp:default></hp:switch>' +
      '<hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>');
    this.para.set(key, id);
    return id;
  };
  Header.prototype.bin = function (file, fmt) { this.bins.push({ file, fmt }); return this.bins.length - 1; };
  Header.prototype.build = function (secCnt) {
    let x = this.xml;
    // 글꼴
    const extra = this.fonts.slice(2);
    if (extra.length) {
      LANGS.forEach(lang => {
        const re = new RegExp('(<hh:fontface lang="' + lang + '" fontCnt=")(\\d+)(">)([\\s\\S]*?)(</hh:fontface>)');
        x = x.replace(re, (m, a, n, b, body, end) => {
          let add = '';
          extra.forEach((f, i) => {
            add += '<hh:font id="' + (2 + i) + '" face="' + esc(f) + '" type="TTF" isEmbedded="0"><hh:typeInfo familyType="FCAT_GOTHIC" weight="6" proportion="4" contrast="0" strokeVariation="1" armStyle="1" letterform="1" midline="1" xHeight="1"/></hh:font>';
          });
          return a + (2 + extra.length) + b + body + add + end;
        });
      });
    }
    if (this.charXml.length) {
      x = x.replace(/<hh:charProperties itemCnt="\d+">/, '<hh:charProperties itemCnt="' + (this.charBase + this.charXml.length) + '">')
        .replace('</hh:charProperties>', this.charXml.join('') + '</hh:charProperties>');
    }
    if (this.paraXml.length) {
      x = x.replace(/<hh:paraProperties itemCnt="\d+">/, '<hh:paraProperties itemCnt="' + (this.paraBase + this.paraXml.length) + '">')
        .replace('</hh:paraProperties>', this.paraXml.join('') + '</hh:paraProperties>');
    }
    if (this.bins.length) {
      const items = this.bins.map((b, i) => '<hh:binItem id="' + i + '" Type="Embedding" BinData="' + b.file + '" Format="' + b.fmt + '"/>').join('');
      x = x.replace('</hh:styles>', '</hh:styles><hh:binDataList itemCnt="' + this.bins.length + '">' + items + '</hh:binDataList>');
    }
    x = x.replace(/secCnt="\d+"/, 'secCnt="' + (secCnt || 1) + '"');
    return x;
  };

  /* ---------- 도형 XML ---------- */
  const MAT = '<hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo>';
  function posXml(x, y, front) {
    return '<hp:pos treatAsChar="0" affectLSpacing="0" flowWithText="0" allowOverlap="1" holdAnchorAndSO="0" vertRelTo="PAPER" horzRelTo="PAPER" vertAlign="TOP" horzAlign="LEFT" vertOffset="' + y + '" horzOffset="' + x + '"/>';
  }
  // 그림: x,y,w,h in mm
  function picXml(binId, x, y, w, h, z, behind) {
    const id = nid(), W = hu(w), H = hu(h);
    return '<hp:pic id="' + id + '" zOrder="' + z + '" numberingType="PICTURE" textWrap="' + (behind ? 'BEHIND_TEXT' : 'IN_FRONT_OF_TEXT') + '" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="' + id + '" reverse="0">' +
      '<hp:offset x="0" y="0"/><hp:orgSz width="' + W + '" height="' + H + '"/><hp:curSz width="' + W + '" height="' + H + '"/><hp:flip horizontal="0" vertical="0"/>' +
      '<hp:rotationInfo angle="0" centerX="' + Math.round(W / 2) + '" centerY="' + Math.round(H / 2) + '" rotateimage="1"/>' + MAT +
      '<hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="' + W + '" y="0"/><hc:pt2 x="' + W + '" y="' + H + '"/><hc:pt3 x="0" y="' + H + '"/></hp:imgRect>' +
      '<hp:imgClip left="0" right="' + W + '" top="0" bottom="' + H + '"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hp:imgDim dimwidth="' + W + '" dimheight="' + H + '"/>' +
      '<hc:img binaryItemIDRef="' + binId + '" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:effects/>' +
      '<hp:sz width="' + W + '" widthRelTo="ABSOLUTE" height="' + H + '" heightRelTo="ABSOLUTE" protect="0"/>' + posXml(hu(x), hu(y)) +
      '<hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:shapeComment/></hp:pic>';
  }
  // 글상자: paras = [{text, paraPr, charPr}]
  function rectXml(x, y, w, h, z, vAlign, parasXml) {
    const id = nid(), W = hu(w), H = hu(h);
    return '<hp:rect id="' + id + '" zOrder="' + z + '" numberingType="NONE" textWrap="IN_FRONT_OF_TEXT" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="' + id + '" ratio="0">' +
      '<hp:offset x="0" y="0"/><hp:orgSz width="' + W + '" height="' + H + '"/><hp:curSz width="' + W + '" height="' + H + '"/><hp:flip horizontal="0" vertical="0"/>' +
      '<hp:rotationInfo angle="0" centerX="' + Math.round(W / 2) + '" centerY="' + Math.round(H / 2) + '" rotateimage="1"/>' + MAT +
      '<hp:lineShape color="#000000" width="0" style="NONE" endCap="FLAT" headStyle="NORMAL" tailStyle="NORMAL" headfill="1" tailfill="1" headSz="SMALL_SMALL" tailSz="SMALL_SMALL" outlineStyle="NORMAL" alpha="0"/>' +
      '<hp:shadow type="NONE" color="#B2B2B2" offsetX="0" offsetY="0" alpha="0"/>' +
      '<hp:drawText lastWidth="' + W + '" name="" editable="0"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="' + (vAlign || 'TOP') + '" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">' +
      parasXml + '</hp:subList><hp:textMargin left="0" right="0" top="0" bottom="0"/></hp:drawText>' +
      '<hc:pt0 x="0" y="0"/><hc:pt1 x="' + W + '" y="0"/><hc:pt2 x="' + W + '" y="' + H + '"/><hc:pt3 x="0" y="' + H + '"/>' +
      '<hp:sz width="' + W + '" widthRelTo="ABSOLUTE" height="' + H + '" heightRelTo="ABSOLUTE" protect="0"/>' + posXml(hu(x), hu(y)) +
      '<hp:outMargin left="0" right="0" top="0" bottom="0"/></hp:rect>';
  }
  function pXml(paraPr, charPr, text, extraAttrs) {
    const parts = String(text).split('\t');
    const t = parts.map(esc).join('<hp:tab width="4000" leader="0" type="1"/>');
    return '<hp:p id="' + nid() + '" paraPrIDRef="' + paraPr + '" styleIDRef="0" pageBreak="' + (extraAttrs && extraAttrs.pageBreak ? 1 : 0) + '" columnBreak="0" merged="0"><hp:run charPrIDRef="' + charPr + '"><hp:t>' + t + '</hp:t></hp:run></hp:p>';
  }

  function secPr(pageW, pageH, marginMm) {
    let s = S().SECPR;
    const land = pageW > pageH;
    const pw = hu(Math.min(pageW, pageH)), ph = hu(Math.max(pageW, pageH));
    const m = hu(marginMm == null ? 0 : marginMm);
    s = s.replace(/<hp:pagePr [^>]*>/, '<hp:pagePr landscape="' + (land ? 'NARROWLY' : 'WIDELY') + '" width="' + pw + '" height="' + ph + '" gutterType="LEFT_ONLY">')
      .replace(/<hp:margin [^>]*\/>/, '<hp:margin header="0" footer="0" gutter="0" left="' + m + '" right="' + m + '" top="' + m + '" bottom="' + m + '"/>');
    return s;
  }

  async function pack(header, sections, bins, opts) {
    const zip = new JSZip();
    const sk = S();
    zip.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    zip.file('version.xml', sk['version.xml']);
    zip.file('META-INF/container.xml', sk['META-INF/container.xml']);
    zip.file('META-INF/manifest.xml', sk['META-INF/manifest.xml']);
    let rdf = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about=""><ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="Contents/header.xml"/></rdf:Description><rdf:Description rdf:about="Contents/header.xml"><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#HeaderFile"/></rdf:Description>';
    sections.forEach((s, i) => {
      rdf += '<rdf:Description rdf:about=""><ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="Contents/section' + i + '.xml"/></rdf:Description><rdf:Description rdf:about="Contents/section' + i + '.xml"><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#SectionFile"/></rdf:Description>';
    });
    rdf += '<rdf:Description rdf:about=""><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#Document"/></rdf:Description></rdf:RDF>';
    zip.file('META-INF/container.rdf', rdf);
    zip.file('settings.xml', sk['settings.xml']);
    zip.file('Contents/header.xml', header);
    sections.forEach((s, i) => zip.file('Contents/section' + i + '.xml', s));
    let man = '<opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>';
    let spine = '<opf:itemref idref="header" linear="yes"/>';
    sections.forEach((s, i) => { man += '<opf:item id="section' + i + '" href="Contents/section' + i + '.xml" media-type="application/xml"/>'; spine += '<opf:itemref idref="section' + i + '" linear="yes"/>'; });
    man += '<opf:item id="settings" href="settings.xml" media-type="application/xml"/>';
    bins.forEach(b => {
      zip.file('BinData/' + b.file, b.data);
      man += '<opf:item id="' + b.id + '" href="BinData/' + b.file + '" media-type="' + b.mime + '" isEmbeded="1"/>';
    });
    let hpf = sk['Contents/content.hpf'].replace(/<opf:manifest>[\s\S]*<\/opf:manifest>/, '<opf:manifest>' + man + '</opf:manifest>').replace(/<opf:spine>[\s\S]*<\/opf:spine>/, '<opf:spine>' + spine + '</opf:spine>');
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    hpf = hpf.replace(/(name="CreatedDate" content="text">)[^<]*/, '$1' + now).replace(/(name="ModifiedDate" content="text">)[^<]*/, '$1' + now);
    if (opts && opts.title) hpf = hpf.replace('<opf:title/>', '<opf:title>' + esc(opts.title) + '</opf:title>');
    zip.file('Contents/content.hpf', hpf);
    zip.file('Preview/PrvText.txt', (opts && opts.preview) || '');
    return zip.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip', compression: 'DEFLATE' });
  }

  /* ---------- 디자인 방식 ----------
     doc = { pageW, pageH, title, images: {key: {data:Uint8Array, ext:'png'}},
             pages: [ { items: [
                {type:'image', key, x,y,w,h, behind},
                {type:'text', x,y,w,h, vAlign:'TOP|CENTER|BOTTOM', paras:[{text, align, indentMm, line, font, pt, bold, color, spacing, ratio}]}
             ]} ] }   (한 사람이 여러 쪽이면 pages 가 이어짐) */
  async function design(doc) {
    const H = new Header();
    const bins = [], binOf = {};
    Object.keys(doc.images || {}).forEach((k, i) => {
      const im = doc.images[k];
      const ext = (im.ext || 'png').toLowerCase().replace('jpeg', 'jpg');
      const id = 'BIN' + String(i + 1).padStart(4, '0');
      const file = id + '.' + ext;
      H.bin(file, ext);
      bins.push({ id, file, data: im.data, mime: ext === 'jpg' ? 'image/jpeg' : 'image/' + ext });
      binOf[k] = id;
    });
    const p0 = H.paraPr({ align: 'LEFT', line: 100 });
    const c0 = H.charPr({ pt: 1, font: '함초롬바탕' });
    let body = '';
    doc.pages.forEach((pg, pi) => {
      let objs = '', z = 0;
      pg.items.forEach(it => {
        if (it.type === 'image' && binOf[it.key]) objs += picXml(binOf[it.key], it.x, it.y, it.w, it.h, z++, it.behind);
      });
      pg.items.forEach(it => {
        if (it.type !== 'text') return;
        const ps = (it.paras && it.paras.length ? it.paras : [{ text: '' }]).map(p => pXml(H.paraPr(p), H.charPr(p), p.text)).join('');
        objs += rectXml(it.x, it.y, it.w, it.h, z++, it.vAlign, ps);
      });
      const first = pi === 0;
      body += '<hp:p id="' + nid() + '" paraPrIDRef="' + p0 + '" styleIDRef="0" pageBreak="' + (first ? 0 : 1) + '" columnBreak="0" merged="0">' +
        (first ? '<hp:run charPrIDRef="' + c0 + '">' + secPr(doc.pageW, doc.pageH, 0) + '<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl></hp:run>' : '') +
        '<hp:run charPrIDRef="' + c0 + '">' + objs + '<hp:t/></hp:run></hp:p>';
    });
    const sec = S().SEC_HEAD + body + '</hs:sec>';
    return pack(H.build(1), [sec], bins, { title: doc.title, preview: doc.preview });
  }

  /* ---------- 한글 양식 채우기 ---------- */
  const HP = 'http://www.hancom.co.kr/hwpml/2011/paragraph';
  const FIELD_RE = /\{([^{}\n]{1,40})\}/g;

  async function openForm(file) {
    const zip = await JSZip.loadAsync(file);
    if (!zip.file('Contents/content.hpf')) throw new Error('HWPX 파일이 아니에요');
    const hpf = await zip.file('Contents/content.hpf').async('string');
    const secs = [];
    const re = /<opf:item [^>]*href="(Contents\/section\d+\.xml)"[^>]*>/g;
    let m; while ((m = re.exec(hpf))) secs.push(m[1]);
    secs.sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
    const xml = {};
    for (const s of secs) xml[s] = await zip.file(s).async('string');
    const fields = [];
    secs.forEach(s => {
      const dom = new DOMParser().parseFromString(xml[s], 'application/xml');
      groups(dom).forEach(g => {
        const full = g.nodes.map(n => n.data).join('');
        let mm; FIELD_RE.lastIndex = 0;
        while ((mm = FIELD_RE.exec(full))) { const f = mm[1].trim(); if (!fields.includes(f)) fields.push(f); }
      });
    });
    return { zip, hpf, secs, xml, fields };
  }

  // 문단마다 글자 조각(text node) 모으기 — 한 칸이 여러 조각으로 나뉘어 있어도 찾도록
  function groups(dom) {
    const ts = dom.getElementsByTagNameNS(HP, 't');
    const map = new Map();
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      let p = t.parentNode; while (p && !(p.localName === 'p' && p.namespaceURI === HP)) p = p.parentNode;
      if (!p) continue;
      if (!map.has(p)) map.set(p, []);
      const arr = map.get(p);
      for (let c = t.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) arr.push(c);
    }
    return Array.from(map, ([p, nodes]) => ({ p, nodes }));
  }

  function fieldFinder(valueOf) {
    return full => {
      if (full.indexOf('{') < 0) return [];
      const hits = []; let mm; FIELD_RE.lastIndex = 0;
      while ((mm = FIELD_RE.exec(full))) hits.push({ s: mm.index, e: mm.index + mm[0].length, v: valueOf(mm[1].trim()) });
      return hits;
    };
  }
  // 채워진 예시 → 칸으로: marks = [{text:'홍길동', field:'성명', repl?, nth?}] (긴 글자부터)
  //  repl: 바꿀 글자(없으면 {칸}), nth: 문서 안에서 몇 번째 것만 바꿀지(0부터, 없으면 모두)
  function literalFinder(marks) {
    const byText = new Map();
    marks.filter(m => m.text && !m.cell).forEach(m => { if (!byText.has(m.text)) byText.set(m.text, []); byText.get(m.text).push(m); });
    const texts = Array.from(byText.keys()).sort((a, b) => b.length - a.length);
    const count = new Map();
    return full => {
      const hits = [], used = new Array(full.length).fill(false);
      texts.forEach(t => {
        const ms = byText.get(t);
        let i = 0;
        while ((i = full.indexOf(t, i)) >= 0) {
          const k = count.get(t) || 0; count.set(t, k + 1);
          const m = ms.find(x => x.nth === k) || ms.find(x => x.nth == null);
          let free = true; for (let q = i; q < i + t.length; q++) if (used[q]) { free = false; break; }
          if (m && free) { for (let q = i; q < i + t.length; q++) used[q] = true; hits.push({ s: i, e: i + t.length, v: m.repl != null ? m.repl : '{' + m.field + '}' }); }
          i += t.length;
        }
      });
      return hits.sort((a, b) => a.s - b.s);
    };
  }
  function fillXml(xmlStr, valueOf, renumber, finder) {
    const dom = new DOMParser().parseFromString(xmlStr, 'application/xml');
    const find = finder || fieldFinder(valueOf);
    groups(dom).forEach(g => {
      const nodes = g.nodes;
      const full = nodes.map(n => n.data).join('');
      const hits = find(full);
      if (!hits.length) return;
      const starts = []; let acc = 0; nodes.forEach(n => { starts.push(acc); acc += n.data.length; });
      const loc = pos => { for (let i = nodes.length - 1; i >= 0; i--) if (pos >= starts[i]) return [i, pos - starts[i]]; return [0, 0]; };
      for (let h = hits.length - 1; h >= 0; h--) {
        const hit = hits[h]; if (hit.v == null) continue;
        const [si, so] = loc(hit.s); const [ei, eo] = loc(hit.e - 1);
        if (si === ei) { const d = nodes[si].data; nodes[si].data = d.slice(0, so) + hit.v + d.slice(eo + 1); }
        else {
          nodes[si].data = nodes[si].data.slice(0, so) + hit.v;
          for (let k = si + 1; k < ei; k++) nodes[k].data = '';
          nodes[ei].data = nodes[ei].data.slice(eo + 1);
        }
      }
      // 줄 배치 기억(linesegarray)을 지워서 한글이 다시 맞추게
      for (let c = g.p.firstChild; c; c = c.nextSibling) if (c.localName === 'linesegarray') { g.p.removeChild(c); break; }
    });
    if (renumber) {
      const all = dom.getElementsByTagName('*');
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (el.namespaceURI !== HP) continue;
        const id = el.getAttribute('id');
        if (id && /^\d+$/.test(id) && el.localName !== 'secPr') {
          const n = nid(); el.setAttribute('id', n);
          if (el.hasAttribute('instid')) el.setAttribute('instid', String(+n + 1));
        }
      }
    }
    return new XMLSerializer().serializeToString(dom);
  }

  // 사람 한 명 → 한글 파일 하나 (원래 구조 그대로)
  async function fillOne(form, valueOf) {
    const out = new JSZip(); out.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    const names = Object.keys(form.zip.files);
    for (const n of names) {
      const f = form.zip.files[n]; if (f.dir || n === 'mimetype') continue;
      if (form.xml[n] != null) out.file(n, fillXml(form.xml[n], valueOf, false));
            else out.file(n, await f.async('uint8array'));
    }
    return out.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip', compression: 'DEFLATE' });
  }

  // 여러 명 → 한 파일 (사람마다 구역을 이어 붙여 새 쪽에서 시작)
  async function fillMany(form, valueFns) {
    const out = new JSZip(); out.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    const names = Object.keys(form.zip.files);
    for (const n of names) {
      const f = form.zip.files[n]; if (f.dir || n === 'mimetype') continue;
      if (form.xml[n] != null || n === 'Contents/content.hpf' || n === 'Contents/header.xml' || n === 'META-INF/container.rdf' || /^Preview\//.test(n)) continue;
      if (n === 'mimetype') continue;
      out.file(n, await f.async('uint8array'));
    }
    const secNames = [];
    let k = 0;
    valueFns.forEach((fn, i) => {
      form.secs.forEach(s => {
        const name = 'Contents/section' + k + '.xml';
        out.file(name, fillXml(form.xml[s], fn, i > 0));
        secNames.push(name); k++;
      });
    });
    // header: 구역 수
    let header = await form.zip.file('Contents/header.xml').async('string');
    header = header.replace(/secCnt="\d+"/, 'secCnt="' + secNames.length + '"');
    out.file('Contents/header.xml', header);
    // content.hpf: section 항목 다시 쓰기
    let hpf = form.hpf;
    hpf = hpf.replace(/<opf:item [^>]*href="Contents\/section\d+\.xml"[^>]*\/>/g, '');
    hpf = hpf.replace(/<opf:itemref [^>]*idref="section\d+"[^>]*\/>/g, '');
    const items = secNames.map((n, i) => '<opf:item id="section' + i + '" href="' + n + '" media-type="application/xml"/>').join('');
    const refs = secNames.map((n, i) => '<opf:itemref idref="section' + i + '" linear="yes"/>').join('');
    hpf = hpf.replace(/(<opf:item [^>]*id="header"[^>]*\/>)/, '$1' + items);
    if (/<opf:itemref [^>]*idref="header"[^>]*\/>/.test(hpf)) hpf = hpf.replace(/(<opf:itemref [^>]*idref="header"[^>]*\/>)/, '$1' + refs);
    else hpf = hpf.replace('<opf:spine>', '<opf:spine>' + refs);
    out.file('Contents/content.hpf', hpf);
    // container.rdf
    if (form.zip.file('META-INF/container.rdf')) {
      let rdf = await form.zip.file('META-INF/container.rdf').async('string');
      rdf = rdf.replace(/<rdf:Description rdf:about="">\s*<ns0:hasPart [^>]*rdf:resource="Contents\/section\d+\.xml"\/>\s*<\/rdf:Description>/g, '')
        .replace(/<rdf:Description rdf:about="Contents\/section\d+\.xml">[\s\S]*?<\/rdf:Description>/g, '');
      const add = secNames.map(n => '<rdf:Description rdf:about=""><ns0:hasPart xmlns:ns0="http://www.hancom.co.kr/hwpml/2016/meta/pkg#" rdf:resource="' + n + '"/></rdf:Description><rdf:Description rdf:about="' + n + '"><rdf:type rdf:resource="http://www.hancom.co.kr/hwpml/2016/meta/pkg#SectionFile"/></rdf:Description>').join('');
      rdf = rdf.replace('</rdf:RDF>', add + '</rdf:RDF>');
      out.file('META-INF/container.rdf', rdf);
    }
    for (const n of names) if (/^Preview\/.+/.test(n) && !form.zip.files[n].dir ) out.file(n, await form.zip.files[n].async('uint8array'));
    return out.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip', compression: 'DEFLATE' });
  }

  // 문서 글자 보기 (문단 단위)
  function formText(form) {
    const out = [];
    form.secs.forEach(s => {
      const dom = new DOMParser().parseFromString(form.xml[s], 'application/xml');
      groups(dom).forEach(g => { const t = g.nodes.map(n => n.data).join(''); if (t.trim()) out.push(t); });
    });
    return out;
  }
  // 표시한 글자들을 {칸}으로 바꾼 새 양식 (같은 zip 을 공유하고 xml 만 바뀜)
  //  marks 는 차례대로 묶음(batch)별로 적용: 같은 batch 는 한 번에
  function markForm(form, marks) {
    let xml = Object.assign({}, form.xml);
    const batches = [];
    marks.forEach(m => { const last = batches[batches.length - 1]; if (last && last.id === (m.batch || '')) last.ms.push(m); else batches.push({ id: m.batch || '', ms: [m] }); });
    batches.forEach(bt => {
      const lit = bt.ms.filter(m => !m.cell);
      const cells = bt.ms.filter(m => m.cell);
      if (lit.length) { const fd = literalFinder(lit); form.secs.forEach(sn => { xml[sn] = fillXml(xml[sn], null, false, fd); }); }
      if (cells.length) form.secs.forEach((sn, si) => {
        const mine = cells.filter(m => m.cell.sec === si); if (!mine.length) return;
        const dom = new DOMParser().parseFromString(xml[sn], 'application/xml');
        const tcs = dom.getElementsByTagNameNS(HP, 'tc');
        mine.forEach(m => { const tc = tcs[m.cell.idx]; if (tc) putCellText(dom, tc, '{' + m.field + '}'); });
        xml[sn] = new XMLSerializer().serializeToString(dom);
      });
    });
    const nf = Object.assign({}, form, { xml });
    const fields = form.fields.slice();
    form.secs.forEach(sn => { const t = new DOMParser().parseFromString(xml[sn], 'application/xml'); groups(t).forEach(g => { const full = g.nodes.map(n => n.data).join(''); let mm; FIELD_RE.lastIndex = 0; while ((mm = FIELD_RE.exec(full))) { const f = mm[1].trim(); if (!fields.includes(f)) fields.push(f); } }); });
    nf.fields = fields;
    return nf;
  }
  // 빈 칸(표 칸)에 글자 넣기: 첫 문단의 첫 run 에
  function putCellText(dom, tc, text) {
    const p = firstOwn(tc, 'p'); if (!p) return;
    let run = null; for (let c = p.firstChild; c; c = c.nextSibling) if (c.localName === 'run') { run = c; break; }
    if (!run) { run = dom.createElementNS(HP, 'hp:run'); run.setAttribute('charPrIDRef', '0'); p.insertBefore(run, p.firstChild); }
    let t = null; for (let c = run.firstChild; c; c = c.nextSibling) if (c.localName === 't') { t = c; break; }
    if (!t) { t = dom.createElementNS(HP, 'hp:t'); run.appendChild(t); }
    t.textContent = text;
    for (let c = p.firstChild; c; c = c.nextSibling) if (c.localName === 'linesegarray') { p.removeChild(c); break; }
  }
  function firstOwn(tc, name) { const all = tc.getElementsByTagNameNS(HP, name); return all.length ? all[0] : null; }
  function ownText(tc) {
    // 이 칸 안의 글자 (안쪽 표 제외)
    let s = ''; const ts = tc.getElementsByTagNameNS(HP, 't');
    for (let i = 0; i < ts.length; i++) { let p = ts[i].parentNode, inner = false; while (p && p !== tc) { if (p.localName === 'tc') { inner = true; break; } p = p.parentNode; } if (!inner) s += ts[i].textContent; }
    return s;
  }

  /* ---------- 빈 양식 인식: 빈칸·체크 칸·괄호 빈칸·날짜 빈칸 찾기 ---------- */
  const cleanLabel = t => String(t || '').replace(/[\s☆★※*·∙ㆍ:：]/g, '').replace(/\(.*?\)/g, '');
  function normField(label) {
    const l = cleanLabel(label);
    if (!l) return '';
    if (/접수번호/.test(l)) return '접수번호';
    if (/생년월일|생일/.test(l)) return '생년월일';
    if (/주소|주거지/.test(l)) return '주소';
    if (/전화|연락처|휴대/.test(l)) return '전화번호';
    if (/관계/.test(l)) return '관계';
    if (/성별/.test(l)) return '성별';
    if (/^(성명|이름|지원자|학생|신청인|본인|학생명|학생성명)$/.test(l)) return '성명';
    if (/성명|이름/.test(l)) { const g = l.replace(/성명|이름/, ''); return g ? g : '성명'; }
    if (l.length > 10 || !/[가-힣A-Za-z]/.test(l)) return '';
    return l;
  }
  function scanBlanks(form) {
    const out = [];
    const texts = [];   // 문서 순서대로 문단 글자 (nth 세기용)
    const doms = form.secs.map(sn => new DOMParser().parseFromString(form.xml[sn], 'application/xml'));
    doms.forEach(d => groups(d).forEach(g => texts.push({ p: g.p, t: g.nodes.map(n => n.data).join('') })));
    const nthOf = (p, text, posInP) => {
      let k = 0;
      for (const x of texts) {
        let i = 0;
        if (x.p === p) { while ((i = x.t.indexOf(text, i)) >= 0 && i < posInP) { k++; i += text.length; } return k; }
        while ((i = x.t.indexOf(text, i)) >= 0) { k++; i += text.length; }
      }
      return k;
    };
    // 같은 뜻의 칸은 같은 이름(한 번 넣으면 여러 군데 채워짐). 보호자처럼 무리 이름이 있으면 앞에 붙임
    let selN = 0;
    const nameFor = (f, group) => {
      if (!f) return '';
      if (f === '선택') return '선택' + (++selN > 1 ? selN : '');
      const g = cleanLabel(group || '');
      if (g && !/지원자|학생|본인|신청인|아동|어린이/.test(g) && g !== f) return f === '성명' ? g : g + f;
      return f;
    };
    const pOfText = new Map(texts.map(x => [x.p, x.t]));
    const cellDone = new Set();
    // 1) 표
    doms.forEach((dom, si) => {
      const tcs = Array.from(dom.getElementsByTagNameNS(HP, 'tc'));
      const info = tcs.map((tc, idx) => {
        const a = tc.getElementsByTagNameNS(HP, 'cellAddr')[0], sp = tc.getElementsByTagNameNS(HP, 'cellSpan')[0];
        let tbl = tc.parentNode; while (tbl && tbl.localName !== 'tbl') tbl = tbl.parentNode;
        return { tc, idx, tbl, r: a ? +a.getAttribute('rowAddr') : 0, c: a ? +a.getAttribute('colAddr') : 0, rs: sp ? +sp.getAttribute('rowSpan') : 1, cs: sp ? +sp.getAttribute('colSpan') : 1, text: ownText(tc) };
      });
      const at = (x, r, c) => info.find(y => y.tbl === x.tbl && y.r <= r && r < y.r + y.rs && y.c <= c && c < y.c + y.cs);
      info.forEach(x => {
        const hasInner = x.tc.getElementsByTagNameNS(HP, 'tbl').length > 0;
        if (x.tbl && +x.tbl.getAttribute('rowCnt') > 12) return;   // 여러 명을 적는 명부 표는 건너뜀
        if (hasInner || /[{}]/.test(x.text)) return;
        const left = x.c > 0 ? at(x, x.r, x.c - 1) : null;
        const up = x.r > 0 ? at(x, x.r - 1, x.c) : null;
        const lab = left && cleanLabel(left.text) ? left : (up && cleanLabel(up.text) ? up : null);
        if (!lab || cleanLabel(lab.text).length > 12) return;
        const grp = lab.c > 0 ? at(lab, lab.r, lab.c - 1) : null;
        const group = grp && cleanLabel(grp.text).length <= 6 && /[가-힣]/.test(grp.text) ? grp.text : '';
        if (!x.text.trim()) {
          const f = normField(lab.text); if (!f) return;
          out.push({ kind: 'cell', cell: { sec: si, idx: x.idx }, label: lab.text.trim(), field: nameFor(f, group), where: '“' + lab.text.trim().replace(/\s+/g, ' ') + '” 옆 빈칸' });
          cellDone.add(x.tc);
          return;
        }
        // "        중학교" 처럼 빈칸 + 뒷말만 있는 칸
        const sm = x.text.match(/^(\s{3,})([가-힣]{1,5})\s*$/);
        if (sm) {
          const f = normField(lab.text); const ps0 = x.tc.getElementsByTagNameNS(HP, 'p');
          for (let i = 0; f && i < ps0.length; i++) { const t = pOfText.get(ps0[i]); if (t && t.indexOf(x.text.trim()) >= 0) { const q = t.indexOf(sm[1] + sm[2]); if (q < 0) break; out.push({ kind: 'text', text: sm[1] + sm[2], nth: nthOf(ps0[i], sm[1] + sm[2], q), field: nameFor(f, group), repl: '{' + nameFor(f, group) + '}' + sm[2], where: '“' + lab.text.trim().replace(/\s+/g, ' ') + '” 옆 빈칸' }); cellDone.add(ps0[i]); break; } }
          return;
        }
        // 날짜 빈칸이 있는 칸: "년   월   일생", "20  년  월  일 … 졸업"
        const dre = /(?:(?:20|19)\s*)?년\s{2,}월\s{2,}일/;
        const ps = x.tc.getElementsByTagNameNS(HP, 'p');
        for (let i = 0; i < ps.length; i++) {
          const t = pOfText.get(ps[i]); if (!t) continue;
          const m = t.match(dre); if (!m) continue;
          const l = cleanLabel(lab.text);
          const f = /생년|생일/.test(l) ? '생년월일' : /졸업/.test(t) ? '졸업일' : '날짜';
          out.push({ kind: 'text', text: m[0], nth: nthOf(ps[i], m[0], m.index), field: f === '날짜' ? '날짜' : nameFor(f, group), shared: f === '날짜' ? '날짜' : undefined, where: '“' + lab.text.trim().replace(/\s+/g, ' ') + '” 칸의 날짜 빈칸' });
          cellDone.add(ps[i]);
          // 같은 줄의 "            초등학교 졸업" 앞 빈칸 = 학교 이름
          const sc = t.slice(m.index + m[0].length).match(/(\s{6,})(초등학교|중학교)/);
          if (sc) { const tx = sc[1] + sc[2]; const q = t.indexOf(tx, m.index + m[0].length); const f2 = sc[2] === '초등학교' ? '초등학교명' : '중학교명'; out.push({ kind: 'text', text: tx, nth: nthOf(ps[i], tx, q), field: f2, repl: '  {' + f2 + '}' + sc[2], where: '“' + sc[2] + '” 앞 빈칸', shared: f2 }); }
          break;
        }
      });
    });
    // 2) 문단 글자
    texts.forEach(({ p, t }) => {
      if (cellDone.has(p) || /[{}]/.test(t)) return;
      let m;
      // 체크 칸 □동의 □미동의 / □남 □여
      const boxes = []; const bre = /[□☐]\s*([가-힣]{1,8})/g; while ((m = bre.exec(t))) boxes.push({ s: m.index, txt: m[0], opt: m[1] });
      if (boxes.length >= 2) {
        const opts = boxes.map(b => b.opt);
        let f = '선택', val = o => o;
        if (opts.every(o => /동의/.test(o))) { f = '동의'; val = o => /미동의|비동의|않/.test(o) ? 'X' : 'O'; }
        else if (opts.every(o => /^(남|여|남자|여자)$/.test(o))) { f = '성별'; val = o => o[0]; }
        else if (opts.every(o => /^(예|아니오|아니요)$/.test(o))) { f = '여부'; val = o => o === '예' ? 'O' : 'X'; }
        const name = nameFor(f);
        boxes.forEach(b => out.push({ kind: 'text', text: b.txt, nth: nthOf(p, b.txt, b.s), field: name + '=' + val(b.opt), repl: '{' + name + '=' + val(b.opt) + '}' + b.txt.replace(/^[□☐]\s*/, ''), where: '체크 칸 “' + b.txt + '”', group: name }));
        return;
      }
      // 남 · 여 (체크 칸 없이)
      if ((m = t.match(/남\s*[∙·•ㆍ,\/]\s*여/))) {
        const name = nameFor('성별');
        out.push({ kind: 'text', text: m[0], nth: nthOf(p, m[0], m.index), field: name, repl: '{' + name + '=남}남 · {' + name + '=여}여', where: '성별 고르기 “' + m[0] + '”' });
      }
      // 괄호 빈칸 (      )초등학교
      const pre = /\(\s{3,}\)\s*(초등학교|중학교|고등학교|학교)(?=장|[^가-힣]|$)/g;
      while ((m = pre.exec(t))) {
        const f = m[1] === '초등학교' ? '초등학교명' : m[1] === '중학교' ? '중학교명' : '학교명';
        out.push({ kind: 'text', text: m[0], nth: nthOf(p, m[0], m.index), field: f, repl: '{' + f + '}' + m[1], where: '괄호 빈칸 “( )' + m[1] + '”', shared: f });
      }
      // 괄호 안 빈칸 (         중학교 )
      const pre2 = /\(\s{3,}(초등학교|중학교|고등학교|학교)\s*\)/g;
      while ((m = pre2.exec(t))) {
        const f = m[1] === '초등학교' ? '초등학교명' : m[1] === '중학교' ? '중학교명' : '학교명';
        out.push({ kind: 'text', text: m[0], nth: nthOf(p, m[0], m.index), field: f, repl: '( {' + f + '}' + m[1] + ' )', where: '괄호 빈칸 “( ' + m[1] + ' )”', shared: f });
      }
      // 이름표 + 콜론 + 긴 빈칸:  "지원자  :           인"
      const cre = /([가-힣][가-힣 ]{0,10}?)\s*[:：](\s{4,}|\s*$)/g;
      while ((m = cre.exec(t))) {
        const f0 = normField(m[1]); if (!f0) continue;
        if (/^\s*(?:(?:20|19)\s*)?년\s|^\s*\(\s{3,}\)/.test(t.slice(m.index + m[0].length))) continue;
        const name = nameFor(f0);
        const keep = m[0].slice(0, m[0].length - m[2].length);
        out.push({ kind: 'text', text: m[0], nth: nthOf(p, m[0], m.index), field: name, repl: keep + ' {' + name + '}   ', where: '“' + m[1].trim() + ' :” 뒤 빈칸' });
      }
      // 날짜 빈칸
      const dre = /(?:20\s*)?년\s{2,}월\s{2,}일/g;
      while ((m = dre.exec(t))) {
        const birth = /^생/.test(t.slice(m.index + m[0].length)) || /생년월일\s*[:：]?\s*$/.test(t.slice(0, m.index));
        if (birth) { out.push({ kind: 'text', text: m[0], nth: nthOf(p, m[0], m.index), field: '생년월일', where: '생년월일 빈칸 “' + t.slice(Math.max(0, m.index - 6), m.index + m[0].length + 2).replace(/\s+/g, ' ').trim() + '”' }); continue; }
        out.push({ kind: 'text', text: m[0], nth: nthOf(p, m[0], m.index), field: nameFor('날짜'), where: '날짜 빈칸 “' + t.slice(Math.max(0, m.index - 6), m.index + m[0].length + 6).replace(/\s+/g, ' ').trim() + '”', shared: '날짜' });
      }
    });
    // 같은 이름으로 모아도 되는 것(날짜·학교명)은 칸 이름 하나로
    const seen = {};
    out.forEach(x => { if (x.shared) { if (seen[x.shared]) x.field = seen[x.shared]; else seen[x.shared] = x.field; if (x.repl && x.shared !== '날짜') x.repl = x.repl.replace(/\{[^}]+\}/, '{' + x.field + '}'); } });
    return out;
  }

  // 양식 자체를 한글 파일로 (칸 표시가 들어간 상태)
  async function formFile(form) {
    const out = new JSZip(); out.file('mimetype', 'application/hwp+zip', { compression: 'STORE' });
    for (const n of Object.keys(form.zip.files)) {
      const f = form.zip.files[n]; if (f.dir || n === 'mimetype') continue;
      if (form.xml[n] != null) out.file(n, form.xml[n]);
            else out.file(n, await f.async('uint8array'));
    }
    return out.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip', compression: 'DEFLATE' });
  }

  /* ---------- 간단한 문서(예시 양식용): 문단만 ---------- */
  async function simpleDoc(lines, opts) {
    const H = new Header();
    let body = '';
    lines.forEach((l, i) => {
      const pp = H.paraPr({ align: l.align || 'JUSTIFY', indentMm: l.indentMm || 0, line: l.line || 160 });
      const cp = H.charPr({ font: l.font || '함초롬바탕', pt: l.pt || 11, bold: l.bold });
      const t = esc(l.text || '');
      body += '<hp:p id="' + nid() + '" paraPrIDRef="' + pp + '" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">' +
        (i === 0 ? '<hp:run charPrIDRef="' + cp + '">' + secPr(210, 297, 20) + '<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl></hp:run>' : '') +
        '<hp:run charPrIDRef="' + cp + '"><hp:t>' + t + '</hp:t></hp:run></hp:p>';
    });
    const sec = S().SEC_HEAD + body + '</hs:sec>';
    return pack(H.build(1), [sec], [], opts || {});
  }

  // 양식 쪽 수(강제 쪽 나눔·구역 기준). 글이 넘쳐서 생기는 쪽은 셀 수 없음
  function topParas(dom) { const r = dom.documentElement, out = []; for (let c = r.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.localName === 'p') out.push(c); return out; }
  function pageCount(form) {
    let n = 0;
    form.secs.forEach(s => { const dom = new DOMParser().parseFromString(form.xml[s], 'application/xml'); n += 1 + topParas(dom).filter((p, i) => i > 0 && p.getAttribute('pageBreak') === '1').length; });
    return n;
  }
  // 앞의 n쪽만 남긴 양식 (원본은 그대로)
  function keepPages(form, n) {
    if (!n || n >= pageCount(form)) return form;
    const xml = Object.assign({}, form.xml), secs = []; let left = n;
    for (const s of form.secs) {
      if (left <= 0) break;
      const dom = new DOMParser().parseFromString(form.xml[s], 'application/xml');
      const ps = topParas(dom); let pg = 1, cut = -1;
      for (let i = 1; i < ps.length; i++) if (ps[i].getAttribute('pageBreak') === '1') { pg++; if (pg > left) { cut = i; break; } }
      if (cut > 0) { for (let i = ps.length - 1; i >= cut; i--) ps[i].parentNode.removeChild(ps[i]); xml[s] = new XMLSerializer().serializeToString(dom); left = 0; }
      else left -= pg;
      secs.push(s);
    }
    return Object.assign({}, form, { xml, secs });
  }
  window.HWPX = { design, openForm, fillOne, fillMany, simpleDoc, formText, markForm, formFile, scanBlanks, pageCount, keepPages, MM };
})();
