export interface TextRun { text: string; family: string; size: number; bold: boolean; italic: boolean }
export interface TextParagraph { runs: TextRun[]; indent: number }

const LINE = 1.2;
const SMALLEST = 0.6;
let context: CanvasRenderingContext2D | null | undefined;

function widthOf(text: string, run: TextRun, size: number) {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return text.length * size * 0.55;
  context.font = `${run.italic ? 'italic ' : ''}${run.bold ? 'bold ' : ''}${size}px '${run.family}', sans-serif`;
  return context.measureText(text).width;
}

/** Matn shu kenglikda necha piksel balandlik egallashi va eng uzun so‘z sig‘ish-sig‘masligi. */
function measure(paragraphs: TextParagraph[], width: number, scale: number, wordWidth: number) {
  let height = 0;
  let wordFits = true;
  for (const { runs, indent } of paragraphs) {
    const room = width - indent;
    let lines = 1;
    let used = 0;
    let largest = 0;
    for (const run of runs) {
      const size = run.size * scale;
      largest = Math.max(largest, size);
      for (const part of run.text.split(/(\s+)/)) {
        if (!part) continue;
        const wide = widthOf(part, run, size);
        if (!part.trim()) { used += wide; continue; }
        if (wide > wordWidth - indent) wordFits = false;
        if (used > 0 && used + wide > room) { lines += 1; used = 0; }
        used += wide;
      }
    }
    height += lines * largest * LINE;
  }
  return { height, wordFits };
}

/**
 * Tarjima ramkaga sig‘ishi uchun shrift necha barobar kichrayishi kerakligini topadi.
 * Harflar soni emas, haqiqiy kenglik o‘lchanadi: ruscha qalin harflar o‘zbekchasidan keng.
 * wordWidth — bitta so‘z uchun ruxsat etilgan eng katta kenglik (jadvalda chet bo‘shliqlar hisobiga).
 */
export function fitScale(before: TextParagraph[], after: TextParagraph[], width: number, height: number, wordWidth = width) {
  const original = measure(before, width, 1, wordWidth);
  const allowed = Math.max(height, original.height) + 1;
  // Brauzer va PowerPoint hisobidagi mayda farq uchun ozgina zaxira.
  const room = width * 0.97;
  let scale = 1;
  while (scale > SMALLEST) {
    const result = measure(after, room, scale, wordWidth * 0.97);
    if (result.height <= allowed && (result.wordFits || !original.wordFits)) break;
    scale -= 0.02;
  }
  return scale;
}

/** Har bir so‘z shu kenglikka bo‘linmasdan sig‘adimi. */
export const wordsFit = (paragraphs: TextParagraph[], width: number, scale: number) =>
  measure(paragraphs, width, scale, width * 0.97).wordFits;
