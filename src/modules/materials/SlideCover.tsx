import { useEffect, useState } from 'react';
import { tr, useI18n } from '@/i18n';
import { translateCover } from '@/i18n/cover';

/** Muqova rasmi manzili: ruscha va inglizchada undagi yozuvlar ham tarjima qilinadi. */
export function useSlideCover(number?: number) {
  const { locale } = useI18n();
  const original = number ? import.meta.env.BASE_URL + 'slide-covers/' + number + '.svg' : undefined;
  const [translated, setTranslated] = useState<{ key: string; url: string }>();
  const key = locale + number;
  useEffect(() => {
    if (!original || locale === 'uz') return;
    let active = true;
    let url: string | undefined;
    void translateCover(original).then(svg => {
      if (!active) return;
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      setTranslated({ key, url });
    }).catch(() => { /* Tarjima kelmasa, asl muqova ko‘rinib turadi. */ });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [original, locale, key]);
  return translated?.key === key ? translated.url : original;
}

export function SlideCover({ number, floating = false }: { number: number; floating?: boolean }) {
  useI18n();
  const cover = useSlideCover(number);
  return <div className={floating ? 'slide-cover topic-slide-preview' : 'slide-cover'}>
    <img src={cover} width={960} height={540}
      alt={tr('{0}-mavzu taqdimotining birinchi slaydi', number)} loading="lazy" decoding="async" />
  </div>;
}
