import { loadTexts } from './remote';
import { fitScale, type TextParagraph } from './textFit';
import { getLocale, hasTranslation, tr } from './translate';

/** Muqova (SVG) ichidagi yozuvlarni tarjima qiladi va ramkasiga sig‘diradi. */
export async function translateCover(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Cover unavailable');
  const xml = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  const locale = getLocale();
  const labels = Array.from(xml.querySelectorAll('span, text, tspan')).filter(node => !node.children.length && node.textContent?.trim());
  if (locale !== 'uz') await loadTexts(locale, labels.map(node => node.textContent!));

  const boxes = Array.from(xml.getElementsByTagName('foreignObject')).map(box => ({ box, before: readBox(box) }));
  for (const label of labels) if (hasTranslation(label.textContent!)) label.textContent = tr(label.textContent!);
  for (const { box, before } of boxes) {
    const shape = box.previousElementSibling?.getAttribute('d')?.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number);
    if (!before.length || !shape) continue;
    const height = Math.max(...shape.filter((_, index) => index % 2 === 1));
    const [top, right, bottom, left] = box.firstElementChild?.getAttribute('style')
      ?.match(/padding:([\d.]+)px ([\d.]+)px ([\d.]+)px ([\d.]+)px/)?.slice(1).map(Number) ?? [0, 0, 0, 0];
    const scale = fitScale(before, readBox(box), Number(box.getAttribute('width')) - left - right, height - top - bottom);
    if (scale < 1) for (const span of Array.from(box.querySelectorAll('span'))) {
      const style = span.getAttribute('style') ?? '';
      span.setAttribute('style', style.replace(/font-size:([\d.]+)px/, (_, size) => `font-size:${(Number(size) * scale).toFixed(2)}px`));
    }
  }
  return new XMLSerializer().serializeToString(xml);
}

function readBox(box: Element): TextParagraph[] {
  return Array.from(box.querySelectorAll('p')).map(paragraph => ({
    indent: 0,
    runs: Array.from(paragraph.querySelectorAll('span')).map(span => {
      const style = span.getAttribute('style') ?? '';
      return {
        text: span.textContent ?? '',
        family: style.match(/font-family:'([^']+)'/)?.[1] ?? 'Calibri',
        size: Number(style.match(/font-size:([\d.]+)px/)?.[1] ?? 16),
        bold: style.includes('font-weight:bold'),
        italic: style.includes('font-style:italic'),
      };
    }),
  })).filter(paragraph => paragraph.runs.length);
}
