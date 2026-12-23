import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { appConfig } from '@/config/app.config';
import { uz, type Dictionary } from './uz';
import { ru } from './ru';
import { en } from './en';
import { activateLocale, getLocale, getRevision, subscribe, type Locale } from './translate';

export { addTranslations, getLocale, hasTranslation, intlLocale, localized, sourceText, tr } from './translate';
export type { Locale };

function merge(locale: Locale): Dictionary {
  if (locale === 'uz') return uz;
  const out = structuredClone(uz) as Record<string, Record<string, string>>;
  for (const [section, values] of Object.entries(locale === 'ru' ? ru : en)) {
    Object.assign(out[section], values);
  }
  return out as unknown as Dictionary;
}

function savedLocale(): Locale {
  try {
    const saved = localStorage.getItem('econ-language');
    if (saved === 'uz' || saved === 'ru' || saved === 'en') return saved;
  } catch { /* Storage may be unavailable. */ }
  return appConfig.i18n.defaultLocale;
}

/** Sayt chizilishidan oldin saqlangan til lug‘atini yuklaydi. */
export const prepareLocale = () => activateLocale(savedLocale()).catch(() => { /* Uzbek remains available offline. */ });

interface I18nValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (l: Locale) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

function setLocale(locale: Locale) {
  void activateLocale(locale).then(() => {
    try { localStorage.setItem('econ-language', locale); } catch { /* Keep the current selection in memory. */ }
  }).catch(() => { /* The previous language stays active when the dictionary cannot load. */ });
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const revision = useSyncExternalStore(subscribe, getRevision);
  const locale = getLocale();
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  // revision: yangi tarjima kelganda ham matnlar qayta chiziladi.
  const value = useMemo(() => ({ locale, t: merge(locale), setLocale }), [locale, revision]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n I18nProvider ichida ishlatilishi kerak');
  return ctx;
}
