import { tr, useI18n } from '@/i18n';
export function SlideCover({ number, floating = false }: { number: number; floating?: boolean }) {
  useI18n();
  return <div className={floating ? 'slide-cover topic-slide-preview' : 'slide-cover'}>
    <img src={import.meta.env.BASE_URL + 'slide-covers/' + number + '.svg'} width={960} height={540}
      alt={tr('{0}-mavzu taqdimotining birinchi slaydi', number)} loading="lazy" decoding="async" />
  </div>;
}
