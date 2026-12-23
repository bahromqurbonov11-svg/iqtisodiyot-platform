import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpen, ChevronRight, Clock, ListChecks, LockKeyhole, UnlockKeyhole } from 'lucide-react';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth } from '@/services/auth/AuthContext';
import { catalogService } from '@/services/catalog.service';
import { supabase } from '@/services/supabase';
import { paths } from '@/navigation/paths';
import cases from '@/data/cases.json';
import { tr, useI18n } from '@/i18n';
import { useDictionary, useTexts } from '@/i18n/remote';

const catalog = paths.materials + '?tur=keyslar';

export function CasesPage() {
  const { locale } = useI18n();
  useDictionary('cases');
  const [params, setParams] = useSearchParams();
  const topic = params.get('mavzu') ?? '';
  const current = cases.find(item => String(item.id) === params.get('keys'));
  const topics = catalogService.getTopics().data;
  const shown = cases.filter(item => !topic || String(item.topic) === topic);
  const topicName = (id: number) => topics.find(item => item.globalOrder === id)?.title ?? '';

  if (current) {
    const lines = current.body;
    const story: string[] = [];
    const problems: string[] = [];
    const tasks: string[] = [];
    let mode: 'story' | 'problems' | 'tasks' = 'story';
    for (const raw of lines) {
      const mark = raw.match(/^(Vaziyat tavsifi|Vaziyat|Muammolar|Muammo|Topshiriqlar|Topshiriq)\s*[.:]\s*(.*)$/is);
      let text = raw;
      if (mark) {
        const key = mark[1].toLowerCase();
        mode = key.startsWith('muammo') ? 'problems' : key.startsWith('topshiriq') ? 'tasks' : 'story';
        text = mark[2];
      }
      text = text.trim();
      if (!text) continue;
      if (mode === 'story') story.push(text);
      else if (mode === 'problems') problems.push(text.replace(/^\d+\s*[.)-]\s*/, ''));
      else tasks.push(text.replace(/^\d+\s*[.)-]\s*/, ''));
    }
    const minutes = Math.max(1, Math.round(lines.join(' ').split(/\s+/).length / 180));
    const list = shown;
    const at = list.findIndex(item => item.id === current.id);
    const near = (item?: (typeof cases)[number]) => item ? catalog + '&keys=' + item.id + (topic ? '&mavzu=' + topic : '') : undefined;
    const prev = near(list[at - 1]);
    const next = near(list[at + 1]);
    const title = locale === 'uz' ? current.title.charAt(0) + current.title.slice(1).toLowerCase() : tr(current.title);
    return (
      <div className="container page">
        <nav className="crumbs" aria-label={tr('Yo‘l')}>
          <Link to={paths.materials}>{tr('Materiallar')}</Link> <span aria-hidden>›</span>{' '}
          <Link to={catalog + (topic ? '&mavzu=' + topic : '')}>{tr('Keyslar')}</Link> <span aria-hidden>›</span>{' '}
          <span aria-current="page">{tr('{0}-keys', current.id)}</span>
        </nav>
        <header className="case-hero">
          <span className="case-hero__no"><BookOpen size={18} aria-hidden />{' '}{tr('{0}-keys', current.id)}</span>
          <h1>{title}</h1>
          <p>{tr('{0}-mavzu · {1}', current.topic, topicName(current.topic))}</p>
          <ul className="case-hero__meta">
            <li><Clock size={15} aria-hidden />{' '}{tr('~{0} daqiqa o‘qish', minutes)}</li>
            {problems.length > 0 && <li><AlertTriangle size={15} aria-hidden />{' '}{tr('{0} ta muammo', problems.length)}</li>}
            {tasks.length > 0 && <li><ListChecks size={15} aria-hidden />{' '}{tr('{0} ta topshiriq', tasks.length)}</li>}
          </ul>
        </header>
        <div className="case-layout case-layout--split">
          <article className="case-paper">
            <h2 className="case-sec"><span><BookOpen size={17} aria-hidden /></span>{' '}{tr('Vaziyat tavsifi')}</h2>
            <div className="case-text">{story.map((line, index) => <p key={index}>{tr(line)}</p>)}</div>
            {problems.length > 0 && (
              <>
                <h2 className="case-sec case-sec--problems"><span><AlertTriangle size={17} aria-hidden /></span> {problems.length > 1 ? tr('Muammolar') : tr('Muammo')}</h2>
                <ol className="case-tasks case-problems">{problems.map((item, index) => <li key={index}><b>{index + 1}</b><p>{tr(item)}</p></li>)}</ol>
              </>
            )}
            {tasks.length > 0 && (
              <>
                <h2 className="case-sec case-sec--tasks"><span><ListChecks size={17} aria-hidden /></span>{' '}{tr('Topshiriqlar')}</h2>
                <ol className="case-tasks">{tasks.map((task, index) => <li key={index}><b>{index + 1}</b><p>{tr(task)}</p></li>)}</ol>
              </>
            )}
            <nav className="case-nav" aria-label={tr('Keyslar orasida')}>
              {prev ? <Link to={prev} onClick={() => window.scrollTo(0, 0)}>{tr('← Oldingi keys')}</Link> : <span />}
              {next ? <Link to={next} onClick={() => window.scrollTo(0, 0)}>{tr('Keyingi keys →')}</Link> : <span />}
            </nav>
          </article>
          <aside className="case-side"><CaseSolution key={current.id} id={current.id} /></aside>
        </div>
      </div>
    );
  }

  return (
    <div className="container page">
      <PageHeader crumbs={[{ label: tr('Materiallar'), to: paths.materials }, { label: tr('Keyslar') }]}
        title={tr('Iqtisodiy keyslar')} description={tr('Mavzuni tanlang va amaliy vaziyatni tahlil qiling.')} />
      <Card className="case-filter">
        <label htmlFor="case-topic">{tr('Mavzu')}</label>
        <select id="case-topic" className="search-control" value={topic} onChange={event => {
          const value = event.target.value;
          setParams(value ? { tur: 'keyslar', mavzu: value } : { tur: 'keyslar' });
        }}>
          <option value="">{tr('Barcha mavzular')}</option>
          {topics.filter(item => cases.some(entry => entry.topic === item.globalOrder)).map(item => (
            <option key={item.id} value={item.globalOrder}>{item.globalOrder}. {item.title}</option>
          ))}
        </select>
        <p className="small muted">{tr('{0} ta keys', shown.length)}</p>
      </Card>
      <div className="grid grid--3 mt-5">
        {shown.map(item => (
          <Link key={item.id} to={catalog + '&keys=' + item.id + (topic ? '&mavzu=' + topic : '')} className="card card--pad case-tile" onClick={() => window.scrollTo(0, 0)}>
            <span className="case-tile__number"><BookOpen size={17} aria-hidden />{' '}{tr('{0}-keys', item.id)}</span>
            <strong>{tr(item.title)}</strong>
            <span className="small muted">{topicName(item.topic)}</span>
            <ChevronRight size={18} aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}

function CaseSolution({ id }: { id: number }) {
  useI18n();
  const { user } = useAuth();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ solution: string; conclusion: string }>();

  const conclusion = answer?.conclusion.replace(/^Xulosa[.:]?\s*/i, '') ?? '';
  useTexts(conclusion.split('\n'));

  async function unlock(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('econ_unlock_case', { case_id: id, access_code: code });
    setBusy(false);
    if (data?.status === 'ok') { setAnswer(data); setCode(''); }
    else if (data?.status === 'wrong') setMessage(tr('Kod xato.'));
    else if (data?.status === 'wait') setMessage(tr('Urinishlar chegarasiga yetdingiz. 15 daqiqadan keyin qayta urinib ko‘ring.'));
    else setMessage(error ? tr('Yechimni yuklab bo‘lmadi. Qayta urinib ko‘ring.') : tr('Yechim hozircha mavjud emas.'));
  }

  if (!user) return <Card title={tr('Yechim va xulosa')}><Button to={paths.login}>{tr('Kabinetga kirish')}</Button></Card>;
  return answer ? (
    <Card title={tr('Yechim va xulosa')} className="case-reading">
      <div className="case-text">
        <h3><UnlockKeyhole size={17} aria-hidden />{' '}{tr('Yechim')}</h3>
        <SolutionSteps text={answer.solution} />
        <h3>{tr('Xulosa')}</h3>
        <p>{trLines(conclusion)}</p>
      </div>
    </Card>
  ) : (
    <Card title={tr('Yechim va xulosa')}>
      <form className="stack" onSubmit={event => void unlock(event)}>
        <label htmlFor="case-code"><LockKeyhole size={16} aria-hidden />{' '}{tr('O‘qituvchi bergan kod')}</label>
        <input id="case-code" className="search-control" type="password" autoComplete="off" inputMode="numeric"
          maxLength={5} pattern="[0-9]{5}" required value={code} onChange={event => setCode(event.target.value)} />
        <Button disabled={busy || code.length !== 5} type="submit">{tr('Yechimni ochish')}</Button>
        {message && <p role="status">{message}</p>}
      </form>
    </Card>
  );
}

const stepHeading = /^(\d+\s*[-–.]\s*topshiriq\s+yechimi)[.:]?\s*/iu;
const stepText = (part: string) => part.replace(stepHeading, '');
/** Uzun yechim qatorma-qator tarjima qilinadi. */
const trLines = (text: string) => text.split('\n').map(line => tr(line)).join('\n');

function SolutionSteps({ text }: { text: string }) {
  useI18n();
  const parts = text.replace(/^Yechim[.:]?\s*/i, '').split(/(?=^\d+\s*[-–.]\s*topshiriq\s+yechimi\b)/gimu).filter(Boolean);
  useTexts(parts.flatMap(part => stepText(part).split('\n')));
  return (
    <div className="stack">
      {parts.map((part, index) => {
        const step = part.match(stepHeading);
        return (
          <section className="case-step" key={index}>
            {step && <h4>{tr('{0}-topshiriq yechimi', parseInt(step[1], 10))}</h4>}
            <p>{trLines(stepText(part))}</p>
          </section>
        );
      })}
    </div>
  );
}
