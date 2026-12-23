import { loadTexts } from './remote';
import { fitScale, wordsFit, type TextParagraph } from './textFit';
import { getLocale, hasTranslation, tr } from './translate';

const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const CHART = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const PARTS = /^ppt\/(slides\/slide\d+|slideLayouts\/slideLayout\d+|charts\/chart\d+|diagrams\/(data|drawing)\d+)\.xml$/;

/**
 * Taqdimotning tarjima nusxasini brauzerning o‘zida yasaydi: dizayn, rasm va animatsiya asl
 * fayldagidek qoladi, faqat matn almashadi. O‘qituvchi asl faylni yangilasa, alohida ruscha
 * va inglizcha fayl yuklash shart emas; tarjimasi yo‘q abzas o‘zbekcha ko‘rinadi.
 */
export async function translatePresentation(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const locale = getLocale();
  if (locale === 'uz') return bytes;
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(bytes);
  const parser = new DOMParser();
  const documents = await Promise.all(Object.keys(zip.files).filter(name => PARTS.test(name)).map(async name => ({
    name, xml: parser.parseFromString(await zip.file(name)!.async('string'), 'application/xml'),
  })));
  const paragraphs = documents.flatMap(({ xml }) => Array.from(xml.getElementsByTagNameNS(DRAWING, 'p')))
    .map(node => ({ node, runs: Array.from(node.getElementsByTagNameNS(DRAWING, 't')) }))
    .map(item => ({ ...item, text: item.runs.map(run => run.textContent ?? '').join('') }))
    .filter(item => item.text.trim());
  // Grafikdagi qator va ustun nomlari abzasda emas, grafikning o‘z matn keshida turadi.
  const labels = documents.flatMap(({ xml }) => Array.from(xml.getElementsByTagNameNS(CHART, 'strCache')))
    .flatMap(cache => Array.from(cache.getElementsByTagNameNS(CHART, 'v')));

  await loadTexts(locale, [...paragraphs.map(item => item.text), ...labels.map(label => label.textContent ?? '')]);

  const frames = documents.flatMap(({ xml }) => textFrames(xml));
  for (const { node, runs, text } of paragraphs) {
    if (!hasTranslation(text)) continue;
    writeRuns(runs, tr(text));
    if (!frames.some(frame => frame.body.contains(node))) shrink(runs, text.length, tr(text).length);
  }
  fitFrames(frames);
  labels.forEach(label => { if (hasTranslation(label.textContent ?? '')) label.textContent = tr(label.textContent!); });
  const serializer = new XMLSerializer();
  documents.forEach(({ name, xml }) => zip.file(name, serializer.serializeToString(xml)));
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}

/**
 * Bir abzasda bir necha uslub bo‘lsa (“Talab — ...” kabi qalin boshlanish), birinchi
 * bo‘lak ajratuvchi belgigacha saqlanadi, qolgani asosiy uslubda yoziladi.
 */
function writeRuns(runs: Element[], text: string) {
  const filled = runs.filter(run => run.textContent?.trim());
  const lead = filled[0]?.textContent ?? '';
  const separator = filled.length > 1 ? lead.match(/[:.—–]\s*$/)?.[0].trim() : undefined;
  const cut = separator ? text.indexOf(separator) + 1 : 0;
  runs.forEach(run => { run.textContent = ''; });
  if (cut > 0 && cut < text.length) {
    filled[0].textContent = text.slice(0, cut) + (text[cut] === ' ' ? ' ' : '');
    filled[1].textContent = text.slice(cut).trimStart();
  } else {
    const main = filled.reduce((a, b) => ((b.textContent?.length ?? 0) > (a.textContent?.length ?? 0) ? b : a), filled[0]);
    main.textContent = text;
  }
}

/** Tarjima ancha uzun chiqsa, matn o‘z ramkasidan toshmasligi uchun shrift biroz kichrayadi. */
function shrink(runs: Element[], before: number, after: number) {
  if (after <= before * 1.12) return;
  // Bir qatorli sarlavha yangi qatorga tushmasligi kerak, uzun matnda esa ikkala o‘lcham kichrayadi.
  const fit = (before * 1.08) / after;
  const scale = Math.max(0.78, before < 40 ? fit : Math.sqrt(fit));
  for (const run of runs) {
    const style = run.parentElement?.getElementsByTagNameNS(DRAWING, 'rPr')[0];
    const size = Number(style?.getAttribute('sz'));
    if (style && size) style.setAttribute('sz', String(Math.round((size * scale) / 50) * 50));
  }
}

const EMU = 9525; // 1 piksel
interface TextFrame { key: string; body: Element; width: number; height: number; before: TextParagraph[]; cell?: Element }

const child = (node: Element | undefined, name: string) => node?.getElementsByTagNameNS(DRAWING, name)[0];
const amount = (node: Element | undefined, name: string, fallback: number) => Number(node?.getAttribute(name) ?? fallback) / EMU;

/** O‘lchami aniq yozilgan matn ramkalari va jadval kataklari (asl matnining o‘lchovi bilan). */
function textFrames(xml: Document): TextFrame[] {
  const frames: TextFrame[] = [];
  const add = (body: Element, width: number, height: number, cell?: Element, row = '') => {
    const before = readParagraphs(body);
    if (!before || width <= 0 || height <= 0) return;
    const sizes = before.flatMap(item => item.runs.map(run => run.size));
    frames.push({ key: [Math.round(width), Math.round(height), Math.max(...sizes), row].join(), body, width, height, before, cell });
  };
  for (const shape of Array.from(xml.getElementsByTagNameNS('*', 'sp'))) {
    const body = shape.getElementsByTagNameNS('*', 'txBody')[0];
    const size = child(child(shape, 'xfrm'), 'ext');
    if (!body || !size) continue;
    const frame = child(body, 'bodyPr');
    add(body, amount(size, 'cx', 0) - amount(frame, 'lIns', 91440) - amount(frame, 'rIns', 91440),
      amount(size, 'cy', 0) - amount(frame, 'tIns', 45720) - amount(frame, 'bIns', 45720));
  }
  for (const table of Array.from(xml.getElementsByTagNameNS(DRAWING, 'tbl'))) {
    const columns = Array.from(table.getElementsByTagNameNS(DRAWING, 'gridCol')).map(column => amount(column, 'w', 0));
    Array.from(table.getElementsByTagNameNS(DRAWING, 'tr')).forEach((row, rowIndex) => {
      Array.from(row.getElementsByTagNameNS(DRAWING, 'tc')).forEach((cell, index) => {
        const body = child(cell, 'txBody');
        const margins = child(cell, 'tcPr');
        const span = Number(cell.getAttribute('gridSpan') ?? 1);
        const width = columns.slice(index, index + span).reduce((sum, value) => sum + value, 0);
        if (body && !cell.hasAttribute('rowSpan')) add(body, width - amount(margins, 'marL', 91440) - amount(margins, 'marR', 91440),
          amount(row, 'h', 0) - amount(margins, 'marT', 45720) - amount(margins, 'marB', 45720), margins, 'qator' + rowIndex);
      });
    });
  }
  return frames;
}

/** Shrift o‘lchami matnning o‘zida yozilmagan bo‘lsa, undefined: bunday ramka o‘lchanmaydi. */
function readParagraphs(body: Element): TextParagraph[] | undefined {
  const paragraphs = Array.from(body.getElementsByTagNameNS(DRAWING, 'p')).map(node => ({
    indent: Math.max(0, amount(child(node, 'pPr'), 'marL', 0)),
    runs: Array.from(node.getElementsByTagNameNS(DRAWING, 'r')).map(run => {
      const style = child(run, 'rPr');
      return {
        text: child(run, 't')?.textContent ?? '',
        family: child(style, 'latin')?.getAttribute('typeface') ?? 'Calibri',
        size: Number(style?.getAttribute('sz')) / 75,
        bold: style?.getAttribute('b') === '1',
        italic: style?.getAttribute('i') === '1',
      };
    }),
  })).filter(item => item.runs.length);
  return paragraphs.length && paragraphs.every(item => item.runs.every(run => run.size > 0)) ? paragraphs : undefined;
}

const CELL_MARGIN = 2;
/** Jadvalda uzun so‘z sig‘masa, shriftdan oldin katakning chet bo‘shliqlari qisqaradi. */
const wordRoom = ({ cell, width }: TextFrame) =>
  cell ? width + amount(cell, 'marL', 91440) + amount(cell, 'marR', 91440) - 2 * CELL_MARGIN : width;
const needsMargins = (frame: TextFrame, scale: number) => {
  const after = readParagraphs(frame.body);
  return after ? !wordsFit(after, frame.width, scale) : false;
};

/** Bir xil o‘lchamli kartalarda (bir qatordagi ustunlar) shrift ham bir xil bo‘lib qoladi. */
function fitFrames(frames: TextFrame[]) {
  const scales = new Map<string, number>();
  const pages = new Map<Document, number>();
  const keyOf = (frame: TextFrame) => {
    const page = frame.body.ownerDocument;
    if (!pages.has(page)) pages.set(page, pages.size);
    return pages.get(page) + ':' + frame.key;
  };
  for (const frame of frames) {
    const after = readParagraphs(frame.body);
    const scale = after ? fitScale(frame.before, after, frame.width, frame.height, wordRoom(frame)) : 1;
    scales.set(keyOf(frame), Math.min(scale, scales.get(keyOf(frame)) ?? 1));
  }
  for (const frame of frames) {
    const scale = scales.get(keyOf(frame))!;
    if (frame.cell && needsMargins(frame, scale)) {
      frame.cell.setAttribute('marL', String(CELL_MARGIN * EMU));
      frame.cell.setAttribute('marR', String(CELL_MARGIN * EMU));
    }
    if (scale === 1) continue;
    for (const name of ['rPr', 'endParaRPr']) {
      for (const style of Array.from(frame.body.getElementsByTagNameNS(DRAWING, name))) {
        const size = Number(style.getAttribute('sz'));
        if (size) style.setAttribute('sz', String(Math.floor((size * scale) / 10) * 10));
      }
    }
  }
}
