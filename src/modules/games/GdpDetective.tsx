import { useState } from 'react';
import { Archive, Factory, PackageCheck, PackageSearch } from 'lucide-react';
import { Button, PageHeader } from '@/components/ui';
import { paths } from '@/navigation/paths';
import './gdpDetective.css';
import { localized, tr, useI18n } from '@/i18n';

const bins = localized([
  { id: 'final', label: 'YaIMga kiradi', icon: PackageCheck },
  { id: 'input', label: 'Oraliq mahsulot', icon: Factory },
  { id: 'excluded', label: 'YaIMga kirmaydi', icon: Archive },
] as const);
type Bin = (typeof bins)[number]['id'];
type Deal = { id: string; title: string; detail: string; value: number; bin: Bin; explanation: string };

const deals: Deal[] = localized([
  { id: 'flour', title: 'Novvoyxonaga sotilgan un', detail: 'Tegirmon shu yili mahalliy novvoyxonaga un sotdi.', value: 40, bin: 'input', explanation: 'Un non tayyorlashda ishlatildi. Unning qiymati non narxida hisobga olingan.' },
  { id: 'phone', title: 'Ishlatilgan telefon', detail: 'Qo‘shni o‘tgan yili ishlab chiqarilgan telefonini vositachisiz sotdi.', value: 100, bin: 'excluded', explanation: 'Bu oldingi yil mahsuloti. Qayta sotish joriy yil ishlab chiqarishiga kirmaydi.' },
  { id: 'bread', title: 'Aholiga sotilgan non', detail: 'Novvoyxona saralangan undan shu yili non tayyorladi va aholiga sotdi.', value: 70, bin: 'final', explanation: 'Non yakuniy mahsulot. Unning qiymati 70 birlikning ichida.' },
  { id: 'machine', title: 'Yangi uskuna', detail: 'Korxona mamlakatda shu yili tayyorlangan uskunani o‘zi ishlatish uchun sotib oldi.', value: 160, bin: 'final', explanation: 'Yangi uskuna asosiy kapitalga investitsiya sifatida YaIMga kiradi.' },
  { id: 'pension', title: 'Pensiya to‘lovi', detail: 'Davlat nafaqaxo‘rga pensiya to‘ladi.', value: 80, bin: 'excluded', explanation: 'Pensiya transfert to‘lovi. To‘lov evaziga mahsulot yoki xizmat ishlab chiqarilmadi.' },
  { id: 'fabric', title: 'Tikuvchilik sexiga mato', detail: 'Sex shu yili mahalliy fabrikadan mato olib, hammasini forma tikishga sarfladi.', value: 50, bin: 'input', explanation: 'Mato formalar ishlab chiqarishda ishlatilgan oraliq mahsulot.' },
  { id: 'repair', title: 'Uy ta’miri', detail: 'Oila mahalliy ustaga shu yili bajarilgan uy ta’miri uchun haq to‘ladi.', value: 90, bin: 'final', explanation: 'Bu joriy yilda mamlakatda ko‘rsatilgan yakuniy xizmat.' },
  { id: 'uniform', title: 'Maktab formalari', detail: 'Mahalliy sex o‘sha matodan formalar tikib, bu yil oilalarga sotdi.', value: 110, bin: 'final', explanation: 'Forma yakuniy tovar. Mato qiymati formalar narxida allaqachon hisoblangan.' },
  { id: 'export', title: 'Meva eksporti', detail: 'Mahalliy xo‘jalik shu yilgi hosilini xorijdagi xaridorga sotdi.', value: 120, bin: 'final', explanation: 'Mahalliy ishlab chiqarilgan meva eksport sifatida mamlakat YaIMiga kiradi.' },
  { id: 'gift', title: 'Pul sovg‘asi', detail: 'Ota farzandiga tug‘ilgan kuni uchun pul berdi.', value: 30, bin: 'excluded', explanation: 'Pul sovg‘asi tovar yoki xizmat ishlab chiqarilganini bildirmaydi.' },
]);
const chains = localized([
  { input: 'flour', output: 'bread', labels: ['Un', 'Non'], overlap: 40 },
  { input: 'fabric', output: 'uniform', labels: ['Mato', 'Forma'], overlap: 50 },
]);
const correctTotal = deals.reduce((total, deal) => total + (deal.bin === 'final' ? deal.value : 0), 0);

export function GdpDetective() {
  useI18n();
  const [answers, setAnswers] = useState<Partial<Record<string, Bin>>>({});
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<'solo' | 'teams'>();
  const [teamNames, setTeamNames] = useState(['1-jamoa', '2-jamoa']);
  const teams = teamNames.map((name, team) => ({
    name: name.trim() || tr('{0}-jamoa', (team + 1)),
    points: deals.filter((item, position) => position % 2 === team && answers[item.id] === item.bin).length,
  }));
  const deal = mode ? deals[index] : undefined;
  const answer = deal && answers[deal.id];
  const score = deals.filter(item => answers[item.id] === item.bin).length;
  const total = deals.reduce((sum, item) => sum + (answers[item.id] === 'final' ? item.value : 0), 0);
  const duplicateChains = chains.filter(chain => answers[chain.input] === 'final' && answers[chain.output] === 'final');

  function classify(bin: Bin) {
    if (deal && !answer) setAnswers(previous => previous[deal.id] ? previous : { ...previous, [deal.id]: bin });
  }

  function reset() {
    setAnswers({});
    setIndex(0);
    setMode(undefined);
  }

  return <div className="container page gdp-game">
    <PageHeader crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('YaIM detektivi') }]}
      title={tr('YaIM detektivi')} description={tr('13-mavzu · Bitimlarni joriy yil YaIMiga ta’siri bo‘yicha saralang.')} />
    {!mode ? <div className="gdp-board">
      <h2>{tr('O‘yin rejimini tanlang')}</h2>
      <p>{tr('Jamoaviy rejimda ikki jamoa bitta ekranda navbat bilan o‘ynaydi. Har biriga beshtadan bitim beriladi.')}</p>
      <div className="gdp-team-names">
        {teamNames.map((name, team) => <label key={team}>
          {tr('{0}-jamoa nomi', team + 1)}
          <input className="search-control" maxLength={30} value={name}
            onChange={event => setTeamNames(names => names.map((value, position) => position === team ? event.target.value : value))} />
        </label>)}
      </div>
      <div className="presentation-actions">
        <Button onClick={() => setMode('teams')}>{tr('Jamoaviy o‘yinni boshlash')}</Button>
        <Button variant="secondary" onClick={() => setMode('solo')}>{tr('Yakka o‘ynash')}</Button>
      </div>
    </div> : <div className="gdp-board">
      {mode === 'teams' && <div className="gdp-team-scores" aria-label={tr('Jamoalar ballari')}>
        {teams.map((team, position) => <div key={position} data-active={Boolean(deal) && index % 2 === position}>
          <span>{team.name}{deal && index % 2 === position && ' ' + tr('· Navbat sizda')}</span>
          <strong>{team.points} / 5</strong>
        </div>)}
      </div>}
      <div className="gdp-dashboard">
        <div><span>{tr('Saralandi')}</span><strong>{Object.keys(answers).length} / {deals.length}</strong></div>
        <div><span>{tr('To‘g‘ri')}</span><strong>{score}</strong></div>
        <div><span>{tr('Siz hisoblagan YaIM')}</span><strong>{tr('{0} birlik', total)}</strong></div>
      </div>
      {deal ? <>
        <div className="gdp-belt">
          <article key={deal.id} className="gdp-deal" draggable={!answer}
            onDragStart={event => { event.dataTransfer.setData('application/x-gdp-deal', deal.id); event.dataTransfer.effectAllowed = 'move'; }}>
            <PackageSearch aria-hidden />
            <div><h2>{deal.title}</h2><p>{deal.detail}</p></div>
            <strong className="gdp-value">{tr('{0} birlik', deal.value)}</strong>
          </article>
        </div>
        <div className="gdp-bins">
          {bins.map(({ id, label, icon: Icon }) => <button type="button" key={id} disabled={Boolean(answer)}
            data-result={answer ? id === deal.bin ? 'correct' : id === answer ? 'incorrect' : undefined : undefined}
            onClick={() => classify(id)}
            onDragOver={event => { if (!answer && event.dataTransfer.types.includes('application/x-gdp-deal')) event.preventDefault(); }}
            onDrop={event => { event.preventDefault(); if (event.dataTransfer.getData('application/x-gdp-deal') === deal.id) classify(id); }}>
            <Icon aria-hidden />
            <span>{label}</span>
          </button>)}
        </div>
        <div className="gdp-feedback">
          <p role="status">{answer ? <><strong>{answer === deal.bin ? tr('To‘g‘ri.') : tr('Xato.')}</strong> {deal.explanation}</> :
            tr('Kartani qutiga torting yoki qutini bosing. «Oraliq mahsulot» qutisidagi bitim yakuniy qiymatga alohida qo‘shilmaydi.')}</p>
          {answer && <Button onClick={() => setIndex(index + 1)}>{index === deals.length - 1 ? tr('Natijani ko‘rish') : tr('Keyingi bitim')}</Button>}
        </div>
      </> : <div className="gdp-feedback">
        <div><h2>{tr('Hisob yakunlandi')}</h2>
          {mode === 'teams' && <p><strong>{teams[0].points === teams[1].points ? tr('Durang') : tr('G‘olib — {0}', (teams[0].points > teams[1].points ? teams[0].name : teams[1].name))}</strong></p>}
          <p>{tr('{0} / {1} ta bitim to‘g‘ri saralandi. To‘g‘ri YaIM', score, deals.length)}{' '}<strong>{tr('{0} birlik', correctTotal)}</strong>.</p>
        </div>
        <Button onClick={reset}>{tr('Qayta o‘ynash')}</Button>
      </div>}
      {duplicateChains.length > 0 && <div className="gdp-duplicates" aria-live="polite">
        {duplicateChains.map(chain => <div key={chain.input}>
          <div className="gdp-chain"><strong>{chain.labels[0]}</strong><span aria-hidden /><strong>{chain.labels[1]}</strong></div>
          <p>{tr('{0} birlik ikki marta hisoblandi.', chain.overlap)}</p>
        </div>)}
      </div>}
      {!deal && <details className="gdp-review"><summary>{tr('Bitimlar tahlili')}</summary>
        <ul>{deals.map(item => <li key={item.id}>
          <strong>{item.title}</strong> · {answers[item.id] === item.bin ? tr('To‘g‘ri') : tr('Xato')}. {item.explanation}
        </li>)}</ul>
      </details>}
    </div>}
  </div>;
}
