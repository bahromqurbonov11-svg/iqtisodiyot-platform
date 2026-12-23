import { useState } from 'react';
import { Button, PageHeader } from '@/components/ui';
import { paths } from '@/navigation/paths';
import './macroShocks.css';
import { localized, tr, useI18n } from '@/i18n';

type Shift = -1 | 0 | 1;
const directions = localized([{ value: -1, label: 'Chapga' }, { value: 0, label: 'O‘z joyida' }, { value: 1, label: 'O‘ngga' }] as const);
const rounds: { event: string; demand: Shift; supply: Shift; why: string }[] = localized([
  { event: 'Korxonalar investitsiya xarajatlarini oshirdi.', demand: 1, supply: 0, why: 'Investitsiya xarajatlarining oshishi yalpi talabni ko‘paytiradi.' },
  { event: 'Ishlab chiqaruvchilar uchun elektr energiyasi qimmatlashdi.', demand: 0, supply: -1, why: 'Ishlab chiqarish xarajati ortgani uchun qisqa muddatli yalpi taklif kamayadi.' },
  { event: 'Oilalar bugungi iste’mol xarajatlarini qisqartirdi.', demand: -1, supply: 0, why: 'Iste’mol xarajatlarining qisqarishi yalpi talabni kamaytiradi.' },
  { event: 'Yangi texnologiya korxonalarning bir birlik mahsulotga sarfini kamaytirdi.', demand: 0, supply: 1, why: 'Xarajat kamayishi qisqa muddatli yalpi taklifni oshiradi.' },
  { event: 'Davlat xaridlari oshdi va ishlab chiqarish xarajatlari kamaydi. Modelda ikkala siljish bir qadamdan.', demand: 1, supply: 1, why: 'Yalpi talab va taklif o‘ngga siljiydi. Ushbu modelda narx darajasi o‘zgarmaydi, real ishlab chiqarish oshadi.' },
  { event: 'Eksportga talab pasaydi va energiya qimmatlashdi. Modelda ikkala siljish bir qadamdan.', demand: -1, supply: -1, why: 'Yalpi talab va taklif chapga siljiydi. Ushbu modelda narx darajasi o‘zgarmaydi, real ishlab chiqarish kamayadi.' },
  { event: 'Aholi iste’moli oshdi va xomashyo qimmatlashdi. Modelda ikkala siljish bir qadamdan.', demand: 1, supply: -1, why: 'Talab o‘ngga, taklif chapga siljiydi. Ushbu modelda narx darajasi oshadi, real ishlab chiqarish o‘zgarmaydi.' },
  { event: 'Investitsiya xarajatlari kamaydi va ishlab chiqarish unumdorligi oshdi. Modelda ikkala siljish bir qadamdan.', demand: -1, supply: 1, why: 'Talab chapga, taklif o‘ngga siljiydi. Ushbu modelda narx darajasi pasayadi, real ishlab chiqarish o‘zgarmaydi.' },
]);

function CurveControls({ label, value, onChange, disabled }: {
  label: string; value: Shift; onChange: (shift: Shift) => void; disabled: boolean;
}) {
  useI18n();
  return <fieldset disabled={disabled}>
    <legend>{label}</legend>
    <div className="macro-options">{directions.map(direction => <button key={direction.value} type="button"
      aria-pressed={value === direction.value} onClick={() => onChange(direction.value)}>{direction.label}</button>)}</div>
  </fieldset>;
}

export function MacroShocks() {
  useI18n();
  const [mode, setMode] = useState<'solo' | 'teams'>();
  const [index, setIndex] = useState(0);
  const [demand, setDemand] = useState<Shift>(0);
  const [supply, setSupply] = useState<Shift>(0);
  const [results, setResults] = useState<number[]>([]);
  const round = rounds[index];
  const checked = results.length > index;
  const x = 210 + (demand + supply) * 20;
  const y = 134 - (demand - supply) * 12;
  const scores = [0, 1].map(team => results.reduce((sum, points, i) => sum + (i % 2 === team ? points : 0), 0));
  const trend = (delta: number) => delta > 0 ? tr('oshadi') : delta < 0 ? tr('pasayadi') : tr('o‘zgarmaydi');

  return <div className="container page">
    <PageHeader crumbs={[{ label: tr('O‘yinlar'), to: paths.games }, { label: tr('Iqtisodiy zarbalar') }]}
      title={tr('Iqtisodiy zarbalar')} description={tr('14-mavzu · Yalpi talab va qisqa muddatli yalpi taklif')} />
    {!mode ? <div className="presentation-actions">
      <Button onClick={() => setMode('solo')}>{tr('Yakka o‘ynash')}</Button>
      <Button variant="secondary" onClick={() => setMode('teams')}>{tr('Ikki jamoa bilan o‘ynash')}</Button>
    </div> : <div className="macro-game">
      {mode === 'teams' && <p className="macro-score">{tr('1-jamoa {0} ball · 2-jamoa {1} ball', scores[0], scores[1])}</p>}
      {round ? <>
        <div className="macro-plot">
          <svg viewBox="0 0 420 280" role="img" aria-label={tr('Yalpi talab va qisqa muddatli yalpi taklif grafigi')}>
            {[74, 104, 134, 164, 194].map(line => <path key={line} d={`M48 ${line} H380`} stroke="#dce8e4" />)}
            <path d="M48 36 V228 H380" fill="none" stroke="#526862" strokeWidth="2" />
            <path d="M80 56 L340 212 M80 212 L340 56" fill="none" stroke="#98aaa5" strokeDasharray="5 5" />
            <path className="macro-curve" d="M80 56 L340 212" stroke="#216aaf" strokeWidth="4" style={{ transform: `translateX(${demand * 40}px)` }} />
            <path className="macro-curve" d="M80 212 L340 56" stroke="#ad511c" strokeWidth="4" style={{ transform: `translateX(${supply * 40}px)` }} />
            <path d={`M48 ${y} H${x} V228`} stroke="#526862" strokeDasharray="4 4" fill="none" />
            <circle cx={x} cy={y} r="6" fill="#13483c" stroke="white" strokeWidth="2" />
            <text x="48" y="25">{tr('Narx darajasi')}</text>
            <text x="215" y="260">{tr('Real ishlab chiqarish')}</text>
          </svg>
          <p><span className="macro-demand">{tr('● Yalpi talab')}</span> · <span className="macro-supply">{tr('● Qisqa muddatli yalpi taklif')}</span></p>
          <p>{tr('Narx darajasi {0}, real ishlab chiqarish {1}.', trend(demand - supply), trend(demand + supply))}</p>
        </div>
        <div className="macro-panel">
          <p>{index + 1} / {rounds.length} · {mode === 'teams' ? tr('{0}-jamoa navbati', (index % 2 + 1)) : tr('{0} ball', scores[0] + scores[1])}</p>
          <h2>{round.event}</h2>
          <p>{tr('Boshqa omillar o‘zgarmaydi. Har bir chiziq uchun yo‘nalishni tanlang.')}</p>
          <CurveControls label={tr('Yalpi talab')} value={demand} onChange={setDemand} disabled={checked} />
          <CurveControls label={tr('Qisqa muddatli yalpi taklif')} value={supply} onChange={setSupply} disabled={checked} />
          {checked ? <>
            <p role="status"><strong>{tr('{0} / 2 ball.', results[index])}</strong> {round.why}</p>
            <Button onClick={() => { setIndex(index + 1); setDemand(0); setSupply(0); }}>{index + 1 === rounds.length ? tr('Natijani ko‘rish') : tr('Keyingi vaziyat')}</Button>
          </> : <Button onClick={() => {
            setResults(previous => previous.length > index ? previous : [...previous, Number(demand === round.demand) + Number(supply === round.supply)]);
            setDemand(round.demand);
            setSupply(round.supply);
          }}>{tr('Tekshirish')}</Button>}
        </div>
      </> : <div className="macro-panel">
        <h2>{mode === 'solo' ? tr('Yakuniy natija') : scores[0] === scores[1] ? tr('Durang') : tr('{0}-jamoa g‘olib', (scores[0] > scores[1] ? '1' : '2'))}</h2>
        {mode === 'solo' && <p>{tr('{0} / {1} ball', scores[0] + scores[1], rounds.length * 2)}</p>}
        <Button onClick={() => { setMode(undefined); setIndex(0); setResults([]); }}>{tr('Qayta o‘ynash')}</Button>
      </div>}
    </div>}
  </div>;
}
