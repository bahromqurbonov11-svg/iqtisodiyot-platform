import { supabase } from '@/services/supabase';
import { addTranslations, getLocale, hasTranslation, tr } from './translate';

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

  const missing = [...new Set([...paragraphs.map(item => item.text), ...labels.map(label => label.textContent ?? '')])].filter(text => text.trim() && !hasTranslation(text));
  for (let i = 0; i < missing.length; i += 200) {
    const { data } = await supabase.rpc('econ_translate', { texts: missing.slice(i, i + 200), target: locale });
    if (data) addTranslations(locale, data as Record<string, string>);
  }

  for (const { runs, text } of paragraphs) {
    if (!hasTranslation(text)) continue;
    writeRuns(runs, tr(text));
    shrink(runs, text.length, tr(text).length);
  }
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
