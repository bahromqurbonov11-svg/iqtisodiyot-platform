import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, ClipboardCheck, Gamepad2, Presentation, Users, type LucideIcon } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { AccessGate } from '@/layouts/AccessGate';
import { ConceptCards } from '@/modules/catalog/ConceptCards';
import { TopicDiagram } from '@/modules/catalog/TopicDiagram';
import { topicVisuals } from '@/modules/catalog/TopicsPage';
import { topicConcepts } from '@/data/topicConcepts';
import { paths } from '@/navigation/paths';
import { useAuth } from '@/services/auth/AuthContext';
import { catalogService } from '@/services/catalog.service';
import { lessonCall } from '@/services/lessonNow';
import { intlLocale, localized, tr, useI18n } from '@/i18n';
import { LessonGradesCard, TeacherLessonTest } from './LessonTest';
import { TeacherLessonSlides } from './LessonSlides';
import type { Lesson, Student } from './LiveLesson';
import './lesson-console.css';

/** Hamma bir xonada o‘ynaydigan o‘yinlar: o‘qituvchi oynasi shu sahifaning ichida ochiladi. */
const rooms = {
  jonli: lazy(async () => ({ default: (await import('@/modules/games/LiveGamesPage')).LiveGamesPage })),
  battle: lazy(async () => ({ default: (await import('@/modules/games/LiveGamesPage')).BattlePage })),
  debat: lazy(async () => ({ default: (await import('@/modules/games/DebatePage')).DebatePage })),
};
type Room = keyof typeof rooms;
const isRoom = (value: string): value is Room => value in rooms;
const roomGames = localized([
  { slug: 'jonli', title: 'Jonli aralash o‘yin', text: 'Test, moslashtirish va grafik raundlari' },
  { slug: 'battle', title: 'Battle', text: 'Tezlik uchun bonusli musobaqa' },
  { slug: 'debat', title: 'Debat', text: 'Fikrni tanlash va himoya qilish' },
]);
/** Har bir talaba o‘z telefonida o‘zi o‘ynaydigan o‘yinlar. */
const soloGames = localized([
  { slug: 'moslashtirish', title: 'Tushunchalarni moslashtirish', text: 'Tanlangan mavzu bo‘yicha' },
  { slug: 'vaziyatli-qaror', title: 'Vaziyatni tahlil qiling', text: 'Tanlangan mavzu bo‘yicha' },
  { slug: 'grafikni-boshqar', title: 'Grafikni boshqar', text: 'Bozor muvozanati' },
  { slug: 'mergan', title: 'Mergan', text: 'Savolli tezkor o‘yin' },
  { slug: 'marraga-yugurish', title: 'Marraga yugurish', text: 'Savolli tezkor o‘yin' },
  { slug: 'yaim-detektivi', title: 'YaIM detektivi', text: '13-mavzu' },
  { slug: 'iqtisodiy-zarbalar', title: 'Iqtisodiy zarbalar', text: '14-mavzu' },
]);
/** Talabalar jamoa bo‘lib, doskadagi ekranga qarab o‘ynaydi. */
const boardGames = localized([
  { slug: 'dars-rejimi', title: 'Atama bellashuvi', text: 'Guruhlar, ball jadvali va taymer' },
  { slug: 'biznes-yolak', title: 'Biznes yo‘lak', text: 'Jamoalar biznes qarorlarini tanlaydi' },
]);
const gameTitle = (slug?: string) => [...roomGames, ...soloGames].find(item => item.slug === slug)?.title ?? '';

const sections: { id: string; label: string; icon: LucideIcon; hint?: string }[] = localized([
  { id: 'mavzu', label: 'Mavzu', icon: BookOpen, hint: 'Hammaga ochiladi' },
  { id: 'slaydlar', label: 'Slaydlar', icon: Presentation, hint: 'Hammaga ochiladi' },
  { id: 'test', label: 'Test', icon: ClipboardCheck },
  { id: 'oyinlar', label: 'O‘yinlar', icon: Gamepad2 },
  { id: 'talabalar', label: 'Talabalar', icon: Users },
]);

export function LessonConsole() {
  const { user } = useAuth();
  return user?.role === 'admin' ? <Console key={user.id} /> : <AccessGate required="admin" />;
}

function Console() {
  useI18n();
  const [lesson, setLesson] = useState<Lesson | null>();
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // Buyruqdan oldin yuborilgan so‘rovning javobi ekranni eski holatga qaytarmasligi kerak.
  const version = useRef(0);
  const acting = useRef(false);

  useEffect(() => {
    let mounted = true;
    let pending = false;
    async function load() {
      if (pending || acting.current || document.hidden) return;
      pending = true;
      const asked = version.current;
      const { data, error } = await lessonCall('report');
      pending = false;
      if (!mounted || asked !== version.current) return;
      setLost(Boolean(error));
      if (!error) setLesson(data?.id ? data as Lesson : null);
    }
    void load();
    const timer = window.setInterval(load, 2000);
    document.addEventListener('visibilitychange', load);
    return () => { mounted = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, []);

  const act = useCallback(async (action: 'open' | 'end' | 'show', payload: object = {}) => {
    if (acting.current) return false;
    acting.current = true;
    version.current += 1;
    setBusy(true);
    setMessage('');
    const { data, error } = await lessonCall(action, payload);
    acting.current = false;
    setBusy(false);
    if (error) {
      setMessage(error.message === 'Test already open' ? tr('Hozir test ketmoqda. Avval testni yakunlang.')
        : error.message === 'Room unavailable' ? tr('Bu o‘yin yakunlangan. Yangisini oching.')
        : action === 'open' ? tr('Amal bajarilmadi. Kod band bo‘lsa, boshqa kod tanlang.')
        : tr('Amal bajarilmadi. Internetni tekshirib, qayta urining.'));
      return false;
    }
    setLost(false);
    setLesson(data?.id ? data as Lesson : null);
    return true;
  }, []);

  return <div className="lesson-console">
    {lesson === undefined ? <p className="lesson-console__loading" role="status">{lost ? tr('Aloqa tiklanishi kutilmoqda.') : tr('Yuklanmoqda…')}</p>
      : lesson === null ? <LessonStart busy={busy} message={message} start={(topic, code) => void act('open', { topic, code })} />
      : <LessonControl key={lesson.id} lesson={lesson} lost={lost} busy={busy} message={message} act={act} />}
  </div>;
}

/* ------------------------------ DARSNI BOSHLASH ------------------------------ */

function LessonStart({ busy, message, start }: { busy: boolean; message: string; start: (topic: number, code: string) => void }) {
  useI18n();
  const topics = catalogService.getTopics().data;
  const [topic, setTopic] = useState<number>();
  const [code, setCode] = useState(() => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  const chosen = topics.find(item => item.globalOrder === topic);
  return <>
    <header className="lesson-console__bar">
      <a className="lesson-console__back" href={'#' + paths.admin}><ArrowLeft size={18} aria-hidden />{tr('Panelga qaytish')}</a>
      <h1>{tr('Jonli mashg‘ulot')}</h1>
    </header>
    <main className="lesson-start stack">
      <form className="stack" onSubmit={event => { event.preventDefault(); if (topic) start(topic, code); }}>
        <h2>{tr('Bugungi mavzuni tanlang')}</h2>
        {catalogService.getSubject().data.parts.map(part => <fieldset key={part.id} className="lesson-topics">
          <legend>{part.title}</legend>
          {topics.filter(item => item.partId === part.id).map(item => <label key={item.id} className={topic === item.globalOrder ? 'is-on' : ''}>
            <input type="radio" name="topic" checked={topic === item.globalOrder} onChange={() => setTopic(item.globalOrder)} />
            <b>{item.globalOrder}</b><span>{item.title}</span>
          </label>)}
        </fieldset>)}
        <div className="lesson-start__go">
          <p>{chosen ? <><strong>{chosen.globalOrder}. {chosen.title}</strong>{' '}{tr('Dars boshlangach, shu mavzu hammaning ekranida ochiladi.')}</> : tr('Mavzu tanlanmagan')}</p>
          <label>{tr('Dars kodi')}{' '}<input className="search-control" inputMode="numeric" maxLength={6} value={code}
            onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label>
          <Button type="submit" size="lg" disabled={busy || !topic || code.length !== 6}>{tr('Darsni boshlash')}</Button>
        </div>
        {message && <p role="alert">{message}</p>}
      </form>
      <LessonGradesCard />
    </main>
  </>;
}

/* ------------------------------ DARSNI BOSHQARISH ------------------------------ */

function LessonControl({ lesson, lost, busy, message, act }: {
  lesson: Lesson; lost: boolean; busy: boolean; message: string;
  act: (action: 'end' | 'show', payload?: object) => Promise<boolean>;
}) {
  useI18n();
  const [params, setParams] = useSearchParams();
  const [ending, setEnding] = useState(false);
  const [testRunning, setTestRunning] = useState(false);
  const wanted = params.get('bolim') ?? 'mavzu';
  const panel = isRoom(wanted) || sections.some(item => item.id === wanted) ? wanted : 'mavzu';
  const topics = catalogService.getTopics().data;
  const topic = topics.find(item => item.globalOrder === lesson.topic);
  const number = topic?.globalOrder ?? 1;
  const screen = lesson.screen ?? undefined;
  const online = lesson.students.filter(student => student.online).length;
  const away = lesson.students.filter(student => !student.online);
  /** Hozir talabalar ekranida turgan xona o‘yini. */
  const liveRoom = lesson.game?.kind ?? (screen?.kind === 'room' ? screen.slug : undefined);
  // O‘yinni o‘qituvchining ochiq oynasi yuritadi: talabalar o‘ynayotganda boshqa bo‘limga qaralsa ham, u yashirin holda ishlab turadi.
  const mounted = isRoom(panel) ? panel : liveRoom && liveRoom === params.get('oyin') && isRoom(liveRoom) ? liveRoom : undefined;
  const RoomGame = mounted && rooms[mounted];

  const go = useCallback((next: string) => setParams(current => {
    const query = new URLSearchParams(current);
    query.set('bolim', next);
    if (isRoom(next)) {
      if (query.get('oyin') !== next) query.delete('xona');
      query.set('oyin', next);
    }
    query.set('mavzu', String(number));
    return query;
  }, { replace: true }), [setParams, number]);
  const running = useCallback((value: boolean) => {
    setTestRunning(value);
    if (value) go('test');
  }, [go]);

  async function open(section: string) {
    if (section === 'mavzu' || section === 'slaydlar') {
      if (!topic) { go('mavzu'); return; }
      const kind = section === 'mavzu' ? 'topic' : 'slides';
      if (screen?.kind !== kind && !await act('show', { kind, topic: number })) return;
    }
    go(section);
  }

  const status = testRunning ? tr('Test') : lesson.game ? gameTitle(lesson.game.kind)
    : screen?.kind === 'topic' ? tr('Mavzu oynasi') : screen?.kind === 'slides' ? tr('Slaydlar')
    : screen ? gameTitle(screen.slug) : tr('Oxirgi mashg‘ulot natijasi');

  return <>
    <header className="lesson-console__bar">
      <a className="lesson-console__back" href={'#' + paths.admin}><ArrowLeft size={18} aria-hidden />{tr('Panelga qaytish')}</a>
      <h1>{topic ? topic.globalOrder + '. ' + topic.title : tr('Jonli mashg‘ulot')}</h1>
      <LessonClock startedAt={lesson.startedAt} serverNow={lesson.serverNow} />
      <p className="lesson-console__code">{tr('Dars kodi')}{' '}<strong>{lesson.code}</strong></p>
      {ending ? <div className="lesson-console__end" role="group" aria-label={tr('Darsni yakunlash')}>
        <Button size="sm" variant="accent" disabled={busy} onClick={() => void act('end')}>{tr('Ha, yakunlansin')}</Button>
        <Button size="sm" variant="light" onClick={() => setEnding(false)}>{tr('Davom etish')}</Button>
      </div> : <Button size="sm" variant="light" onClick={() => setEnding(true)}>{tr('Darsni yakunlash')}</Button>}
    </header>
    <nav className="lesson-console__nav" aria-label={tr('Darsni boshqarish')}>{sections.map(({ id, label, icon: Icon, hint }) => {
      const current = panel === id || (id === 'oyinlar' && isRoom(panel));
      return <button key={id} type="button" aria-current={current || undefined}
        disabled={busy || (testRunning && Boolean(hint))} onClick={() => void open(id)}>
        <Icon size={22} aria-hidden /><span>{label}{id === 'talabalar' && ' · ' + online + '/' + lesson.students.length}
          {hint && <small>{hint}</small>}</span>
      </button>;
    })}</nav>
    <main className="lesson-console__main">
      <p className="lesson-console__status" role="status">{lost ? tr('Aloqa tiklanishi kutilmoqda.')
        : <>{tr('Talabalar ekranida')}: <strong>{status}</strong></>}</p>
      {!lost && away.length > 0 && panel !== 'talabalar' && <p className="lesson-console__away" aria-live="polite">
        {tr('{0} — saytda ko‘rinmayapti.', away.slice(0, 4).map(student => student.name).join(', ') + (away.length > 4 ? ' +' + (away.length - 4) : ''))}</p>}
      {message && <p className="lesson-console__message" role="alert">{message}</p>}

      {panel === 'mavzu' && <TopicPanel number={topic?.globalOrder} busy={busy || testRunning}
        change={next => void act('show', { kind: 'topic', topic: next })} />}
      {panel === 'slaydlar' && <div className="stack">
        <TeacherLessonSlides key={number} topic={number} screen={screen} />
        {screen?.kind !== 'slides' && !testRunning && <div><Button disabled={busy} onClick={() => void act('show', { kind: 'slides', topic: number })}>
          {tr('Slaydlarni talabalar ekranida ochish')}</Button></div>}
      </div>}
      <div className="stack" hidden={panel !== 'test'}>
        <TeacherLessonTest students={lesson.students.length} topic={number} onRunning={running} />
      </div>
      {panel === 'oyinlar' && <GamesPanel lesson={lesson} blocked={busy || testRunning} go={go}
        show={payload => void act('show', { topic: number, ...payload })} liveRoom={liveRoom} />}
      {RoomGame && <div className="lesson-console__game" hidden={panel !== mounted}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={16} aria-hidden />} onClick={() => go('oyinlar')}>{tr('Barcha o‘yinlar')}</Button>
        {testRunning ? <p role="status">{tr('Hozir test ketmoqda. Avval testni yakunlang.')}</p>
          : <Suspense fallback={<p role="status">{tr('Yuklanmoqda…')}</p>}><RoomGame key={mounted} /></Suspense>}
      </div>}
      {panel === 'talabalar' && <StudentsPanel students={lesson.students} code={lesson.code} />}
    </main>
  </>;
}

function LessonClock({ startedAt, serverNow }: { startedAt?: string; serverNow?: string }) {
  const [now, setNow] = useState(Date.now);
  const offset = useRef(0);
  if (serverNow) offset.current = Date.parse(serverNow) - Date.now();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);
  if (!startedAt) return null;
  return <p className="lesson-console__clock">{tr('{0} daqiqa o‘tdi', Math.max(0, Math.floor((now + offset.current - Date.parse(startedAt)) / 60000)))}</p>;
}

function TopicPanel({ number, busy, change }: { number?: number; busy: boolean; change: (topic: number) => void }) {
  useI18n();
  const topics = catalogService.getTopics().data;
  const topic = topics.find(item => item.globalOrder === number);
  const [next, setNext] = useState(number ?? 1);
  const picker = <form className="lesson-change" onSubmit={event => { event.preventDefault(); change(next); }}>
    <label>{tr('Mavzu')}<select className="search-control" value={next} onChange={event => setNext(Number(event.target.value))}>
      {topics.map(item => <option key={item.id} value={item.globalOrder}>{item.globalOrder}. {item.title}</option>)}</select></label>
    <Button type="submit" disabled={busy || next === number}>{tr('Hammaga ochish')}</Button>
  </form>;
  if (!topic) return <Card title={tr('Mavzuni tanlang')}>{picker}</Card>;
  return <div className="stack">
    <div className="lesson-topic">
      <Card title={tr('Mavzu rejasi')}><ol className="plan">{topic.subtopics.map((item, i) => <li key={item}><span>{i + 1}</span>{item}</li>)}</ol></Card>
      <Card title={tr('{0}-mavzu · tasvir', topic.globalOrder)} subtitle={tr('Qadamni bossangiz, tushuntirish almashadi')}>
        <TopicDiagram key={topic.id} topicNumber={topic.globalOrder} visual={topicVisuals[topic.globalOrder - 1]} /></Card>
    </div>
    <Card title={tr('Asosiy tushunchalar')}><ConceptCards key={topic.id} concepts={topicConcepts[topic.globalOrder - 1]} /></Card>
    <details className="lesson-other"><summary>{tr('Mavzuni almashtirish')}</summary>{picker}</details>
  </div>;
}

type GameItem = { slug: string; title: string; text: string };

function GamesPanel({ lesson, blocked, go, show, liveRoom }: {
  lesson: Lesson; blocked: boolean; go: (panel: string) => void; show: (payload: object) => void; liveRoom?: string;
}) {
  useI18n();
  const solo = lesson.screen?.kind === 'game' ? lesson.screen.slug : undefined;
  const tile = (item: GameItem, on: boolean, action: string, run: () => void) =>
    <li key={item.slug} className={on ? 'is-on' : ''}>
      <div><strong>{item.title}</strong><small>{on ? tr('Hozir talabalar ekranida') : item.text}</small></div>
      <Button size="sm" variant={on ? 'secondary' : 'primary'} disabled={blocked} onClick={run} >{action}</Button>
    </li>;
  return <div className="stack">
    {blocked && <p role="status">{tr('Test yakunlangach, o‘yin ochish mumkin.')}</p>}
    {lesson.room && lesson.room.kind !== liveRoom && <Card title={tr('To‘xtatib turilgan o‘yin: {0}', gameTitle(lesson.room.kind))}>
      <Button disabled={blocked} onClick={() => { show({ kind: 'room' }); go(lesson.room!.kind); }}>{tr('O‘yinni talabalar ekraniga qaytarish')}</Button>
    </Card>}
    <Card title={tr('Hamma birga o‘ynaydi')} subtitle={tr('Siz boshqarasiz, o‘yin talabalar telefonida o‘zi ochiladi.')}>
      <ul className="lesson-games">{roomGames.map(item => tile(item, item.slug === liveRoom, item.slug === liveRoom ? tr('Boshqarish') : tr('Sozlash'), () => go(item.slug)))}</ul>
    </Card>
    <Card title={tr('Har kim o‘z telefonida')} subtitle={tr('Bosishingiz bilan hammaning ekranida ochiladi.')}>
      <ul className="lesson-games">{soloGames.map(item => tile(item, item.slug === solo, item.slug === solo ? tr('Qayta ochish') : tr('Hammaga ochish'),
        () => show({ kind: 'game', slug: item.slug })))}</ul>
    </Card>
    <Card title={tr('Doskada, jamoalar bilan')} subtitle={tr('Yangi oynada ochiladi, talabalar doskaga qarab o‘ynaydi.')}>
      <ul className="lesson-games">{boardGames.map(item => <li key={item.slug}>
        <div><strong>{item.title}</strong><small>{item.text}</small></div>
        <a className="btn btn--secondary btn--sm" href={'#' + paths.game(item.slug)} target="_blank" rel="noreferrer">{tr('Doskada ochish')}</a>
      </li>)}</ul>
    </Card>
  </div>;
}

function StudentsPanel({ students, code }: { students: Student[]; code: string }) {
  useI18n();
  const online = students.filter(student => student.online);
  const offline = students.filter(student => !student.online);
  return <div className="stack">
    <Card title={tr('Darsga qo‘shilish')} subtitle={tr('Talaba telefonida “Jonli dars” bo‘limini ochib, shu kodni yozadi.')}>
      <p className="lesson-count">{code}</p></Card>
    <Card title={tr('🟢 Saytda')}>
      {online.length ? <ul>{online.map(student => <li key={student.id}>{student.name}{student.section && ' · ' + student.section}</li>)}</ul>
        : <p>{tr('Hozircha faol ishtirokchi yo‘q.')}</p>}
    </Card>
    <Card title={tr('🔴 Saytda ko‘rinmayapti')}>
      {offline.length ? <ul>{offline.map(student => <li key={student.id}>
        <strong>{student.name}</strong> · {new Date(student.changedAt).toLocaleTimeString(intlLocale(), { timeZone: 'Asia/Tashkent' })}
      </li>)}</ul> : <p>{tr('Qizil holatdagi talabalar yo‘q.')}</p>}
    </Card>
  </div>;
}
