import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Presentation, FileQuestion, Briefcase, BookA, Languages, ScrollText, TrendingUp } from 'lucide-react';
import { FirstSlidePreview } from "./FirstSlidePreview";
import { ResearchTile } from './ResearchTile';
import { PageHeader, Card, Badge, Button, Tabs } from '@/components/ui';
import { materialCategories, type MaterialCategory } from '@/data/materials';
import { catalogService } from '@/services/catalog.service';
import { paths } from '@/navigation/paths';
import { materialsService } from '@/services/materials.service';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/services/auth/AuthContext';
import { PresentationViewer } from '@/modules/catalog/PresentationViewer';
import { SlideCover } from './SlideCover';
import { GlossaryPage } from './GlossaryPage';
import { topicStyle } from '@/modules/catalog/topicStyle';

const catColor: Record<string, string> = {
  syllabus: 'var(--g-teal)', lectures: 'var(--g-blue)', slides: 'var(--g-violet)', cases: 'var(--g-coral)', tests: 'var(--g-amber)', glossary: 'var(--g-teal)',
};

const icons: Record<MaterialCategory['icon'], typeof BookOpen> = { BookOpen, Presentation, FileQuestion, Briefcase, BookA, Languages, ScrollText, TrendingUp };

type ListedPresentation = { id: string; topicId: string; title: string; file_name: string; file_path: string; powerpoint_embed_url?: string | null };

export function MaterialsPage() {
  useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const category = params.get('tur');
  if (category === 'adabiyotlar') return <LiteraturePage />;
  if (category === 'maruzalar') return <LecturesPage />;
  if (category === 'keyslar') return <CasesPage />;
  if (category === 'sillabus' && user?.external) return <div className="container page"><PageHeader title={tr('Sillabuslar')} /><p>{tr('Sillabuslar ushbu hisobda ko‘rsatilmaydi.')}</p></div>;
  if (category === 'sillabus') return <SyllabusPage />;
  if (category === 'glossariy') return <GlossaryPage />;
  const showPresentations = category === 'taqdimotlar';
  return <MaterialsLibrary key={user?.id ?? 'guest'} signedIn={Boolean(user) && !user?.external} external={Boolean(user?.external)}
    showPresentations={showPresentations} />;
}

function MaterialsLibrary({ signedIn, showPresentations, external }: {
  signedIn: boolean; showPresentations: boolean; external: boolean;
}) {
  useI18n();
  const subject = catalogService.getSubject().data;
  const [partId, setPartId] = useState(subject.parts[0].id);
  const access = useTopicAccess();
  const topics = catalogService.getTopics(partId).data;
  const [uploaded, setUploaded] = useState<ListedPresentation[] | null>(null);
  const [countError, setCountError] = useState(false);
  const [presentation, setPresentation] = useState<ListedPresentation | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  async function download(file: ListedPresentation) {
    setDownloadError('');
    try {
      await downloadResource(file);
    } catch {
      setDownloadError(tr('Faylni yuklab bo‘lmadi. Qayta urinib ko‘ring.'));
    }
  }

  useEffect(() => {
    if (external) return;
    let active = true;

    async function loadCounts() {
      try {
        const topics = catalogService.getTopics().data;
        const topicIds = new Map(topics.flatMap((topic) => [[topic.id, topic.id], [sourceText(topic.title), topic.id]]));
        const files: ListedPresentation[] = [];
        const pageSize = 500;
        for (let offset = 0; ; offset += pageSize) {
          const { data, error } = await supabase.from('learning_resources')
            .select('id,topic_name,material_kind,title,file_name,file_path' + (signedIn ? ',powerpoint_embed_url' : ''))
            .or('material_kind.eq.slides,material_kind.is.null')
            .order('id')
            .range(offset, offset + pageSize - 1)
            .returns<(Omit<ListedPresentation, 'topicId'> & { topic_name: string | null; material_kind: string | null })[]>();
          if (error) throw error;
          if (!active) return;
          for (const row of data) {
            const id = topicIds.get(row.topic_name ?? '');
            if (id && (row.material_kind === 'slides' || /\.(pptx|ppt|ppsx)$/i.test(row.file_name))) {
              files.push({ id: row.id, topicId: id, title: row.title, file_name: row.file_name, file_path: row.file_path, powerpoint_embed_url: row.powerpoint_embed_url });
            }
          }
          if (data.length < pageSize) break;
        }
        if (active) setUploaded(files);
      } catch {
        if (active && signedIn) setCountError(true);
      }
    }

    void loadCounts();
    return () => { active = false; };
  }, [signedIn, external, access.maximum]);

  const slideCounts = materialsService.countByTopic('slides');
  const allTopics = catalogService.getTopics().data;
  for (const { topicId } of uploaded ?? []) {
    slideCounts[topicId] = (slideCounts[topicId] ?? 0) + 1;
  }
  const slideTotal = allTopics.reduce((total, topic) => total + Math.max(slideCounts[topic.id] ?? 0, 1), 0);
  const fullCountReady = uploaded !== null;
  const badgeText = tr('{0} ta fayl', slideTotal);

  if (showPresentations) return (
    <div className="container page stack">
      <PageHeader
        crumbs={[{ label: tr('Materiallar'), to: paths.materials }, { label: tr('Taqdimotlar') }]}
        title={tr('Taqdimotlar')}
        description={tr('{0} ta taqdimot · mavzular bo‘yicha', slideTotal)}
        actions={<Button to={paths.materials} variant="secondary">{tr('Materiallarga qaytish')}</Button>}
      />
          {signedIn && !fullCountReady && !countError && <p role="status">{tr('Taqdimotlar yuklanmoqda…')}</p>}
          {countError && <p role="alert">{tr('Yuklangan taqdimotlar ro‘yxatini olib bo‘lmadi.')}</p>}
          {downloadError && <p role="alert">{downloadError}</p>}
          {fullCountReady && slideTotal === 0 && <p>{tr('Hali taqdimot yuklanmagan.')}</p>}
          <ul className="grid grid--3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {allTopics.map((topic) => {
              const allowed = access.allows(topic.globalOrder);
              const libraryFiles = allowed && !external ? (uploaded ?? []).filter((file) => file.topicId === topic.id) : [];
              const repositoryFiles = allowed && !external ? materialsService.list(topic.id, 'slides').data : [];
              const multiple = libraryFiles.length + repositoryFiles.length > 1;
              return (
                <li key={topic.id} style={{ ['--gc' as string]: topicStyle(topic.globalOrder).color }}>
                  <Card title={tr('{0}-mavzu. {1}', topic.globalOrder, topic.title)} className="stack stack--sm slide-card">
                    {!libraryFiles.length && !repositoryFiles.length && <>
                      <SlideCover number={topic.globalOrder} />
                      <div className="presentation-actions">
                        {allowed ? <Button size="sm" variant="secondary" to={paths.topic(topic.id) + '?tab=taqdimot'}>{tr('Ko‘rish')}</Button> :
                          <><Button size="sm" variant="secondary" disabled>{tr('Ko‘rish')}</Button>
                            <Button size="sm" variant="secondary" disabled>{tr('Yuklab olish')}</Button></>}
                      </div>
                    </>}
                    {libraryFiles.map((file) => {
                      const canPreview = /\.pptx$/i.test(file.file_name);
                      return (
                        <div key={file.id} className="stack stack--sm">
                          {multiple && <p className="small muted" style={{ overflowWrap: 'anywhere' }}>{file.file_name}</p>}
                          {canPreview ? <FirstSlidePreview filePath={file.file_path} fallbackTopic={topic.globalOrder} /> :
                            <SlideCover number={topic.globalOrder} />}
                          <div className="presentation-actions">
                            {canPreview && <Button size="sm" variant="secondary" onClick={() => setPresentation(file)}>{tr('Ko‘rish')}</Button>}
                            <Button size="sm" variant="secondary" onClick={() => void download(file)}>{tr('Yuklab olish')}</Button>
                          </div>
                        </div>
                      );
                    })}
                    {repositoryFiles.map((file) => {
                      const view = materialsService.viewUrl(file);
                      const url = materialsService.fileUrl(file);
                      return (
                        <div key={file.path} className="stack stack--sm">
                          {multiple && <p className="small muted" style={{ overflowWrap: 'anywhere' }}>{file.fileName}</p>}
                          <FirstSlidePreview publicUrl={file.ext.toLowerCase() === 'pptx' ? url : undefined} />
                          <div className="presentation-actions">
                            {view && <a href={view} target="_blank" rel="noreferrer" className="btn btn--secondary btn--sm">{tr('Ko‘rish')}</a>}
                            {!external && <a href={url} download={file.fileName} className="btn btn--secondary btn--sm">{tr('Yuklab olish')}</a>}
                          </div>
                        </div>
                      );
                    })}
                  </Card>
                </li>
              );
            })}
          </ul>
      {presentation && allTopics.some(t => t.id === presentation.topicId && access.allows(t.globalOrder)) &&
        <PresentationViewer file={presentation} onClose={() => setPresentation(null)} />}
    </div>
  );

  return (
    <div className="container page">
      <PageHeader
        crumbs={[{ label: tr('Bosh sahifa'), to: paths.home }, { label: tr('O‘quv materiallari') }]}
        eyebrow={tr('O‘quv materiallari')}
        title={tr('Materiallar kutubxonasi')}
        description={tr('Ma’ruzalar, taqdimotlar, keyslar, test to‘plamlari va glossariy — mavzular bo‘yicha tartiblangan holda.')}
      />

      <div className="cat-grid mt-5">
        <label className="material-category-search">
          <span>{tr('Material turini topish')}</span>
          <input className="search-control" type="search" value={categorySearch} onChange={event => setCategorySearch(event.target.value)} placeholder={tr('Masalan, keys yoki sillabus')} />
        </label>
        {materialCategories.filter(c => (c.title + ' ' + c.description).toLowerCase().includes(categorySearch.trim().toLowerCase())).map((c) => {
          if (c.id === 'research') return <ResearchTile key={c.id} category={c} />;
          const Icon = icons[c.icon];
          if (c.id === 'literature') return (
            <Link key={c.id} to={paths.materials + '?tur=adabiyotlar'} className="card card--pad cat-card"
              style={{ color: 'inherit', ['--gc' as string]: catColor[c.id] ?? 'var(--g-teal)' }}>
              <span className="cat-card__icon"><Icon size={22} aria-hidden /></span>
              <strong>{c.title}</strong>
              <span className="small muted" style={{ flex: 1 }}>{c.description}</span>
              <span className="cat-card__foot"><Badge tone="success">{tr('Adabiyotlarni ko‘rish')}</Badge></span>
            </Link>
          );
          const categories: Record<string, string> = { cases: 'keyslar', syllabus: 'sillabus', slides: 'taqdimotlar', glossary: 'glossariy', lectures: 'maruzalar' };
          if (c.id === 'tests' || categories[c.id]) return (
            <Link key={c.id} to={c.id === 'tests' ? paths.tests : paths.materials + '?tur=' + categories[c.id]} className="card card--pad cat-card"
              style={{ color: 'inherit', ['--gc' as string]: catColor[c.id] ?? 'var(--g-teal)' }}>
              <span className="cat-card__icon"><Icon size={22} aria-hidden /></span>
              <strong>{c.title}</strong>
              <span className="small muted" style={{ flex: 1 }}>{c.description}</span>
              <span className="cat-card__foot">
                {c.id === 'slides' ? <Badge tone={fullCountReady ? 'success' : 'info'}>{badgeText}</Badge> : <Badge tone="success">{c.id === 'cases' ? tr('{0} ta keys', caseEntries.length) : c.id === 'syllabus' ? tr('2 ta PDF · ko‘rish') : c.id === 'lectures' ? tr('{0} ta ma’ruza', allTopics.length) : c.id === 'tests' ? tr('Test ishlash') : tr('Atamalarni ko‘rish')}</Badge>}
              </span>
            </Link>
          );
          return (
            <Card key={c.id} className="cat-card">
              <span className="cat-card__icon"><Icon size={22} aria-hidden /></span>
              <h3>{c.title}</h3>
              <p className="small muted">{c.description}</p>
              <div className="cat-card__foot">
                {c.knownInProject ? (
                  <Badge tone="accent">{tr('Loyihada mavjud: {0}', c.knownInProject)}</Badge>
                ) : (
                  <Badge>{tr('Tayyorlanadi')}</Badge>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="section__head mt-7">
        <div>
          <div className="eyebrow">{tr('Mavzular bo‘yicha')}</div>
          <h2>{tr('Materiallar matritsasi')}</h2>
        </div>
        <Tabs ariaLabel={tr('Qism')} value={partId} onChange={setPartId} items={subject.parts.map((p) => ({ value: p.id, label: p.title }))} />
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>№</th>
              <th>{tr('Mavzu')}</th>
              <th className="center">{tr('Ma’ruza')}</th>
              <th className="center">{tr('Taqdimot')}</th>
              <th className="center">{tr('Glossariy')}</th>
              <th className="center">{tr('Keys')}</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((t) => (
              <tr key={t.id}>
                <td className="mat-num" data-label={tr('№')}><span style={{ ['--gc' as string]: topicStyle(t.globalOrder).color }}>{t.globalOrder}</span></td>
                <td className="mat-title"><Link to={paths.topic(t.id)} className="link">{t.title}</Link></td>
                <td className="center" data-label={tr('Ma’ruza')}>{access.allows(t.globalOrder)
                  ? <Link className="link" to={paths.materials + '?tur=maruzalar&mavzu=' + t.globalOrder}>{tr('O‘qish')}</Link>
                  : <span className="muted small">{tr('Yopiq')}</span>}</td>
                <td className="center" data-label={tr('Taqdimot')}>
                  {!access.allows(t.globalOrder) ? <span className="muted small">{tr('Yopiq')}</span> : (
                    <Link to={paths.topic(t.id) + '?tab=taqdimot'} className="link">{tr('Ko‘rish')}</Link>
                  )}
                </td>
                <td className="center" data-label={tr('Glossariy')}><Link className="link" to={paths.topic(t.id) + '?tab=tushunchalar'}>{tr('Atamalar')}</Link></td>
                <td className="center" data-label={tr('Keys')}>{caseEntries.some(item => item.topic === t.globalOrder)
                  ? <Link className="link" to={paths.materials + '?tur=keyslar&mavzu=' + t.globalOrder}>{tr('{0} ta', caseEntries.filter(item => item.topic === t.globalOrder).length)}</Link>
                  : <span className="muted small">{tr('Tez orada')}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { CasesPage } from './CasesPage';
import { LecturesPage } from './LecturesPage';
import { LiteraturePage } from './LiteraturePage';
import { PdfViewer } from './PdfViewer';
import caseEntries from '@/data/cases.json';

function SyllabusPage() {
  useI18n();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="container page">
      <PageHeader title={tr('Sillabuslar')} crumbs={[{ label: tr('Materiallar'), to: paths.materials }, { label: tr('Sillabuslar') }]}
        description={tr('Sillabuslar faqat saytda ko‘rish uchun ochiladi.')} />
      <div className="stack">
        {[1, 2].map(part => (
          <button type="button" className="card card--pad cat-card" key={part} onClick={() => setOpen(part)} style={{ textAlign: 'left', cursor: 'pointer' }}>
            {tr('Iqtisodiyot nazariyasi {0} · Sillabus (ko‘rish)', part)}
          </button>
        ))}
      </div>
      {open && <PdfViewer url={import.meta.env.BASE_URL + 'sillabus/in-' + open + '.pdf'} title={tr('Iqtisodiyot nazariyasi {0} · Sillabus', open)} onClose={() => setOpen(null)} />}
    </div>
  );
}
import { useTopicAccess } from '@/services/TopicAccess';
import { sourceText, tr, useI18n } from '@/i18n';
import { downloadResource } from '@/services/downloadResource';
