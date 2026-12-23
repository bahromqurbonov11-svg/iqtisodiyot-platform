/**
 * TARJIMA YADROSI
 * O‘zbekcha matnning o‘zi kalit bo‘lib xizmat qiladi: tr('Kirish') → 'Войти' / 'Sign in'.
 * Tarjimasi yo‘q matn o‘zbekcha qoladi, shuning uchun yangi matn hech narsani buzmaydi.
 * O‘zgaruvchilar: tr('{0}-mavzu', 5) → 'Тема 5'.
 */
export type Locale = 'uz' | 'ru' | 'en';
type Dictionary = Record<string, string>;
type Arg = string | number | null | undefined | boolean;

const files = import.meta.glob<Dictionary>('./locales/*/*.json', { import: 'default' });

let current: Locale = 'uz';
let revision = 0;
const forward: Record<'ru' | 'en', Map<string, string>> = { ru: new Map(), en: new Map() };
const backward = new Map<string, string>();
const loaded = new Map<string, Promise<void>>();
/** Har doim kerak bo‘ladigan lug‘atlar. Kattalari (keyslar, glossariy) o‘z sahifasida yuklanadi. */
const active = new Set(['ui', 'data']);
const listeners = new Set<() => void>();

export const getLocale = () => current;
export const getRevision = () => revision;
export const intlLocale = () => ({ uz: 'uz-UZ', ru: 'ru-RU', en: 'en-GB' })[current];

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function changed() {
  revision += 1;
  listeners.forEach(listener => listener());
}

/** Bazadan yoki fayldan kelgan tarjimalarni lug‘atga qo‘shadi. */
export function addTranslations(locale: 'ru' | 'en', entries: Dictionary) {
  for (const [source, text] of Object.entries(entries)) {
    if (!text) continue;
    forward[locale].set(source, text);
    if (!backward.has(text)) backward.set(text, source);
  }
  if (locale === current) changed();
}

function loadFile(locale: Locale, name: string) {
  const path = './locales/' + locale + '/' + name + '.json';
  const read = files[path];
  if (locale === 'uz' || !read) return Promise.resolve();
  let pending = loaded.get(path);
  if (!pending) {
    pending = read().then(entries => addTranslations(locale, entries));
    pending.catch(() => loaded.delete(path));
    loaded.set(path, pending);
  }
  return pending;
}

const load = (locale: Locale) => Promise.all([...active].map(name => loadFile(locale, name)));

/** Faqat bitta sahifaga kerak bo‘lgan katta lug‘atni joriy til uchun yuklaydi. */
export function requireDictionary(name: string) {
  active.add(name);
  loadFile(current, name).catch(() => { /* Uzbek text stays visible. */ });
}

/** Avval lug‘at yuklanadi, keyin til almashadi — aralash til ko‘rinmaydi. */
let wanted: Locale = 'uz';
export async function activateLocale(locale: Locale) {
  wanted = locale;
  await load(locale);
  if (wanted !== locale) return;
  current = locale;
  changed();
}

export const hasTranslation = (text: string) => current === 'uz' || forward[current].has(text);

export function tr(source: string, ...args: Arg[]): string {
  const text = current === 'uz' ? source : forward[current].get(source) ?? source;
  return args.length ? text.replace(/\{(\d)\}/g, (_, i: string) => String(args[Number(i)] ?? '')) : text;
}

/** Tarjimadan o‘zbekcha asl matnga qaytish: natijalar bazada bitta tilda saqlanadi. */
export function sourceText(text: string): string {
  return current === 'uz' ? text : backward.get(text) ?? text;
}

const views = new WeakMap<object, object>();

/**
 * Ma’lumotlar (mavzular, o‘yinlar, atamalar) uchun: obyekt o‘zgarmaydi, lekin undan
 * o‘qilgan har bir matn joriy tilda qaytadi.
 */
export function localized<T>(value: T): T {
  if (typeof value === 'string') return tr(value) as T;
  if (typeof value !== 'object' || value === null || '$$typeof' in value) return value;
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return value;
  let view = views.get(value);
  if (!view) {
    view = new Proxy(value, { get: (target, key, receiver) => localized(Reflect.get(target, key, receiver)) });
    views.set(value, view);
    views.set(view, view);
  }
  return view as T;
}
