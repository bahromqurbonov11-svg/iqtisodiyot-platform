import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, PageHeader } from '@/components/ui';
import { useAuth } from '@/services/auth/AuthContext';
import { catalogService } from '@/services/catalog.service';
import { supabase } from '@/services/supabase';
import { useWakeLock } from '@/services/useWakeLock';
import { paths } from '@/navigation/paths';
import { LessonRoomNote, LessonWaiting, lessonRoomCode, rememberLessonRoom, useActiveLesson } from '@/modules/lessons/lessonRoom';
import { Chart, GraphControls } from './GraphGame';
import { graphQuestions } from './graph/questions';
import { topicGameBank } from '@/data/topicGames';
import { localized, sourceText, tr, useI18n } from '@/i18n';
import { questionParts, trQuestion, useTexts } from '@/i18n/remote';

type Visual = { title: string; values: number[]; labels: string[] };
type Room = {
  code: string; topic: number; roundKind: 'quiz' | 'match' | 'graph' | null; visual: Visual | null;
  host: boolean; round: number; prompt: string | null; options: string[] | null;
  nextKind: 'quiz' | 'match' | 'graph' | null; fixedRounds: boolean; serverNow: string; totalRounds?: number;
  deadline: string | null; closed: boolean; finished: boolean; answer: number | number[] | null;
  own: number | number[] | null; used: string[] | null; players: number; answered: number;
  top: { name: string; score: number }[];
  personal?: { place: number; score: number; correct: number; responses: number } | null;
  ranking: { name: string; score: number; correct: number; responses: number }[] | null; distribution: number[] | null;
};
const titles = localized({ quiz: 'Viktorina', match: 'Tushunchalarni moslashtirish', graph: 'Grafikni boshqarish' });
const shuffle = <T,>(values: readonly T[]) => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const ROUND_SECONDS = 100;
/** Raund yopilgach, to‘g‘ri javob shuncha vaqt ko‘rinib turadi, keyin keyingi savol o‘zi ochiladi. */
const REVEAL_SECONDS = 8;

export function LiveGamesPage() {
  useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  return <LiveGame key={(user?.id ?? 'guest') + ':' + (params.get('dars') ?? '')} />;
}

export function BattlePage() {
  useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  return <LiveGame key={(user?.id ?? 'guest') + ':' + (params.get('dars') ?? '')} battle />;
}

function LiveGame({ battle = false }: { battle?: boolean }) {
  useI18n();
  const { user } = useAuth();
  const gameKind = battle ? 'battle' : 'jonli';
  const lesson = useActiveLesson();
  const rpc = battle ? 'econ_battle' : 'econ_live_mixed';
  const roundSeconds = battle ? 30 : ROUND_SECONDS;
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState(params.get('xona') ?? '');
  const [topic, setTopic] = useState(() => Number(params.get('mavzu')) || 11);
  const [battleMode, setBattleMode] = useState('quiz');
  const [roundCount, setRoundCount] = useState(10);
  const [room, setRoom] = useState<Room>();
  const [message, setMessage] = useState('');
  useTexts([...questionParts(room?.prompt ?? ''), ...(room?.options ?? [])]);
  const [busy, setBusy] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const locked = useRef(false);
  const sequence = useRef(0);
  const [now, setNow] = useState(Date.now);
  const clockOffset = useRef(0);
  const [paused, setPaused] = useState(false);
  const [autoLeft, setAutoLeft] = useState(REVEAL_SECONDS);
  const [autoAttempt, setAutoAttempt] = useState(0);
  const roomId = room?.code;
  const savedCode = params.get('xona');
  const fromLesson = params.has('dars');
  const [rejected, setRejected] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const openedInLesson = lessonRoomCode(user?.id, gameKind, lesson);
  const lessonRoom = Boolean(room && (room.host ? openedInLesson === room.code : fromLesson));
  const seconds = room?.deadline
    ? Math.max(0, Math.min(roundSeconds, Math.ceil((Date.parse(room.deadline) - now - clockOffset.current) / 1000)))
    : roundSeconds;

  async function action(operation: string, payload: object = {}, overrideCode = roomId ?? code) {
    if (locked.current) return true;
    locked.current = true;
    let retry = false;
    const version = ++sequence.current;
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc(rpc, { operation, room_code: overrideCode, payload });
    if (version === sequence.current) {
      if (error || !data) {
        // P0001 — server rad etdi; qolgan xatolar aloqa bilan bog‘liq.
        retry = error?.code !== 'P0001';
        setMessage(operation === 'join' && fromLesson && retry ? tr('Xona bilan aloqa uzildi. Sayt xonaga qayta ulanishga urinmoqda.')
          : error?.message === 'Topic unavailable' ? tr('Bu mavzu hozir siz uchun yopiq.')
          : operation === 'join' ? tr('Xona topilmadi yoki mashg‘ulot tugagan.')
          : error?.message === 'Round closed' ? tr('Raund vaqti tugadi. Keyingi raundni kuting.')
          : error?.message === 'Waiting for answers' ? tr('Ayrim talabalar hali javob bermadi.')
          : error?.message === 'Question bank exhausted' ? tr('Bu mavzudagi barcha savollar berildi.')
          : tr('Amal bajarilmadi. Xona holatini tekshirib, qayta urining.'));
      } else {
        const next = data as Room;
        if (next.serverNow) clockOffset.current = Date.parse(next.serverNow) - Date.now();
        setNow(Date.now());
        setRoom(next);
        setConnectionLost(false);
        if (operation === 'create' && user?.role === 'admin' && lesson) rememberLessonRoom(user.id, gameKind, lesson.id, next.code);
        if (operation === 'create' || operation === 'join') {
          setParams(current => { const query = new URLSearchParams(current); query.set('xona', next.code); return query; }, { replace: true });
        }
      }
    }
    setBusy(false);
    locked.current = false;
    return retry;
  }

  useEffect(() => {
    if (!user || !savedCode || roomId) return;
    let active = true;
    // Jonli darsdan kelgan talaba xonaga o‘zi qo‘shiladi; aloqa uzilsa, qayta uriniladi.
    if (fromLesson) {
      let timer = 0;
      void action('join', {}, savedCode).then(retry => {
        if (!active) return;
        if (retry) timer = window.setTimeout(() => setAttempt(count => count + 1), 2000);
        else setRejected(true);
      });
      return () => { active = false; window.clearTimeout(timer); };
    }
    const version = sequence.current;
    void supabase.rpc(rpc, { operation: 'state', room_code: savedCode }).then(({ data, error }) => {
      if (!active || version !== sequence.current || error || !data) return;
      if (data.serverNow) clockOffset.current = Date.parse(data.serverNow) - Date.now();
      setNow(Date.now());
      setRoom(data);
    });
    return () => { active = false; };
  }, [user, savedCode, roomId, rpc, fromLesson, attempt]);

  // Aralash o‘yinni o‘qituvchi oynasi yuritadi: u boshqa varaqqa o‘tsa ham, savollar almashaveradi.
  const hosting = Boolean(!battle && room?.host && !room.finished);
  const running = Boolean(hosting && room?.round);
  useWakeLock(running);

  useEffect(() => {
    if (!roomId || room?.finished) return;
    let active = true;
    let polling = false;
    async function refresh() {
      if (locked.current || polling || (document.hidden && !hosting)) return;
      polling = true;
      const version = sequence.current;
      const { data, error } = await supabase.rpc(rpc, { operation: 'state', room_code: roomId });
      polling = false;
      if (!active || version !== sequence.current) return;
      setConnectionLost(Boolean(error || !data));
      if (!error && data) {
        if (data.serverNow) clockOffset.current = Date.parse(data.serverNow) - Date.now();
        setNow(Date.now());
        setRoom(data);
      }
    }
    const timer = window.setInterval(refresh, 1500);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [roomId, room?.finished, rpc, hosting]);

  useEffect(() => {
    if (!room?.deadline || room.closed) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [room?.deadline, room?.closed]);

  const everyoneAnswered = Boolean(running && !room?.closed && room?.players && room.answered >= room.players);
  useEffect(() => {
    if (!everyoneAnswered) return;
    let active = true;
    let timer = 0;
    // Aloqa uzilsa, savol ochiq qolib ketmasin.
    void action('close').then(retry => {
      if (active && retry) timer = window.setTimeout(() => setAutoAttempt(count => count + 1), 2000);
    });
    return () => { active = false; window.clearTimeout(timer); };
  }, [everyoneAnswered, room?.round, autoAttempt]);

  const lastRound = Boolean(room?.fixedRounds && room.round >= (room.totalRounds ?? 10));
  const advancing = Boolean(running && room?.closed && room.players && !paused);
  const advance = useRef<() => Promise<boolean> | undefined>(undefined);
  advance.current = () => lastRound ? action('finish') : start();
  useEffect(() => {
    if (!advancing) return;
    let active = true;
    let timer = 0;
    const until = Date.now() + REVEAL_SECONDS * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setAutoLeft(left);
      if (left) { timer = window.setTimeout(tick, 250); return; }
      void advance.current?.()?.then(retry => {
        if (active && retry) timer = window.setTimeout(tick, 2000);
      });
    };
    tick();
    return () => { active = false; window.clearTimeout(timer); };
  }, [advancing, room?.round]);

  function start() {
    if (!room) return;
    const kind = room.fixedRounds ? room.nextKind : (['quiz', 'match', 'graph'] as const)[room.round % 3];
    if (!kind) return;
    if (kind === 'quiz') return action('start');
    if (kind === 'match') {
      const candidates = Array.from({ length: room.topic }, (_, i) => room.topic - i);
      const play = (number: number, chosen: number[]) => {
        const pool = topicGameBank[number - 1];
        const options = shuffle(chosen);
        return action('start', { topic: number, id: number + '-' + chosen.join(','),
          prompt: chosen.map((i, position) => (position + 1) + '. ' + sourceText(pool[i][1])).join('\n'),
          options: options.map(i => sourceText(pool[i][0])), answer: chosen.map(i => options.indexOf(i)) });
      };
      for (const number of candidates) {
        const prefix = 'match:' + number + '-';
        const used = (room.used ?? []).filter(id => id.startsWith(prefix))
          .flatMap(id => id.slice(prefix.length).split(',').map(Number));
        const indices = shuffle(topicGameBank[number - 1].map((_, i) => i).filter(i => !used.includes(i)));
        if (indices.length >= 3) return play(number, indices.slice(0, 3));
      }
      // Dastlabki mavzularda atamalar kam: o‘yin to‘xtab qolmasligi uchun ular yangi tartibda takrorlanadi.
      for (const number of candidates) {
        for (let i = 0; i < 20; i++) {
          const chosen = shuffle(topicGameBank[number - 1].map((_, index) => index)).slice(0, 3);
          if (chosen.length === 3 && !room.used?.includes('match:' + number + '-' + chosen.join(','))) return play(number, chosen);
        }
      }
      setMessage(tr('Moslashtirish uchun yangi atamalar qolmadi.'));
      return;
    }
    const unused = graphQuestions.filter(item => !room.used?.includes('graph:6-' + item.id));
    const next = shuffle(unused)[0];
    if (next) return action('start', { ...next, prompt: sourceText(next.prompt),
      topic: 6, id: '6-' + next.id });
  }

  const joinCard = <Card title={tr('Xonaga qo‘shilish')}>
    <form className="stack" onSubmit={event => { event.preventDefault(); void action('join'); }}>
      <label htmlFor="live-code">{tr('Xona kodi')}</label>
      <input id="live-code" className="search-control" value={code} maxLength={6} autoCapitalize="characters"
        onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, ''))} />
      <Button type="submit" disabled={busy || code.length !== 6}>{tr('Qo‘shilish')}</Button>
    </form>
  </Card>;
  const createCard = user && (battle ? user.role === 'student' || user.role === 'admin' : user.role === 'admin') && <Card title={battle ? tr('O‘yinni boshlash') : tr('Mashg‘ulot ochish')}><div className="stack">
    <label>{battle ? tr('Savollar doirasi') : tr('Mavzu')}<select className="search-control" value={topic} onChange={event => setTopic(Number(event.target.value))}>
      {battle && <><option value={0}>{tr('Umumiy savollar')}</option><option value={-1}>{tr('1-semestr')}</option></>}
      {catalogService.getTopics().data.map(t => <option key={t.id} value={t.globalOrder}>{t.globalOrder}. {t.title}</option>)}
    </select></label>
    {battle && <>
      <label>{tr('O‘yin turi')}<select className="search-control" value={battleMode} onChange={event => setBattleMode(event.target.value)}>
        <option value="quiz">{tr('Viktorina')}</option><option value="mixed">{tr('Aralash · viktorina, grafik va moslashtirish')}</option>
      </select></label>
      <label>{tr('Savollar soni')}<select className="search-control" value={roundCount} onChange={event => setRoundCount(Number(event.target.value))}>
        {[5, 10, 15, 20].map(value => <option key={value}>{value}</option>)}
      </select></label>
    </>}
    <Button disabled={busy} onClick={() => void action('create', battle ? { topic, mode: battleMode, count: roundCount } : { topic })}>{lesson && user.role === 'admin' ? tr('O‘yinni talabalar ekranida ochish') : battle ? tr('Xona ochish') : tr('Xona yaratish')}</Button>
  </div></Card>;

  return <div className="container page stack">
    <PageHeader title={battle ? tr('Battle') : tr('Jonli aralash o‘yin')} description={battle ? tr('Savollar doirasi, o‘yin turi va savollar sonini tanlang. Har savolga 30 soniya.') : tr('5 ta test, 3 ta moslashtirish va 2 ta grafik. Har bir raund uchun 100 soniya.')}
      crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('Jonli mashg‘ulot') }]} />
    {!user ? <Card title={tr('Tizimga kirish')}><p>{tr('Xona ochish yoki qo‘shilish uchun hisobingizga kiring.')}</p>
      <Button to={paths.login + (code ? '?xona=' + encodeURIComponent(code) + (battle ? '&battle=1' : '') : '')}>{tr('Tizimga kirish')}</Button></Card> : !room ? <>
      {lesson === undefined ? <p role="status">{tr('Yuklanmoqda…')}</p>
        : !lesson ? <>{joinCard}{createCard}</>
        : user.role === 'admin' ? <>
          {openedInLesson && <Card title={tr('Darsda ochilgan o‘yin')}>
            <Button variant="secondary" disabled={busy} onClick={() => void action('state', {}, openedInLesson)}>{tr('O‘yinga qaytish')}</Button>
          </Card>}
          {createCard}
        </> : <LessonWaiting joining={fromLesson && Boolean(savedCode) && !rejected} open={Boolean(savedCode) && !fromLesson}>{joinCard}{createCard}</LessonWaiting>}
    </> : <>
      <Card title={lessonRoom ? tr('Darsda ochilgan o‘yin') : tr('Xona kodi {0}', room.code)}>
        {lessonRoom && room.host && !room.finished && <LessonRoomNote code={lesson?.code} />}
        <p>{tr('{0} ta ishtirokchi', room.players)}{room.round > 0 && ' ' + tr('· {0} ta javob', room.answered)}
          {room.host && room.round > 0 && <> · <strong>{tr('{0} ta javob bermagan', Math.max(0, room.players - room.answered))}</strong></>}
        </p>
        {room.host && <div className="presentation-actions">
          {!lessonRoom && <Button variant="secondary" onClick={async () => {
            try { await navigator.clipboard.writeText(window.location.href); setMessage(tr('Xona havolasi nusxalandi.')); }
            catch { setMessage(tr('Xona kodini talabalarga yuboring.')); }
          }}>{tr('Havolani nusxalash')}</Button>}
          {battle && !room.finished && !room.round && <Button disabled={busy || room.players < 2} onClick={() => void action('start')}>{tr('O‘yinni boshlash')}</Button>}
          {!battle && !room.finished && <>
            {(!room.fixedRounds || room.round < 10) && <Button disabled={busy || (room.round > 0 && !room.closed)} onClick={() => void start()}>{room.round ? tr('Keyingi raund') : tr('Birinchi raund')}</Button>}
            {room.round > 0 && <Button variant="secondary" onClick={() => setPaused(!paused)}>
              {paused ? tr('Avtomatik o‘tishni yoqish') : tr('Avtomatik o‘tishni to‘xtatish')}</Button>}
            <Button disabled={busy} variant="secondary" onClick={() => void action('finish')}>{tr('Mashg‘ulotni yakunlash')}</Button>
          </>}
        </div>}
        {running && <p className="small muted" role="status">{paused ? tr('Avtomatik o‘tish to‘xtatilgan. Keyingi savolni o‘zingiz ochasiz.')
          : !advancing ? tr('Hamma javob bersa yoki vaqt tugasa, savol o‘zi yopiladi va keyingisi ochiladi.')
          : lastRound ? tr('Yakuniy reyting {0} soniyadan keyin ochiladi.', autoLeft) : tr('Keyingi savol {0} soniyadan keyin ochiladi.', autoLeft)}</p>}
      </Card>
      {connectionLost && <p role="status">{tr('Xona bilan aloqa uzildi. Sayt xonaga qayta ulanishga urinmoqda.')}</p>}
      {room.personal && <Card title={tr('Mening natijam')}>
        <p><strong>{tr('{0}-o‘rin', room.personal.place)}</strong> / {room.players} · <strong>{tr('{0} ball', room.personal.score)}</strong></p>
        <p>{tr('{0} ta javobdan {1} tasi to‘g‘ri.', room.personal.responses, room.personal.correct)}</p>
      </Card>}
      {(battle || !room.host) && !room.finished && <Card title={tr('Jonli top uchlik')} subtitle={battle ? tr('To‘g‘ri javobga 100 ball va tezlik uchun 50 ballgacha bonus.') : tr('To‘g‘ri javob uchun 100 ball va tezlikka qarab 99 ballgacha qo‘shimcha ball.')}>
        {room.top.length ? <ol>{room.top.map((row, i) => <li key={i}>{tr('{0}. {1} · {2} ball', i + 1, row.name, row.score)}</li>)}</ol> : <p>{tr('Ishtirokchilar kutilmoqda.')}</p>}
      </Card>}
      {room.prompt && <Card title={tr('{0}-raund · {1}', room.round + (room.fixedRounds ? ' / ' + (room.totalRounds ?? 10) : ''), (room.roundKind ? titles[room.roundKind] : ''))} subtitle={room.closed ? tr('Raund yopildi') : tr('{0} soniya qoldi', seconds)}>
        <div className="stack">
          <p style={{ whiteSpace: 'pre-line' }}><strong>{trQuestion(room.prompt)}</strong></p>
          {!battle && room.host && !room.closed && <p className="small muted">{tr('Bu o‘qituvchi oynasi. Javoblarni xonaga qo‘shilgan talabalar belgilaydi.')}</p>}
          {room.visual && <Card title={tr(room.visual.title)}>
            {room.visual.values.map((value, i) => <div key={i} className="analytics-bar">
              <span>{tr(room.visual?.labels[i] ?? '')} · {value}</span>
              <progress max={Math.max(...room.visual!.values.map(Math.abs), 1)} value={Math.abs(value)} aria-label={tr(room.visual?.labels[i] ?? '')} />
            </div>)}
          </Card>}
          {room.roundKind === 'match' ? <MatchRound key={room.round} room={battle ? { ...room, host: false } : room} disabled={busy || seconds <= 0}
            submit={answer => void action('answer', { round: room.round, answer })} />
          : room.options ? room.options.map((option, i) => <button key={i} type="button"
            className={'test-option' + (room.own === i || (room.closed && room.answer === i) ? ' is-picked' : '')}
            style={{ transform: 'none', boxSizing: 'border-box' }}
            disabled={busy || (!battle && room.host) || room.closed || seconds <= 0 || room.own != null}
            onClick={() => void action('answer', { round: room.round, answer: i })}>
            <b>{String.fromCharCode(65 + i)}</b>
            <span>{tr(option)}
              {room.closed && room.answered > 0 && room.distribution && <>{' '}{tr('· {0} ta ovoz', room.distribution[i])}</>}
              {room.closed && room.answer === i && <> · <strong>{tr('To‘g‘ri javob')}</strong></>}
            </span>
          </button>) : <GraphRound key={room.round} room={battle ? { ...room, host: false } : room} disabled={busy || seconds <= 0}
            submit={answer => void action('answer', { round: room.round, answer })} />}
          {room.own != null && <p role="status">{roundFeedback(room, battle)}</p>}
          {room.closed && !room.answered && <p role="status">{tr('Bu raundda javob kelmadi.')}</p>}
        </div>
      </Card>}
      {!room.round && !room.finished && <p role="status">{battle ? tr('Kamida ikki kishi yig‘ilgach, xona egasi o‘yinni boshlaydi.') : tr('O‘qituvchi birinchi raundni boshlashini kuting.')}</p>}
      {room.ranking && <Card title={room.finished ? tr('Yakuniy reyting') : battle ? tr('Ishtirokchilar') : tr('Joriy reyting')}>
        {room.ranking.length ? <div className="table-wrap"><table className="table">
          <thead><tr><th>{tr('O‘rin')}</th><th>{tr('Talaba')}</th><th>{tr('Ball')}</th><th>{tr('To‘g‘ri javob')}</th><th>{tr('Yuborilgan javob')}</th></tr></thead>
          <tbody>{room.ranking.map((row, i) => <tr key={i}><td data-label={tr('O‘rin')}>{i + 1}</td>
            <td data-label={tr('Talaba')}>{row.name}</td><td data-label={tr('Ball')}>{row.score}</td>
            <td data-label={tr('To‘g‘ri javob')}>{row.correct}</td><td data-label={tr('Yuborilgan javob')}>{row.responses}</td></tr>)}</tbody>
        </table></div>
          : <p>{tr('Ishtirokchilar yo‘q.')}</p>}
      </Card>}
      {room.finished && <Button to={lessonRoom && room.host ? paths.adminLesson + '?bolim=oyinlar' : paths.games} variant="secondary">{tr('O‘yinlarga qaytish')}</Button>}
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}

function roundFeedback(room: Room, battle: boolean) {
  if (!room.closed) return tr('Javobingiz qabul qilindi.');
  if (JSON.stringify(room.own) === JSON.stringify(room.answer)) return tr('Javobingiz to‘g‘ri. Tezlik bonusi qo‘shildi.');
  if (!battle && Array.isArray(room.own) && Array.isArray(room.answer) && room.answer.length === 3) {
    const answer = room.answer;
    const correct = room.own.filter((value, index) => value === answer[index]).length;
    return tr('3 qismdan {0} tasi to‘g‘ri · {1} ball.', correct, Math.round(correct * 100 / 3));
  }
  return tr('Javobingiz xato.');
}

function MatchRound({ room, disabled, submit }: { room: Room; disabled: boolean; submit: (values: number[]) => void }) {
  useI18n();
  const [values, setValues] = useState<number[]>(Array.isArray(room.own) ? room.own : [-1, -1, -1]);
  const frozen = disabled || room.host || room.closed || room.own != null;
  return <div className="stack">
    {values.map((value, i) => <label key={i}>{tr('{0}-ta’rifga mos atama', i + 1)}
      <select className="search-control" value={value} disabled={frozen}
        onChange={event => setValues(current => current.map((entry, j) => i === j ? Number(event.target.value) : entry))}>
        <option value={-1}>{tr('Atamani tanlang')}</option>
        {room.options?.map((option, j) => <option key={j} value={j} disabled={values.some((choice, k) => k !== i && choice === j)}>{tr(option)}</option>)}
      </select>
    </label>)}
    {!room.host && !room.closed && <Button disabled={frozen || values.includes(-1)} onClick={() => submit(values)}>{tr('Javobni yuborish')}</Button>}
    {room.closed && Array.isArray(room.answer) && <p>{tr('To‘g‘ri juftliklar · {0}', room.answer.map((answer, i) => (i + 1) + '. ' + tr(room.options?.[answer] ?? '')).join(' · '))}</p>}
  </div>;
}

function GraphRound({ room, disabled, submit }: { room: Room; disabled: boolean; submit: (answer: number[]) => void }) {
  useI18n();
  const [values, setValues] = useState([0, 0, 0]);
  const frozen = disabled || room.host || room.closed || room.own != null;
  const shown = room.closed && Array.isArray(room.answer) ? room.answer : Array.isArray(room.own) ? room.own : values;
  return <div className="stack">
    <Chart values={shown} />
    {room.closed && Array.isArray(room.answer) && <strong>{tr('To‘g‘ri javob')}</strong>}
    <GraphControls values={shown} onChange={setValues} disabled={frozen} />
    {!room.host && !room.closed && <Button disabled={frozen} onClick={() => submit(values)}>{tr('Javobni yuborish')}</Button>}
  </div>;
}
