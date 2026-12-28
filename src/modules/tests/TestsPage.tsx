import { useEffect, useRef, useState } from 'react';
import { Clock, ListChecks, TimerOff, TriangleAlert } from 'lucide-react';
import { Button, Card, PageHeader } from '@/components/ui';
import { catalogService } from '@/services/catalog.service';
import { useAuth } from '@/services/auth/AuthContext';
import { supabase } from '@/services/supabase';
import { paths } from '@/navigation/paths';
import { TestCopyGuard } from './TestCopyGuard';
import { AWAY_LIMIT_MS, useAwayReset } from '@/services/useAwayReset';

interface Attempt {
  id: string;
  deadline?: string;
  serverNow?: string;
  questions: { question: string; options: string[] }[];
}

export function TestsPage({ initialTopic }: { initialTopic?: number }) {
  useI18n();
  const { user } = useAuth();
  const access = useTopicAccess();
  if (initialTopic && !access.allows(initialTopic)) {
    return <TopicAccessNotice pending={access.maximum === null} failed={access.failed} />;
  }
  return <TestSession key={user?.id ?? 'guest'} initialTopic={initialTopic} />;
}

/** away — server tasdiqlagan chiqishlar soni; notice — talaba hali “Tanishdim” demagan chiqish raqami. */
type Draft = { attempt: Attempt; index: number; deadline: number; answers: number[]; topic?: string; count?: string; away?: number; notice?: number };

function TestSession({ initialTopic }: { initialTopic?: number }) {
  useI18n();
  const { user } = useAuth();
  const access = useTopicAccess();
  const storageKey = user ? 'econ-test-draft:' + user.id : undefined;
  const [draft] = useState<Draft | undefined>(() => {
    if (!storageKey) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as Draft | null;
      const hiddenAt = Number(sessionStorage.getItem(storageKey + ':hidden'));
      if (saved?.attempt?.questions.length &&
          (saved.attempt.deadline ? saved.answers.length === saved.index : saved.answers.length === saved.attempt.questions.length) &&
          Number.isInteger(saved.index) && saved.index >= 0 && saved.index <= saved.attempt.questions.length &&
          Number.isFinite(saved.deadline)) {
        // Sahifa yopilib qayta ochilgan bo‘lsa ham chiqish hisoblanadi, test esa o‘sha joyidan davom etadi.
        if (!saved.notice && saved.index < saved.attempt.questions.length && hiddenAt && Date.now() - hiddenAt >= AWAY_LIMIT_MS) {
          saved.notice = (saved.away ?? 0) + 1;
          sessionStorage.setItem(storageKey, JSON.stringify(saved));
        }
        sessionStorage.removeItem(storageKey + ':hidden');
        return saved;
      }
    } catch { /* The test can still run without browser storage. */ }
  });
  const [topic, setTopic] = useState(draft?.topic ?? initialTopic?.toString() ?? '');
  const [index, setIndex] = useState(draft?.index ?? 0);
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ choice: number; correct: number }>();
  const pickTimer = useRef<number | undefined>(undefined);
  const resolving = useRef(false);
  const serverDeadline = useRef<number | undefined>(undefined);
  const clockRevision = useRef(0);
  const generation = useRef(0);
  const [away, setAway] = useState(draft?.away ?? 0);
  const [notice, setNotice] = useState(draft?.notice ?? 0);
  const absence = useRef({ away, notice });
  absence.current = { away, notice };
  const [deadline, setDeadline] = useState(draft?.deadline ?? 0);
  const [seconds, setSeconds] = useState(() => draft ? Math.max(0, Math.ceil((draft.deadline - Date.now()) / 1000)) : 90);
  const [count, setCount] = useState(draft?.count ?? '20');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const broad = !topic || topic.startsWith('-');
  const topicLocked = !broad && !access.allows(Number(topic));
  const available = counts[topic || 'all'];
  const countOptions = (broad ? [10, 15, 20, 30, 50, 100, 200] : [10, 20, 30, 45])
    .filter(size => available === undefined || size <= available);
  const effectiveCount = countOptions.includes(Number(count)) ? count : 'all';
  const selectedCount = effectiveCount === 'all' ? available : Number(effectiveCount);
  const totalSeconds = (selectedCount ?? 0) * 90;

  useEffect(() => {
    if (user) void supabase.rpc('econ_test_counts').then(({ data }) => { if (data) setCounts(data); });
  }, [user, access.maximum]);
  const [attempt, setAttempt] = useState<Attempt | undefined>(draft?.attempt);
  useTexts((attempt?.questions ?? []).flatMap(item => [item.question, ...item.options]));
  const [answers, setAnswers] = useState<number[]>(draft?.answers ?? []);
  const [score, setScore] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File>();
  const topics = catalogService.getTopics().data;
  const unfinished = useRef(false);
  unfinished.current = Boolean(attempt && score === undefined);

  useEffect(() => () => {
    if (!storageKey || !unfinished.current) return;
    try {
      if (!sessionStorage.getItem(storageKey + ':hidden')) {
        sessionStorage.setItem(storageKey + ':hidden', String(Date.now()));
      }
    } catch { /* Browser storage may be unavailable. */ }
  }, [storageKey]);

  function saveDraft(value?: Draft) {
    if (!storageKey) return;
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify({ ...value, topic, count, ...absence.current }));
      else {
        sessionStorage.removeItem(storageKey);
        sessionStorage.removeItem(storageKey + ':hidden');
      }
    } catch { /* The current attempt remains available in memory. */ }
  }

  function syncDeadline(data: { deadline: string; serverNow?: string }) {
    const remaining = Math.max(0, Math.min(90_000, Date.parse(data.deadline) - Date.parse(data.serverNow ?? '')));
    if (!Number.isFinite(remaining)) return Date.now() + 90_000;
    serverDeadline.current = performance.now() + remaining;
    setSeconds(Math.ceil(remaining / 1000));
    return Date.now() + remaining;
  }

  useEffect(() => {
    if (!attempt?.deadline || score !== undefined) return;
    let active = true;
    async function refresh() {
      if (!attempt || resolving.current || document.hidden) return;
      const version = generation.current;
      const revision = clockRevision.current;
      const { data, error } = await supabase.rpc('econ_test_clock', { target_attempt: attempt.id });
      if (!active || version !== generation.current || revision !== clockRevision.current || resolving.current || error || !data?.deadline) return;
      const nextDeadline = syncDeadline(data);
      setDeadline(nextDeadline);
      setAnswers(data.answers);
      setIndex(data.answers.length);
      saveDraft({ attempt, index: data.answers.length, deadline: nextDeadline, answers: data.answers });
    }
    if (serverDeadline.current === undefined) void refresh();
    window.addEventListener('online', refresh);
    return () => {
      active = false;
      window.removeEventListener('online', refresh);
    };
  }, [attempt, score]);

  // Hamma savolga javob berilgach chiqish natijaga ta’sir qilmaydi, shuning uchun u hisoblanmaydi.
  useAwayReset(Boolean(attempt && score === undefined && index < attempt.questions.length), () => {
    if (!attempt || absence.current.notice) return;
    absence.current = { away, notice: away + 1 };
    setNotice(away + 1);
    saveDraft({ attempt, index, deadline, answers });
  }, at => {
    if (!storageKey) return;
    try {
      if (at === null) sessionStorage.removeItem(storageKey + ':hidden');
      else sessionStorage.setItem(storageKey + ':hidden', String(at));
    } catch { /* The active tab still enforces the limit. */ }
  });

  /** “Tanishdim va davom etish”: chiqish serverga yozilgachgina savol qaytadan ochiladi. */
  async function resumeTest() {
    if (!attempt) return;
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('econ_test_away', { target_attempt: attempt.id, seen: notice });
    setBusy(false);
    if (error || typeof data !== 'number') {
      setMessage(tr('Davom etib bo‘lmadi. Internetni tekshirib, qayta urining.'));
      return;
    }
    absence.current = { away: data, notice: 0 };
    setAway(data);
    setNotice(0);
    saveDraft({ attempt, index, deadline, answers });
  }

  useEffect(() => {
    if (!attempt || notice || index >= attempt.questions.length || !deadline) return;
    const tick = () => {
      if (attempt.deadline && serverDeadline.current === undefined) return;
      const millis = attempt.deadline ? serverDeadline.current! - performance.now() : deadline - Date.now();
      const remaining = Math.max(0, Math.ceil(millis / 1000));
      setSeconds(remaining);
      if (!remaining && !resolving.current && !document.hidden && navigator.onLine) {
        resolving.current = true;
        void advance(4);
      }
    };
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [attempt, index, deadline, notice]);

  useEffect(() => () => window.clearTimeout(pickTimer.current), []);

  /** Javob tanlanganda belgi ko‘rinib turadi, so‘ng savol silliq almashadi. */
  function choose(choice: number) {
    if (!attempt || notice || resolving.current || document.hidden || (attempt.deadline && serverDeadline.current === undefined)) return;
    resolving.current = true;
    if (attempt.deadline) {
      setPicked(choice);
      void advance(choice);
      return;
    }
    const final = Date.now() >= deadline ? 4 : choice;
    const nextAnswers = answers.map((value, position) => position === index ? final : value);
    setAnswers(nextAnswers);
    saveDraft({ attempt, answers: nextAnswers, index: index + 1, deadline: Date.now() + 90_520 });
    setPicked(choice);
    pickTimer.current = window.setTimeout(() => void advance(final), 520);
  }

  async function advance(choice: number) {
    if (!attempt) return;
    clockRevision.current++;
    const version = generation.current;
    window.clearTimeout(pickTimer.current);
    setPicked(null);
    let nextAnswers = answers.map((value, position) => position === index ? choice : value);
    let nextDeadline = Date.now() + 90_000;
    let nextIndex = index + 1;
    if (attempt.deadline) {
      const { data, error } = await supabase.rpc('econ_record_timed_answer_with_feedback', {
        attempt_id: attempt.id, question_index: index, choice,
      });
      if (version !== generation.current) return;
      if (error || !Array.isArray(data?.answers)) {
        setPicked(null);
        setMessage(tr('Javobni saqlab bo‘lmadi. Qayta urining.'));
        resolving.current = false;
        return;
      }
      setMessage('');
      nextAnswers = data.answers;
      nextIndex = nextAnswers.length;
      nextDeadline = syncDeadline(data);
      if (Number.isInteger(data.correctIndex) && nextIndex === index + 1) {
        setFeedback({ choice: nextAnswers[index], correct: data.correctIndex });
        await new Promise<void>(resolve => window.setTimeout(resolve, 2000));
        if (version !== generation.current) return;
        setFeedback(undefined);
      }
    }
    setAnswers(nextAnswers);
    setIndex(nextIndex);
    setDeadline(nextDeadline);
    setSeconds(Math.max(0, Math.ceil((nextDeadline - Date.now()) / 1000)));
    saveDraft({ attempt, answers: nextAnswers, index: nextIndex, deadline: nextDeadline });
    resolving.current = false;
  }

  async function startTest() {
    if (topicLocked) return;
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('econ_start_selected_test', {
      question_limit: effectiveCount === 'all' ? null : Number(effectiveCount),
      wanted_topic: topic ? Number(topic) : null,
    });
    setBusy(false);
    if (error) {
      setMessage(tr('Testni boshlashda xatolik yuz berdi.'));
      return;
    }
    if (!data?.questions?.length) {
      setMessage(tr('Bu tanlov uchun savol mavjud emas.'));
      return;
    }
    setAttempt(data);
    setPicked(null);
    setIndex(0);
    setSeconds(90);
    serverDeadline.current = undefined;
    const nextDeadline = data.deadline ? syncDeadline(data) : Date.now() + 90_000;
    const nextAnswers = data.deadline ? [] : data.questions.map(() => -1);
    resolving.current = false;
    setDeadline(nextDeadline);
    setAnswers(nextAnswers);
    absence.current = { away: 0, notice: 0 };
    setAway(0);
    setNotice(0);
    saveDraft({ attempt: data, index: 0, deadline: nextDeadline, answers: nextAnswers });
    setScore(undefined);
  }

  async function submitTest() {
    if (!attempt || document.hidden) return;
    const version = generation.current;
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('econ_submit_test', { attempt_id: attempt.id, answers });
    if (version !== generation.current) return;
    setBusy(false);
    if (error) setMessage(tr('Javoblarni yuborishda xatolik yuz berdi.'));
    else { saveDraft(); setScore(data); access.refresh(); }
  }

  async function importBank() {
    if (!file) return;
    setBusy(true);
    setMessage('');
    try {
      const items: unknown = JSON.parse(await file.text());
      if (!Array.isArray(items) || !items.length) throw new Error();
      const { data, error } = await supabase.rpc('econ_import_test_bank', { items });
      if (error) throw error;
      setMessage(tr('{0} ta savol bankka yozildi.', data));
    } catch {
      setMessage(tr('Savollar bankini yuklab bo‘lmadi. Fayl va admin ruxsatini tekshiring.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page">
      <PageHeader
        crumbs={[{ label: tr('Bosh sahifa'), to: paths.home }, { label: tr('Testlar') }]}
        title={tr('Iqtisodiyot nazariyasi testlari')}
        description={tr('Umumiy testni boshlang yoki bir mavzu bo‘yicha mashq qiling.')}
      />
      <div className="stack">
        {message && <p role="status">{message}</p>}
        {!user && <GuestTest initialTopic={initialTopic} />}
        {user && !attempt && (
          <Card title={tr('Testni boshlash')} subtitle={tr('Savollar bankini tanlang va testni boshlang')} className="test-start">
            <div className="stack">
              <label htmlFor="test-topic">{tr('Savollar banki')}</label>
              <select className="search-control" id="test-topic" value={topic} onChange={(event) => { setTopic(event.target.value); setCount('20'); }}>
                <option value="">{tr('Umumiy test')}</option>
                <option value="-1">{tr('1-semestr')}</option>
                <option value="-2">{tr('2-semestr')}</option>
                <optgroup label={tr('Mavzular')}>
                {topics.map((item) => <option key={item.id} value={item.globalOrder} disabled={!access.allows(item.globalOrder)}>
                  {item.globalOrder}. {item.title}{access.allows(item.globalOrder) ? '' : ' · ' + tr('Yopiq')}
                </option>)}
                </optgroup>
              </select>
              {!topicLocked && (
                <>
                  <label htmlFor="question-count">{tr('Savollar soni')}</label>
                  <select className="search-control" id="question-count" value={effectiveCount} onChange={event => setCount(event.target.value)}>
                    {countOptions.map(size => <option key={size} value={size}>{tr('{0} ta', size)}</option>)}
                    {(broad || available !== 45) && <option value="all">{tr('Barcha savollar')}{available !== undefined ? ' ' + tr('({0} ta)', available) : ""}</option>}
                  </select>
                  <p className="small muted">{tr('Jami vaqt: {0} daqiqa', Math.floor(totalSeconds / 60))}{' '}{totalSeconds % 60 ? ' ' + tr('{0} soniya', totalSeconds % 60) : ""}</p>
                </>
              )}
              <ul className="test-pills" aria-label={tr('Test shartlari')}>
                <li><ListChecks size={16} aria-hidden /> {selectedCount !== undefined ? tr('{0} ta savol', selectedCount) : tr('Barcha mavjud savollar')}</li>
                <li><Clock size={16} aria-hidden />{' '}{tr('Har bir savolga 90 soniya')}</li>
                <li><TimerOff size={16} aria-hidden />{' '}{tr('Vaqt tugasa — javob xato hisoblanadi')}</li>
                <li>{tr('Test paytida saytdan chiqmang: ikkinchi marta chiqilsa, natija rasmiy hisoblanmaydi')}</li>
              </ul>
              <Button disabled={busy || topicLocked} onClick={() => void startTest()}>{tr('Boshlash')}</Button>
            </div>
          </Card>
        )}
        {attempt && score === undefined && notice > 0 && (
          <Card className="test-away">
            <div role="alertdialog" aria-labelledby="test-away-title" aria-describedby="test-away-text" className="stack">
              <TriangleAlert size={40} aria-hidden />
              <h2 id="test-away-title">{notice < VOID_AFTER ? tr('Siz saytdan chiqib, yana qaytib kirdingiz') : tr('Siz saytdan ikkinchi marta chiqib ketdingiz')}</h2>
              <p id="test-away-text">{notice < VOID_AFTER
                ? tr('Shunday holat yana takrorlansa, test natijasi bekor qilinadi.')
                : tr('Testni oxirigacha ishlashingiz mumkin, lekin natija rasmiy hisoblanmaydi: 0 ball yoziladi, haqiqiy natijangiz qavs ichida ko‘rsatiladi.')}</p>
              <Button autoFocus disabled={busy} onClick={() => void resumeTest()}>{tr('Tanishdim va davom etish')}</Button>
            </div>
          </Card>
        )}
        {attempt && score === undefined && !notice && (
          <>
            {index < attempt.questions.length ? (
              <Card className="test-question" key={index}>
                <div className="test-meta"><strong>{index + 1} / {attempt.questions.length}</strong><span aria-label={tr('Qolgan vaqt')} className={seconds <= 15 ? 'is-urgent' : ''}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span></div>
                <div className="test-progress" aria-hidden><i style={{ width: (100 * index / attempt.questions.length) + '%' }} /></div>
                <TestCopyGuard>
                  <h2>{tr(attempt.questions[index].question)}</h2>
                  <div className="stack">
                  {attempt.questions[index].options.map((option, choice) => (
                    <button type="button" className={'test-option' + (feedback
                      ? choice === feedback.correct ? ' is-correct' : choice === feedback.choice ? ' is-incorrect' : ''
                      : picked === choice ? ' is-picked' : picked !== null ? ' is-dim' : '')}
                      key={index + '-' + choice} disabled={Boolean(feedback) || (picked !== null && picked !== choice)}
                      aria-pressed={(feedback?.choice ?? picked) === choice} onClick={() => choose(choice)}>
                      <b aria-hidden>{String.fromCharCode(65 + choice)}</b><span>{tr(option)}</span>
                    </button>
                  ))}
                  </div>
                  {feedback && <p role="status" className="test-answer-feedback">
                    {feedback.choice === feedback.correct ? tr('To‘g‘ri javob!') :
                      tr('{0} To‘g‘ri javob: {1}', feedback.choice === 4 ? tr('Vaqt tugadi.') : tr('Xato javob.'), tr(attempt.questions[index].options[feedback.correct]))}
                  </p>}
                </TestCopyGuard>
              </Card>
            ) : <Button disabled={busy} onClick={() => void submitTest()}>{tr('Natijani hisoblash')}</Button>}
          </>
        )}
        {attempt && score !== undefined && (
          <Card title={tr('Natija')} className="test-result">
            {away >= VOID_AFTER ? <>
              <div className="test-score is-void" role="img" aria-label={tr('Rasmiy natija 0, haqiqiy natija {0} / {1}', score, attempt.questions.length)}>
                <b>0</b><span>({score} / {attempt.questions.length})</span>
              </div>
              <p><strong>{tr('Saytdan ikki marta chiqqaningiz uchun natija rasmiy hisoblanmadi. Qavs ichida haqiqiy natijangiz ko‘rsatilgan.')}</strong></p>
            </> : <div className="test-score" role="img" aria-label={tr('Natija {0} foiz', Math.round(100 * score / attempt.questions.length))}>
              <b>{Math.round(100 * score / attempt.questions.length)}%</b><span>{score} / {attempt.questions.length}</span>
            </div>}
            <p>{tr('{0} ta to‘g‘ri · {1} ta xato', score, attempt.questions.length - score)}</p>
            <p>{tr('{0} ta belgilanmagan (xato hisoblandi)', answers.filter(choice => choice === 4).length)}</p>
            <Button onClick={() => setAttempt(undefined)}>{tr('Yangi test')}</Button>
          </Card>
        )}
        {user?.role === 'admin' && !attempt && (
          <Card title={tr('Savollar bankini yuklash')} className="test-bank">
            <div className="stack">
              <label htmlFor="test-bank-file">{tr('Tayyorlangan savollar banki (.json)')}</label>
              <input id="test-bank-file" type="file" accept=".json" onChange={(event) => setFile(event.target.files?.[0])} />
              <Button disabled={busy || !file} onClick={() => void importBank()}>{tr('Bankka yuklash')}</Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
import { GuestTest } from './GuestTest';
import { TopicAccessNotice, useTopicAccess } from '@/services/TopicAccess';
import { tr, useI18n } from '@/i18n';
import { useTexts } from '@/i18n/remote';
import { VOID_AFTER } from '@/services/testAttempts';
