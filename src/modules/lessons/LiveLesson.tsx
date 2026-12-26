import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useNavigate, type createHashRouter } from 'react-router-dom';
import { paths } from '@/navigation/paths';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth } from '@/services/auth/AuthContext';
import { supabase } from '@/services/supabase';
import { attemptRunning } from '@/services/useAwayReset';
import { intlLocale, tr, useI18n } from '@/i18n';

const keyFor = (id: string) => 'econ-live-lesson:' + id;
const lessonCall = (action: string, payload: object = {}) =>
  supabase.rpc('econ_live_lesson', { action, payload });
function reportLesson() {
  return lessonCall('report').abortSignal(AbortSignal.timeout(4500));
}
type Student = { id: string; name: string; online: boolean; changedAt: string; section?: string };
type LessonGame = { kind: 'jonli' | 'battle' | 'debat'; code: string };
const gamePath = (game: LessonGame) => paths.game(game.kind) + '?xona=' + game.code + '&dars=' + game.code;
const openedKey = (id: string) => 'econ-lesson-game:' + id;
type Lesson = { id: string; code: string; students: Student[] };

/**
 * Talabaning darsdagi holati. O‘qituvchi dars ichida o‘yin ochsa, u talabaning ekranida bir marta o‘zi ochiladi.
 * Test ketayotgan bo‘lsa yoki talaba o‘yindan chiqqan bo‘lsa, o‘rniga pastda kirish tugmasi turadi.
 */
export function LessonPresence({ router }: { router: ReturnType<typeof createHashRouter> }) {
  useI18n();
  const { user } = useAuth();
  const tabId = useRef<string | undefined>(undefined);
  const id = user?.role === 'student' ? user.id : undefined;
  const [confirmed, setConfirmed] = useState<{ student: string; lesson: string }>();
  const [connected, setConnected] = useState(false);
  const [game, setGame] = useState<LessonGame>();
  const place = useSyncExternalStore(router.subscribe, () => router.state.location);
  useEffect(() => {
    if (!id) return;
    tabId.current ??= crypto.randomUUID();
    const key = keyFor(id);
    let pending = false;
    let repeat = false;
    let active = true;
    async function send() {
      const lesson = localStorage.getItem(key);
      if (!lesson || !active) return;
      if (pending) { repeat = true; return; }
      pending = true;
      const path = location.hash.slice(1);
      const section = path.startsWith('/oyinlar/battle') ? tr('Battle')
        : path.startsWith('/oyinlar') ? tr('O‘yinlar')
        : path.startsWith('/test') ? tr('Testlar')
        : path.startsWith('/materiallar') ? tr('Materiallar')
        : path.startsWith('/mavzular') ? tr('Mavzular') : tr('Sayt');
      try {
        const visible = !document.hidden;
        const { data, error } = await lessonCall('ping', { id: lesson, tab: tabId.current, visible, section })
          .abortSignal(AbortSignal.timeout(4500));
        if (!id || !active || localStorage.getItem(key) !== lesson) return;
        if (error) { setConnected(false); return; }
        setConnected(visible);
        if (data?.id) {
          setConfirmed(previous => previous?.student === id && previous.lesson === lesson ? previous : { student: id, lesson });
          const next = data.game as LessonGame | null | undefined;
          setGame(previous => previous?.code === next?.code ? previous : next ?? undefined);
          if (next && visible && sessionStorage.getItem(openedKey(id)) !== next.code) {
            sessionStorage.setItem(openedKey(id), next.code);
            const at = router.state.location;
            const inTest = at.pathname.startsWith(paths.tests) && attemptRunning();
            if (!inTest && !isAt(at, next)) void router.navigate(gamePath(next));
          }
        } else {
          setConfirmed(undefined);
          setGame(undefined);
          localStorage.removeItem(key);
          window.dispatchEvent(new Event('lesson-presence-ended'));
        }
      } finally {
        pending = false;
        if (repeat) { repeat = false; void send(); }
      }
    }
    const tick = () => { if (!document.hidden) void send(); };
    const update = () => void send();
    const timer = window.setInterval(tick, 3000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('lesson-presence-joined', update);
    window.addEventListener('online', tick);
    window.addEventListener('hashchange', tick);
    window.addEventListener('focus', tick);
    tick();
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('lesson-presence-joined', update);
      window.removeEventListener('online', tick);
      window.removeEventListener('hashchange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [id, router]);
  return id && confirmed?.student === id && localStorage.getItem(keyFor(id)) === confirmed.lesson
    ? <>{game && !isAt(place, game) && <div className="lesson-game" role="status">
      <span>{tr('O‘qituvchi o‘yin ochdi')}</span>
      <Button size="sm" onClick={() => void router.navigate(gamePath(game))}>{tr('O‘yinga kirish')}</Button>
    </div>}<div className="student-live-badge" role="status">{connected ? tr('🟢 Jonli darsdasiz') : tr('Dars bilan aloqa tiklanmoqda')}</div></> : null;
}

/** Dars ketyapti va foydalanuvchi hali unga qo‘shilmagan: pastki paneldagi belgi shunda qimirlaydi. */
export function useLessonCalling() {
  const { user } = useAuth();
  const id = user?.role === 'student' ? user.id : undefined;
  const [active, setActive] = useState(false);
  const [joined, setJoined] = useState(false);
  useEffect(() => {
    let mounted = true;
    let pending = false;
    const phone = window.matchMedia('(max-width: 820px)');
    async function check() {
      if (pending || document.hidden || !phone.matches) return;
      pending = true;
      try {
        const { data, error } = await supabase.rpc('econ_lesson_active').abortSignal(AbortSignal.timeout(4500));
        if (mounted && !error) setActive(data === true);
      } finally { pending = false; }
    }
    const presence = () => setJoined(Boolean(id && localStorage.getItem(keyFor(id))));
    const ended = () => { presence(); void check(); };
    presence();
    void check();
    const timer = window.setInterval(check, 8000);
    document.addEventListener('visibilitychange', check);
    phone.addEventListener('change', check);
    window.addEventListener('lesson-presence-joined', presence);
    window.addEventListener('lesson-presence-ended', ended);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      phone.removeEventListener('change', check);
      window.removeEventListener('lesson-presence-joined', presence);
      window.removeEventListener('lesson-presence-ended', ended);
    };
  }, [id]);
  return active && !joined;
}

function isAt(at: { pathname: string; search: string }, game: LessonGame) {
  return at.pathname === paths.game(game.kind) && new URLSearchParams(at.search).get('xona') === game.code;
}

export function StudentLessonPage() {
  useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const key = keyFor(user?.id ?? '');
  const [joined, setJoined] = useState(() => Boolean(localStorage.getItem(key)));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [redirecting, setRedirecting] = useState(false);
  useEffect(() => {
    if (!redirecting) return;
    const timer = window.setTimeout(() => navigate(paths.home, { replace: true }), 3000);
    return () => window.clearTimeout(timer);
  }, [navigate, redirecting]);
  useEffect(() => {
    const ended = () => setJoined(false);
    window.addEventListener('lesson-presence-ended', ended);
    return () => window.removeEventListener('lesson-presence-ended', ended);
  }, []);
  async function join(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { data, error } = await lessonCall('join', { code });
    setBusy(false);
    if (error || !data?.id) { setMessage(tr('Darsga qo‘shilmadi. Kodni tekshirib, qayta urining.')); return; }
    localStorage.setItem(key, data.id);
    window.dispatchEvent(new Event('lesson-presence-joined'));
    setJoined(true);
    setMessage('');
    setRedirecting(true);
  }
  return <div className="stack"><PageHeader title={tr('Jonli dars')} />
    <Card title={joined ? tr('Darsga qo‘shildingiz') : tr('Darsga qo‘shilish')}>
      {joined && <p role="status">{redirecting ? tr('Darsga muvaffaqiyatli qo‘shildingiz. 3 soniyadan keyin bosh sahifa ochiladi.') : tr('Saytdagi mashg‘ulotingizni odatdagidek davom ettiring.')}</p>}
      {!redirecting && <form className="stack" onSubmit={event => void join(event)}>
        <label>{tr('Dars kodi')}{' '}<input className="search-control" inputMode="numeric" maxLength={6} value={code}
          onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label>
        <Button type="submit" disabled={busy || code.length !== 6}>{joined ? tr('Boshqa darsga qo‘shilish') : tr('Darsga qo‘shilish')}</Button>
      </form>}
      {message && <p role="status">{message}</p>}
    </Card>
  </div>;
}

export function LessonStatusBar() {
  useI18n();
  const { user } = useAuth();
  const adminId = user?.role === 'admin' ? user.id : undefined;
  return adminId ? <AdminLessonStatusBar key={adminId} /> : null;
}

function AdminLessonStatusBar() {
  useI18n();
  const [lesson, setLesson] = useState<Lesson>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const { data, error } = await reportLesson();
        if (!active) return;
        setFailed(Boolean(error));
        if (!error) setLesson(data?.id ? data : undefined);
      } finally { pending = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 2000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  if (!lesson) return null;
  const offline = lesson.students.filter(student => !student.online);
  return <aside className="lesson-dock" aria-label={tr('Jonli dars holati')}>
    <div className="lesson-dock__alerts" aria-live="polite">
      {failed ? <p>{tr('Jonli dars holatini yangilab bo‘lmadi.')}</p> :
        offline.map(student => <p key={student.id}>{tr('{0} · Saytda ko‘rinmayapti', student.name)}</p>)}
    </div>
    {!failed && <div className="lesson-dock__bar">
      <a href={'#' + paths.adminLesson}>{tr('Jonli dars · {0} ishtirokchi', lesson.students.length)}</a>
      <ul aria-label={tr('Ishtirokchilar holati')}>{lesson.students.map(student => {
        const label = student.name + (student.online ? ' · Saytda' : ' ' + tr('· Saytda ko‘rinmayapti'));
        return <li key={student.id} title={label} aria-label={label}
          className={student.online ? 'is-online' : 'is-offline'} />;
      })}</ul>
    </div>}
  </aside>;
}

export function AdminLessonPage() {
  useI18n();
  const [lesson, setLesson] = useState<Lesson>();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState<Student[]>([]);
  const [reportFailed, setReportFailed] = useState(false);
  const previous = useRef<Lesson | undefined>(undefined);
  const pending = useRef(false);
  useEffect(() => {
    let mounted = true;
    async function load() {
      if (pending.current) return;
      pending.current = true;
      try {
        const { data, error } = await reportLesson();
        if (!mounted) return;
        setReportFailed(Boolean(error));
        if (error) { setMessage(tr('Dars holatini yangilab bo‘lmadi.')); return; }
        setMessage('');
        const next = data?.id ? data as Lesson : undefined;
        const before = previous.current;
        if (next && before?.id === next.id) {
          const active = new Set(before.students.filter(student => student.online).map(student => student.id));
          const left = next.students.filter(student => !student.online && active.has(student.id));
          setNotice(current => {
            const alerted = new Set([...current, ...left].map(student => student.id));
            return next.students.filter(student => !student.online && alerted.has(student.id));
          });
        } else {
          setNotice([]);
        }
        previous.current = next;
        setLesson(next);
      } finally { pending.current = false; }
    }
    void load();
    const timer = window.setInterval(load, 2000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);
  async function change(action: 'open' | 'end') {
    if (pending.current) return;
    pending.current = true;
    try {
      const { data, error } = await lessonCall(action, { code });
      if (error) { setMessage(tr('Amal bajarilmadi. Kod band bo‘lsa, boshqa kod tanlang.')); return; }
      previous.current = data?.id ? data : undefined;
      setLesson(previous.current);
      setNotice([]);
      setReportFailed(false);
      setMessage('');
    } finally { pending.current = false; }
  }
  const online = lesson?.students.filter(student => student.online) ?? [];
  const offline = lesson?.students.filter(student => !student.online) ?? [];
  return <div className="stack"><PageHeader title={tr('Jonli dars')} />
    {!lesson ? <Card title={tr('Darsni boshlash')}>
      <form className="stack" onSubmit={event => { event.preventDefault(); void change('open'); }}>
        <label>{tr('6 raqamli dars kodi')}{' '}<input className="search-control" inputMode="numeric" maxLength={6} value={code}
          onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label>
        <Button type="submit" disabled={code.length !== 6}>{tr('Darsni boshlash')}</Button>
      </form>
    </Card> : <>
      <Card title={tr('Dars kodi {0}', lesson.code)}>
        <p>{reportFailed ? tr('Aloqa tiklanishi kutilmoqda.') : tr('{0} ta saytda · {1} ta saytda ko‘rinmayapti', online.length, offline.length)}</p>
        <Button variant="secondary" onClick={() => void change('end')}>{tr('Darsni yakunlash')}</Button>
      </Card>
      <Card title={tr('Dars ichida o‘yin boshlash')}>
        <p>{tr('Xona ochganingizdan so‘ng o‘yin darsdagi talabalar ekranida o‘zi ochiladi. Kod kiritish shart emas.')}</p>
        <div className="presentation-actions">
          <Button to={paths.game('jonli')} variant="secondary">{tr('Jonli aralash o‘yin')}</Button>
          <Button to={paths.game('battle')} variant="secondary">{tr('Battle')}</Button>
          <Button to={paths.game('debat')} variant="secondary">{tr('Debat')}</Button>
        </div>
      </Card>
      {!reportFailed && <>
      <p role="alert">{notice.length > 0 && tr('{0} — saytda ko‘rinmayapti.', notice.map(student => student.name).join(', '))}</p>
      <Card title={tr('🟢 Saytda')}>
        {online.length ? <ul>{online.map(student => <li key={student.id}>{student.name}{student.section && ' · ' + student.section}</li>)}</ul>
          : <p>{tr('Hozircha faol ishtirokchi yo‘q.')}</p>}
      </Card>
      <Card title={tr('🔴 Saytda ko‘rinmayapti')}>
        {offline.length ? <ul>{offline.map(student => <li key={student.id}>
          <strong>{student.name}</strong> · {new Date(student.changedAt).toLocaleTimeString(intlLocale(), { timeZone: 'Asia/Tashkent' })}
        </li>)}</ul> : <p>{tr('Qizil holatdagi talabalar yo‘q.')}</p>}
      </Card>
      </>}
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
