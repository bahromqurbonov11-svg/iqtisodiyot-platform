import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Clock, Eye } from 'lucide-react';
import { supabase } from '@/services/supabase';
import { intlLocale, tr, useI18n } from '@/i18n';

/**
 * SAYT STATISTIKASI: tashrif soni va saytda o‘tkazilgan umumiy vaqt.
 * Provayder butun ilovani o‘rab turadi (main.tsx), shuning uchun vaqt kabinet va admin panelda ham hisoblanadi.
 * Hisob faqat varaq ochiq turganda yuritiladi.
 */
export type SiteTotals = { visits: number; seconds: number };
const Totals = createContext<SiteTotals | undefined>(undefined);
let documentVisit = '';

export function SiteStatsProvider({ children }: { children: ReactNode }) {
  useI18n();
  const [totals, setTotals] = useState<SiteTotals>();

  useEffect(() => {
    // A new page load is a new visit. In-app navigation shares this ID.
    documentVisit ||= crypto.randomUUID();
    let visit = documentVisit;
    let last = performance.now();
    let active = true;
    let wasVisible = !document.hidden;

    function report() {
      const now = performance.now();
      const seconds = wasVisible ? Math.min(30, Math.floor((now - last) / 1000)) : 0;
      last = now;
      wasVisible = !document.hidden;
      if (!seconds && document.hidden) return;
      void supabase.rpc('econ_visit_report', { visit, elapsed: seconds }).then(({ data }) => {
        if (active && data) setTotals(previous => previous ? {
          visits: Math.max(previous.visits, data.visits),
          seconds: Math.max(previous.seconds, data.seconds),
        } : data);
      });
    }
    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      visit = documentVisit = crypto.randomUUID();
      last = performance.now();
      wasVisible = !document.hidden;
      report();
    }
    report();
    const timer = window.setInterval(report, 15_000);
    document.addEventListener('visibilitychange', report);
    window.addEventListener('pageshow', restore);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', report);
      window.removeEventListener('pageshow', restore);
    };
  }, []);

  return <Totals.Provider value={totals}>{children}</Totals.Provider>;
}

export const useSiteStats = () => useContext(Totals);

export function formatSpent(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return tr('{0} soat {1} daqiqa', Math.floor(minutes / 60), (minutes % 60));
}

/** Bosh sahifadagi katta statistika kartalari */
export function SiteStatTiles() {
  useI18n();
  const totals = useSiteStats();
  const hours = totals ? Math.floor(totals.seconds / 3600) : 0;
  const minutes = totals ? Math.floor((totals.seconds % 3600) / 60) : 0;
  return (
    <div className="site-stats" aria-label={tr('Sayt statistikasi')} aria-busy={!totals}>
      <div className="site-stat site-stat--visits">
        <span className="site-stat__icon"><Eye size={26} aria-hidden /></span>
        <div>
          <div className="site-stat__value">{totals ? totals.visits.toLocaleString(intlLocale()) : '—'}</div>
          <div className="site-stat__label">{tr('ta tashrif')}</div>
        </div>
      </div>
      <div className="site-stat site-stat--time">
        <span className="site-stat__icon"><Clock size={26} aria-hidden /></span>
        <div>
          <div className="site-stat__value">
            {totals ? <>{hours}<small>{' '}{tr('soat')}{' '}</small>{minutes}<small>{' '}{tr('daqiqa')}</small></> : '—'}
          </div>
          <div className="site-stat__label">{tr('saytda o‘tkazilgan vaqt')}</div>
        </div>
      </div>
    </div>
  );
}

/** Pastki qismdagi ixcham satr */
export function SiteStatsLine() {
  useI18n();
  const totals = useSiteStats();
  if (!totals) return null;
  return (
    <div className="site-stats-line" aria-label={tr('Sayt statistikasi')}>
      <span><Eye size={14} aria-hidden /> <strong>{totals.visits.toLocaleString(intlLocale())}</strong>{' '}{tr('ta tashrif')}</span>
      <span><Clock size={14} aria-hidden /> <strong>{formatSpent(totals.seconds)}</strong>{' '}{tr('saytda o‘tkazildi')}</span>
    </div>
  );
}

/** Sahifaning eng yuqorisidagi doimiy ko‘rinadigan faollik yo‘lagi */
export function SiteActivityBar() {
  useI18n();
  const totals = useSiteStats();
  const hours = totals ? Math.floor(totals.seconds / 3600) : 0;
  const minutes = totals ? Math.floor((totals.seconds % 3600) / 60) : 0;
  return (
    <div className="activity-bar" role="status" aria-label={tr('Sayt faolligi')}>
      <div className="container activity-bar__inner">
        <span className="activity-bar__live"><i aria-hidden />{' '}{tr('Sayt faolligi')}</span>
        <span className="activity-bar__item" title={tr('Saytga tashriflar soni')}>
          <Eye size={15} aria-hidden /> <b>{totals ? totals.visits.toLocaleString(intlLocale()) : '—'}</b> <em>{tr('ta tashrif')}</em>
        </span>
        <span className="activity-bar__item" title={tr('Saytda o‘tkazilgan umumiy vaqt')}>
          <Clock size={15} aria-hidden />{' '}
          <b>{totals ? tr('{0} soat {1} daqiqa', hours, minutes) : '—'}</b>
          <em className="activity-bar__long">{' '}{tr('saytda o‘tkazilgan')}</em>
        </span>
      </div>
    </div>
  );
}
