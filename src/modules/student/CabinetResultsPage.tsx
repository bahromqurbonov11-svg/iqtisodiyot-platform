import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, PageHeader, Tabs } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { catalogService } from '@/services/catalog.service';
import { supabase } from '@/services/supabase';
import { useAdminActivity } from '@/modules/admin/adminActivity';
import { AdminGameCharts } from '@/modules/admin/AdminGameCharts';
import { Activity, Gauge, ListChecks, ShieldAlert } from 'lucide-react';
import { QuestionRanking, KpiTiles, TopicMap, TopicPanel, TopicRanking, TrendChart, type Stat } from '@/modules/analytics/AnalyticsViews';
import { intlLocale, tr, useI18n } from '@/i18n';
import { useTexts } from '@/i18n/remote';
import { isVoid } from '@/services/testAttempts';

interface Result {
  attempt_id: string;
  student: string;
  taken_at: string;
  points: number;
  /** Haqiqiy to‘g‘ri javoblar: rasmiy hisoblanmagan urinishda `points` 0 bo‘ladi. */
  actual?: number;
  away?: number;
  total: number;
  test_scope: number | null;
  student_id: string;
  group_id: string | null;
  group_name: string | null;
  items: { bank: string; number: number; question: string; topic: number | null; correct: boolean | null }[] | null;
}

/** Tanlangan sana va soat Toshkent vaqtida (UTC+5). "24:00" shu kunning oxirini bildiradi. */
const tashkentTime = (date: string, time: string) => Date.parse(`${date}T${time}:00+05:00`);
const hourLabel = (hour: number) => String(hour).padStart(2, '0') + ':00';
const startHours = Array.from({ length: 24 }, (_, hour) => hourLabel(hour));
const endHours = Array.from({ length: 24 }, (_, hour) => hourLabel(hour + 1));

/** Har bir talaba va mavzudan eng yaxshi natija, umumiy va semestr testlaridan so‘nggi ikkitasi. */
function selectAttempts(rows: Result[]): Result[] {
  const counts = new Map<string, number>();
  const bestByTopic = new Map<string, Result>();
  const chronological = [...rows].sort((a, b) =>
    Date.parse(b.taken_at) - Date.parse(a.taken_at) || b.attempt_id.localeCompare(a.attempt_id));
  for (const result of chronological) {
    if ((result.test_scope ?? 0) <= 0 || result.total <= 0) continue;
    const key = result.student_id + ':' + result.test_scope;
    const best = bestByTopic.get(key);
    const lead = best ? result.points * best.total - best.points * result.total : 1;
    if (lead > 0 || (lead === 0 && best && isVoid(best) && !isVoid(result))) bestByTopic.set(key, result);
  }
  return chronological.filter(result => {
    if ((result.test_scope ?? 0) > 0) return bestByTopic.get(result.student_id + ':' + result.test_scope) === result;
    const count = counts.get(result.student_id) ?? 0;
    if (count >= 2) return false;
    counts.set(result.student_id, count + 1);
    return true;
  });
}

const groupKey = (id: string | number | null) => id == null ? 'ungrouped' : String(id);

export function CabinetResultsPage({ admin = false }: { admin?: boolean }) {
  useI18n();
  const [results, setResults] = useState<Result[]>();
  const [failed, setFailed] = useState(false);
  const [params] = useSearchParams();
  const [student, setStudent] = useState(() => admin ? (params.get('talaba') ?? '') : '');
  const activity = useAdminActivity(admin);
  const [group, setGroup] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [kind, setKind] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [fromTime, setFromTime] = useState('00:00');
  const [toTime, setToTime] = useState('24:00');
  const [report, setReport] = useState('tests');
  const [limit, setLimit] = useState(12);
  const [practice, setPractice] = useState<string>();
  const topics = catalogService.getTopics().data;
  const showTests = !admin || report === 'tests';

  useEffect(() => {
    let active = true;
    let inFlight = false;
    async function refresh() {
      if (inFlight || (admin && document.hidden)) return;
      inFlight = true;
      const { data, error } = await supabase.rpc('econ_analytics');
      inFlight = false;
      if (!active) return;
      setFailed(Boolean(error));
      if (!error) setResults((data ?? []) as Result[]);
    }
    void refresh();
    const timer = admin ? window.setInterval(refresh, 60_000) : undefined;
    if (admin) document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      if (admin) document.removeEventListener('visibilitychange', refresh);
    };
  }, [admin]);

  const kindOf = (scope: number | null) => scope === null ? 'general' : scope > 0 ? 'topic' : 'semester';
  const from = fromDate ? tashkentTime(fromDate, fromTime) : -Infinity;
  const to = toDate ? tashkentTime(toDate, toTime) : Infinity;
  const inPeriod = (timestamp: string) => {
    const time = Date.parse(timestamp);
    return time >= from && time < to;
  };
  // Avval davr, keyin saralash: aks holda davrdan tashqaridagi yaxshiroq natija davr ichidagisini yashirib qo‘yadi.
  const baseMatching = selectAttempts((results ?? []).filter(result => inPeriod(result.taken_at)))
    .filter(result => !group || groupKey(result.group_id) === group);
  const matching = baseMatching.filter(result => !kind || kindOf(result.test_scope) === kind);
  const comparison = matching.flatMap(row => {
    const items = row.items?.filter(item => typeof item.correct === 'boolean') ?? [];
    const detailed = items.length === row.total && row.total > 0;
    if (!topicFilter) return [{ ...row, items }];
    const selectedTopicNumber = Number(topicFilter);
    if (row.test_scope === selectedTopicNumber) return [{ ...row, items }];
    if (!detailed || (row.test_scope ?? 0) > 0) return [];
    const selected = items.filter(item => item.topic === selectedTopicNumber);
    const actual = selected.filter(item => item.correct).length;
    return selected.length ? [{ ...row, items: selected, total: selected.length, points: isVoid(row) ? 0 : actual, actual }] : [];
  });
  const filtered = student ? comparison.filter(row => row.student_id === student) : comparison;
  // Rasmiy hisoblanmagan urinish ro‘yxat va reytingda 0 bo‘lib turadi, lekin bilim statistikasiga (mavzu, savol, o‘rtacha) kirmaydi.
  const official = filtered.filter(row => !isVoid(row));
  const kindLabels: Record<string, string> = { topic: tr('Mavzulashtirilgan testlar'), general: tr('Umumiy testlar'), semester: tr('Semestr testlari') };
  const kindRows = Object.entries(kindLabels).filter(([key]) => !kind || key === kind).map(([key, label]) => {
    const rows = official.filter(result => kindOf(result.test_scope) === key);
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    const points = rows.reduce((sum, row) => sum + row.points, 0);
    return { key, label, attempts: rows.length, students: new Set(rows.map(row => row.student_id)).size, total, percent: total ? Math.round(100 * points / total) : 0 };
  });
  /** Har bir mavzu bo‘yicha: mavzulashtirilgan va umumiy/semestr testlaridagi javoblar. */
  const perTopic = topics.filter(topic => !topicFilter || topic.globalOrder === Number(topicFilter)).map(topic => {
    let sTotal = 0, sCorrect = 0, gTotal = 0, gCorrect = 0;
    for (const row of official) {
      if (row.test_scope === topic.globalOrder) {
        sTotal += row.total;
        sCorrect += row.points;
      } else if (row.test_scope === null || row.test_scope < 0) {
        for (const item of row.items ?? []) if (item.topic === topic.globalOrder) { gTotal++; gCorrect += Number(item.correct); }
      }
    }
    return { topic, sTotal, sCorrect, gTotal, gCorrect };
  });
  const visibleItems = official.flatMap(result => result.items);
  const questionGroups = new Map<string, typeof visibleItems>();
  visibleItems.forEach(item => {
    const key = item.bank + ':' + item.number + ':' + item.question;
    const groupItems = questionGroups.get(key) ?? [];
    groupItems.push(item);
    questionGroups.set(key, groupItems);
  });
  useTexts([...questionGroups.values()].map(answers => answers[0].question));
  const difficult = [...questionGroups.values()].map(answers => ({
    label: tr(answers[0].question), total: answers.length,
    wrong: answers.filter(item => !item.correct).length,
    percent: Math.round(100 * answers.filter(item => item.correct).length / answers.length),
    topic: answers[0].topic,
  })).filter(item => item.wrong > 0).sort((a, b) => b.wrong - a.wrong || a.percent - b.percent);
  const groups = new Map((results ?? []).map(row => [groupKey(row.group_id), row.group_name ?? tr('Guruhsiz')]));
  activity.data?.groups.forEach(entry => groups.set(String(entry.id), entry.name));
  if (activity.data?.students.some(row => row.group_id == null)) groups.set('ungrouped', tr('Guruhsiz'));
  const trend = official.filter(row => row.total > 0).slice(0, 12).reverse();
  const students = new Map((results ?? []).filter(row => !group || groupKey(row.group_id) === group).map(row => [row.student_id, row.student]));
  const gameStudents = (activity.data?.students ?? []).filter(row => (!group || groupKey(row.group_id) === group) && (!student || row.id === student));
  activity.data?.students.filter(row => !group || groupKey(row.group_id) === group)
    .forEach(row => students.set(row.id, row.name));
  const testGroups = new Map<string, { label: string; total: number; points: number }>();
  const totalsByStudent = new Map<string, {
    id: string; name: string; group: string; attempts: number; total: number; points: number; actual: number;
  }>();
  for (const attempt of official) {
    const key = String(attempt.group_id ?? '');
    const category = testGroups.get(key) ?? { label: attempt.group_name ?? tr('Guruh biriktirilmagan'), total: 0, points: 0 };
    category.total += attempt.total;
    category.points += attempt.points;
    testGroups.set(key, category);
  }
  for (const attempt of admin ? comparison : []) {
    if (attempt.total <= 0) continue;
    const learner = totalsByStudent.get(attempt.student_id) ?? {
      id: attempt.student_id, name: attempt.student || tr('Ism kiritilmagan'),
      group: attempt.group_name ?? tr('Guruhsiz'), attempts: 0, total: 0, points: 0, actual: 0,
    };
    learner.attempts++;
    learner.total += attempt.total;
    learner.points += attempt.points;
    learner.actual += attempt.actual ?? attempt.points;
    totalsByStudent.set(learner.id, learner);
  }
  const ranking = [...totalsByStudent.values()].sort((a, b) =>
    b.points * a.total - a.points * b.total || b.total - a.total || a.name.localeCompare(b.name, 'uz'));

  const mapStats = new Map<number, Stat>();
  const addStat = (topic: number, total: number, correct: number) => {
    const old = mapStats.get(topic) ?? { total: 0, correct: 0 };
    mapStats.set(topic, { total: old.total + total, correct: old.correct + correct });
  };
  for (const row of official) {
    if (row.test_scope && row.test_scope > 0) {
      addStat(row.test_scope, row.total, row.points);
    } else {
      for (const item of row.items) if (item.topic) addStat(item.topic, 1, Number(item.correct));
    }
  }
  const selectedTopic = topicFilter ? topics.find(topic => topic.globalOrder === Number(topicFilter)) : undefined;
  const toggleTopic = (n: number) => { setTopicFilter(current => current === String(n) ? '' : String(n)); setLimit(12); };
  const mapParts = catalogService.getSubject().data.parts.map(part => ({
    id: part.id, title: part.title, topics: topics.filter(topic => topic.partId === part.id),
  }));
  const gapCount = [...mapStats.values()].filter(stat => stat.total > 0 && 100 * stat.correct / stat.total < 60).length;
  const sumTotal = official.reduce((sum, row) => sum + row.total, 0);
  const sumPoints = official.reduce((sum, row) => sum + row.points, 0);
  const overall = sumTotal > 0 ? Math.round(100 * sumPoints / sumTotal) : 0;
  const trendPoints = trend.map(result => ({
    label: new Date(result.taken_at).toLocaleString(intlLocale(), { timeZone: 'Asia/Tashkent', dateStyle: 'short', timeStyle: 'short' }),
    percent: Math.round(100 * result.points / result.total),
    detail: result.points + ' / ' + result.total,
  }));

  function bars(rows: { label: string; total: number; percent: number; wrong?: number; topicId?: string; topicNumber?: number }[]) {
    return <div className="stack">{rows.map(row => (
      <div key={row.label} className="analytics-bar">
        {!admin && row.topicId ? (
          <button type="button" className="analytics-topic-button" aria-expanded={practice === row.topicId}
            onClick={() => setPractice(current => current === row.topicId ? undefined : row.topicId)}>{row.label}</button>
        ) : <strong>{row.label}</strong>}
        <progress aria-label={row.label} value={row.percent} max={100} />
        <span>{tr('{0}% to‘g‘ri · {1} ta javob', row.percent, row.total)}{row.wrong !== undefined && ' ' + tr('· {0} ta xato', row.wrong)}</span>
        {!admin && row.topicId && practice === row.topicId && <div className="presentation-actions">
          <Link className="btn btn--secondary btn--sm" to={paths.topic(row.topicId) + '?tab=taqdimot'}>{tr('Slaydlar')}</Link>
          <Link className="btn btn--secondary btn--sm" to={paths.materials + '?tur=keyslar&mavzu=' + row.topicNumber}>{tr('Keyslar')}</Link>
          <Link className="btn btn--secondary btn--sm" to={paths.test('test-' + row.topicId)}>{tr('Mavzu testi')}</Link>
        </div>}
      </div>
    ))}</div>;
  }

  return (
    <>
      <PageHeader eyebrow={admin ? tr('Analitika') : tr('Shaxsiy natijalar')} title={admin ? tr('Talabalar natijalari') : tr('Mening natijalarim')}
        description={showTests ? (from !== -Infinity || to !== Infinity ? tr('Tanlangan davr ichida har bir talaba va mavzu uchun eng yuqori foiz olinadi. Umumiy va semestr testlaridan eng so‘nggi ikkita natija olinadi.') : tr('Har bir talaba va mavzu uchun eng yuqori foiz olinadi. Umumiy va semestr testlaridan eng so‘nggi ikkita natija olinadi.')) : tr('O‘yin natijalarini guruh, talaba, mavzu va sana bo‘yicha ko‘ring.')} />
      {admin && <Tabs ariaLabel={tr('Hisobot turi')} value={report} onChange={setReport}
        items={[{ value: 'tests', label: tr('Test natijalari') }, { value: 'games', label: tr('O‘yinlar statistikasi') }]} />}
      <Card title={tr('Natijalarni filtrlash')} className="mt-5">
        <div className={admin ? 'admin-report-filters' : 'stack'}>
          {admin && <>
            <label>{tr('Guruh')}<select className="search-control" value={group} onChange={event => { setGroup(event.target.value); setStudent(''); setLimit(12); }}>
              <option value="">{tr('Barcha guruhlar')}</option>
              {[...groups].map(([id, name]) => <option key={id} value={id}>{name || id}</option>)}
            </select></label>
            <label>{tr('Talaba')}<select className="search-control" value={student} onChange={event => { setStudent(event.target.value); setLimit(12); }}>
              <option value="">{tr('Barcha talabalar')}</option>
              {[...students].map(([id, name]) => <option key={id} value={id}>{name || id}</option>)}
            </select></label>
          </>}
          {showTests && <label>{tr('Test turi')}<select className="search-control" value={kind} onChange={event => { setKind(event.target.value); setLimit(12); }}>
            <option value="">{tr('Barcha testlar')}</option>
            {Object.entries(kindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>}
          <label>{tr('Mavzu')}<select className="search-control" value={topicFilter} onChange={event => { setTopicFilter(event.target.value); setLimit(12); }}>
            <option value="">{tr('Barcha mavzular')}</option>
            {topics.map(topic => <option key={topic.id} value={topic.globalOrder}>{tr('{0}-mavzu · {1}', topic.globalOrder, topic.title)}</option>)}
          </select></label>
          {admin && <>
            <label>{tr('Boshlanish sanasi')}<input type="date" className="search-control" value={fromDate}
              max={toDate || undefined} onChange={event => { setFromDate(event.target.value); setLimit(12); }} /></label>
            <label>{tr('Boshlanish soati')}<select className="search-control" value={fromTime} disabled={!fromDate}
              onChange={event => { setFromTime(event.target.value); setLimit(12); }}>
              {startHours.map(time => <option key={time} value={time}>{time}</option>)}
            </select></label>
            <label>{tr('Tugash sanasi')}<input type="date" className="search-control" value={toDate}
              min={fromDate || undefined} onChange={event => { setToDate(event.target.value); setLimit(12); }} /></label>
            <label>{tr('Tugash soati')}<select className="search-control" value={toTime} disabled={!toDate}
              onChange={event => { setToTime(event.target.value); setLimit(12); }}>
              {endHours.map(time => <option key={time} value={time}>{time}</option>)}
            </select></label>
          </>}
        </div>
        {admin && <p className="small muted mt-3">{tr('Soatni tanlash uchun avval sanani belgilang. Vaqt Toshkent bo‘yicha.')}</p>}
        {from >= to && <p role="alert">{tr('Tugash vaqti boshlanish vaqtidan keyin bo‘lishi kerak.')}</p>}
        {(group || student || topicFilter || (showTests && kind) || fromDate || toDate) && <Button className="mt-3" variant="secondary" onClick={() => {
          setGroup(''); setStudent(''); setTopicFilter(''); setKind(''); setFromDate(''); setToDate(''); setFromTime('00:00'); setToTime('24:00'); setLimit(12);
        }}>{tr('Filtrlarni tozalash')}</Button>}
      </Card>
      {showTests && results && <>
        <div className="mt-5"><KpiTiles tiles={[
          { label: tr('Test urinishlari'), value: official.length, hint: admin ? tr('{0} ta talaba qatnashgan', new Set(official.map(row => row.student_id)).size) : tr('topshirilgan testlar'), tone: 'primary', icon: <ListChecks size={20} /> },
          { label: tr('O‘rtacha natija'), value: sumTotal ? overall : null, suffix: sumTotal ? '%' : undefined, hint: sumTotal ? tr('{0} ta savol asosida', sumTotal) : tr('Natija mavjud emas'), tone: !sumTotal ? 'info' : overall >= 80 ? 'success' : overall >= 60 ? 'warning' : 'danger', icon: <Gauge size={20} /> },
          { label: tr('Natijasi bor mavzular'), value: mapStats.size, suffix: ' / ' + topics.length, hint: tr('qolganlarida ma’lumot hali yo‘q'), tone: 'info', icon: <Activity size={20} /> },
          { label: tr('Bo‘shliq kuzatilgan mavzu'), value: gapCount, hint: tr('60% dan past natija'), tone: gapCount ? 'danger' : 'success', icon: <ShieldAlert size={20} /> },
        ]} /></div>
        <Card title={tr('{0} mavzu xaritasi', topics.length)} subtitle={tr('Rang o‘zlashtirish darajasini bildiradi. Mavzuni bossangiz, tahlil pastda ochiladi.')} className="mt-5">
          <TopicMap parts={mapParts} stats={mapStats} selected={selectedTopic?.globalOrder} onSelect={toggleTopic} />
        </Card>
        {selectedTopic && <div className="mt-5"><TopicPanel topic={selectedTopic} stat={mapStats.get(selectedTopic.globalOrder)} hard={difficult}
          student={!admin} onClose={() => setTopicFilter('')} /></div>}
        <div className="grid grid--2 mt-5">
          <Card title={tr('Mavzular reytingi')} subtitle={tr('Mavzu raqami, natija va xatolar soni')}>
            <TopicRanking topics={topics} stats={mapStats} selected={selectedTopic?.globalOrder} onSelect={toggleTopic} />
          </Card>
          <Card title={tr('Natijalar dinamikasi')} subtitle={tr('So‘nggi urinishlar, foizda')}>
            <TrendChart points={trendPoints} />
          </Card>
        </div>
        {admin && <Card title={tr('Talabalar reytingi')} subtitle={tr('Tanlangan testlardagi to‘g‘ri javoblar ulushi bo‘yicha. Ulush teng bo‘lsa, ko‘proq savol ishlagan talaba yuqorida turadi.')} className="mt-5">
          {ranking.length ? <div className="table-wrap"><table className="table">
            <thead><tr><th>{tr('O‘rin')}</th><th>{tr('Talaba')}</th><th>{tr('Guruh')}</th><th>{tr('Testlar')}</th><th>{tr('To‘g‘ri javoblar')}</th><th>{tr('Natija')}</th></tr></thead>
            <tbody>{ranking.map((row, index) => (!student || row.id === student) && <tr key={row.id}>
              <td data-label={tr('O‘rin')}>{index + 1}</td>
              <td data-label={tr('Talaba')}><button type="button" className="analytics-topic-button"
                aria-pressed={student === row.id} onClick={() => { setStudent(current => current === row.id ? '' : row.id); setLimit(12); }}>
                {row.name}
              </button></td>
              <td data-label={tr('Guruh')}>{row.group}</td>
              <td data-label={tr('Testlar')}>{row.attempts}</td>
              <td data-label={tr('To‘g‘ri javoblar')}>{row.points} / {row.total}{row.actual > row.points && ' (' + row.actual + ')'}</td>
              <td data-label={tr('Natija')}><strong>{(100 * row.points / row.total).toFixed(2).replace('.', ',')}%</strong></td>
            </tr>)}</tbody>
          </table></div> : <p>{tr('Bu tanlov bo‘yicha reyting uchun test natijasi yo‘q.')}</p>}
        </Card>}
        {admin && <Card title={tr('Testlar · guruhlar bo‘yicha')} className="mt-5">
          <div className="admin-summary"><strong>{tr('{0} ta test urinish', official.length)}</strong><strong>{tr('{0} ta qatnashgan talaba', new Set(official.map(row => row.student_id)).size)}</strong></div>
          {testGroups.size ? bars([...testGroups.values()].filter(row => row.total > 0)
            .map(row => ({ ...row, percent: Math.round(100 * row.points / row.total), wrong: row.total - row.points }))) : <p>{tr('Bu tanlov uchun test natijasi yo‘q.')}</p>}
        </Card>}
        {admin && <Card title={tr('Test turlari bo‘yicha statistika')} subtitle={tr('Mavzulashtirilgan, umumiy va semestr testlari alohida hisoblanadi')} className="mt-5">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{tr('Test turi')}</th><th>{tr('Urinishlar')}</th><th>{tr('Talabalar')}</th><th>{tr('Javoblar')}</th><th>{tr('To‘g‘ri')}</th></tr></thead>
            <tbody>{kindRows.map(row => <tr key={row.key}>
              <td data-label={tr('Test turi')}><strong>{row.label}</strong></td><td data-label={tr('Urinishlar')}>{row.attempts}</td>
              <td data-label={tr('Talabalar')}>{row.students}</td><td data-label={tr('Javoblar')}>{row.total}</td>
              <td data-label={tr('To‘g‘ri')}>{row.total ? row.percent + '%' : '—'}</td></tr>)}</tbody>
          </table></div>
        </Card>}
        {admin && <Card title={tr('Mavzular bo‘yicha: test turlari taqqosi')} subtitle={tr('Har bir mavzuda mavzulashtirilgan va umumiy/semestr testlaridagi to‘g‘ri javoblar ulushi')} className="mt-5">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{tr('Mavzu')}</th><th>{tr('Mavzulashtirilgan')}</th><th>{tr('Umumiy / semestr')}</th></tr></thead>
            <tbody>{perTopic.map(row => <tr key={row.topic.id}>
              <td data-label={tr('Mavzu')}><strong>{row.topic.globalOrder}.</strong> {row.topic.title}</td>
              <td data-label={tr('Mavzulashtirilgan')}>{row.sTotal ? tr('{0}% · {1} ta javob', Math.round(100 * row.sCorrect / row.sTotal), row.sTotal) : tr('ma’lumot yo‘q')}</td>
              <td data-label={tr('Umumiy / semestr')}>{row.gTotal ? tr('{0}% · {1} ta javob', Math.round(100 * row.gCorrect / row.gTotal), row.gTotal) : tr('ma’lumot yo‘q')}</td></tr>)}</tbody>
          </table></div>
        </Card>}
        <Card title={tr('Ko‘p xato qilingan savollar reytingi')} subtitle={selectedTopic ? tr('{0}-mavzu bo‘yicha', selectedTopic.globalOrder) : tr('Barcha mavzular bo‘yicha')} className="mt-5">
          <QuestionRanking rows={difficult} />
        </Card>
      </>}
      {showTests && <Card title={tr('Topshirilgan testlar')} className="mt-5">
        {failed && <p role="alert">{tr('Natijalarni yuklab bo‘lmadi.')}</p>}
        {!results && !failed && <p role="status">{tr('Natijalar yuklanmoqda…')}</p>}
        {results && filtered.length === 0 && <p>{tr('Bu tanlov bo‘yicha topshirilgan testlar yo‘q.')}</p>}
        <div className="stack">
          {filtered.slice(0, admin ? limit : undefined).map(result => {
            const mode = result.test_scope === -1 ? '1-semestr' : result.test_scope === -2 ? '2-semestr' :
              (result.test_scope && result.test_scope > 0 ? tr('{0}-mavzu ·', result.test_scope) + ' ' : '') + (topics.find(topic => topic.globalOrder === result.test_scope)?.title ?? tr('Test'));
            return (
              <div key={result.attempt_id} className="card card--pad">
                <strong>{admin ? result.student + ' · ' : ''}{mode}</strong>
                <div>{selectedTopic && <span>{tr('{0}-mavzu kesimi ·', selectedTopic.globalOrder)}{' '}</span>}
                  {!result.total ? '—' : isVoid(result) ? '0 / ' + result.total + ' (' + (result.actual ?? 0) + ')'
                    : result.points + ' / ' + result.total + ' · ' + Math.round(100 * result.points / result.total) + '%'}</div>
                {isVoid(result) && <div className="small muted">{tr('Saytdan {0} marta chiqilgan, natija rasmiy hisoblanmagan', result.away ?? 0)}</div>}
                <small>{new Date(result.taken_at).toLocaleString(intlLocale(), { timeZone: 'Asia/Tashkent' })}</small>
                <details className="mt-3">
                  <summary>{tr('Savolma-savol tafsilot')}</summary>
                  {!!result.items.length && <ol className="stack mt-3">
                    {result.items.map((item, i) => <li key={item.bank + ':' + item.number + ':' + i}>
                      <strong>{item.correct ? tr('To‘g‘ri') : tr('Xato')}</strong>{' · '}{tr(item.question)}
                    </li>)}
                  </ol>}
                  {result.items.length < result.total && <p className="small muted mt-3">
                    {result.items.length ? tr('Ayrim savollarning tafsiloti saqlanmagan.') : tr('Bu urinishning savolma-savol tafsiloti saqlanmagan.')}
                  </p>}
                </details>
              </div>
            );
          })}
        </div>
        {admin && filtered.length > limit && <Button className="mt-3" variant="secondary"
          onClick={() => setLimit(value => value + 12)}>{tr('Yana 12 ta ko‘rish')}</Button>}
        {!admin && <Button to={paths.tests} className="mt-3">{tr('Testlarga o‘tish')}</Button>}
      </Card>}
      {admin && activity.error && <p role="alert">{tr('O‘yin va guruh ma’lumotlarini yuklab bo‘lmadi.')}</p>}
      {!showTests && !activity.data && !activity.error && <p role="status">{tr('O‘yin natijalari yuklanmoqda…')}</p>}
      {!showTests && activity.data && <AdminGameCharts games={activity.data.games.filter(row => inPeriod(row.played_at))} students={gameStudents}
        groups={activity.data.groups} topic={topicFilter} />}
    </>
  );
}
