import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card } from '@/components/ui';
import { TestCopyGuard } from '@/modules/tests/TestCopyGuard';
import { catalogService } from '@/services/catalog.service';
import { supabase } from '@/services/supabase';
import { useWakeLock } from '@/services/useWakeLock';
import {
  lessonTest, type AnalysisRow, type GradeRow, type LessonGrades, type LessonTest, type LessonTestState, type RankRow,
} from '@/services/lessonTest.service';
import { intlLocale, tr, useI18n } from '@/i18n';
import { useTexts } from '@/i18n/remote';
import { useAwayRule } from './useAwayRule';
import './lesson-test.css';

const letter = (i: number) => String.fromCharCode(65 + i);
const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const dateOf = (value: string) => new Date(value).toLocaleDateString(intlLocale(), { timeZone: 'Asia/Tashkent' });

/** Server soati bo‘yicha qolgan soniyalar: telefon soati noto‘g‘ri bo‘lsa ham hamma birga boshlaydi. */
function useCountdown(test: LessonTest | undefined, offset: number) {
  const [now, setNow] = useState(Date.now);
  const active = Boolean(test && !test.closed);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active, test?.id]);
  const until = (time?: string) => time ? Math.max(0, Math.ceil((Date.parse(time) - now - offset) / 1000)) : 0;
  return { before: until(test?.startsAt), left: until(test?.deadline) };
}

/** Rasmiy natija; saytdan ikki marta chiqqan bo‘lsa, 0 va qavsda haqiqiysi. */
const score = (row: RankRow, count: number) => row.correct + (row.void ? ' (' + row.actual + ')' : '') + ' / ' + count;

function Ranking({ rows, count, live = false }: { rows: RankRow[]; count: number; live?: boolean }) {
  return rows.length ? <><ol className="lesson-rank">{rows.map((row, i) =>
    <li key={i} className={row.mine ? 'is-mine' : ''} aria-current={row.mine || undefined}>
      <b>{row.place}</b>
      <span>{row.name}{row.mine && ' · ' + tr('siz')}
        {live ? <small>{tr('{0} / {1} savolga javob berdi', row.answered, count)}</small> : row.answered < count && <small>{tr('{0} ta savol javobsiz', count - row.answered)}</small>}</span>
      <strong>{live ? row.void ? '0 (' + row.actual + ')' : row.correct : score(row, count)}</strong>
    </li>)}</ol>
    {rows.some(row => row.void) && <p className="small muted">{tr('Qavs ichida: test paytida saytdan ikki marta chiqqan talabaning haqiqiy natijasi. U rasmiy hisoblanmaydi.')}</p>}</> : <p>{tr('Bu testda hech kim qatnashmadi.')}</p>;
}

/** Test ketayotganda doskada turadigan reyting: faqat qabul qilingan javoblar sanaladi. */
function LiveRanking({ rows, test, left }: { rows: RankRow[]; test: LessonTest; left: number }) {
  const root = useRef<HTMLElement>(null);
  return <section className="card card--pad lesson-board lesson-live stack" ref={root}>
    <div className="lesson-board__bar"><h3 className="card__title">{tr('Jonli reyting')}</h3>
      <strong className="lesson-live__clock" aria-label={tr('Qolgan vaqt')}>{clock(left)}</strong>
      <Button size="sm" variant="secondary" onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen(); else void root.current?.requestFullscreen?.();
      }}>{tr('To‘liq ekran')}</Button></div>
    <Ranking rows={rows} count={test.count} live />
  </section>;
}

/* ------------------------------- TALABA ------------------------------- */

/** Bir xil talabaga doim bir xil tartib: variant harflari qo‘shni telefonnikidan farq qiladi. */
function optionOrder(seed: string) {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507) >>> 0;
    const j = hash % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function StudentLessonStage({ lesson, student }: { lesson?: string; student: string }) {
  useI18n();
  const [state, setState] = useState<LessonTestState>();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [questions, setQuestions] = useState<{ id: string; items: { question: string; options: string[] }[] }>();
  const [index, setIndex] = useState(0);
  const [locked, setLocked] = useState<number[]>([]);
  const [unsaved, setUnsaved] = useState(0);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const offset = useRef(0);
  const have = useRef<string | undefined>(undefined);
  const queue = useRef(new Map<number, { choice: number; lock: boolean }>());
  const sending = useRef(false);
  const polling = useRef(false);

  const refresh = useCallback(async () => {
    if (polling.current || document.hidden) return;
    polling.current = true;
    const { data, error } = await lessonTest('state', { lesson, have: have.current });
    polling.current = false;
    setFailed(Boolean(error));
    if (error || !data) return;
    if (data.serverNow) offset.current = Date.parse(data.serverNow) - Date.now();
    if (data.test && data.questions && have.current !== data.test.id) {
      have.current = data.test.id;
      queue.current.clear();
      setUnsaved(0);
      setQuestions({ id: data.test.id, items: data.questions });
      setAnswers(data.answers ?? {});
      setLocked(data.locked ?? []);
      const first = data.questions.findIndex((_, i) => data.answers?.[i] === undefined);
      setIndex(first < 0 ? data.questions.length - 1 : first);
      setConfirming(false);
    }
    setState(data);
  }, [lesson]);

  useEffect(() => {
    void refresh();
    if (!lesson) return;
    const timer = window.setInterval(refresh, 2000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [lesson, refresh]);

  /** Javoblar navbat bilan yuboriladi; aloqa uzilsa, navbat saqlanib, keyin qayta uriniladi. */
  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    for (const [question, item] of [...queue.current]) {
      const id = have.current;
      const { error } = await lessonTest('answer', { id, question, ...item });
      if (id !== have.current) break;
      if (error && error !== 'Test closed') break;
      if (queue.current.get(question) === item) queue.current.delete(question);
    }
    setUnsaved(queue.current.size);
    sending.current = false;
  }, []);
  useEffect(() => {
    if (!unsaved) return;
    void flush();
    const timer = window.setInterval(() => void flush(), 1500);
    return () => window.clearInterval(timer);
  }, [unsaved, flush]);

  const test = state?.test;
  const { before, left } = useCountdown(test, offset.current);
  const items = questions && questions.id === test?.id ? questions.items : undefined;
  const running = Boolean(test && !test.closed && !state?.done);
  useWakeLock(running);
  const away = useAwayRule(test?.id, student, running && Boolean(items) && before <= 0, state?.away);
  useTexts((items ?? []).flatMap(item => [item.question, ...item.options]));

  function choose(choice: number) {
    setAnswers(current => ({ ...current, [index]: choice }));
    queue.current.set(index, { choice, lock: false });
    setUnsaved(queue.current.size);
    void flush();
  }
  /** Boshqa savolga o‘tilsa, shu savoldagi javob qabul qilinadi va endi o‘zgarmaydi. */
  function go(next: number) {
    const choice = answers[index];
    if (next !== index && choice !== undefined && !locked.includes(index)) {
      setLocked([...locked, index]);
      queue.current.set(index, { choice, lock: true });
      setUnsaved(queue.current.size);
      void flush();
    }
    setIndex(next);
    setConfirming(false);
  }
  async function finish() {
    if (!test) return;
    setBusy(true);
    const { data, error } = await lessonTest('finish', { id: test.id });
    setBusy(false);
    if (!error && data) setState(data); else void refresh();
  }

  if (state?.ended || !lesson) {
    const grade = state?.ended ? state.grade : undefined;
    if (!grade || !state?.startedAt) return null;
    return <Card title={tr('Dars natijangiz')} subtitle={dateOf(state.startedAt)}>
      {grade.void > 0 && <p>{tr('Test paytida saytdan ikki marta chiqqaningiz uchun {0} ta to‘g‘ri javobingiz hisoblanmadi.', grade.void)}</p>}
      {grade.total ? <div className="lesson-grade"><b>{grade.grade}</b>
        <p>{tr('{0} ta topshiriqdan {1} tasi to‘g‘ri ({2}%)', grade.total, grade.correct, grade.percent ?? 0)}</p></div>
        : grade.grade ? <div className="lesson-grade"><b>{grade.grade}</b><p>{tr('Bahoni o‘qituvchi qo‘ydi.')}</p></div>
        : <p>{tr('Bu darsda baholanadigan javobingiz yo‘q.')}</p>}
    </Card>;
  }
  if (!state) return <p role="status">{failed ? tr('Dars bilan aloqa tiklanmoqda') : tr('Yuklanmoqda…')}</p>;
  if (!test) return <Card title={tr('Topshiriqni kuting')}>
    <p>{tr('O‘qituvchi test yoki o‘yin boshlasa, u shu ekranda o‘zi ochiladi.')}</p></Card>;

  if (test.closed) {
    const mine = state.ranking?.find(row => row.mine);
    return <>
      {mine && <Card title={tr('Test natijangiz')}><div className="lesson-grade"><b>{score(mine, test.count)}</b>
        <p>{tr('{0}-o‘rin', mine.place)}</p></div>
        {mine.void && <p>{tr('Test paytida saytdan ikki marta chiqdingiz, shuning uchun natijangiz rasmiy hisoblanmadi. Qavs ichida haqiqiy natijangiz turibdi.')}</p>}</Card>}
      <Card title={tr('Reyting')} subtitle={tr('{0} ta savoldan to‘g‘ri javoblar', test.count)}>
        <Ranking rows={state.ranking ?? []} count={test.count} /></Card>
    </>;
  }
  if (state.done) return <Card title={tr('Javoblaringiz qabul qilindi')}>
    <p>{tr('{0} / {1} talaba yakunladi. Test yopilgach, reyting shu yerda chiqadi.', state.test?.finished ?? 0, state.test?.takers ?? 0)}</p></Card>;
  if (before > 0 || !items) return <Card title={tr('Test boshlanmoqda')}>
    <p className="lesson-count" role="timer">{before || '…'}</p>
    <p>{tr('{0} ta savol. Hamma bir vaqtda boshlaydi.', test.count)}</p></Card>;

  if (away.warning) return <Card className="lesson-away">
    <div className="stack" role="alertdialog" aria-labelledby="lesson-away-title" aria-describedby="lesson-away-text">
      <h2 id="lesson-away-title">{away.warning > 1 ? tr('Siz saytdan ikkinchi marta chiqib ketdingiz') : tr('Ogohlantirish')}</h2>
      <p id="lesson-away-text">{away.warning > 1
        ? tr('Natijangiz rasmiy hisoblanmaydi: reytingda 0 turadi, haqiqiy natijangiz qavs ichida ko‘rsatiladi. Testni davom ettirishingiz mumkin.')
        : tr('Siz test paytida saytdan chiqib, yana qaytib kirdingiz. Shu holat yana takrorlansa, test natijangiz bekor qilinadi.')}</p>
      <p>{tr('Qolgan vaqt')}: <strong>{clock(left)}</strong></p>
      <Button autoFocus onClick={away.accept}>{away.warning > 1 ? tr('Davom etish') : tr('Tanishdim va davom etish')}</Button>
    </div></Card>;

  const item = items[index];
  const missing = items.filter((_, i) => answers[i] === undefined).length;
  return <Card className="test-question">
    <div className="test-meta"><strong>{tr('{0}-savol', index + 1)} / {items.length}</strong>
      <span aria-label={tr('Qolgan vaqt')} className={left <= 30 ? 'is-urgent' : ''}>{clock(left)}</span></div>
    <TestCopyGuard>
      <h2>{tr(item.question)}</h2>
      <div className="stack">{optionOrder(test.id + student + index).map((choice, place) =>
        <button key={index + '-' + choice} type="button" aria-pressed={answers[index] === choice} disabled={left <= 0 || locked.includes(index)}
          className={'test-option' + (answers[index] === choice ? ' is-picked' : '')} onClick={() => choose(choice)}>
          <b aria-hidden>{letter(place)}</b><span>{tr(item.options[choice])}</span>
        </button>)}</div>
    </TestCopyGuard>
    <p className="small muted">{locked.includes(index) ? tr('Bu savolga javobingiz qabul qilingan.')
      : tr('Boshqa savolga o‘tsangiz, javobingiz qabul qilinadi va uni o‘zgartirib bo‘lmaydi.')}</p>
    <div className="lesson-steps">
      <Button variant="secondary" disabled={!index} onClick={() => go(index - 1)}>{tr('Oldingi')}</Button>
      {index < items.length - 1
        ? <Button onClick={() => go(index + 1)}>{tr('Keyingi')}</Button>
        : <Button disabled={busy || unsaved > 0 || away.pending} onClick={() => missing && !confirming ? setConfirming(true) : void finish()}>
          {confirming ? tr('Baribir yakunlash') : tr('Testni yakunlash')}</Button>}
    </div>
    {confirming && missing > 0 && <p role="alert">{tr('{0} ta savolga javob bermadingiz.', missing)}</p>}
    <nav className="lesson-dots" aria-label={tr('Savollar')}>{items.map((_, i) =>
      <button key={i} type="button" aria-label={tr('{0}-savol', i + 1)} aria-current={i === index || undefined}
        className={answers[i] === undefined ? '' : 'is-done'} onClick={() => go(i)}>{i + 1}</button>)}</nav>
    {(failed || unsaved > 0) && <p role="status">{tr('Javob saqlanmoqda. Internet uzilgan bo‘lsa, sahifani yopmang.')}</p>}
  </Card>;
}

/* ------------------------------ O‘QITUVCHI ------------------------------ */

export function TeacherLessonTest({ students, topic = 1, onRunning }: { students: number; topic?: number; onRunning: (running: boolean) => void }) {
  useI18n();
  const topics = catalogService.getTopics().data;
  const [state, setState] = useState<LessonTestState>();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [setup, setSetup] = useState({ topic, count: 10, minutes: 10 });
  useEffect(() => setSetup(current => ({ ...current, topic })), [topic]);
  const [creating, setCreating] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const offset = useRef(0);
  const locked = useRef(false);

  const accept = useCallback((data: LessonTestState) => {
    if (data.serverNow) offset.current = Date.parse(data.serverNow) - Date.now();
    setState(data);
  }, []);
  useEffect(() => {
    void supabase.rpc('econ_test_counts').then(({ data }) => { if (data) setCounts(data); });
    let active = true;
    let pending = false;
    async function refresh() {
      if (pending || locked.current || document.hidden) return;
      pending = true;
      const { data, error } = await lessonTest('state');
      pending = false;
      if (active && !locked.current && !error && data) accept(data);
    }
    void refresh();
    const timer = window.setInterval(refresh, 2000);
    return () => { active = false; window.clearInterval(timer); };
  }, [accept]);

  const test = state?.test;
  const running = Boolean(test && !test.closed);
  useEffect(() => { onRunning(running); }, [running, onRunning]);
  const { before, left } = useCountdown(test, offset.current);

  async function run(action: 'open' | 'extend' | 'close', payload: object) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    const { data, error } = await lessonTest(action, payload);
    locked.current = false;
    setBusy(false);
    if (error || !data) {
      setMessage(error === 'Question bank exhausted' ? tr('Bu mavzuda buncha savol yo‘q. Savollar sonini kamaytiring.')
        : tr('Amal bajarilmadi. Internetni tekshirib, qayta urining.'));
      return;
    }
    setCreating(false);
    setAnalysing(false);
    accept(data);
  }

  if (!state) return null;
  const available = counts[setup.topic];
  const sizes = [5, 10, 15, 20, 30, 45].filter(size => available === undefined || size <= available);
  const count = sizes.includes(setup.count) ? setup.count : sizes.at(-1) ?? 5;
  const feedback = message && <p role="status">{message}</p>;

  if (test && running) return <><Card title={tr('Test ketmoqda')} subtitle={tr('{0} ta savol', test.count)}>
    <p className="lesson-count" role="timer">{before > 0 ? before : clock(left)}</p>
    <p>{before > 0 ? tr('Test hamma telefonda birga boshlanadi.')
      : tr('{0} talaba testda, {1} tasi yakunladi. Darsga {2} talaba qo‘shilgan.', test.takers, test.finished, students)}</p>
    <div className="presentation-actions">
      <Button variant="secondary" disabled={busy} onClick={() => void run('extend', { id: test.id })}>{tr('2 daqiqa qo‘shish')}</Button>
      <Button disabled={busy} onClick={() => void run('close', { id: test.id })}>{tr('Testni yakunlash')}</Button>
    </div>{feedback}
  </Card>
  {before <= 0 && Boolean(state.ranking?.length) && <LiveRanking rows={state.ranking!} test={test} left={left} />}</>;

  if (test && !creating) return <>
    {analysing && state.analysis ? <Analysis rows={state.analysis} close={() => setAnalysing(false)} />
      : <Card title={tr('Test reytingi')} subtitle={tr('Reyting talabalar telefonida ham ko‘rinib turibdi.')}>
        <Ranking rows={state.ranking ?? []} count={test.count} />
      </Card>}
    <div className="presentation-actions">
      {!analysing && <Button onClick={() => setAnalysing(true)}>{tr('Tahlil qilish')}</Button>}
      <Button variant="secondary" onClick={() => { setCreating(true); setAnalysing(false); }}>{tr('Yangi test')}</Button>
    </div>{feedback}
  </>;

  return <Card title={tr('Umumiy test')} subtitle={tr('“Boshlash”ni bossangiz, darsdagi hamma talabaning telefonida test boshlanadi.')}>
    <form className="stack" onSubmit={event => { event.preventDefault(); void run('open', { ...setup, count }); }}>
      <label>{tr('Mavzu')}<select className="search-control" value={setup.topic} onChange={event => setSetup({ ...setup, topic: Number(event.target.value) })}>
        {topics.map(item => <option key={item.id} value={item.globalOrder}>{item.globalOrder}. {item.title}</option>)}</select></label>
      <label>{tr('Savollar soni')}<select className="search-control" value={count} onChange={event => setSetup({ ...setup, count: Number(event.target.value) })}>
        {sizes.map(size => <option key={size} value={size}>{tr('{0} ta', size)}</option>)}</select></label>
      <label>{tr('Umumiy vaqt')}<select className="search-control" value={setup.minutes} onChange={event => setSetup({ ...setup, minutes: Number(event.target.value) })}>
        {[3, 5, 10, 15, 20, 30, 45].map(size => <option key={size} value={size}>{tr('{0} daqiqa', size)}</option>)}</select></label>
      <div className="presentation-actions">
        <Button type="submit" disabled={busy}>{tr('Boshlash')}</Button>
        {creating && <Button variant="secondary" onClick={() => setCreating(false)}>{tr('Reytingga qaytish')}</Button>}
      </div>
    </form>{feedback}
  </Card>;
}

/** Doskaga chiqariladigan tahlil: eng ko‘p xato qilingan savoldan boshlanadi, javob tugma bosilgach ochiladi. */
function Analysis({ rows, close }: { rows: AnalysisRow[]; close: () => void }) {
  useI18n();
  const root = useRef<HTMLElement>(null);
  const [position, setPosition] = useState<number>();
  const [revealed, setRevealed] = useState<number[]>([]);
  useTexts(rows.flatMap(row => [row.question, ...row.options, ...(row.why ? [row.why] : [])]));
  const row = position === undefined ? undefined : rows[position];
  const open = Boolean(row && revealed.includes(row.number));
  const summary = (item: AnalysisRow) => {
    const takers = item.correct + item.wrong + item.blank;
    return takers > 0 && !item.correct ? tr('Hech kim to‘g‘ri javob bermadi') : item.wrong * 2 > takers ? tr('Ko‘pchilik xato qildi') : '';
  };
  return <section className="card card--pad lesson-board stack" ref={root}>
    <div className="lesson-board__bar"><h3 className="card__title">{tr('Test tahlili')}</h3>
      <div className="presentation-actions">
        {row && <Button size="sm" variant="secondary" onClick={() => setPosition(undefined)}>{tr('Ro‘yxatga qaytish')}</Button>}
        <Button size="sm" variant="secondary" onClick={() => {
          if (document.fullscreenElement) void document.exitFullscreen(); else void root.current?.requestFullscreen?.();
        }}>{tr('To‘liq ekran')}</Button>
        <Button size="sm" variant="secondary" onClick={() => {
          if (document.fullscreenElement) void document.exitFullscreen();
          close();
        }}>{tr('Reytingga qaytish')}</Button>
      </div></div>
    {!row ? <ol className="lesson-errors">{rows.map((item, i) => <li key={item.number}>
      <button type="button" onClick={() => setPosition(i)}>
        <b>{tr('{0}-savol', item.number)}</b>
        <span>{tr(item.question)}{summary(item) && <small>{summary(item)}</small>}</span>
        <strong className={item.wrong ? 'is-wrong' : ''}>{tr('{0} ta xato', item.wrong)}
          {item.blank > 0 && <small>{tr('{0} ta javobsiz', item.blank)}</small>}</strong>
      </button></li>)}</ol> : <>
      <p className="lesson-board__fact"><strong>{tr('{0}-savol', row.number)}</strong> · {tr('{0} ta xato', row.wrong)}
        {row.blank > 0 && ' · ' + tr('{0} ta javobsiz', row.blank)} · {tr('{0} ta to‘g‘ri', row.correct)}{summary(row) && ' · ' + summary(row)}</p>
      <h2>{tr(row.question)}</h2>
      <ul className="lesson-options">{row.options.map((option, i) => <li key={i} className={open && i === row.answer ? 'is-right' : ''}>
        <b aria-hidden>{letter(i)}</b><span>{tr(option)}{open && i === row.answer && <small>{tr('To‘g‘ri javob')}</small>}</span>
        {open && <em>{tr('{0} talaba', row.picks[i])}</em>}</li>)}</ul>
      {open && row.why && <div className="lesson-why"><strong>{tr('Nima uchun shunday')}</strong><p>{tr(row.why)}</p></div>}
      <div className="presentation-actions">
        {!open && <Button onClick={() => setRevealed([...revealed, row.number])}>{tr('Javobni bilish')}</Button>}
        <Button variant="secondary" disabled={!position} onClick={() => setPosition(position! - 1)}>{tr('Oldingi')}</Button>
        <Button variant="secondary" disabled={position === rows.length - 1} onClick={() => setPosition(position! + 1)}>{tr('Keyingi')}</Button>
      </div>
    </>}
  </section>;
}

/** Oxirgi yakunlangan dars baholari. Tavsiya natijadan hisoblanadi, yakuniy bahoni o‘qituvchi o‘zgartira oladi. */
export function LessonGradesCard() {
  useI18n();
  const [grades, setGrades] = useState<LessonGrades>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void lessonTest<LessonGrades>('grades').then(({ data }) => { if (active) setGrades(data); });
    return () => { active = false; };
  }, []);
  const rows = useMemo(() => grades?.rows ?? [], [grades]);
  if (!grades?.ended || !rows.length) return null;
  async function change(row: GradeRow, value: string) {
    setBusy(true);
    const { data, error } = await lessonTest<LessonGrades>('grade', { lesson: grades?.lesson, student: row.id, grade: value ? Number(value) : null });
    setBusy(false);
    setMessage(error ? tr('Bahoni saqlab bo‘lmadi. Qayta urining.') : '');
    if (!error && data) setGrades(data);
  }
  return <Card title={tr('Dars baholari')} subtitle={grades.startedAt && dateOf(grades.startedAt)}>
    <p className="small muted">{tr('Test, aralash o‘yin va Battle natijalari jamlangan: 90% dan 5, 70% dan 4, 60% dan 3. Bahoni o‘zgartirishingiz mumkin, talaba faqat o‘z bahosini ko‘radi.')}</p>
    <ul className="lesson-grades">{rows.map(row => <li key={row.id}>
      <span>{row.name}<small>{row.total ? row.correct + ' / ' + row.total + ' · ' + row.percent + '%' : tr('Javob yo‘q')}
        {row.void > 0 && ' · ' + tr('saytdan chiqqani uchun {0} ta to‘g‘ri javob hisoblanmadi', row.void)}</small></span>
      <select className="search-control" aria-label={tr('{0} bahosi', row.name)} disabled={busy}
        value={row.grade ?? ''} onChange={event => void change(row, event.target.value)}>
        <option value="">{row.suggested ? tr('{0} (hisoblangan)', row.suggested) : tr('Baho yo‘q')}</option>
        {[5, 4, 3, 2].map(value => <option key={value} value={value}>{value}</option>)}
      </select></li>)}</ul>
    {message && <p role="status">{message}</p>}
  </Card>;
}
