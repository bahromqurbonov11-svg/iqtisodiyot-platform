import { PageHeader, Notice } from '@/components/ui';
import { tr, useI18n } from '@/i18n';

export function AnalyticsPage() {
  useI18n();
  return (
    <>
      <PageHeader eyebrow={tr('Analitika')} title={tr('Diagnostik analitika paneli')} />
      <Notice kind="info" title={tr('Tahlil uchun natijalar mavjud emas')}>
        {tr('Test natijalari yig‘ilgach, tahlil shu yerda ko‘rinadi.')}
      </Notice>
    </>
  );
}
