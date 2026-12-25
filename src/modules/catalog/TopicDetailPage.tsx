import { ReadOnlySlides } from '@/modules/materials/ReadOnlySlides';
import { FirstSlidePreview } from '@/modules/materials/FirstSlidePreview';
import { SlideCover } from '@/modules/materials/SlideCover';
import { useTopicAccess } from '@/services/TopicAccess';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Download, ClipboardCheck, Gamepad2, Clock,
} from 'lucide-react';
import { PageHeader, Card, Badge, Button, StageBadge } from '@/components/ui';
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
import { PresentationViewer } from './PresentationViewer';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/services/auth/AuthContext';
import { useOwnProgress, mastery } from '@/modules/student/useOwnProgress';
import { localized, sourceText, tr, useI18n } from '@/i18n';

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
          // Mehmonga PowerPoint havolasi ustuni yopiq: u so‘ralsa, butun ro‘yxat rad etiladi.
          .select('id,title,description,material_kind,file_name,file_path' + (guest ? '' : ',powerpoint_embed_url'))
          .in('topic_name', [topicId, sourceText(topicTitle)])
          .order('created_at', { ascending: false })
          .returns<UploadedMaterial[]>();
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
