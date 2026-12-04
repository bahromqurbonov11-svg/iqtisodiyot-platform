import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { paths } from '@/navigation/paths';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth } from '@/services/auth/AuthContext';
import { supabase } from '@/services/supabase';

const keyFor = (id: string) => 'econ-live-lesson:' + id;
const lessonCall = (action: string, payload: object = {}) =>
  supabase.rpc('econ_live_lesson', { action, payload });
function reportLesson() {
  return lessonCall('report').abortSignal(AbortSignal.timeout(4500));
}
type Student = { id: string; name: string; online: boolean; changedAt: string; section?: string };
type Lesson = { id: string; code: string; students: Student[] };

export function LessonPresence() {
  const { user } = useAuth();
  const tabId = useRef<string | undefined>(undefined);
  const id = user?.role === 'student' ? user.id : undefined;
  const [confirmed, setConfirmed] = useState<{ student: string; lesson: string }>();
  const [connected, setConnected] = useState(false);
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
      const section = path.startsWith('/oyinlar/battle') ? 'Battle'
        : path.startsWith('/oyinlar') ? 'O‘yinlar'
        : path.startsWith('/test') ? 'Testlar'
        : path.startsWith('/materiallar') ? 'Materiallar'
        : path.startsWith('/mavzular') ? 'Mavzular' : 'Sayt';
      try {
        const visible = !document.hidden;
        const { data, error } = await lessonCall('ping', { id: lesson, tab: tabId.current, visible, section })
          .abortSignal(AbortSignal.timeout(4500));
        if (!id || !active || localStorage.getItem(key) !== lesson) return;
        if (error) { setConnected(false); return; }
        setConnected(visible);
        if (data?.id) {
          setConfirmed(previous => previous?.student === id && previous.lesson === lesson ? previous : { student: id, lesson });
        } else {
          setConfirmed(undefined);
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
  }, [id]);
  return id && confirmed?.student === id && localStorage.getItem(keyFor(id)) === confirmed.lesson
    ? <div className="student-live-badge" role="status">{connected ? '🟢 Jonli darsdasiz' : 'Dars bilan aloqa tiklanmoqda'}</div> : null;
}

export function StudentLessonPage() {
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
    if (error || !data?.id) { setMessage('Darsga qo‘shilmadi. Kodni tekshirib, qayta urining.'); return; }
    localStorage.setItem(key, data.id);
    window.dispatchEvent(new Event('lesson-presence-joined'));
    setJoined(true);
    setMessage('');
    setRedirecting(true);
  }
  return <div className="stack"><PageHeader title="Jonli dars" />
    <Card title={joined ? 'Darsga qo‘shildingiz' : 'Darsga qo‘shilish'}>
      {joined && <p role="status">{redirecting ? 'Darsga muvaffaqiyatli qo‘shildingiz. 3 soniyadan keyin bosh sahifa ochiladi.' : 'Saytdagi mashg‘ulotingizni odatdagidek davom ettiring.'}</p>}
      {!redirecting && <form className="stack" onSubmit={event => void join(event)}>
        <label>Dars kodi <input className="search-control" inputMode="numeric" maxLength={6} value={code}
          onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label>
        <Button type="submit" disabled={busy || code.length !== 6}>{joined ? 'Boshqa darsga qo‘shilish' : 'Darsga qo‘shilish'}</Button>
      </form>}
      {message && <p role="status">{message}</p>}
    </Card>
  </div>;
}

export function LessonStatusBar() {
  const { user } = useAuth();
  const adminId = user?.role === 'admin' ? user.id : undefined;
  return adminId ? <AdminLessonStatusBar key={adminId} /> : null;
}

function AdminLessonStatusBar() {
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
  return <aside className="lesson-dock" aria-label="Jonli dars holati">
    <div className="lesson-dock__alerts" aria-live="polite">
      {failed ? <p>Jonli dars holatini yangilab bo‘lmadi.</p> :
        offline.map(student => <p key={student.id}>{student.name} · Saytda ko‘rinmayapti</p>)}
    </div>
    {!failed && <div className="lesson-dock__bar">
      <a href={'#' + paths.adminLesson}>Jonli dars · {lesson.students.length} ishtirokchi</a>
      <ul aria-label="Ishtirokchilar holati">{lesson.students.map(student => {
        const label = student.name + (student.online ? ' · Saytda' : ' · Saytda ko‘rinmayapti');
        return <li key={student.id} title={label} aria-label={label}
          className={student.online ? 'is-online' : 'is-offline'} />;
      })}</ul>
    </div>}
  </aside>;
}

export function AdminLessonPage() {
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
        if (error) { setMessage('Dars holatini yangilab bo‘lmadi.'); return; }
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
      if (error) { setMessage('Amal bajarilmadi. Kod band bo‘lsa, boshqa kod tanlang.'); return; }
      previous.current = data?.id ? data : undefined;
      setLesson(previous.current);
      setNotice([]);
      setReportFailed(false);
      setMessage('');
    } finally { pending.current = false; }
  }
  const online = lesson?.students.filter(student => student.online) ?? [];
  const offline = lesson?.students.filter(student => !student.online) ?? [];
  return <div className="stack"><PageHeader title="Jonli dars" />
    {!lesson ? <Card title="Darsni boshlash">
      <form className="stack" onSubmit={event => { event.preventDefault(); void change('open'); }}>
        <label>6 raqamli dars kodi <input className="search-control" inputMode="numeric" maxLength={6} value={code}
          onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label>
        <Button type="submit" disabled={code.length !== 6}>Darsni boshlash</Button>
      </form>
    </Card> : <>
      <Card title={'Dars kodi ' + lesson.code}>
        <p>{reportFailed ? 'Aloqa tiklanishi kutilmoqda.' : `${online.length} ta saytda · ${offline.length} ta saytda ko‘rinmayapti`}</p>
        <Button variant="secondary" onClick={() => void change('end')}>Darsni yakunlash</Button>
      </Card>
      {!reportFailed && <>
      <p role="alert">{notice.length > 0 && notice.map(student => student.name).join(', ') + ' — saytda ko‘rinmayapti.'}</p>
      <Card title="🟢 Saytda">
        {online.length ? <ul>{online.map(student => <li key={student.id}>{student.name}{student.section && ' · ' + student.section}</li>)}</ul>
          : <p>Hozircha faol ishtirokchi yo‘q.</p>}
      </Card>
      <Card title="🔴 Saytda ko‘rinmayapti">
        {offline.length ? <ul>{offline.map(student => <li key={student.id}>
          <strong>{student.name}</strong> · {new Date(student.changedAt).toLocaleTimeString('uz-UZ', { timeZone: 'Asia/Tashkent' })}
        </li>)}</ul> : <p>Qizil holatdagi talabalar yo‘q.</p>}
      </Card>
      </>}
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
