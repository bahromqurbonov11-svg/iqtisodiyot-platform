import { ReadOnlySlides } from '@/modules/materials/ReadOnlySlides';
import { FirstSlidePreview } from '@/modules/materials/FirstSlidePreview';
import { SlideCover } from '@/modules/materials/SlideCover';
import { powerpointEmbedUrl } from '@/services/powerpointEmbed';
import { useTopicAccess } from '@/services/TopicAccess';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Download, ClipboardCheck, Gamepad2, Clock,
} from 'lucide-react';
import { PageHeader, Card, Badge, Button, StageBadge } from '@/components/ui';
import { translatePresentation } from '@/i18n/pptx';
import { fileTitle } from '@/i18n/remote';
import { downloadResource } from '@/services/downloadResource';
import { catalogService } from '@/services/catalog.service';
import { references } from '@/data/subject';
import { topicConcepts } from '@/data/topicConcepts';
import { ConceptCards } from './ConceptCards';
import { TopicDiagram } from './TopicDiagram';
import { topicVisuals } from './TopicsPage';
import { topicStyle } from './topicStyle';
import { paths } from '@/navigation/paths';
import { NotFoundPage } from '@/modules/public/NotFoundPage';
import { SlidesList } from '@/modules/materials/SlidesList';
import { materialsService } from '@/services/materials.service';
import { repairSlideText } from './slideText';
import { downloadBytes } from '@/services/download';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/services/auth/AuthContext';

/**
 * MAVZU SAHIFASI SHABLONI — barcha 25 mavzu uchun bitta komponent.
 * Mazmun bloklari 2-bosqichda (materiallar, tushunchalar) to‘ldiriladi.
 */
export function TopicDetailPage() {
  useI18n();
  const access = useTopicAccess();
  const progress = useOwnProgress();
  const [sectionParams] = useSearchParams();
  const conceptsSection = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sectionParams.get('tab') === 'tushunchalar') {
      const frame = requestAnimationFrame(() => conceptsSection.current?.scrollIntoView());
      return () => cancelAnimationFrame(frame);
    }
  }, [sectionParams]);
  const { topicId = '' } = useParams();
  const topic = catalogService.getTopic(topicId);
  if (!topic) return <NotFoundPage />;
  const materialsOpen = access.allows(topic.globalOrder);

  const part = catalogService.getSubject().data.parts.find((p) => p.id === topic.partId)!;
  const siblings = catalogService.getTopics(topic.partId).data;
  const { prev, next } = catalogService.getAdjacent(topic.id);

  return (
    <div className="container page">
      <PageHeader
        crumbs={[
          { label: tr('Mavzular'), to: paths.topics },
          { label: part.title, to: `${paths.topics}?qism=${part.id}` },
          { label: tr('{0}-mavzu', topic.order) },
        ]}
        eyebrow={tr('{0} · {1}-mavzu · umumiy tartib {2}/25', part.title, topic.order, topic.globalOrder)}
        title={topic.title}
        badges={
          <>
            <Badge tone="neutral" icon={<Clock size={12} />}>{tr('Ma’ruza {0} soat', topic.lectureHours)}</Badge>
            <Badge tone="neutral" icon={<Clock size={12} />}>{tr('Amaliy {0} soat', topic.practiceHours)}</Badge>
          </>
        }
      />

      <div className="topic-layout">
        <div className="stack">
          <div style={{ ['--gc' as string]: topicStyle(topic.globalOrder).color }}>
            <Card title={tr('{0}-mavzu · tasvir', topic.globalOrder)} subtitle={tr('Qadamni bossangiz, tushuntirish almashadi')}>
              <TopicDiagram topicNumber={topic.globalOrder} visual={topicVisuals[topic.globalOrder - 1]} />
            </Card>
          </div>

          <Card title={tr('Mavzu rejasi')} subtitle={tr('Sillabusdagi asosiy masalalar')}>
            <ol className="plan">
              {topic.subtopics.map((s, i) => (
                <li key={s}><span>{i + 1}</span>{s}</li>
              ))}
            </ol>
          </Card>

          {materialsOpen ? <UploadedMaterials topicId={topic.id} topicTitle={topic.title} /> :
            <div id="topic-locked-slides" className="topic-slide-anchor">
              <Card title={tr('Taqdimotlar')} subtitle={tr('Bu mavzuning taqdimotlarini ko‘rish va yuklab olish cheklangan.')}>
                <SlideCover number={topic.globalOrder} floating />
                <p className="small muted">{tr('Keyingi mavzuni ochish uchun oldingi mavzularning har birida 80 foizdan yuqori natija oling.')}</p>
                <div className="presentation-actions">
                  <Button variant="secondary" disabled>{tr('Slaydlarni ko‘rish')}</Button>
                  <Button variant="secondary" disabled>{tr('Yuklab olish')}</Button>
                </div>
              </Card>
            </div>}
          <Card title={tr('Ma’ruza matni')}>
            {materialsOpen
              ? <Button variant="secondary" to={paths.materials + '?tur=maruzalar&mavzu=' + topic.globalOrder}>{tr('Ma’ruzani o‘qish')}</Button>
              : <><p className="small muted">{tr('Bu mavzuning ma’ruza matniga kirish cheklangan.')}</p><Button variant="secondary" disabled>{tr('Ma’ruzani o‘qish')}</Button></>}
          </Card>

          <div ref={conceptsSection} className="topic-slide-anchor"><Card title={tr('Asosiy tushunchalar')}>
            <ConceptCards concepts={topicConcepts[topic.globalOrder - 1]} />
          </Card></div>

          <div className="grid grid--2">
            <Card title={tr('Diagnostik test')} actions={<StageBadge stage={4} />}>
              <p className="small muted">{tr('Har bir savol mavzu tushunchasiga va ehtimoliy xato turiga bog‘lanadi.')}</p>
              <Button to={materialsOpen ? paths.test(`test-${topic.id}`) : undefined} disabled={!materialsOpen} variant="secondary" icon={<ClipboardCheck size={16} />} className="mt-3">
                {tr('Test sahifasi')}
              </Button>
            </Card>
            <Card title={tr('O‘yinlar')} actions={<Badge tone="info">{tr('2 ta o‘yin')}</Badge>}>
              <div className="game-mini-list">
                <Link to={paths.game('moslashtirish') + '?mavzu=' + topic.id} className="game-mini">
                  <Gamepad2 size={16} />{' '}{tr('Tushunchalarni moslashtirish · 10 ta')}
                </Link>
                <Link to={paths.game('vaziyatli-qaror') + '?mavzu=' + topic.id} className="game-mini">
                  <Gamepad2 size={16} />{' '}{tr('Vaziyatni tahlil qiling · 10 ta')}
                </Link>
              </div>
            </Card>
          </div>

          <Card title={tr('Adabiyotlar')} subtitle={tr('Sillabusda shu mavzu uchun ko‘rsatilgan manbalar')}>
            <ol className="refs">
              {topic.references.map((n) => (
                <li key={n}><span className="refs__n">[{n}]</span> {references[n]}</li>
              ))}
            </ol>
          </Card>

          <div className="pager">
            {prev ? (
              <Link to={paths.topic(prev.id)} className="pager__link">
                <ArrowLeft size={16} />
                <span><small>{tr('Oldingi mavzu')}</small>{prev.title}</span>
              </Link>
            ) : <span />}
            {next && (
              <Link to={paths.topic(next.id)} className="pager__link pager__link--next">
                <span><small>{tr('Keyingi mavzu')}</small>{next.title}</span>
                <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </div>

        <aside className="topic-aside">
          <Card padded={false}>
            <div className="topic-aside__head">{part.title}</div>
            <ol className="topic-aside__list">
              {siblings.map((s) => (
                <li key={s.id}>
                  <Link to={paths.topic(s.id)} className={s.id === topic.id ? 'is-active' : ''} aria-current={s.id === topic.id ? 'page' : undefined}>
                    <span className="num">{s.order}</span>
                    {s.title}
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
          <Card title={tr('Mavzu natijasi')}>
            {(() => {
              const result = progress.topics.get(topic.globalOrder);
              if (!result) return <p>{progress.loading ? tr('Natija yuklanmoqda…') : progress.error ? tr('Natijani yuklab bo‘lmadi.') : tr('Bu mavzu bo‘yicha hali natija yo‘q.')}</p>;
              const status = mastery(result.correct, result.total);
              return <div className="stack stack--sm">
                <Badge tone={status.tone}>{status.label} · {status.percent}%</Badge>
                <progress value={result.correct} max={result.total} aria-label={tr('Mavzu o‘zlashtirish darajasi')} />
                <small>{tr('{0} / {1} ta to‘g‘ri', result.correct, result.total)}</small>
              </div>;
            })()}
            <Button className="mt-3" variant="secondary" disabled={!materialsOpen}
              to={materialsOpen ? paths.test('test-' + topic.id) : undefined}>{tr('Mavzu testini ishlash')}</Button>
          </Card>
        </aside>
      </div>
    </div>
  );
}

const materialLabels: Record<string, string> = localized({
  slides: 'Taqdimot',
  lecture: 'Ma’ruza',
  glossary: 'Glossariy',
  case: 'Keys / amaliy topshiriq',
});

type UploadedMaterial = {
  powerpoint_embed_url?: string | null;
  id: string;
  title: string;
  description: string | null;
  material_kind: string | null;
  file_name: string;
  file_path: string;
};

function UploadedMaterials({ topicId, topicTitle }: { topicId: string; topicTitle: string }) {
  useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const section = useRef<HTMLDivElement>(null);
  const openSlides = params.get('tab') === 'taqdimot';
  useEffect(() => {
    if (openSlides) {
      const frame = requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'start' }));
      return () => cancelAnimationFrame(frame);
    }
  }, [openSlides, topicId]);

  if (user?.external) return <div className="topic-slide-anchor" ref={section}><ReadOnlySlides key={topicId} number={catalogService.getTopic(topicId)?.globalOrder ?? 0} /></div>;

  return <div className="topic-slide-anchor" ref={section}>
    <MaterialFiles key={topicId + ':' + (user?.id ?? 'guest')} topicId={topicId} topicTitle={topicTitle} guest={!user} />
  </div>;
}

function MaterialFiles({ topicId, topicTitle, guest = false }: { topicId: string; topicTitle: string; guest?: boolean }) {
  useI18n();
  const [files, setFiles] = useState<UploadedMaterial[] | null>(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);
  const [presentation, setPresentation] = useState<UploadedMaterial | null>(null);
  const [liteOpen, setLiteOpen] = useState(false);
  /** Telefonlarda xotira cheklangan bo‘lsa, matnli ko‘rinishni ham taklif qilamiz. */
  const lite = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { data, error: loadError } = await supabase
          .from('learning_resources')
          .select('id,title,description,material_kind,file_name,file_path,powerpoint_embed_url')
          .in('topic_name', [topicId, sourceText(topicTitle)])
          .order('created_at', { ascending: false });
        if (loadError) throw loadError;
        if (active) setFiles(data ?? []);
      } catch {
        if (active) setError(tr('Materiallar ro‘yxatini yuklab bo‘lmadi.'));
      }
    }

    void load();
    return () => { active = false; };
    // Sarlavha tilga qarab o‘zgaradi, mavzu esa yo‘q.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId]);

  async function download(file: UploadedMaterial) {
    setError('');
    setDownloading(file.id);

    try {
      await downloadResource(file);
    } catch {
      setError(tr('Faylni yuklab bo‘lmadi. Qayta urinib ko‘ring.'));
    } finally {
      setDownloading(null);
    }
  }

  const slides = files?.filter((file) => file.material_kind === 'slides' || (!file.material_kind && /\.(pptx|ppt|ppsx)$/i.test(file.file_name))) ?? [];
  const other = files?.filter((file) => !slides.includes(file)) ?? [];
  const repositoryCount = materialsService.list(topicId).data.length;

  function renderFiles(items: UploadedMaterial[]) {
    return (
        <ul className="stack">
          {items.map((file) => {
            const preview = slides.includes(file) && /\.pptx$/i.test(file.file_name);
            return (
            <li key={file.id} className={preview ? 'slot slot--with-preview' : 'slot'}>
              {preview && <FirstSlidePreview filePath={file.file_path} floating />}
              <div>
                <strong>{fileTitle(file.title)}</strong>
                <small className="muted">{(file.material_kind && materialLabels[file.material_kind]) || tr('O‘quv materiali')}</small>
                {file.description && <p className="small">{file.description}</p>}
              </div>
              <div className="presentation-actions">
                {/\.pptx$/i.test(file.file_name) && (
                  <Button variant="secondary" onClick={() => setPresentation(file)}>{tr('Slaydlarni ko‘rish')}</Button>
                )}
                <Button variant="secondary" disabled={downloading !== null} icon={<Download size={16} />} onClick={() => void download(file)}>
                  {downloading === file.id ? tr('Yuklanmoqda…') : tr('Yuklab olish')}
                </Button>
              </div>
            </li>
            );
          })}
        </ul>
    );
  }

  const number = catalogService.getTopic(topicId)?.globalOrder ?? 0;
  if (guest && (error || !files || (slides.length === 0 && repositoryCount === 0))) return <ReadOnlySlides number={number} />;

  return (
    <>
      <Card title={tr('Taqdimotlar')} subtitle={tr('Ma’ruza slaydlari — ko‘rish va yuklab olish')}
        actions={slides.length + repositoryCount > 0 ? <Badge tone="success">{tr('{0} ta fayl', slides.length + repositoryCount)}</Badge> : undefined}>
        {error && <p role="alert">{error}</p>}
        {!files && !error && <p role="status">{tr('Materiallar yuklanmoqda…')}</p>}
        {slides.length > 0 && renderFiles(slides)}
        {(repositoryCount > 0 || (files && slides.length === 0)) && <SlidesList topicId={topicId} />}
      </Card>
      {other.length > 0 && <Card title={tr('Boshqa o‘quv materiallari')}>{renderFiles(other)}</Card>}
      {lite && slides.length > 0 && !liteOpen &&
        <Button variant="secondary" onClick={() => setLiteOpen(true)}>{tr('Slaydlarni matn shaklida ko‘rish')}</Button>}
      {liteOpen && <ReadOnlySlides number={number} />}
      {presentation && <PresentationViewer file={presentation} onClose={() => setPresentation(null)} />}
    </>
  );
}

type Presentation = Awaited<ReturnType<typeof import('@pagus-kit/core').parse>>;
type SlideRenderer = typeof import('@pagus-kit/renderer').renderSlide;

type PresentationFile = Pick<UploadedMaterial, 'title' | 'file_path' | 'powerpoint_embed_url'>;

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

function LocalPresentationViewer({ file, onClose }: { file: PresentationFile; onClose: () => void }) {
  const { locale } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [deck, setDeck] = useState<{ presentation: Presentation; renderSlide: SlideRenderer; links: Awaited<ReturnType<typeof readSlideLinks>> | null } | null>(null);
  const [slide, setSlide] = useState(0);
  const [step, setStep] = useState(0);
  const [image, setImage] = useState<string>();
  const [expanded, setExpanded] = useState(false);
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
    let active = true;

    async function open() {
      try {
        const [original, { parse }, { renderSlide }] = await Promise.all([
          downloadBytes('learning-resources', file.file_path),
          import('@pagus-kit/core'),
          import('@pagus-kit/renderer'),
        ]);
        const bytes = await translatePresentation(original.buffer as ArrayBuffer);
        const [presentation, links] = await Promise.all([parse(bytes), readSlideLinks(bytes).catch(() => null)]);
        if (presentation.slides.length === 0) throw new Error('Presentation is empty');
        if (active) setDeck({ presentation, renderSlide, links });
      } catch {
        if (active) setError(tr('Taqdimotni ochib bo‘lmadi. Faylni yuklab olib ko‘ring.'));
      }
    }

    void open();
    return () => { active = false; };
  }, [file.file_path, locale]);

  useEffect(() => {
    if (!deck) return;
    try {
      const current = deck.presentation.slides[slide];
      const { svg } = deck.renderSlide(current, deck.presentation.slideSize);
      const animatedSvg = renderAnimationStep(repairSlideArtwork(repairSlideText(svg)), current.animations, step);
      const url = URL.createObjectURL(new Blob([animatedSvg], { type: 'image/svg+xml' }));
      setImage(url);
      return () => URL.revokeObjectURL(url);
    } catch {
      setImage(undefined);
      setError(tr('Bu slaydni ko‘rsatib bo‘lmadi.'));
    }
  }, [deck, slide, step]);

  const count = deck?.presentation.slides.length ?? 0;
  const stepCount = deck?.presentation.slides[slide]?.animations?.steps.length ?? 0;

  function goTo(next: number, nextStep = 0) {
    setError('');
    setSlide(next);
    setStep(nextStep);
  }

  function move(offset: number) {
    if (offset > 0 && step < stepCount) {
      setStep(step + 1);
      return;
    }
    if (offset < 0 && step > 0) {
      setStep(step - 1);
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
    try { await frame.current?.requestFullscreen?.(); } catch { /* Use the enlarged dialog on browsers without fullscreen. */ }
    setExpanded(true);
  }

  return (
    <dialog
      ref={dialog}
      className="presentation-viewer"
      style={expanded ? { width: '100vw', height: '100dvh', maxWidth: 'none', maxHeight: 'none', margin: 0, borderRadius: 0 } : undefined}
      aria-label={fileTitle(file.title)}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' ||
          (event.key === ' ' && !(event.target instanceof Element && event.target.closest('button, [role="button"]')))) {
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      <div ref={frame} className="presentation-viewer__frame">
        <div className="presentation-viewer__header">
          <strong>{fileTitle(file.title)}</strong>
          <Button variant="ghost" onClick={() => dialog.current?.close()}>{tr('Yopish')}</Button>
        </div>
        <div className="presentation-viewer__stage" style={{ position: 'relative' }}>
          {image && <img key={image} src={image} alt={tr('Slayd {0}', (slide + 1))} style={expanded ? { height: '78dvh' } : undefined} onClick={() => move(1)} onLoad={(event) => {
              if (step > 0) return;
              if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
              const transition = deck?.presentation.slides[slide]?.transition;
              if (transition?.type === 'cut') return;
              event.currentTarget.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: transition?.duration ?? 180 });
            }} onError={() => setError(tr('Bu slaydni ko‘rsatib bo‘lmadi.'))} />}
          {image && deck?.links && deck.links.width > 0 && deck.links.height > 0 && (
            <svg viewBox={'0 0 ' + deck.links.width + ' ' + deck.links.height}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
              {deck.links.slides[slide]?.map((link, index) => (
                <rect key={index} x={link.left} y={link.top} width={link.width} height={link.height}
                  fill="transparent" style={{ pointerEvents: 'all', cursor: 'pointer' }} role="button" tabIndex={0}
                  aria-label={tr('{0} — {1}-slayd', link.label, (link.slide + 1))}
                  onClick={() => goTo(link.slide)}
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
        {error && <p role="alert">{error}</p>}
        <div className="presentation-actions">
          <Button variant="secondary" disabled={slide === 0 && step === 0} onClick={() => move(-1)}>{tr('Oldingi')}</Button>
          <span aria-live="polite">{count > 0 ? (slide + 1) + ' / ' + count : '—'}
            {stepCount > 0 && <small>{' '}{tr('· Animatsiya {0}/{1}', step, stepCount)}</small>}
          </span>
          <Button variant="secondary" disabled={slide + 1 >= count && step >= stepCount} onClick={() => move(1)}>{tr('Keyingi')}</Button>
          <Button variant="secondary" onClick={() => void toggleFullscreen()}>{expanded ? tr('Oddiy oyna') : tr('To‘liq ekran')}</Button>
        </div>
      </div>
    </dialog>
  );
}

function repairSlideArtwork(svg: string) {
  const spaced = svg.replace(/((?:NOTO‘G‘RI|TO‘G‘RI))(<\/span><span[^>]*>)(?=\p{L})/gu, '$1$2&#160;');
  if (!spaced.includes('Ishlab chiqarish imkoniyatlari chegarasi') || !spaced.includes('Shartli grafik') ||
      !spaced.includes('Tegirmon, ming')) return spaced;

  // The embedded PowerPoint scatter chart is omitted by the SVG renderer.
  const plot = `<svg x="4%" y="14%" width="48%" height="70%" viewBox="0 0 346 284">
    <g fill="none" stroke="#cbd5df" stroke-width="1">
      <path d="M49 32H318M49 75H318M49 118H318M49 161H318M49 204H318"/>
      <path d="M49 28V247H320" stroke="#627483"/>
    </g>
    <g fill="#344c5b" font-family="sans-serif" font-size="12">
      <text x="49" y="18">${tr('Tegirmon, ming')}</text>
      <text x="28" y="36">10</text><text x="34" y="79">8</text><text x="34" y="122">6</text>
      <text x="34" y="165">4</text><text x="34" y="208">2</text><text x="34" y="251">0</text>
      <text x="46" y="264">0</text><text x="108" y="264">1</text><text x="170" y="264">2</text>
      <text x="232" y="264">3</text><text x="294" y="264">4</text><text x="255" y="281">${tr('Non, mln')}</text>
    </g>
    <polyline points="49,32 111,53.5 173,96.5 235,161 297,247" fill="none" stroke="#D9662B" stroke-width="3"/>
    <g fill="#D9662B"><circle cx="49" cy="32" r="4"/><circle cx="111" cy="53.5" r="4"/>
      <circle cx="173" cy="96.5" r="4"/><circle cx="235" cy="161" r="4"/><circle cx="297" cy="247" r="4"/></g>
    <circle cx="173" cy="161" r="5" fill="#2B6C8F"/><circle cx="235" cy="96.5" r="5" fill="#B03A2E"/>
    <g font-family="sans-serif" font-size="12" font-weight="700">
      <text x="181" y="157" fill="#2B6C8F">M (2; 4)</text><text x="243" y="92" fill="#B03A2E">N (3; 7)</text>
    </g>
  </svg>`;
  return spaced.replace(/<\/svg>\s*$/, plot + '</svg>');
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

type SlideLink = { left: number; top: number; width: number; height: number; slide: number; label: string };

async function readSlideLinks(bytes: ArrayBuffer) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(bytes);
  const parser = new DOMParser();
  const readXml = async (path: string) => {
    const entry = zip.file(path);
    return entry ? parser.parseFromString(await entry.async('string'), 'application/xml') : null;
  };
  const elements = (parent: Document | Element | null, name: string) =>
    parent ? Array.from(parent.getElementsByTagNameNS('*', name)) : [];
  const relationships = async (path: string) => {
    const file = new URL(path, 'https://pptx.invalid/');
    const parts = file.pathname.slice(1).split('/');
    const name = parts.pop();
    const xml = await readXml([...parts, '_rels', name + '.rels'].join('/'));
    return new Map(elements(xml, 'Relationship')
      .filter((item) => item.getAttribute('Type')?.endsWith('/slide') && item.getAttribute('TargetMode') !== 'External')
      .map((item) => {
        const target = new URL(item.getAttribute('Target') || '', file);
        return [item.getAttribute('Id'), target.origin === file.origin ? target.pathname.slice(1) : ''];
      }));
  };
  const relationId = (node: Element) => Array.from(node.attributes)
    .find((attribute) => attribute.localName === 'id' && attribute.namespaceURI?.endsWith('/relationships'))?.value ?? null;
  const presentation = await readXml('ppt/presentation.xml');
  const references = await relationships('ppt/presentation.xml');
  const size = elements(presentation, 'sldSz')[0];
  const width = Number(size?.getAttribute('cx'));
  const height = Number(size?.getAttribute('cy'));
  const ids = elements(presentation, 'sldIdLst')[0];
  const paths = elements(ids ?? null, 'sldId').map((id) => references.get(relationId(id)) ?? '');
  const indexes = new Map(paths.map((path, index) => [path, index]));
  const slides = await Promise.all(paths.map(async (path) => {
    const xml = await readXml(path);
    const links = elements(xml, 'hlinkClick');
    if (!links.length) return [];
    const targets = await relationships(path);
    return links.flatMap((link): SlideLink[] => {
      if (link.getAttribute('action') !== 'ppaction://hlinksldjump') return [];
      const slide = indexes.get(targets.get(relationId(link)) || '');
      if (slide === undefined) return [];
      let shape = link.parentElement;
      while (shape && !['sp', 'pic', 'graphicFrame'].includes(shape.localName)) shape = shape.parentElement;
      const transform = elements(shape, 'xfrm')[0];
      const origin = elements(transform ?? null, 'off')[0];
      const extent = elements(transform ?? null, 'ext')[0];
      const left = Number(origin?.getAttribute('x'));
      const top = Number(origin?.getAttribute('y'));
      const boxWidth = Number(extent?.getAttribute('cx'));
      const boxHeight = Number(extent?.getAttribute('cy'));
      if (![left, top, boxWidth, boxHeight].every(Number.isFinite) || boxWidth <= 0 || boxHeight <= 0) return [];
      const label = elements(link.parentElement?.parentElement ?? null, 't')[0]?.textContent?.trim()
        || link.getAttribute('tooltip') || tr('O‘tish');
      return [{ left, top, width: boxWidth, height: boxHeight, slide, label }];
    });
  }));
  return { width, height, slides };
}
import { useOwnProgress, mastery } from '@/modules/student/useOwnProgress';
import { localized, sourceText, tr, useI18n } from '@/i18n';
