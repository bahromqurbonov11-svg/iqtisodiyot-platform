import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { powerpointEmbedUrl } from '@/services/powerpointEmbed';
import { fileTitle } from '@/i18n/remote';
import { tr, useI18n } from '@/i18n';
import { downloadPresentation, type Deck, type Presentation } from './presentation';

type PresentationFile = { title: string; file_path: string; powerpoint_embed_url?: string | null };

export function PresentationViewer({ file, onClose }: { file: PresentationFile; onClose: () => void }) {
  const { locale } = useI18n();
  // PowerPoint havolasi asl o‘zbekcha faylni ochadi, tarjima esa sayt ko‘ruvchisida.
  const embed = locale === 'uz' ? powerpointEmbedUrl(file.powerpoint_embed_url) : null;
  const [useLocal, setUseLocal] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (embed && !useLocal) dialog.current?.showModal();
  }, [embed, useLocal]);

  if (!embed || useLocal) return <LocalPresentationViewer file={file} onClose={onClose} />;

  return (
    <dialog className="presentation-viewer" ref={dialog} aria-label={fileTitle(file.title)} onClose={onClose}>
      <div className="presentation-viewer__header">
        <strong>{fileTitle(file.title)}</strong>
        <Button variant="ghost" onClick={() => dialog.current?.close()}>{tr('Yopish')}</Button>
      </div>
      <iframe className="presentation-viewer__office" src={embed} title={fileTitle(file.title) + ' — PowerPoint'}
        allowFullScreen referrerPolicy="no-referrer" />
      <Button variant="secondary" onClick={() => setUseLocal(true)}>{tr('Sayt ko‘ruvchisida ochish')}</Button>
    </dialog>
  );
}

/** Sichqoncha shuncha vaqt qimirlamasa, to‘liq ekrandagi boshqaruv tugmalari yashirinadi. */
const CONTROLS_IDLE = 2500;

type SlidePlace = { slide: number; step: number };

/**
 * `onClose` berilmasa, taqdimot alohida oynada emas, sahifaning o‘zida turadi (jonli dars).
 * `follow` — o‘qituvchi turgan slayd: u o‘zgarsa, taqdimot ham o‘sha joyga o‘tadi.
 */
export function LocalPresentationViewer({ file, onClose, start, follow, onMove }: {
  file: PresentationFile; onClose?: () => void; start?: SlidePlace; follow?: SlidePlace; onMove?: (place: SlidePlace) => void;
}) {
  const inline = !onClose;
  const { locale } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [slide, setSlide] = useState(start?.slide ?? 0);
  const [step, setStep] = useState(start?.step ?? 0);
  const [image, setImage] = useState<{ url: string; background?: string }>();
  const [expanded, setExpanded] = useState(false);
  const [controls, setControls] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    const syncFullscreen = () => { if (!document.fullscreenElement) setExpanded(false); };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    if (!controls) return;
    const timer = window.setTimeout(() => setControls(0), CONTROLS_IDLE);
    return () => window.clearTimeout(timer);
  }, [controls]);

  useEffect(() => {
    let active = true;
    downloadPresentation(file.file_path)
      .then(opened => { if (active) setDeck(opened); })
      .catch(() => { if (active) setError(tr('Taqdimotni ochib bo‘lmadi. Faylni yuklab olib ko‘ring.')); });
    return () => { active = false; };
  }, [file.file_path, locale]);

  useEffect(() => {
    if (!deck) return;
    try {
      const svg = deck.render(slide);
      const animatedSvg = renderAnimationStep(svg, deck.presentation.slides[slide].animations, step);
      const url = URL.createObjectURL(new Blob([animatedSvg], { type: 'image/svg+xml' }));
      // Ekran nisbati 16:9 bo‘lmasa, slayd atrofi uning o‘z foni rangida to‘ladi.
      setImage({ url, background: svg.match(/<rect width="[\d.]+" height="[\d.]+" fill="(#[\da-f]{6})"/i)?.[1] });
      return () => URL.revokeObjectURL(url);
    } catch {
      setImage(undefined);
      setError(tr('Bu slaydni ko‘rsatib bo‘lmadi.'));
    }
  }, [deck, slide, step]);

  const count = deck?.presentation.slides.length ?? 0;
  const stepCount = deck?.presentation.slides[slide]?.animations?.steps.length ?? 0;
  const atStart = slide === 0 && step === 0;
  const atEnd = slide + 1 >= count && step >= stepCount;

  function goTo(next: number, nextStep = 0) {
    setError('');
    setSlide(next);
    setStep(nextStep);
    onMove?.({ slide: next, step: nextStep });
  }

  useEffect(() => {
    if (!count || follow === undefined) return;
    setError('');
    setSlide(Math.min(follow.slide, count - 1));
    setStep(follow.step);
    // Obyekt har so‘rovda yangilanadi, shuning uchun faqat qiymatlari kuzatiladi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, follow?.slide, follow?.step]);

  function move(offset: number) {
    if (offset > 0 && step < stepCount) {
      goTo(slide, step + 1);
      return;
    }
    if (offset < 0 && step > 0) {
      goTo(slide, step - 1);
      return;
    }
    const next = slide + offset;
    if (next < 0 || next >= count) return;
    goTo(next, offset < 0 ? deck?.presentation.slides[next].animations?.steps.length ?? 0 : 0);
  }

  async function toggleFullscreen() {
    if (expanded) {
      if (document.fullscreenElement === frame.current) await document.exitFullscreen();
      setExpanded(false);
      return;
    }
    setExpanded(true);
    setControls(Date.now());
    try {
      await frame.current?.requestFullscreen?.({ navigationUI: 'hide' });
      // Telefonda slayd ekranni to‘ldirishi uchun yotiq holatga o‘tadi (brauzer ruxsat bersa).
      const orientation = screen.orientation as ScreenOrientation & { lock?: (type: string) => Promise<void> };
      if (window.matchMedia('(pointer: coarse)').matches) await orientation.lock?.('landscape');
    } catch { /* To‘liq ekran rejimi yo‘q brauzerda slayd butun oynani egallaydi. */ }
  }

  // Tugma yashiringanda fokus yo‘qoladi, shuning uchun klavishlar butun oynadan tinglanadi.
  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  onKey.current = event => {
    if (inline && event.target instanceof Element && event.target.closest('input, select, textarea, a, summary')) return;
    const onControl = event.target instanceof Element && event.target.closest('button, [role="button"]');
    if ((event.key === ' ' || event.key === 'Enter') && onControl) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(event.key)) move(1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) move(-1);
    else if (event.key === 'Home' && count) goTo(0);
    else if (inline && expanded && event.key === 'Escape') void toggleFullscreen();
    else if (event.key === 'End' && count) goTo(count - 1);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const showControls = () => { if (expanded) setControls(Date.now()); };

  const body = (
      <div ref={frame} className={'presentation-viewer__frame' + (expanded && !controls ? ' is-idle' : '')}
        style={expanded ? { background: image?.background } : undefined}
        onPointerMove={showControls} onPointerDown={showControls}>
        {!expanded && !inline && <div className="presentation-viewer__header">
          <strong>{fileTitle(file.title)}</strong>
          <Button variant="ghost" onClick={() => dialog.current?.close()}>{tr('Yopish')}</Button>
        </div>}
        <div className="presentation-viewer__stage" onClick={() => move(1)}
          onTouchStart={(event) => { touch.current = event.touches.length === 1 ? event.touches[0].clientX : null; }}
          onTouchEnd={(event) => {
            const distance = touch.current === null ? 0 : event.changedTouches[0].clientX - touch.current;
            touch.current = null;
            if (Math.abs(distance) > 40) move(distance < 0 ? 1 : -1);
          }}>
          {image && <img key={image.url} src={image.url} alt={tr('Slayd {0}', (slide + 1))} draggable={false} onLoad={(event) => {
              if (step > 0) return;
              if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
              const transition = deck?.presentation.slides[slide]?.transition;
              if (transition?.type === 'cut') return;
              event.currentTarget.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: transition?.duration ?? 180 });
            }} onError={() => setError(tr('Bu slaydni ko‘rsatib bo‘lmadi.'))} />}
          {image && deck?.links && deck.links.width > 0 && deck.links.height > 0 && (
            <svg className="presentation-viewer__links" viewBox={'0 0 ' + deck.links.width + ' ' + deck.links.height}>
              {deck.links.slides[slide]?.map((link, index) => (
                <rect key={index} x={link.left} y={link.top} width={link.width} height={link.height}
                  fill="transparent" role="button" tabIndex={0}
                  aria-label={tr('{0} — {1}-slayd', link.label, (link.slide + 1))}
                  onClick={(event) => {
                    event.stopPropagation();
                    goTo(link.slide);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      goTo(link.slide);
                    }
                  }} />
              ))}
            </svg>
          )}
          {!deck && !error && <p role="status">{tr('Taqdimot ochilmoqda…')}</p>}
        </div>
        {error && <p className="presentation-viewer__error" role="alert">{error}</p>}
        {expanded ? <div className="presentation-viewer__show">
          <button type="button" onClick={() => move(-1)} disabled={atStart} aria-label={tr('Oldingi slayd')}><ChevronLeft size={24} /></button>
          <span aria-live="polite">{count > 0 ? (slide + 1) + ' / ' + count : '—'}</span>
          <button type="button" onClick={() => move(1)} disabled={atEnd} aria-label={tr('Keyingi slayd')}><ChevronRight size={24} /></button>
          <button type="button" onClick={() => void toggleFullscreen()} aria-label={tr('Oddiy oyna')}><Minimize2 size={20} /></button>
        </div> : <div className="presentation-actions">
          <Button variant="secondary" disabled={atStart} onClick={() => move(-1)}>{tr('Oldingi')}</Button>
          <span aria-live="polite">{count > 0 ? (slide + 1) + ' / ' + count : '—'}
            {stepCount > 0 && <small>{' '}{tr('· Animatsiya {0}/{1}', step, stepCount)}</small>}
          </span>
          <Button variant="secondary" disabled={atEnd} onClick={() => move(1)}>{tr('Keyingi')}</Button>
          <Button variant="secondary" onClick={() => void toggleFullscreen()}>{tr('To‘liq ekran')}</Button>
        </div>}
      </div>
  );
  if (inline) return <section className={'presentation-viewer is-inline' + (expanded ? ' is-expanded' : '')} aria-label={fileTitle(file.title)}>{body}</section>;

  return (
    <dialog
      ref={dialog}
      className={'presentation-viewer' + (expanded ? ' is-expanded' : '')}
      aria-label={fileTitle(file.title)}
      onClose={onClose}
      onCancel={(event) => {
        if (!expanded) return;
        event.preventDefault();
        void toggleFullscreen();
      }}
    >
      {body}
    </dialog>
  );
}

function renderAnimationStep(svg: string, animations: Presentation['slides'][number]['animations'], step: number) {
  if (!animations?.steps.length) return svg;
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const shapes = new Map(Array.from(document.querySelectorAll('[data-pagus-id]'), node =>
    [node.getAttribute('data-pagus-id'), node]));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shown = new Set<Element>();

  animations.steps.forEach(({ effects }, index) => {
    for (const effect of effects) {
      if (effect.animClass !== 'entrance') continue;
      const shape = shapes.get(effect.targetId);
      const target = effect.paragraphIndex === undefined ? shape
        : Array.from(shape?.querySelectorAll('[data-pagus-p-idx]') ?? [])
          .find(node => node.getAttribute('data-pagus-p-idx') === String(effect.paragraphIndex));
      if (!target || shown.has(target)) continue;
      if (index >= step) {
        target.setAttribute('opacity', '0');
      } else {
        shown.add(target);
        if (index !== step - 1 || reduced || effect.preset !== 'fade') continue;
        const fade = document.createElementNS('http://www.w3.org/2000/svg', 'animate');
        fade.setAttribute('attributeName', 'opacity');
        fade.setAttribute('from', '0');
        fade.setAttribute('to', target.getAttribute('opacity') ?? '1');
        fade.setAttribute('dur', Math.max(1, effect.duration) + 'ms');
        fade.setAttribute('begin', Math.max(0, effect.delay ?? 0) + 'ms');
        fade.setAttribute('fill', 'freeze');
        target.setAttribute('opacity', '0');
        target.append(fade);
      }
    }
  });

  return new XMLSerializer().serializeToString(document);
}
