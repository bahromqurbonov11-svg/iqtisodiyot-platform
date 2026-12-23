import { useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, Notice, PageHeader } from '@/components/ui';
import { topicGameBank, type GameConcept } from '@/data/topicGames';
import { paths } from '@/navigation/paths';
import { catalogService } from '@/services/catalog.service';
import { useRecordGame } from './recordGame';
import { useAwayReset } from '@/services/useAwayReset';
import { localized, tr, useI18n } from '@/i18n';

const gameTypes = localized({
  moslashtirish: { title: 'Tushunchalarni moslashtirish', other: 'vaziyatli-qaror' },
  'vaziyatli-qaror': { title: 'Vaziyatni tahlil qiling', other: 'moslashtirish' },
} as const);
const taskCount = 10;
const pairStyle = { whiteSpace: 'normal', height: 'auto', minHeight: 48, paddingBlock: 10, lineHeight: 1.35, textAlign: 'left', justifyContent: 'flex-start' } as const;

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function GameDetailPage() {
  useI18n();
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const topicId = params.get('mavzu');
  const topic = topicId ? catalogService.getTopic(topicId) : null;
  if (!topic || (slug !== 'moslashtirish' && slug !== 'vaziyatli-qaror')) {
    return <Navigate to={paths.games + (topic ? '?mavzu=' + topic.id : '')} replace />;
  }

  const concepts = topicGameBank[topic.globalOrder - 1];
  const mode = gameTypes[slug];
  const matching = slug === 'moslashtirish';
  return (
    <div className="container page">
      <PageHeader
        crumbs={[{ label: tr('O‘yinlar'), to: paths.games + '?mavzu=' + topic.id }, { label: mode.title }]}
        eyebrow={tr('{0}-mavzu', topic.globalOrder)} title={mode.title} description={topic.title}
        badges={<Badge tone="info">{tr('10 ta topshiriq')}</Badge>}
        actions={<Button variant="secondary" to={paths.topic(topic.id)}>{tr('Mavzuga qaytish')}</Button>}
      />
      <div className="stack">
        <GameSession key={topic.id + ':' + slug} concepts={concepts} matching={matching} topic={topic.globalOrder} />
        <div><Button variant="secondary" to={paths.game(mode.other) + '?mavzu=' + topic.id}>
          {gameTypes[mode.other].title}
        </Button></div>
      </div>
    </div>
  );
}

function GameSession({ concepts, matching, topic }: { concepts: readonly GameConcept[]; matching: boolean; topic: number }) {
  useI18n();
  const [attempt, setAttempt] = useState(0);
  return matching ? (
    <MatchingGame key={attempt} topic={topic} concepts={concepts} restart={() => setAttempt((n) => n + 1)} />
  ) : (
    <SituationGame key={attempt} topic={topic} concepts={concepts} restart={() => setAttempt((n) => n + 1)} />
  );
}

function Score({ score, restart }: { score: number; restart: () => void }) {
  useI18n();
  return (
    <Card title={tr('O‘yin yakunlandi')}>
      <div className="stack">
        <p role="status"><strong>{score} / {taskCount}</strong>{' '}{tr('to‘g‘ri · {0}%', score * 10)}</p>
        <p>{score === taskCount ? tr('Barcha topshiriqlar to‘g‘ri bajarildi.') : tr('Mavzuni takrorlab, natijangizni yaxshilab ko‘ring.')}</p>
        <div><Button onClick={restart}>{tr('Qayta o‘ynash')}</Button></div>
      </div>
    </Card>
  );
}

function MatchingGame({ concepts, restart, topic }: { concepts: readonly GameConcept[]; restart: () => void; topic: number }) {
  useI18n();
  const record = useRecordGame();
  const [round, setRound] = useState(0);
  const [ordering] = useState(() => Array.from({ length: 2 }, () => ({
    left: shuffle(concepts.map((_, i) => i)), right: shuffle(concepts.map((_, i) => i)),
  })));
  const [picked, setPicked] = useState<number | null>(null);
  const [pairs, setPairs] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<{ question: string; correct: boolean }[]>([]);
  useAwayReset(round < 2, restart);
  const roundScore = Object.entries(pairs).filter(([left, right]) => Number(left) === right).length;
  const board = useRef<HTMLDivElement>(null);
  const [arrows, setArrows] = useState<{ id: number; path: string; color: string }[]>([]);
  useLayoutEffect(() => {
    const element = board.current;
    if (!element) return;
    const refresh = () => {
      const bounds = element.getBoundingClientRect();
      setArrows(Object.entries(pairs).flatMap(([id, target]) => {
        const left = element.querySelector(`[data-left="${id}"]`)?.getBoundingClientRect();
        const right = element.querySelector(`[data-right="${target}"]`)?.getBoundingClientRect();
        if (!left || !right) return [];
        const x1 = left.right - bounds.left;
        const x2 = right.left - bounds.left - 5;
        const y1 = left.top + left.height / 2 - bounds.top;
        const y2 = right.top + right.height / 2 - bounds.top;
        const mid = (x1 + x2) / 2;
        const color = checked ? (Number(id) === target ? '#26735b' : '#a54e32') : '#476e92';
        return [{ id: Number(id), color, path: `M${x1} ${y1} C${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}` }];
      }));
    };
    refresh();
    const observer = new ResizeObserver(refresh);
    observer.observe(element);
    element.querySelectorAll('button').forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [pairs, checked, round]);
  if (round === 2) return <Score score={score} restart={restart} />;
  const { left, right } = ordering[round];

  function assign(candidate: number) {
    if (picked === null || checked) return;
    setPairs((current) => {
      const updated = { ...current };
      const usedBy = Object.keys(updated).find((key) => updated[Number(key)] === candidate);
      if (usedBy !== undefined) delete updated[Number(usedBy)];
      updated[picked] = candidate;
      return updated;
    });
    setPicked(null);
  }

  function advance() {
    setScore(score + roundScore);
    setRound(round + 1);
    setPairs({});
    setPicked(null);
    setChecked(false);
  }

  return (
    <Card title={tr('Moslashtirish · {0}/2-bosqich', (round + 1))}>
      <div className="stack">
        <p>{round === 0 ? tr('Chapdan atamani, o‘ngdan uning ta’rifini tanlang.') : tr('Chapdan ta’rifni, o‘ngdan unga mos atamani tanlang.')}{' '}{tr('Besh juftlikni belgilang.')}</p>
        <progress value={round * 5 + Object.keys(pairs).length} max={taskCount} aria-label={tr('Bajarilgan topshiriqlar')} />
        <div className="matching-board" ref={board}>
          <svg className="matching-arrows" aria-hidden="true">
            {arrows.map(arrow => <g key={arrow.id}>
              <marker id={`pair-arrow-${arrow.id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0L10 5 0 10Z" fill={arrow.color} />
              </marker>
              <path d={arrow.path} fill="none" stroke={arrow.color} strokeWidth="2" markerEnd={`url(#pair-arrow-${arrow.id})`} />
            </g>)}
          </svg>
          <div className="stack stack--sm" aria-label={tr('Birinchi ustun')}>
            {left.map((id, i) => (
              <Button key={id} data-left={id} block style={pairStyle} aria-pressed={picked === id} variant={picked === id ? 'primary' : 'secondary'} disabled={checked} onClick={() => setPicked(id)}>
                {i + 1}. {concepts[id][round === 0 ? 0 : 1]}
                {pairs[id] !== undefined && ' → ' + String.fromCharCode(65 + right.indexOf(pairs[id]))}
              </Button>
            ))}
          </div>
          <div className="stack stack--sm" aria-label={tr('Ikkinchi ustun')}>
            {right.map((id, i) => (
              <Button key={id} data-right={id} block style={pairStyle} variant="secondary" disabled={checked || picked === null} onClick={() => assign(id)}>
                {String.fromCharCode(65 + i)}. {concepts[id][round === 0 ? 1 : 0]}
              </Button>
            ))}
          </div>
        </div>
        {checked && (
          <Notice kind="info" title={tr('{0} / 5 juftlik to‘g‘ri', roundScore)}>
            <ul className="dots">
              {left.map((id, i) => <li key={id}>{i + 1}. {pairs[id] === id ? tr('To‘g‘ri') : tr('Xato')} · {concepts[id][0]} — {concepts[id][1]}</li>)}
            </ul>
          </Notice>
        )}
        <div>{checked ? (
          <Button onClick={advance}>{round === 0 ? tr('Keyingi bosqich') : tr('Natijani ko‘rish')}</Button>
        ) : (
          <Button disabled={Object.keys(pairs).length !== concepts.length} onClick={() => {
            const nextResults = [...results, ...left.map(id => ({
              question: (round === 0 ? tr('Ta’rifni moslang') : tr('Atamani moslang')) + ' · ' + concepts[id][round === 0 ? 0 : 1],
              correct: pairs[id] === id,
            }))];
            setResults(nextResults);
            if (round === 1) record('matching', topic, nextResults);
            setChecked(true); setPicked(null);
          }}>{tr('Juftliklarni tekshirish')}</Button>
        )}</div>
      </div>
    </Card>
  );
}

function SituationGame({ concepts, restart, topic }: { concepts: readonly GameConcept[]; restart: () => void; topic: number }) {
  useI18n();
  const record = useRecordGame();
  const [questions] = useState(() => [false, true].flatMap(reverse => shuffle(concepts.map((_, answer) => {
    const alternatives = shuffle(concepts.map((_, id) => id).filter(id => id !== answer)).slice(0, 2);
    return { answer, reverse, terms: shuffle([answer, ...alternatives]), evidence: shuffle([answer, ...alternatives]) };
  }))));
  const [index, setIndex] = useState(0);
  const [slots, setSlots] = useState<{ term?: number; evidence?: number }>({});
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const question = questions[index];
  const [results, setResults] = useState<{ question: string; correct: boolean }[]>([]);
  useAwayReset(Boolean(question) && !(checked && index === questions.length - 1), restart);
  if (!question) return <Score score={score} restart={restart} />;

  const { answer, reverse } = question;
  const evidenceField = reverse ? 2 : 1;
  const evidenceLabel = reverse ? tr('Amaliy misol') : tr('Asoslovchi ta’rif');
  const complete = slots.term !== undefined && slots.evidence !== undefined;
  const correct = slots.term === answer && slots.evidence === answer;

  function place(kind: 'term' | 'evidence', id: number) {
    if (!checked) setSlots(previous => ({ ...previous, [kind]: id }));
  }

  return (
    <Card title={tr('Tahlil doskasi · {0} / {1}', index + 1, questions.length)}>
      <div className="stack">
        <progress value={index + Number(checked)} max={questions.length} aria-label={tr('Bajarilgan topshiriqlar')} />
        <div className="situation-clue">
          <small>{reverse ? tr('Nazariy belgi') : tr('Amaliy vaziyat')}</small>
          <p>{concepts[answer][reverse ? 1 : 2]}</p>
        </div>
        <p>{tr('Kartani bosing yoki mos katakka sudrang. Tekshirishdan oldin kartalarni almashtirish mumkin.')}</p>
        <div className="situation-desk">
          {(['term', 'evidence'] as const).map(kind => {
            const selected = slots[kind];
            const label = kind === 'term' ? tr('Iqtisodiy tushuncha') : evidenceLabel;
            const field = kind === 'term' ? 0 : evidenceField;
            return (
              <div key={kind} className="stack stack--sm">
                <div className={`situation-slot${checked ? selected === answer ? ' is-correct' : ' is-wrong' : ''}`}
                  onDragOver={event => { if (!checked) event.preventDefault(); }}
                  onDrop={event => {
                    event.preventDefault();
                    const value = event.dataTransfer.getData('text/plain');
                    const [type, id] = value.split(':');
                    if (type === kind && question[kind === 'term' ? 'terms' : 'evidence'].includes(Number(id))) place(kind, Number(id));
                  }}>
                  <strong>{label}</strong>
                  <p>{selected === undefined ? tr('Kartani shu yerga qo‘ying') : concepts[selected][field]}</p>
                </div>
                {question[kind === 'term' ? 'terms' : 'evidence'].map(id =>
                  <button key={id} type="button" className="test-option situation-card" disabled={checked}
                    aria-pressed={selected === id} draggable={!checked}
                    onDragStart={event => event.dataTransfer.setData('text/plain', kind + ':' + id)}
                    onClick={() => place(kind, id)}>{concepts[id][field]}</button>
                )}
              </div>
            );
          })}
        </div>
        {checked && <Notice kind="info" title={correct ? tr('Tahlil to‘g‘ri') : tr('Tahlilni solishtiring')}>
          <p><strong>{concepts[answer][0]}</strong> · {concepts[answer][1]}</p>
          <p>{concepts[answer][2]}</p>
        </Notice>}
        {checked ? (
          <Button onClick={() => { setIndex(index + 1); setSlots({}); setChecked(false); }}>
            {index === questions.length - 1 ? tr('Natijani ko‘rish') : tr('Keyingi vaziyat')}
          </Button>
        ) : <Button disabled={!complete} onClick={() => {
          if (correct) setScore(score + 1);
          const nextResults = [...results, { question: concepts[answer][reverse ? 1 : 2], correct }];
          setResults(nextResults);
          if (index === questions.length - 1) record('situation', topic, nextResults);
          setChecked(true);
        }}>{tr('Tahlilni tekshirish')}</Button>}
      </div>
    </Card>
  );
}
