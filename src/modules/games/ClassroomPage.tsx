import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Flag, Pause, Play, RotateCcw, Trophy, Users, X } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { topicConcepts } from '@/data/topicConcepts';
import { catalogService } from '@/services/catalog.service';
import { paths } from '@/navigation/paths';
import { useAwayReset } from '@/services/useAwayReset';
import { tr, useI18n } from '@/i18n';

/**
 * DARS REJIMI — o‘qituvchi boshqaradigan jamoaviy o‘yinlar sahifasi.
 * Birinchi o‘yin: "Atama bellashuvi". Guruhlar, ball jadvali va taymer shu yerda.
 * Natijalar faqat dars davomida ekranda turadi (saqlanmaydi).
 */
type Phase = 'ask' | 'answer' | 'reveal';
interface Round { term: string; definition: string; topic: number }

// These definitions need more context or overlap with another valid answer.
const excludedTerms = new Set([
  'Ehtiyoj',
  'Iqtisodiy resurslar',
  'Ishchi kuchi',
  'Yalpi mahsulot',
  'Qo‘shilgan omil unumdorligining kamayishi',
  'Pulning vazifalari',
  'Bozor muvozanati',
  'Monopsoniya',
  'Aylanma kapital',
  'Jami tushum',
  'Yalpi milliy mahsulot',
  'O‘sish sur’ati',
  'Iqtisodiy mutanosiblik',
  'Soliq',
  'Pul bozori',
  'Ixtisoslashuv',
  'Xalqaro kredit',
]);

const classroomTerms: Round[] = topicConcepts.flatMap((list, i) =>
  list.filter(([term]) => !excludedTerms.has(term) && !term.includes(' va '))
    .map(([term, definition]) => ({ term, definition, topic: i + 1 })),
);

const COLORS = ['#1f8f78', '#2b6cb0', '#c2562d', '#7a3fb0', '#b8860b', '#c0453a'];
/** To‘g‘ri javob bali urinish tartibiga bog‘liq: birinchi guruh 10, keyingilar kamroq oladi. */
const RIGHT_BY_TURN = [10, 7, 5, 3];
const WRONG = -5;
const rightFor = (attempt: number) => RIGHT_BY_TURN[Math.min(attempt, RIGHT_BY_TURN.length - 1)];

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function ClassroomPage() {
  useI18n();
  const topics = catalogService.getTopics().data;
  const [setup, setSetup] = useState({ groups: 4, rounds: 10, seconds: 30, scope: 'all' });
  const [names, setNames] = useState(() => Array.from({ length: 6 }, (_, i) => tr('{0}-guruh', (i + 1))));
  const [rounds, setRounds] = useState<Round[]>();
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('ask');
  const [turn, setTurn] = useState<number | null>(null);
  const [out, setOut] = useState<number[]>([]);
  const [left, setLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [peek, setPeek] = useState(false);
  const [gain, setGain] = useState<{ group: number; value: number; id: number } | null>(null);
  const deadline = useRef(0);

  const names6 = names.slice(0, setup.groups);
  const selectedTopic = setup.scope.startsWith('t') ? Number(setup.scope.slice(1)) : null;
  const pool = classroomTerms.filter(({ topic }) => {
    if (setup.scope === 'p1') return topic <= 12;
    if (setup.scope === 'p2') return topic > 12;
    return selectedTopic === null || topic <= selectedTopic;
  });
  const roundCounts = [...new Set([6, 8, 10, 12, 15].map(count => Math.min(count, pool.length)))];
  const roundCount = Math.min(setup.rounds, pool.length);

  function start() {
    const chosen = selectedTopic === null ? shuffle(pool).slice(0, roundCount) : [
      ...shuffle(pool.filter(item => item.topic === selectedTopic)),
      ...shuffle(pool.filter(item => item.topic < selectedTopic)),
    ].slice(0, roundCount);
    setRounds(chosen);
    setScores(Array(setup.groups).fill(0));
    begin(0);
  }

  function begin(i: number) {
    setIndex(i); setPhase('ask'); setTurn(null); setOut([]); setPaused(false); setPeek(false);
    deadline.current = Date.now() + setup.seconds * 1000;
    setLeft(setup.seconds);
  }

  useEffect(() => {
    if (!rounds || phase === 'reveal' || paused) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) { window.clearInterval(timer); setPhase('reveal'); setTurn(null); }
    }, 250);
    return () => window.clearInterval(timer);
  }, [rounds, index, phase, paused]);

  function buzz(group: number) {
    if (phase !== 'ask' || out.includes(group) || paused) return;
    setTurn(group); setPhase('answer'); setPeek(false);
  }

  function judge(correct: boolean) {
    if (turn === null) return;
    const value = correct ? rightFor(out.length) : WRONG;
    setScores(s => s.map((v, i) => i === turn ? v + value : v));
    setGain({ group: turn, value, id: Date.now() });
    if (correct) { setPhase('reveal'); setTurn(null); return; }
    const nextOut = [...out, turn];
    setOut(nextOut);
    setTurn(null);
    if (nextOut.length >= setup.groups) setPhase('reveal');
    else {
      // Taymer to‘xtamaydi: qolgan guruhlar o‘sha raund vaqti ichida, kamroq ball evaziga javob beradi.
      setPeek(false);
      setPhase('ask');
    }
  }

  useEffect(() => {
    if (!rounds) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const n = Number(e.key);
      if (n >= 1 && n <= setup.groups) buzz(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function togglePause() {
    if (paused) deadline.current = Date.now() + left * 1000;
    setPaused(p => !p);
  }

  const finished = rounds && index >= rounds.length;
  useAwayReset(Boolean(rounds && !finished), () => {
    setRounds(undefined);
    setScores([]);
  });
  const ranking = useMemo(() => scores.map((score, i) => ({ i, score })).sort((a, b) => b.score - a.score), [scores]);
  const round = rounds?.[index];
  const topicTitle = round ? topics.find(t => t.globalOrder === round.topic)?.title : '';

  if (!rounds) {
    return (
      <div className="container page">
        <PageHeader title={tr('Dars rejimi')} crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('Dars rejimi') }]}
          description={tr('O‘qituvchi boshqaradigan jamoaviy o‘yin: guruhlar, ball jadvali va taymer. Birinchi o‘yin — Atama bellashuvi.')} />
        <Card title={tr('Atama bellashuvi')} subtitle={tr('Ta’rif o‘qiladi — qaysi guruh atamani birinchi topadi?')}>
          <div className="cls-setup">
            <label>{tr('Guruhlar soni')}
              <select className="search-control" value={setup.groups} onChange={e => setSetup({ ...setup, groups: Number(e.target.value) })}>
                {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{tr('{0} ta guruh', n)}</option>)}
              </select></label>
            <label>{tr('Raundlar soni')}
              <select className="search-control" value={roundCount} onChange={e => setSetup({ ...setup, rounds: Number(e.target.value) })}>
                {roundCounts.map(n => <option key={n} value={n}>{tr('{0} ta raund', n)}{n === 10 ? ' ' + tr('(~30 daqiqa)') : ''}</option>)}
              </select></label>
            <label>{tr('Bir raund vaqti')}
              <select className="search-control" value={setup.seconds} onChange={e => setSetup({ ...setup, seconds: Number(e.target.value) })}>
                {[20, 30, 45, 60].map(n => <option key={n} value={n}>{tr('{0} soniya', n)}</option>)}
              </select></label>
            <label>{tr('Atamalar')}
              <select className="search-control" value={setup.scope} onChange={e => setSetup({ ...setup, scope: e.target.value })}>
                <option value="all">{tr('Barcha mavzular')}</option>
                <option value="p1">{tr('1-qism (1–12-mavzu)')}</option>
                <option value="p2">{tr('2-qism (13–25-mavzu)')}</option>
                {topics.map(t => <option key={t.id} value={'t' + t.globalOrder}>{tr('{0}-mavzu · {1}', t.globalOrder, t.title)}</option>)}
              </select></label>
          </div>
          <h3 className="mt-4">{tr('Guruh nomlari')}</h3>
          <div className="cls-names">
            {names.slice(0, setup.groups).map((name, i) => (
              <label key={i} style={{ ['--gc' as string]: COLORS[i] }}><span className="cls-dot" />
                <input className="search-control" value={name} maxLength={24} aria-label={tr('{0}-guruh nomi', (i + 1))}
                  onChange={e => setNames(list => list.map((v, k) => k === i ? e.target.value : v))} />
              </label>
            ))}
          </div>
          <ol className="small muted cls-rules">
            <li>{tr('Ekranda atamaning ta’rifi chiqadi. Guruhlar kengashadi.')}</li>
            <li>{tr('Tayyor guruh o‘z tugmasini bosadi (yoki klaviaturada guruh raqamini): birinchi bosgan javob beradi. Guruh tanlangandan keyin ham taymer to‘xtamaydi.')}</li>
            <li>{tr('Javob ekranda ko‘rinmaydi: uni faqat o‘qituvchi “Javobni ko‘rish” tugmasi bilan ko‘radi va "To‘g‘ri" yoki "Noto‘g‘ri" ({0}) ni bosadi.', WRONG)}</li>
            <li>{tr('Javob xato bo‘lsa, qolgan guruhlar o‘sha raund vaqti ichida javob bera oladi, lekin kamroq ball oladi: 1-guruh {0}, 2-guruh {1}, 3-guruh {2}, keyingilari {3} ball.', RIGHT_BY_TURN[0], RIGHT_BY_TURN[1], RIGHT_BY_TURN[2], RIGHT_BY_TURN[3])}</li>
          </ol>
          <Button className="mt-4" icon={<Play size={16} />} onClick={start} disabled={!roundCount}>{tr('O‘yinni boshlash')}</Button>
          {selectedTopic !== null && roundCount > pool.filter(item => item.topic === selectedTopic).length &&
            <p className="small muted">{tr('Raundlar avval tanlangan mavzudan, so‘ng oldingi mavzulardan olinadi.')}</p>}
          <p className="small muted mt-3">{tr('Natijalar dars davomida ekranda turadi, saqlanmaydi.')}</p>
        </Card>
      </div>
    );
  }

  if (finished) {
    const top = ranking[0].score;
    return (
      <div className="container page">
        <PageHeader title={tr('Dars rejimi · Natija')} crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('Dars rejimi') }]} />
        <Card title={tr('Yakuniy ball jadvali')}>
          <ol className="cls-final">
            {ranking.map((r, place) => (
              <li key={r.i} style={{ ['--gc' as string]: COLORS[r.i] }} className={r.score === top ? 'is-win' : ''}>
                <b>{place + 1}</b><span className="cls-dot" /><strong>{names6[r.i]}</strong>
                {r.score === top && <Trophy size={18} aria-label={tr('G‘olib')} />}<em>{tr('{0} ball', r.score)}</em>
              </li>
            ))}
          </ol>
          <div className="presentation-actions mt-4">
            <Button icon={<RotateCcw size={16} />} onClick={() => { setRounds(undefined); }}>{tr('Yangi o‘yin')}</Button>
            <Button variant="secondary" to={paths.games}>{tr('O‘yinlarga qaytish')}</Button>
          </div>
        </Card>
      </div>
    );
  }

  const urgent = left <= 5 && phase === 'ask';
  return (
    <div className="container page cls-page">
      <PageHeader title={tr('Atama bellashuvi')} crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('Dars rejimi') }]}
        actions={<Button variant="secondary" size="sm" onClick={() => { if (window.confirm(tr('O‘yin to‘xtatilsinmi? Ballar yo‘qoladi.'))) setRounds(undefined); }}>{tr('To‘xtatish')}</Button>} />
      <div className="cls-grid">
        <section className="cls-stage" aria-live="polite">
          <header className="cls-stage__top">
            <Badge tone="neutral" icon={<Flag size={12} />}>{tr('{0} / {1} raund', index + 1, rounds.length)}</Badge>
            <span className="muted small">{tr('{0}-mavzu · {1}', round?.topic, topicTitle)}</span>
            <button type="button" className="cls-pause" onClick={togglePause} aria-label={paused ? tr('Davom ettirish') : tr('To‘xtatib turish')} disabled={phase === 'reveal'}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <span className={'cls-timer' + (urgent ? ' is-urgent' : '')} role="timer" aria-label={tr('{0} soniya qoldi', left)}>{phase === 'reveal' ? '—' : left}</span>
          </header>
          <div className="cls-bar" aria-hidden><i style={{ width: phase === 'reveal' ? '0%' : (left / setup.seconds * 100) + '%' }} /></div>
          <p className="cls-def"><small>{tr('Ta’rif:')}</small> {round?.definition}</p>
          {phase === 'reveal' && <div className="cls-answer"><Eye size={20} aria-hidden />{' '}{tr('Javob:')}{' '}<strong>{round?.term}</strong></div>}
          {phase === 'answer' && turn !== null && (
            <div className="cls-judge" style={{ ['--gc' as string]: COLORS[turn] }}>
              <p><span className="cls-dot" /> <strong>{names6[turn]}</strong>{' '}{tr('javob beryapti.')}</p>
              <p className="small muted">{tr('Javob ekranda yashirilgan. O‘qituvchi uni tekshirish uchun ko‘radi:')}</p>
              <div className="cls-peek" style={{ display: "flex", gap: 12, alignItems: "center", margin: "8px 0" }}>
                {peek ? <b className="cls-secret">{round?.term}</b> : <span className="muted">••••••••</span>}
                <Button variant="secondary" size="sm" icon={<Eye size={14} />} onClick={() => setPeek(v => !v)}>{peek ? tr('Yashirish') : tr('Javobni ko‘rish')}</Button>
              </div>
              <div className="presentation-actions">
                <Button icon={<Check size={16} />} onClick={() => judge(true)}>{tr('To‘g‘ri +{0}', rightFor(out.length))}</Button>
                <Button variant="secondary" icon={<X size={16} />} onClick={() => judge(false)}>{tr('Noto‘g‘ri {0}', WRONG)}</Button>
              </div>
            </div>
          )}
          {phase === 'ask' && out.length > 0 && <p role="status" className="small muted">{tr('Oldingi javob xato. Endi to‘g‘ri javob uchun {0} ball beriladi.', rightFor(out.length))}</p>}
          {phase === 'ask' && <div className="cls-buzz">
            {names6.map((name, i) => (
              <button key={i} type="button" className="cls-buzz__btn" style={{ ['--gc' as string]: COLORS[i] }}
                disabled={out.includes(i) || paused} onClick={() => buzz(i)}>
                <kbd>{i + 1}</kbd> {name}{out.includes(i) && <small>{' '}{tr('· xato')}</small>}
              </button>
            ))}
          </div>}
          {paused && <p role="status" className="center muted">{tr('Taymer to‘xtatib turilgan.')}</p>}
          {phase === 'reveal' && <Button className="mt-3" onClick={() => begin(index + 1)}>
            {index + 1 >= rounds.length ? tr('Natijani ko‘rish') : tr('Keyingi raund')}</Button>}
        </section>
        <aside className="cls-score" aria-label={tr('Ball jadvali')}>
          <h2><Users size={18} aria-hidden />{' '}{tr('Ball jadvali')}</h2>
          <ol>
            {ranking.map((r, place) => (
              <li key={r.i} style={{ ['--gc' as string]: COLORS[r.i] }} className={turn === r.i ? 'is-turn' : ''}>
                <b>{place + 1}</b><span className="cls-dot" /><strong>{names6[r.i]}</strong><em>{r.score}</em>
                {gain?.group === r.i && <span key={gain.id} className={'cls-gain' + (gain.value < 0 ? ' is-neg' : '')}>{gain.value > 0 ? '+' : ''}{gain.value}</span>}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
