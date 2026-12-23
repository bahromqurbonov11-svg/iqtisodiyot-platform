import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronRight } from 'lucide-react';
import { Card, PageHeader } from '@/components/ui';
import { catalogService } from '@/services/catalog.service';
import { TopicAccessNotice, useTopicAccess } from '@/services/TopicAccess';
import { paths } from '@/navigation/paths';
import { openTopicContent } from './topicContent';
import { tr, useI18n } from '@/i18n';
import { useTexts } from '@/i18n/remote';
import { LectureFigure, figureKey } from './LectureFigure';

type Block =
  | { type: 'heading' | 'paragraph'; text: string }
  | { type: 'table'; rows: { text: string; span: number }[][] }
  | { type: 'image'; src: string };

const library = paths.materials + '?tur=maruzalar';

export function LecturesPage() {
  useI18n();
  const access = useTopicAccess();
  const [params] = useSearchParams();
  const topics = catalogService.getTopics().data;
  const topic = topics.find(item => String(item.globalOrder) === params.get('mavzu'));
  if (topic && !access.allows(topic.globalOrder)) {
    return <TopicAccessNotice pending={access.maximum === null} failed={access.failed} />;
  }
  return <div className="container page">
    <PageHeader title={topic?.title ?? tr('Ma’ruza matnlari')}
      eyebrow={topic ? tr('{0}-mavzu · Ma’ruza', topic.globalOrder) : undefined}
      crumbs={[{ label: tr('Materiallar'), to: paths.materials }, { label: tr('Ma’ruza matnlari'), to: topic ? library : undefined }]}
      description={topic ? undefined : tr('25 mavzu bo‘yicha ma’ruza matnlari, jadvallar va chizmalar.')} />
    {topic ? <LectureReader key={topic.id} number={topic.globalOrder} /> :
      <div className="grid grid--3">
        {topics.map(item => {
          const heading = <><span className="case-tile__number"><BookOpen size={17} aria-hidden />{' '}{tr('{0}-mavzu', item.globalOrder)}</span>
            <strong>{item.title}</strong></>;
          return access.allows(item.globalOrder)
            ? <Link key={item.id} to={library + '&mavzu=' + item.globalOrder} className="card card--pad case-tile"
                onClick={() => window.scrollTo(0, 0)}>{heading}<ChevronRight size={18} aria-hidden /></Link>
            : <div key={item.id} className="card card--pad case-tile">{heading}<span className="small muted">{tr('Yopiq')}</span></div>;
        })}
      </div>}
  </div>;
}

function LectureReader({ number }: { number: number }) {
  useI18n();
  const [blocks, setBlocks] = useState<Block[]>();
  const [images, setImages] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useTexts((blocks ?? []).flatMap(block => block.type === 'table' ? block.rows.flat().map(cell => cell.text)
    : [block.type === 'image' ? figureKey(block.src) : block.text]));
  const [fontSize, setFontSize] = useState(16);
  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    // Avval matn ko‘rsatiladi, chizmalar kelgan sari o‘z joyiga tushadi.
    void openTopicContent(number).then(async read => {
      const content = JSON.parse(await (await read('lecture.json')).text()) as Block[];
      if (!active) return;
      setBlocks(content);
      await Promise.all(content.map(async block => {
        if (block.type !== 'image') return;
        const image = await read(block.src);
        if (!active) return;
        const url = URL.createObjectURL(new Blob([image], { type: 'image/png' }));
        urls.push(url);
        setImages(loaded => ({ ...loaded, [block.src]: url }));
      }));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [number, attempt]);
  function retry() {
    setFailed(false);
    setImages({});
    setAttempt(value => value + 1);
  }
  return <Card className="lecture-reader">
    <div className="presentation-actions lecture-reading-tools" role="group" aria-label={tr('Matn kattaligi')}>
      <button type="button" className="btn btn--secondary" aria-label={tr('Matnni kichraytirish')} disabled={fontSize <= 14}
        onClick={() => setFontSize(size => size - 2)}>A−</button>
      <button type="button" className="btn btn--secondary" aria-label={tr('Matnni kattalashtirish')} disabled={fontSize >= 24}
        onClick={() => setFontSize(size => size + 2)}>A+</button>
      <span aria-live="polite">{`${fontSize} px`}</span>
    </div>
    {failed && <div role="alert">
      <p>{blocks ? tr('Ayrim chizmalar yuklanmadi. Internet aloqasini tekshiring.') : tr('Ma’ruzani yuklab bo‘lmadi. Internet aloqasini tekshiring.')}</p>
      <button type="button" className="btn btn--secondary" onClick={retry}>{tr('Qayta urinish')}</button>
    </div>}
    {!failed && !blocks && <p role="status">{tr('Ma’ruza yuklanmoqda…')}</p>}
    <div style={{ fontSize }}>{blocks?.map((block, i) => {
      if (block.type === 'heading') return <h2 key={i}>{tr(block.text)}</h2>;
      if (block.type === 'image') return <LectureFigure key={i} name={block.src} src={images[block.src]} failed={failed} />;
      if (block.type === 'table') return <div key={i} className="lecture-table-scroll" tabIndex={0} aria-label={tr('Ma’ruza jadvali')}>
        <table><tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => (
          <td key={cellIndex} colSpan={cell.span}>{tr(cell.text)}</td>
        ))}</tr>)}</tbody></table>
      </div>;
      return <p key={i}>{tr(block.text)}</p>;
    })}</div>
  </Card>;
}
