import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth } from '@/services/auth/AuthContext';
import { supabase } from '@/services/supabase';
import { paths } from '@/navigation/paths';
import { debatePresets } from '@/data/debates';
import { catalogService } from '@/services/catalog.service';
import { LessonRoomNote, LessonWaiting, lessonRoomCode, rememberLessonRoom, useActiveLesson } from '@/modules/lessons/lessonRoom';
import './debate.css';
import { localized, sourceText, tr, useI18n } from '@/i18n';

type Phase = 'lobby' | 'vote' | 'floor' | 'judge' | 'revote' | 'finished';
type Speech = { id: string; name: string; side: number; agree: number; disagree: number };
type Debate = {
  code: string; host: boolean; question: string; options: string[]; phase: Phase;
  side: number | null; revoted: boolean; players: number; voted: number; revotedCount: number;
  results: number[] | null; finalResults: number[] | null; own: number | null; ownFinal: number | null; handUp: boolean;
  hands: { player: string; name: string; spoken: number }[] | null;
  roster: { id: string; name: string; done: boolean }[] | null;
  speech: { id: string; name: string; side: number; mine: boolean; rated: number; own: boolean | null; judges: number } | null;
  speeches: Speech[];
};
type Act = (operation: string, payload?: object) => void;

const colors = ['#276e59', '#c0453a', '#2b6cb0', '#b7791f'];
const letter = (i: number) => String.fromCharCode(65 + i);
const percent = (part: number, total: number) => (total ? Math.round((part * 100) / total) : 0);
/** Ko‘pchilik tasdiqlasa dalil qo‘llab-quvvatlanadi; teng yoki kam bo‘lsa rad etiladi. */
const supported = (speech: Speech) => speech.agree > speech.disagree;
const stages: Record<Phase, string> = localized({
  lobby: 'Talabalar qo‘shilmoqda', vote: '1-bosqich · Fikringizni tanlang', floor: '2-bosqich · Fikrni asoslash',
  judge: '2-bosqich · Auditoriya bahosi', revote: 'Yakuniy qayta ovoz', finished: 'Debat yakunlandi',
});

function errorText(message: string | undefined, operation: string) {
  if (message === 'Room unavailable' || operation === 'join') return tr('Xona topilmadi yoki debat tugagan.');
  if (message === 'Voting closed') return tr('Ovoz berish yopilgan.');
  if (message === 'Rating closed') return tr('Baholash yopilgan.');
  if (message === 'Speaker unavailable') return tr('Bu talaba qo‘lini tushirgan.');
  if (message === 'Invalid debate') return tr('Savol va kamida ikkita variantni to‘ldiring.');
  return tr('Amal bajarilmadi. Internetni tekshirib, qayta urining.');
}

export function DebatePage() {
  useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  return <DebateRoom key={(user?.id ?? 'guest') + ':' + (params.get('dars') ?? '')} />;
}

function DebateRoom() {
  useI18n();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const savedCode = params.get('xona')?.toUpperCase() ?? '';
  const [code, setCode] = useState(savedCode);
  const [debate, setDebate] = useState<Debate>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const locked = useRef(false);
  const sequence = useRef(0);
  const roomId = debate?.code;
  const lesson = useActiveLesson();
  const fromLesson = params.has('dars');
  const [rejected, setRejected] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const openedInLesson = lessonRoomCode(user?.id, 'debat', lesson);

  async function action(operation: string, payload: object = {}, target = roomId ?? code) {
    if (locked.current) return true;
    locked.current = true;
    let retry = false;
    const version = ++sequence.current;
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('econ_debate', { operation, room_code: target, payload });
    if (version === sequence.current) {
      if (error || !data) {
        // P0001 — server rad etdi; qolgan xatolar aloqa bilan bog‘liq.
        retry = error?.code !== 'P0001';
        setMessage(operation === 'join' && fromLesson && retry ? tr('Aloqa uzildi. Qayta ulanishga urinilmoqda.') : errorText(error?.message, operation));
      } else {
        if (operation === 'create' && user?.role === 'admin' && lesson) rememberLessonRoom(user.id, 'debat', lesson.id, (data as Debate).code);
        setDebate(data as Debate);
        setLost(false);
        if (operation === 'create' || operation === 'join') setParams(current => { const query = new URLSearchParams(current); query.set('xona', (data as Debate).code); return query; }, { replace: true });
      }
    }
    setBusy(false);
    locked.current = false;
    return retry;
  }

  // Havola yoki QR orqali kelgan talaba avtomatik qo‘shiladi; sahifa yangilansa xona tiklanadi.
  useEffect(() => {
    if (!user || savedCode.length !== 6 || roomId) return;
    let active = true;
    let timer = 0;
    void action('join', {}, savedCode).then(retry => {
      if (!active) return;
      // Darsdan kelgan talabada aloqa uzilsa, qayta uriniladi.
      if (retry && fromLesson) timer = window.setTimeout(() => setAttempt(count => count + 1), 2000);
      else setRejected(true);
    });
    return () => { active = false; window.clearTimeout(timer); };
  }, [user, savedCode, roomId, fromLesson, attempt]);

  useEffect(() => {
    if (!roomId || debate?.phase === 'finished') return;
    let active = true;
    let polling = false;
    async function refresh() {
      if (locked.current || polling || document.hidden) return;
      polling = true;
      const version = sequence.current;
      const { data, error } = await supabase.rpc('econ_debate', { operation: 'state', room_code: roomId });
      polling = false;
      if (!active || version !== sequence.current) return;
      setLost(Boolean(error || !data));
      if (!error && data) setDebate(data as Debate);
    }
    const timer = window.setInterval(refresh, 1500);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [roomId, debate?.phase]);

  const createForm = user?.role === 'admin' && <CreateForm busy={busy} create={(question, options) => void action('create', { question, options }, '')} />;
  const joinCard = <Card title={tr('Debatga qo‘shilish')}>
    <form className="stack" onSubmit={event => { event.preventDefault(); void action('join'); }}>
      <label htmlFor="debate-code">{tr('Xona kodi')}</label>
      <input id="debate-code" className="search-control" value={code} maxLength={6} autoCapitalize="characters"
        onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, ''))} />
      <Button type="submit" disabled={busy || code.length !== 6}>{tr('Qo‘shilish')}</Button>
    </form>
  </Card>;

  return <div className="container page stack">
    <PageHeader title={tr('Debat')} description={tr('Fikringizni tanlang, asoslang va boshqalarning dalilini baholang.')}
      crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('Debat') }]} />
    {!user ? <Card title={tr('Tizimga kirish')}><p>{tr('Debatga qatnashish uchun hisobingizga kiring.')}</p>
      <Button to={paths.login + (code ? '?debat=1&xona=' + encodeURIComponent(code) : '')}>{tr('Tizimga kirish')}</Button></Card>
      : !debate ? <>
        {lesson === undefined ? <p role="status">{tr('Yuklanmoqda…')}</p>
          : !lesson ? <>{createForm}{joinCard}</>
          : user.role === 'admin' ? <>
            {openedInLesson && <Card title={tr('Darsda ochilgan o‘yin')}>
              <Button variant="secondary" disabled={busy} onClick={() => void action('state', {}, openedInLesson)}>{tr('O‘yinga qaytish')}</Button>
            </Card>}
            {createForm}
          </> : <LessonWaiting joining={fromLesson && Boolean(savedCode) && !rejected} open={Boolean(savedCode) && !fromLesson}>{joinCard}</LessonWaiting>}
      </> : debate.host
        ? <Board debate={debate} lesson={openedInLesson === debate.code ? lesson : null} busy={busy} act={(op, payload) => void action(op, payload)} />
        : <Phone debate={debate} fromLesson={fromLesson} busy={busy} act={(op, payload) => void action(op, payload)} />}
    {lost && <p role="status">{tr('Aloqa uzildi. Qayta ulanishga urinilmoqda.')}</p>}
    {message && <p role="status">{message}</p>}
  </div>;
}

function CreateForm({ busy, create }: { busy: boolean; create: (question: string, options: string[]) => void }) {
  useI18n();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState([tr('Ha, qo‘shilaman'), tr('Yo‘q, qo‘shilmayman')]);
  const filled = options.filter(option => option.trim()).length;
  const topics = catalogService.getTopics().data.filter(item => debatePresets.some(preset => preset.topic === item.globalOrder));
  const [params] = useSearchParams();
  const [topic, setTopic] = useState(() => (topics.find(item => item.globalOrder === Number(params.get('mavzu'))) ?? topics[0]).globalOrder);
  function submit(event: FormEvent) {
    event.preventDefault();
    create(sourceText(question), options.map(sourceText));
  }
  return <Card title={tr('Yangi debat ochish')}>
    <form className="stack" onSubmit={submit}>
      <fieldset className="debate-presets">
        <legend>{tr('Tayyor debatlar · mavzuni va savolni tanlang, keyin “Debatni ochish” tugmasini bosing')}</legend>
        <select className="search-control" aria-label={tr('Debat mavzusi')} value={topic} onChange={event => setTopic(Number(event.target.value))}>
          {topics.map(item => <option key={item.id} value={item.globalOrder}>{item.globalOrder}. {item.title}</option>)}
        </select>
        {debatePresets.filter(preset => preset.topic === topic).map(preset => <button key={preset.title} type="button"
          className={question === preset.question ? 'is-on' : ''} aria-pressed={question === preset.question}
          onClick={() => { setQuestion(preset.question); setOptions([...preset.options]); }}>
          <small>{tr('{0}-mavzu', preset.topic)}</small><strong>{preset.title}</strong><span>{preset.question}</span>
        </button>)}
      </fieldset>
      <label>{tr('Asosiy masala')}
        <textarea className="search-control" rows={3} maxLength={500} value={question}
          placeholder={tr('Masalan: davlat asosiy oziq-ovqat narxlarini belgilashi kerakmi?')}
          onChange={event => setQuestion(event.target.value)} />
      </label>
      {options.map((option, i) => <label key={i}>{tr('{0} variant', letter(i))}
        <input className="search-control" maxLength={150} value={option}
          onChange={event => setOptions(options.map((entry, j) => (i === j ? event.target.value : entry)))} />
      </label>)}
      <div className="presentation-actions">
        {options.length < 4 && <Button type="button" variant="secondary" onClick={() => setOptions([...options, ''])}>{tr('Variant qo‘shish')}</Button>}
        {options.length > 2 && <Button type="button" variant="secondary" onClick={() => setOptions(options.slice(0, -1))}>{tr('Oxirgisini olib tashlash')}</Button>}
        <Button type="submit" disabled={busy || question.trim().length < 3 || filled < 2}>{tr('Debatni ochish')}</Button>
      </div>
    </form>
  </Card>;
}

/** Proyektorga chiqariladigan o‘qituvchi oynasi. */
function Board({ debate, lesson, busy, act }: { debate: Debate; lesson?: { code?: string } | null; busy: boolean; act: Act }) {
  useI18n();
  const root = useRef<HTMLDivElement>(null);
  const { phase, speech } = debate;
  const options = debate.options.map(option => tr(option));
  const link = window.location.href.split('#')[0] + '#' + paths.game('debat') + '?xona=' + debate.code;
  const qr = useMemo(() => {
    const image = qrcode(0, 'M');
    image.addData(link);
    image.make();
    return image.createDataURL(8, 16);
  }, [link]);
  const last = debate.speeches[0];

  return <div className="debate-board stack" ref={root}>
    <div className="debate-bar">
      {!lesson && <span>{tr('Xona kodi')}{' '}<strong className="debate-code">{debate.code}</strong></span>}
      <span>{tr('{0} ishtirokchi', debate.players)}</span>
      <Button variant="secondary" size="sm" onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void root.current?.requestFullscreen?.();
      }}>{tr('To‘liq ekran')}</Button>
    </div>
    <Steps phase={phase} />
    <p key={phase} className="debate-stage debate-in">{stages[phase]}</p>
    <h2 className="debate-question">{tr(debate.question)}</h2>

    {phase === 'lobby' && lesson && <LessonRoomNote code={lesson.code} />}
    {phase === 'lobby' && !lesson && <div className="debate-join">
      <img src={qr} alt={tr('Debatga qo‘shilish uchun QR-kod')} />
      <p>{tr('Telefon kamerasi bilan QR-kodni skanerlang yoki saytda')}{' '}<strong>{tr('O‘yinlar → Debat')}</strong>{' '}{tr('bo‘limiga kirib, kodni yozing.')}</p>
    </div>}
    {(phase === 'lobby' || phase === 'vote') && <ul className="debate-options">
      {options.map((option, i) => <li key={i} style={{ borderColor: colors[i] }}><b style={{ background: colors[i] }}>{letter(i)}</b>{option}</li>)}
    </ul>}
    {phase === 'vote' && <Ring done={debate.voted} total={debate.players} label={tr('kishi ovoz berdi')} />}
    {phase === 'revote' && <Ring done={debate.revotedCount} total={debate.players} label={tr('kishi qayta ovoz berdi')} />}
    {(phase === 'lobby' || phase === 'vote' || phase === 'revote') && <ul className="debate-roster" aria-label={tr('Ishtirokchilar')}>
      {debate.roster?.map(person => <li key={person.id} className={phase !== 'lobby' && person.done ? 'is-done' : ''}>
        {phase !== 'lobby' && person.done ? '✓ ' : ''}{person.name}
      </li>)}
    </ul>}
    {phase !== 'lobby' && phase !== 'vote' && debate.results && <Results title={tr('Boshlang‘ich fikrlar')} options={options} counts={debate.results} />}
    {debate.finalResults && <Results title={tr('Debatdan keyingi fikrlar')} options={options} counts={debate.finalResults} />}

    {phase === 'floor' && <div className="stack">
      {last && <Verdict key={last.id} speech={last} />}
      <p><strong>{tr('Qaysi variant himoyachilari so‘zga chiqadi?')}</strong></p>
      <div className="presentation-actions">
        {options.map((option, i) => <Button key={i} disabled={busy} variant={debate.side === i ? 'primary' : 'secondary'}
          onClick={() => act('side', { side: i })}>{letter(i)} · {option}</Button>)}
      </div>
      {debate.side != null && <Card title={tr('{0} variant · so‘z so‘raganlar', letter(debate.side))}>
        <div className="stack">
          {debate.hands?.length ? debate.hands.map(hand => <div key={hand.player} className="debate-hand">
            <span>✋ {hand.name}{hand.spoken > 0 && ' ' + tr('· oldin {0} marta chiqqan', hand.spoken)}</span>
            <Button size="sm" disabled={busy} onClick={() => act('call', { player: hand.player })}>{tr('So‘z berish')}</Button>
          </div>) : <p>{tr('Hali hech kim qo‘l ko‘tarmadi.')}</p>}
          <Button variant="secondary" disabled={busy} onClick={() => act('call')}>{tr('Telefonsiz turgan talabaga so‘z berish')}</Button>
        </div>
      </Card>}
    </div>}

    {phase === 'judge' && speech && <div className="debate-speaker" style={{ borderColor: colors[speech.side] }}>
      <span className="debate-mic" style={{ background: colors[speech.side] }} aria-hidden>🎤</span>
      <p>{tr('So‘zda')}</p>
      <h3>{speech.name}</h3>
      <p>{letter(speech.side)} · {options[speech.side]}</p>
      <Stopwatch key={speech.id} />
      <Ring done={speech.rated} total={speech.judges} label={tr('tinglovchi baholadi')} />
      <Button disabled={busy} onClick={() => act('end_speech')}>{tr('Bahoni yopib, natijani ko‘rsatish')}</Button>
    </div>}

    <Outcome debate={debate} />
    <SpeechList debate={debate} />

    <div className="presentation-actions">
      {phase === 'lobby' && <Button disabled={busy || debate.players === 0} onClick={() => act('open_vote')}>{tr('Ovoz berishni boshlash')}</Button>}
      {phase === 'vote' && <Button disabled={busy || debate.voted === 0} onClick={() => act('close_vote')}>{tr('Ovozni yopib, foizlarni ko‘rsatish')}</Button>}
      {phase === 'floor' && !debate.revoted && <Button variant="secondary" disabled={busy} onClick={() => act('open_revote')}>{tr('Yakuniy qayta ovoz')}</Button>}
      {phase !== 'finished' && <Button variant="secondary" disabled={busy}
        onClick={() => { if (window.confirm(tr('Debat yakunlansinmi?'))) act('finish'); }}>{tr('Debatni yakunlash')}</Button>}
      {phase === 'finished' && <Button to={paths.games} variant="secondary">{tr('O‘yinlarga qaytish')}</Button>}
    </div>
  </div>;
}

/** Talabaning telefon oynasi. */
function Phone({ debate, fromLesson, busy, act }: { debate: Debate; fromLesson: boolean; busy: boolean; act: Act }) {
  useI18n();
  const { phase, speech, side } = debate;
  const options = debate.options.map(option => tr(option));
  const voting = phase === 'vote' || phase === 'revote';
  const chosen = phase === 'revote' ? debate.ownFinal : debate.own;
  const mySide = side != null && debate.own === side;
  return <div className="stack">
    <Steps phase={phase} />
    <Card key={phase} className="debate-in" title={stages[phase]} subtitle={fromLesson ? undefined : tr('Xona {0}', debate.code)}>
      <div className="stack">
        <p className="debate-phone-question"><strong>{tr(debate.question)}</strong></p>
        {phase === 'lobby' && <><Waiting /><p role="status">{tr('Qo‘shildingiz. O‘qituvchi ovoz berishni boshlashini kuting.')}</p></>}
        {voting && <>
          {options.map((option, i) => <button key={i} type="button" className={'debate-choice' + (chosen === i ? ' is-on' : chosen != null ? ' is-off' : '')}
            style={{ '--side': colors[i] } as CSSProperties}
            aria-pressed={chosen === i} disabled={busy} onClick={() => { buzz(); act('vote', { choice: i }); }}>
            <b>{chosen === i ? '✓' : letter(i)}</b><span>{option}</span>
          </button>)}
          <p role="status">{chosen == null ? tr('Bitta variantni tanlang.') : tr('Tanlovingiz qabul qilindi. Ovoz yopilguncha o‘zgartirishingiz mumkin.')}</p>
        </>}
        {!voting && debate.own != null && <p>{tr('Sizning fikringiz:')}{' '}<strong>{letter(debate.own)} · {options[debate.own]}</strong></p>}
        {phase === 'floor' && (side == null ? <p role="status">{tr('O‘qituvchi variantni tanlashini kuting.')}</p>
          : <p role="status">{tr('Hozir {0} variant himoyachilari so‘zga chiqadi.', letter(side))}</p>)}
        {(phase === 'floor' || phase === 'judge') && mySide && !speech?.mine &&
          <Button className={debate.handUp ? 'debate-hand-up' : ''} disabled={busy} variant={debate.handUp ? 'secondary' : 'primary'} onClick={() => { buzz(); act('hand', { up: !debate.handUp }); }}>
            {debate.handUp ? tr('Qo‘lni tushirish') : tr('✋ So‘zga chiqmoqchiman')}
          </Button>}
        {phase === 'floor' && debate.speeches[0] && <Verdict key={debate.speeches[0].id} speech={debate.speeches[0]} />}
        {phase === 'judge' && speech && (speech.mine ? <><span className="debate-mic" style={{ background: colors[speech.side] }} aria-hidden>🎤</span>
          <p role="status"><strong>{tr('So‘z sizda.')}</strong>{' '}{tr('O‘rningizdan turib, fikringizni asoslang.')}</p></>
          : <>
            <p><strong>{speech.name}</strong>{' '}{tr('gapirmoqda. Tinglang va dalilni baholang:')}</p>
            <div className="debate-judge">
              <button type="button" className={'debate-yes' + (speech.own === true ? ' is-on' : '')} aria-pressed={speech.own === true}
                disabled={busy} onClick={() => { buzz(); act('rate', { speech: speech.id, agree: true }); }}><i aria-hidden>👍</i>{tr('Tasdiqlayman')}</button>
              <button type="button" className={'debate-no' + (speech.own === false ? ' is-on' : '')} aria-pressed={speech.own === false}
                disabled={busy} onClick={() => { buzz(); act('rate', { speech: speech.id, agree: false }); }}><i aria-hidden>👎</i>{tr('Tasdiqlamayman')}</button>
            </div>
            {speech.own != null && <p role="status">{tr('Bahoingiz qabul qilindi.')}</p>}
          </>)}
      </div>
    </Card>
    {!voting && debate.results && <Results title={tr('Boshlang‘ich fikrlar')} options={options} counts={debate.results} />}
    {debate.finalResults && <Results title={tr('Debatdan keyingi fikrlar')} options={options} counts={debate.finalResults} />}
    <Outcome debate={debate} />
    <SpeechList debate={debate} />
    {phase === 'finished' && <Button to={paths.games} variant="secondary">{tr('O‘yinlarga qaytish')}</Button>}
  </div>;
}

const buzz = () => { navigator.vibrate?.(30); };
const steps = localized(['Qo‘shilish', 'Ovoz', 'Debat', 'Xulosa']);
const stepOf: Record<Phase, number> = { lobby: 0, vote: 1, floor: 2, judge: 2, revote: 2, finished: 3 };

function Steps({ phase }: { phase: Phase }) {
  useI18n();
  return <ol className="debate-steps" aria-label={tr('Debat bosqichlari')}>
    {steps.map((step, i) => <li key={step} aria-current={i === stepOf[phase] ? 'step' : undefined}
      className={i < stepOf[phase] ? 'is-past' : i === stepOf[phase] ? 'is-now' : ''}>{step}</li>)}
  </ol>;
}

function Ring({ done, total, label }: { done: number; total: number; label: string }) {
  useI18n();
  return <div className="debate-ring-row">
    <div className="debate-ring" style={{ '--p': percent(done, total) } as CSSProperties} aria-hidden>
      <span key={done} className="debate-pop">{done}</span>
    </div>
    <p className="debate-count" role="status">{done} / {total} {label}</p>
  </div>;
}

function CountUp({ value }: { value: number }) {
  useI18n();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const from = performance.now();
    const step = (time: number) => {
      const part = Math.min(1, Math.max(0, (time - from) / 900));
      setShown(Math.round(value * part));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}%</>;
}

function Stopwatch() {
  useI18n();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const from = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - from) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <p className="debate-clock">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>;
}

function Verdict({ speech }: { speech: Speech }) {
  useI18n();
  const yes = supported(speech);
  return <div className={'debate-stamp ' + (yes ? 'is-supported' : 'is-rejected')} role="status">
    <span aria-hidden>{yes ? '👍' : '👎'}</span>
    <p className="debate-verdict">{tr('{0} dalili', speech.name)}{' '}{yes ? tr('qo‘llab-quvvatlandi') : tr('rad etildi')}</p>
    <p>👍 {speech.agree} · 👎 {speech.disagree}</p>
  </div>;
}

function Waiting() {
  useI18n();
  return <div className="debate-waiting" aria-hidden><i /><i /><i /></div>;
}

function Confetti() {
  useI18n();
  return <div className="debate-confetti" aria-hidden>
    {Array.from({ length: 60 }, (_, i) => <i key={i} style={{
      left: (i * 37) % 100 + '%', background: colors[i % colors.length],
      animationDelay: (i % 12) * 0.12 + 's', animationDuration: 2.4 + (i % 5) * 0.35 + 's',
    }} />)}
  </div>;
}

/** Variantlar hisobi; debat yakunlanganda qo‘llangan dalili ko‘p variant tasdiqlanadi. */
function Outcome({ debate }: { debate: Debate }) {
  useI18n();
  const { speeches, phase } = debate;
  const options = debate.options.map(option => tr(option));
  const finished = phase === 'finished';
  if (!speeches.length && !finished) return null;
  const tally = options.map((_, i) => {
    const own = speeches.filter(speech => speech.side === i);
    return { yes: own.filter(supported).length, total: own.length };
  });
  const best = Math.max(...tally.map(row => row.yes));
  const leaders = tally.flatMap((row, i) => (row.yes === best ? [i] : []));
  const winner = finished && best > 0 && leaders.length === 1 ? leaders[0] : null;
  return <section className="debate-results" aria-label={tr('Debat hisobi')}>
    <h3>{finished ? tr('Debat xulosasi') : tr('Debat hisobi')}</h3>
    {winner != null && <Confetti />}
    {finished && <p className="debate-verdict debate-pop" role="status">
      {winner != null ? <>{tr('✅ Tasdiqlangan variant · {0} · {1}', letter(winner), options[winner])}</>
        : best === 0 ? tr('Hech bir dalil qo‘llab-quvvatlanmadi. Variant tasdiqlanmadi.')
        : tr('Durang · qo‘llangan dalillar soni teng. Variant tasdiqlanmadi.')}
    </p>}
    <ul className="debate-options">
      {options.map((option, i) => <li key={i} className={winner === i ? 'is-winner' : ''} style={{ borderColor: colors[i] }}>
        <b style={{ background: colors[i] }}>{letter(i)}</b>
        <span>{option}<br /><strong key={tally[i].yes} className="debate-pop">{tr('{0} ta dalil qo‘llandi', tally[i].yes)}</strong>{' '}{tr('· {0} ta rad etildi', tally[i].total - tally[i].yes)}</span>
      </li>)}
    </ul>
  </section>;
}

function Results({ title, options, counts }: { title: string; options: string[]; counts: number[] }) {
  useI18n();
  const total = counts.reduce((sum, value) => sum + value, 0);
  return <section className="debate-results" aria-label={title}>
    <h3>{title} <small>{tr('{0} ta ovoz', total)}</small></h3>
    {options.map((option, i) => <div key={i} className="debate-result">
      <div><span>{letter(i)} · {option}</span><strong>{total ? <CountUp value={percent(counts[i], total)} /> : '—'}</strong></div>
      <div className="debate-track"><i style={{ width: percent(counts[i], total) + '%', background: colors[i] }} /></div>
    </div>)}
  </section>;
}

function SpeechList({ debate }: { debate: Debate }) {
  useI18n();
  if (!debate.speeches.length) return null;
  return <section className="debate-results" aria-label={tr('Aytilgan dalillar')}>
    <h3>{tr('Aytilgan dalillar')}</h3>
    {debate.speeches.map(speech => {
      const total = speech.agree + speech.disagree;
      return <div key={speech.id} className="debate-result">
        <div><span>{letter(speech.side)} · {speech.name} · <b className={supported(speech) ? 'is-supported' : 'is-rejected'}>{supported(speech) ? tr('Qo‘llab-quvvatlandi') : tr('Rad etildi')}</b></span>
          <strong>{total ? '👍 ' + percent(speech.agree, total) + '% · 👎 ' + percent(speech.disagree, total) + '%' : '—'}</strong></div>
        <div className={'debate-track' + (total ? ' debate-track--rated' : '')}><i style={{ width: percent(speech.agree, total) + '%' }} /></div>
      </div>;
    })}
  </section>;
}
