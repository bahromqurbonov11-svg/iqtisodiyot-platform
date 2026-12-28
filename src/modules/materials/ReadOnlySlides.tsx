import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Presentation } from 'lucide-react';
import { openTopicContent } from './topicContent';
import { topicStyle } from '@/modules/catalog/topicStyle';
import { tr, useI18n } from '@/i18n';
import { useTexts } from '@/i18n/remote';

/**
 * Taqdimotni ko‘rish: slaydlar mehmonlar va tashqi foydalanuvchilar uchun ham ochiq.
 * Slayd mazmuni matn ko‘rinishida ko‘rsatiladi; rasm va chizmalar asl faylda bo‘ladi.
 * Boshqarish: tugmalar, klaviatura strelkalari yoki telefonda barmoq bilan surish.
 */
export function ReadOnlySlides({ number, follow }: { number: number; follow?: number }) {
  useI18n();
  const [slides, setSlides] = useState<string[][]>();
  const [failed, setFailed] = useState(false);
  useTexts((slides ?? []).flat());
  const [index, setIndex] = useState(0);
  // Jonli darsda o‘qituvchi turgan slayd.
  const last = (slides?.length ?? 0) - 1;
  useEffect(() => { if (follow !== undefined && last >= 0) setIndex(Math.min(follow, last)); }, [follow, last]);
  const [full, setFull] = useState(false);
  const touch = useRef<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLElement>(null);
  const style = topicStyle(number);

  useEffect(() => {
    let active = true;
    void openTopicContent(number).then(async read => {
      const pages = JSON.parse(await (await read('slides.json')).text()) as string[][];
      if (active) setSlides(pages);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [number]);

  useEffect(() => {
    strip.current?.querySelector('.slide-thumb.is-on')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [index]);
  useEffect(() => {
    if (!full) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const last = (slides?.length ?? 1) - 1;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false);
      if (e.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
      if (e.key === 'ArrowRight') setIndex(i => Math.min(last, i + 1));
    };
    const onFullscreen = () => { if (!document.fullscreenElement) setFull(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFullscreen);
    // Brauzer ruxsat bermasa, taqdimot baribir butun oynani egallaydi.
    void deck.current?.requestFullscreen?.().catch(() => {});
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFullscreen);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [full, slides]);

  if (!slides?.length) return <div className="slides-empty" role="status"><Presentation size={22} aria-hidden />
    <strong>{failed ? tr('Taqdimotni ochib bo‘lmadi.') : slides ? tr('Bu mavzu uchun slayd hali yo‘q') : tr('Taqdimot yuklanmoqda…')}</strong>
  </div>;

  const move = (d: number) => setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + d)));
  const lines = slides[index].map(line => tr(line));
  const [title, ...rest] = lines;

  const content = (
    <section ref={deck} className={'slidedeck' + (full ? ' is-full' : '')} style={{ ['--gc' as string]: style.color }} aria-label={tr('{0}-mavzu taqdimoti', number)}
      tabIndex={0}
      onKeyDown={(e) => { if (full) return; if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } }}>
      <header className="slidedeck__bar">
        <strong><Presentation size={16} aria-hidden />{' '}{tr('{0}-mavzu taqdimoti', number)}</strong>
        <span className="slidedeck__count" aria-live="polite">{index + 1} / {slides.length}</span>
        <button type="button" className="icon-btn" onClick={() => setFull((v) => !v)} aria-label={full ? tr('Oddiy ko‘rinish') : tr('To‘liq ekran')}>
          {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </header>
      <div className="slidedeck__stage"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) > 40) move(dx < 0 ? 1 : -1);
        }}>
        <button type="button" className="slidedeck__nav slidedeck__nav--prev" onClick={() => move(-1)} disabled={index === 0} aria-label={tr('Oldingi slayd')}><ChevronLeft size={26} /></button>
        <article className={index === 0 && !full ? 'slide topic-slide-preview' : 'slide'} key={index}>
          <span className="slide__num">{index + 1}</span>
          {lines.length ? <>
            <h3 className="slide__title">{title}</h3>
            {rest.length > 0 && <ul className="slide__body">{rest.map((line, i) => <li key={i} style={{ ['--i' as string]: i }}>{line}</li>)}</ul>}
          </> : <p className="slide__note">{tr('Bu slayd faqat tasvir yoki chizmadan iborat.')}</p>}
        </article>
        <button type="button" className="slidedeck__nav slidedeck__nav--next" onClick={() => move(1)} disabled={index >= slides.length - 1} aria-label={tr('Keyingi slayd')}><ChevronRight size={26} /></button>
      </div>
      <div className="slidedeck__progress" aria-hidden><i style={{ width: ((index + 1) / slides.length) * 100 + '%' }} /></div>
      <div className="slidedeck__strip" ref={strip}>
        {slides.map((s, i) => (
          <button key={i} type="button" className={'slide-thumb' + (i === index ? ' is-on' : '')} onClick={() => setIndex(i)} aria-label={tr('{0}-slayd', (i + 1))}>
            <b>{i + 1}</b><span>{s[0] ? tr(s[0]) : tr('Tasvir')}</span>
          </button>
        ))}
      </div>
    </section>
  );
  // Sahifadagi animatsiyali bloklar “fixed” oynani o‘z ichida qamab qo‘yadi, shuning uchun u body’ga chiqariladi.
  return full ? createPortal(content, document.body) : content;
}
