import { useEffect } from 'react';
import { supabase } from '@/services/supabase';
import { useI18n } from './index';
import { addTranslations, hasTranslation, requireDictionary, sourceText, tr } from './translate';

/**
 * BAZADAGI MATNLAR TARJIMASI
 * Savollar, slaydlar, ma’ruzalar va keys yechimlari bazada o‘zbekcha turadi. Tarjimasi
 * shu matnning o‘zi bo‘yicha so‘raladi: matnni ko‘ra olmagan odam tarjimasini ham ola olmaydi.
 */
const asked = new Set<string>();
const BATCH = 200;

async function request(locale: 'ru' | 'en', texts: string[]) {
  const { data, error } = await supabase.rpc('econ_translate', { texts, target: locale });
  if (error || !data) {
    texts.forEach(text => asked.delete(locale + text)); // keyingi safar qayta so‘raladi
    return;
  }
  addTranslations(locale, data as Record<string, string>);
}

/** Matnlar tarjimasini kutib oladi (rasm va fayl ichidagi yozuvlar uchun). */
export async function loadTexts(locale: 'ru' | 'en', texts: string[]) {
  const missing = [...new Set(texts)].filter(text => text.trim() && !hasTranslation(text));
  for (let i = 0; i < missing.length; i += BATCH) await request(locale, missing.slice(i, i + BATCH));
}

/** Ko‘rsatiladigan matnlarni beradi; tarjima kelguncha tr() o‘zbekchasini qaytarib turadi. */
export function useTexts(texts: readonly (string | null | undefined)[]) {
  const { locale } = useI18n();
  const signature = locale === 'uz' ? '' : texts.join('\n');
  useEffect(() => {
    if (locale === 'uz') return;
    const missing = [...new Set(texts)].filter((text): text is string =>
      Boolean(text?.trim()) && !hasTranslation(text!) && !asked.has(locale + text));
    missing.forEach(text => asked.add(locale + text));
    for (let i = 0; i < missing.length; i += BATCH) void request(locale, missing.slice(i, i + BATCH));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, signature]);
}

/** Katta mahalliy lug‘at (keyslar, glossariy) kerak bo‘lgan sahifa uchun. */
export function useDictionary(name: string) {
  const { locale } = useI18n();
  useEffect(() => { requireDictionary(name); }, [name, locale]);
}

const GRAPH = /^Talab: (.+?)\. Taklif: (.+?)\. Narx: (.+?)\.$/;

/** Bir nechta matndan yig‘ilgan savol: raqamlangan qatorlar, “tur · matn” yoki grafik topshirig‘i. */
export function questionParts(prompt: string): string[] {
  return prompt.split('\n').flatMap(line => [line, line.replace(/^\d+\. /, ''), ...line.split(' · ')]);
}

export function trQuestion(prompt: string): string {
  if (hasTranslation(prompt)) return tr(prompt);
  const graph = prompt.match(GRAPH);
  if (graph) return tr('Talab: {0}. Taklif: {1}. Narx: {2}.', tr(graph[1]), tr(graph[2]), tr(graph[3]));
  return prompt.split('\n').map(line => {
    const [, mark, text] = line.match(/^(\d+\. )?(.*)$/s)!;
    return (mark ?? '') + (hasTranslation(text) ? tr(text) : text.split(' · ').map(part => tr(part)).join(' · '));
  }).join('\n');
}

/** trQuestion teskarisi: natija bazaga qaysi tilda ishlanganidan qat’i nazar o‘zbekcha yoziladi. */
export const questionSource = (prompt: string) => {
  const whole = sourceText(prompt);
  return whole !== prompt ? whole : prompt.split(' · ').map(sourceText).join(' · ');
};

/** Yuklangan fayl nomi: “6-mavzu. Talab, taklif…” */
export function fileTitle(title: string) {
  const topic = title.match(/^(\d+)-mavzu\.\s*(.+)$/s);
  return topic ? tr('{0}-mavzu. {1}', topic[1], tr(topic[2])) : tr(title);
}
