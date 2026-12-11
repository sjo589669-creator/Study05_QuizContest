const fs = require('fs');
const D = require('docx');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType,
  ImageRun, Header, Footer, PageNumber, NumberFormat, LevelFormat, ShadingType, PositionalTab,
  PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader, HeadingLevel, PageBreak } = D;
const C = require('./content.js');
const pages = fs.existsSync('pages.json') ? JSON.parse(fs.readFileSync('pages.json')) : {};
const FONT = 'Malgun Gothic', MONO = 'Consolas';
const W = 9026; // A4 본문 폭(여백 1인치)
const run = (t, o = {}) => new TextRun({ text: t, font: { name: FONT, eastAsia: FONT }, size: 22, ...o });

const body = (t) => new Paragraph({ children: [run(t)], indent: { firstLine: 400 }, alignment: /https?:|github\.com/.test(t) ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
  spacing: { after: 120, line: 360 } });
const bullet = (t) => new Paragraph({ children: [run(t)], numbering: { reference: 'bul', level: 0 }, spacing: { after: 80, line: 340 } });
const codeBlock = (t) => t.split('\n').map((ln, i, a) => new Paragraph({
  children: [new TextRun({ text: ln || ' ', font: { name: MONO, eastAsia: FONT }, size: 17 })],
  shading: { type: ShadingType.CLEAR, fill: 'F2F2F2', color: 'auto' },
  spacing: { before: i === 0 ? 80 : 0, after: i === a.length - 1 ? 160 : 0, line: 260 }, indent: { left: 200, right: 200 } }));
const thin = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const dbl = { style: BorderStyle.DOUBLE, size: 6, color: '000000' };
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const cell = (t, w, head) => new TableCell({ width: { size: w, type: WidthType.DXA },
  shading: head ? { type: ShadingType.CLEAR, fill: 'E7E6E6', color: 'auto' } : undefined,
  margins: { top: 60, bottom: 60, left: 100, right: 100 },
  children: [new Paragraph({ children: [run(t, { size: 19, bold: !!head })], spacing: { line: 280 } })] });
function tbl(blk) {
  const out = [new Paragraph({ children: [run(blk.title, { bold: true, size: 20 })], alignment: AlignmentType.CENTER, spacing: { before: 160, after: 80 }, keepNext: true })];
  out.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: blk.widths,
    borders: { top: dbl, bottom: dbl, left: none, right: none, insideHorizontal: thin, insideVertical: thin },
    rows: [new TableRow({ tableHeader: true, children: blk.head.map((h, i) => cell(h, blk.widths[i], true)) }),
      ...blk.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((x, i) => cell(x, blk.widths[i])) }))] }));
  out.push(new Paragraph({ children: [], spacing: { after: 120 } }));
  return out;
}
const caption = (t) => new Paragraph({ children: [run(t, { bold: true, size: 20 })], alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 } });
function figure(blk) {
  return [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120 },
    children: [new ImageRun({ type: blk.file.endsWith('.png') ? 'png' : 'jpg', data: fs.readFileSync(blk.file), transformation: { width: blk.w * 96, height: blk.h * 96 } })] }),
    caption(blk.cap)];
}
function placeholder(blk) {
  const bd = { style: BorderStyle.DASHED, size: 8, color: 'C00000', space: 6 };
  return [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, border: { top: bd, bottom: bd, left: bd, right: bd },
    spacing: { before: 200, after: 0, line: 300 }, children: [
      run('[캡처를 넣을 곳] ', { bold: true, color: 'C00000' }), run(blk.what, { color: 'C00000' })] }),
    new Paragraph({ children: [], spacing: { after: 400 }, keepNext: true }),
    caption(blk.cap)];
}
const H = (t, lvl) => new Paragraph({ heading: lvl === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2, children: [run(t, { bold: true, size: lvl === 1 ? 32 : 25 })],
  spacing: lvl === 1 ? { before: 0, after: 300 } : { before: 280, after: 140 }, keepNext: true });

// 장마다 구역을 나눔: 장 첫 쪽은 쪽 번호를 적지 않고(titlePage), 나머지는 상단 중앙
const sections = []; let cur = null;
const newSection = () => { cur = []; sections.push(cur); };
for (const blk of C) {
  if (blk.k === 'h1') { newSection(); cur.push(H(blk.t, 1)); }
  else if (blk.k === 'h2') cur.push(H(blk.t, 2));
  else if (blk.k === 'p') cur.push(body(blk.t));
  else if (blk.k === 'b') cur.push(bullet(blk.t));
  else if (blk.k === 'code') cur.push(...codeBlock(blk.t));
  else if (blk.k === 'table') cur.push(...tbl(blk));
  else if (blk.k === 'fig') cur.push(...figure(blk));
  else if (blk.k === 'ph') cur.push(...placeholder(blk));
  else if (blk.k === 'refs') {
    newSection();
    cur.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run('참고 문헌', { bold: true, size: 32 })], alignment: AlignmentType.CENTER, spacing: { after: 300 } }));
    blk.items.forEach((t, i) => cur.push(new Paragraph({ children: [run(`${i + 1}. ${t}`)], indent: { left: 600, hanging: 600 }, spacing: { after: 120, line: 340 } })));
  } else if (blk.k === 'appendix') {
    newSection();
    cur.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(blk.title, { bold: true, size: 32 })], spacing: { after: 300 } }));
    cur.push(...tbl({ title: '표7. 증거 파일 목록', head: ['파일', '내용'], rows: blk.rows, widths: [5000, 4026] }));
  }
}

// 표제지
const center = (t, o = {}, sp = {}) => new Paragraph({ alignment: AlignmentType.CENTER, children: [run(t, o)], spacing: sp });
const coverInfo = [['과목명', '2026년 2학기 데이터과학 미니프로젝트(AI-X)'], ['보고서 번호', '기말 과제'], ['제출 기한', '2026. 12. 14. 23:59'],
  ['제출 일자', '2026. 12. 14.'], ['소속', '[학과를 적을 곳]'], ['학번', '1981 (끝 4자리)'], ['성명', '조서형']];
const cover = [
  center('', {}, { before: 2600 }),
  center('공정한 온라인 퀴즈 대회 웹 앱의 개발과 검증', { bold: true, size: 40 }, { after: 300 }),
  center('기말 과제 보고서', { size: 26 }, { after: 2600 }),
  ...coverInfo.map(([k, v]) => new Paragraph({ indent: { left: 2300 }, spacing: { after: 140 },
    children: [run(k, { bold: true, size: 24 }), new TextRun({ children: [new PositionalTab({ alignment: PositionalTabAlignment.LEFT, relativeTo: PositionalTabRelativeTo.MARGIN, leader: 'none' })] }), run('', {}), run('\t', {}), run(v, { size: 24 })] })),
];
// 위 PositionalTab은 단순화를 위해 아래처럼 다시 만듦
cover.splice(3, coverInfo.length, ...coverInfo.map(([k, v]) => new Paragraph({ indent: { left: 2200 }, tabStops: [{ type: 'left', position: 4000 }], spacing: { after: 140 },
  children: [run(k, { bold: true, size: 24 }), run('\t' + v, { size: 24 })] })));

// 목차
const tocEntries = C.filter((x) => x.k === 'h1' || x.k === 'h2').map((x) => ({ t: x.t, lvl: x.k === 'h1' ? 1 : 2 }));
tocEntries.push({ t: '참고 문헌', lvl: 1 }, { t: '부록: 저장소의 증거 파일', lvl: 1 });
const toc = [new Paragraph({ alignment: AlignmentType.CENTER, children: [run('목차', { bold: true, size: 32 })], spacing: { after: 360 } }),
  ...tocEntries.map((e) => new Paragraph({ indent: { left: e.lvl === 1 ? 0 : 400 }, spacing: { before: e.lvl === 1 ? 160 : 40, after: 40 },
    tabStops: [{ type: 'right', position: W, leader: 'dot' }],
    children: [run(e.t, { bold: e.lvl === 1, size: 22 }), run('\t' + String(pages[e.t] ?? '0'), { size: 22 })] }))];

const pnum = (align) => new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] });
const pageProps = { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440, header: 720, footer: 720 } } };
const docSections = [
  { properties: { ...pageProps, page: { ...pageProps.page, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } } },
    footers: { default: new Footer({ children: [pnum()] }) }, children: [...cover, new Paragraph({ children: [new PageBreak()] }), ...toc] },
  ...sections.map((ch, i) => ({
    properties: { ...pageProps, titlePage: true, page: { ...pageProps.page, pageNumbers: i === 0 ? { start: 1, formatType: NumberFormat.DECIMAL } : { formatType: NumberFormat.DECIMAL } } },
    headers: { default: new Header({ children: [pnum()] }), first: new Header({ children: [new Paragraph({ children: [] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ children: [] })] }), first: new Footer({ children: [new Paragraph({ children: [] })] }) },
    children: ch })),
];
const doc = new Document({
  styles: { default: { document: { run: { font: { name: FONT, eastAsia: FONT }, size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true }, paragraph: { spacing: { before: 0, after: 300 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 25, bold: true }, paragraph: { spacing: { before: 280, after: 140 }, keepNext: true, outlineLevel: 1 } }] },
  numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 300 } } } }] }] },
  sections: docSections });
Packer.toBuffer(doc).then((b) => fs.writeFileSync(process.argv[2] || 'report.docx', b));
