import type { parse } from '@pagus-kit/core';
import { downloadBytes } from '@/services/download';
import { translatePresentation } from '@/i18n/pptx';
import { tr } from '@/i18n';
import { addSlideCharts, readSlideCharts, type SlideChart } from './slideCharts';
import { elements, openPackage, relationId, type PresentationPackage } from './pptxPackage';
import { repairSlideText } from './slideText';

export type Presentation = Awaited<ReturnType<typeof parse>>;
type Slide = Presentation['slides'][number];
export type SlideLink = { left: number; top: number; width: number; height: number; slide: number; label: string };

export interface Deck {
  presentation: Presentation;
  /** Slaydning tayyor SVG tasviri. */
  render: (slide: number) => string;
  links: { width: number; height: number; slides: SlideLink[][] } | null;
}

/**
 * Taqdimotni ochadi. Chizuvchi kutubxona slaydning ayrim qismlarini yo‘qotadi, shu sababli ular
 * shu yerda tiklanadi: rasmlar, grafiklar, ramkasidan baland jadvallarning
 * pastki qatorlari va uslub almashgan joydagi bo‘shliqlar.
 */
export async function openPresentation(source: ArrayBuffer): Promise<Deck> {
  const [{ parse }, { renderSlide }, bytes] = await Promise.all([
    import('@pagus-kit/core'), import('@pagus-kit/renderer'), translatePresentation(source),
  ]);
  const pack = await openPackage(bytes);
  const presentation = await parse(await pack.keepSpaces());
  if (presentation.slides.length === 0) throw new Error('Presentation is empty');
  const [charts, links] = await Promise.all([
    Promise.all(pack.slides.map(path => readSlideCharts(pack, path).catch((): SlideChart[] => []))),
    readSlideLinks(pack).catch(() => null),
    embedImages(presentation),
    ...presentation.slides.map(async (slide, index) =>
      repairTables(slide, await pack.readXml(pack.slides[index] ?? '').catch(() => null))),
  ]);
  presentation.slides.forEach((slide, index) => {
    slide.elements = slide.elements.filter(element => element.type !== 'chart' || !charts[index].some(chart => chart.id === String(element.id)));
  });
  return {
    presentation,
    links,
    render: index => addSlideCharts(growTables(
      repairSlideText(renderSlide(presentation.slides[index], presentation.slideSize).svg)), charts[index] ?? []),
  };
}

export async function downloadPresentation(filePath: string) {
  return openPresentation((await downloadBytes('learning-resources', filePath)).buffer as ArrayBuffer);
}

/**
 * Kutubxona rasmlarga blob: havola beradi. Slayd <img> ichida ko‘rsatilganda brauzer bunday
 * havolalarni ochmaydi, shuning uchun rasm mazmuni slaydning o‘ziga yoziladi.
 */
async function embedImages(presentation: Presentation) {
  const places = new Map<string, { owner: Record<string, unknown>; key: string }[]>();
  const seen = new Set<unknown>();
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    for (const [key, item] of Object.entries(node)) {
      if (typeof item === 'string' && item.startsWith('blob:')) {
        places.set(item, [...places.get(item) ?? [], { owner: node as Record<string, unknown>, key }]);
      } else visit(item);
    }
  };
  visit(presentation.slides);
  await Promise.all(Array.from(places, async ([url, uses]) => {
    try {
      const data = await toDataUrl(await (await fetch(url)).blob());
      uses.forEach(({ owner, key }) => { owner[key] = data; });
      URL.revokeObjectURL(url);
    } catch { /* Bitta rasm o‘qilmasa, slaydning qolgan qismi baribir ko‘rinadi. */ }
  }));
}

function toDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * PowerPoint jadval ramkasining balandligini ko‘pincha eskicha qoldiradi, qatorlar esa undan
 * pastga chiqib turadi. Ramka qatorlar yig‘indisigacha cho‘ziladi, aks holda ular kesilib qoladi.
 */
function repairTables(slide: Slide, xml: Document | null) {
  const sources = elements(xml, 'tbl');
  const tables = slide.elements.filter(element => element.type === 'table');
  tables.forEach((table, index) => {
    const rows = table.grid.rowHeights.reduce((sum, height) => sum + height, 0);
    table.size.height = Math.max(table.size.height, rows);
    if (sources.length !== tables.length) return;
    elements(sources[index], 'tr').forEach((row, rowIndex) => elements(row, 'tc').forEach((cell, cellIndex) => {
      const anchor = elements(cell, 'tcPr')[0]?.getAttribute('anchor');
      const body = table.rows[rowIndex]?.cells[cellIndex]?.textBody;
      if (body && anchor === 'ctr') body.bodyProperties.anchor = 'middle';
      if (body && anchor === 'b') body.bodyProperties.anchor = 'bottom';
    }));
  });
}

/** Matn ko‘p qatorga bo‘linsa, jadval hisoblanganidan ham balandroq chiqadi: oxirgi qatorga joy qoldiriladi. */
function growTables(svg: string) {
  return svg.replace(/(<foreignObject [^>]*height=")([\d.]+)("><table)/g,
    (_, start: string, height: string, end: string) => start + (Number(height) + 200) + end);
}

async function readSlideLinks({ readXml, relationships, slides: paths, width, height }: PresentationPackage) {
  const indexes = new Map(paths.map((path, index) => [path, index]));
  const slides = await Promise.all(paths.map(async path => {
    const links = elements(await readXml(path), 'hlinkClick');
    if (!links.length) return [];
    const targets = await relationships(path, 'slide');
    return links.flatMap((link): SlideLink[] => {
      if (link.getAttribute('action') !== 'ppaction://hlinksldjump') return [];
      const slide = indexes.get(targets.get(relationId(link)) || '');
      if (slide === undefined) return [];
      let shape = link.parentElement;
      while (shape && !['sp', 'pic', 'graphicFrame'].includes(shape.localName)) shape = shape.parentElement;
      const transform = elements(shape, 'xfrm')[0];
      const origin = elements(transform, 'off')[0];
      const extent = elements(transform, 'ext')[0];
      const left = Number(origin?.getAttribute('x'));
      const top = Number(origin?.getAttribute('y'));
      const boxWidth = Number(extent?.getAttribute('cx'));
      const boxHeight = Number(extent?.getAttribute('cy'));
      if (![left, top, boxWidth, boxHeight].every(Number.isFinite) || boxWidth <= 0 || boxHeight <= 0) return [];
      const label = elements(link.parentElement?.parentElement, 't')[0]?.textContent?.replace(/\u200b/g, '').trim()
        || link.getAttribute('tooltip') || tr('O‘tish');
      return [{ left, top, width: boxWidth, height: boxHeight, slide, label }];
    });
  }));
  return { width, height, slides };
}
