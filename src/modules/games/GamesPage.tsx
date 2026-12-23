import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Crosshair, Flag, GitCompareArrows, Lightbulb, MessagesSquare, PackageSearch, SlidersHorizontal, Timer, Users, type LucideIcon } from 'lucide-react';
import { Badge, Button, PageHeader } from '@/components/ui';
import { Reveal } from '@/components/motion/Motion';
import { GameScene } from './GameScene';
import { paths } from '@/navigation/paths';
import { catalogService } from '@/services/catalog.service';
import { localized, tr, useI18n } from '@/i18n';

interface GameCard {
  slug: string;
  title: string;
  text: string;
  meta: string;
  cta: string;
  color: string;
  icon: LucideIcon;
  perTopic?: boolean;
}

/** Tezkor o‘yinlar (mavzuga bog‘liq emas) */
const arcade: GameCard[] = localized([
  { slug: 'mergan', title: 'Mergan', text: 'Harakatlanuvchi nishonni markazda tuting va bonus savollarga javob berib qo‘shimcha o‘q oling.', meta: 'Vaqt o‘qlar soniga bog‘liq', cta: 'O‘ynash', color: 'var(--g-coral)', icon: Crosshair },
  { slug: 'grafikni-boshqar', title: 'Grafikni boshqar', text: 'Talab, taklif va narxni o‘zgartirib, bozor muvozanatini toping.', meta: '10 topshiriq · bitta xato — o‘yin tugaydi', cta: 'O‘ynash', color: 'var(--g-blue)', icon: SlidersHorizontal },
  { slug: 'marraga-yugurish', title: 'Marraga yugurish', text: 'To‘siqlar orasidan uchib o‘tib ball yig‘ing. Har 5 ballik marrada savolga javob bering va talabalar reytingiga kiring.', meta: 'Reyting bor', cta: 'O‘yin va reyting', color: 'var(--g-amber)', icon: Flag },
]);

/** Mavzu bo‘yicha o‘yinlar */
const byTopic: GameCard[] = localized([
  { slug: 'moslashtirish', title: 'Tushunchalarni moslashtirish', text: 'Ikki bosqichda atama va ta’riflarni to‘g‘ri juftlang.', meta: '10 ta juftlik', cta: 'O‘yinni ochish', color: 'var(--g-teal)', icon: GitCompareArrows, perTopic: true },
  { slug: 'vaziyatli-qaror', title: 'Vaziyatni tahlil qiling', text: 'Tahlil doskasiga tushuncha va uni asoslaydigan kartani joylashtiring.', meta: '10 ta vaziyat', cta: 'O‘yinni ochish', color: 'var(--g-violet)', icon: Lightbulb, perTopic: true },
]);

const gdpDetective: GameCard = localized({
  slug: 'yaim-detektivi', title: 'YaIM detektivi', text: 'Konveyerdagi bitimlarni saralang va ikki marta hisoblangan mahsulotni toping.',
  meta: '13-mavzu', cta: 'O‘ynash', color: 'var(--g-teal)', icon: PackageSearch,
});
const macroShocks: GameCard = localized({
  slug: 'iqtisodiy-zarbalar', title: 'Iqtisodiy zarbalar', text: 'Yalpi talab va taklif chiziqlarini siljitib, yangi makroiqtisodiy muvozanatni toping.',
  meta: '14-mavzu', cta: 'O‘ynash', color: 'var(--g-blue)', icon: SlidersHorizontal,
});

function GameTile({ g, query, index }: { g: GameCard; query: string; index: number }) {
  useI18n();
  const Icon = g.icon;
  return (
    <Reveal delay={index * 70}>
      <Link to={paths.game(g.slug) + (g.perTopic ? query : '')} className="game-tile" style={{ ['--gc' as string]: g.color }}>
        <span className="game-tile__scene"><GameScene slug={g.slug} /></span>
        <span className="game-tile__glow" aria-hidden />
        <span className="game-tile__icon"><Icon size={26} aria-hidden /></span>
        <h3>{g.title}</h3>
        <p>{g.text}</p>
        <span className="game-tile__foot">
          <Badge tone="neutral" icon={<Timer size={12} />}>{g.meta}</Badge>
          <span className="game-tile__cta">{g.cta} <ArrowRight size={15} aria-hidden /></span>
        </span>
      </Link>
    </Reveal>
  );
}

export function GamesPage() {
  useI18n();
  const [params, setParams] = useSearchParams();
  const topics = catalogService.getTopics().data;
  const topic = topics.find((item) => item.id === params.get('mavzu')) ?? topics[0];
  const topicQuery = '?mavzu=' + topic.id;

  return (
    <div className="container page">
      <PageHeader crumbs={[{ label: tr('Bosh sahifa'), to: paths.home }, { label: tr('O‘yinlar') }]}
        title={tr('Iqtisodiyot o‘yinlari')} description={tr('Marraga yuguring yoki mavzu bo‘yicha mashq qiling.')} />

      <section className="games-section stack" aria-labelledby="live-games">
        <h2 id="live-games">{tr('Jonli mashg‘ulot')}</h2>
        <div className="presentation-actions">
          <Button to={paths.game('jonli')} icon={<Users size={18} />}>{tr('Jonli aralash o‘yin')}</Button>
          <Button to={paths.game('battle')} icon={<Users size={18} />}>{tr('Battle')}</Button>
          <Button to={paths.game('debat')} icon={<MessagesSquare size={18} />}>{tr('Debat')}</Button>
        </div>
      </section>

      <section className="games-section" aria-labelledby="class-h">
        <div className="games-section__head">
          <h2 id="class-h">{tr('Dars rejimi')}</h2>
          <span className="muted small">{tr('O‘qituvchi boshqaradi · guruhlar bilan')}</span>
        </div>
        <div className="game-tiles game-tiles--3">
          <Link to={paths.game('dars-rejimi')} className="game-tile" style={{ ['--gc' as string]: 'var(--g-violet)' }}>
            <span className="game-tile__glow" aria-hidden />
            <span className="game-tile__icon"><Users size={26} aria-hidden /></span>
            <h3>{tr('Atama bellashuvi')}</h3>
            <p>{tr('Dars uchun jamoaviy o‘yin: guruhlar, ball jadvali va taymer. Ta’rifga qarab atamani birinchi topgan guruh ball oladi.')}</p>
            <span className="game-tile__foot">
              <Badge tone="neutral" icon={<Timer size={12} />}>{tr('~30 daqiqa')}</Badge>
              <span className="game-tile__cta">{tr('Darsni boshlash')}{' '}<ArrowRight size={15} aria-hidden /></span>
            </span>
          </Link>
          <Link to={paths.game('biznes-yolak')} className="game-tile" style={{ ['--gc' as string]: 'var(--g-violet)' }}>
            <span className="game-tile__glow" aria-hidden />
            <span className="game-tile__icon"><Users size={26} aria-hidden /></span>
            <h3>{tr('Biznes yo‘lak')}</h3>
            <p>{tr('Jamoalar bir xil depozit bilan boshlab, o‘z biznes sohasini tanlaydi: har bosqichda muammo, qaror va xarajat. Oxirida foyda yoki zarar hisoblanadi.')}</p>
            <span className="game-tile__foot">
              <Badge tone="neutral" icon={<Timer size={12} />}>{tr('~40 daqiqa')}</Badge>
              <span className="game-tile__cta">{tr('Boshlash')}{' '}<ArrowRight size={15} aria-hidden /></span>
            </span>
          </Link>
        </div>
      </section>

      <section className="games-section" aria-labelledby="arcade-h">
        <div className="games-section__head">
          <h2 id="arcade-h">{tr('Tezkor o‘yinlar')}</h2>
          <span className="muted small">{tr('Istalgan vaqtda o‘ynang')}</span>
        </div>
        <div className="game-tiles game-tiles--3">
          {arcade.map((g, i) => <GameTile key={g.slug} g={g} query="" index={i} />)}
        </div>
      </section>

      <section className="games-section" aria-labelledby="macro-games-h">
        <h2 id="macro-games-h">{tr('Iqtisodiyot nazariyasi 2')}</h2>
        <div className="game-tiles game-tiles--3">
          <GameTile g={gdpDetective} query="" index={0} />
          <GameTile g={macroShocks} query="" index={1} />
        </div>
      </section>

      <section className="games-section" aria-labelledby="topic-games-h">
        <div className="games-section__head">
          <h2 id="topic-games-h">{tr('Mavzu bo‘yicha mashq')}</h2>
          <span className="muted small">{tr('Avval mavzuni tanlang')}</span>
        </div>
        <label className="topic-picker">
          <span className="topic-picker__label">{tr('Mavzu')}</span>
          <select className="search-control" value={topic.id} onChange={(event) => setParams({ mavzu: event.target.value })}>
            {topics.map((item) => <option key={item.id} value={item.id}>{item.globalOrder}. {item.title}</option>)}
          </select>
        </label>
        <div className="game-tiles game-tiles--2">
          {byTopic.map((g, i) => <GameTile key={g.slug + topic.id} g={g} query={topicQuery} index={i} />)}
        </div>
        <div className="mt-4">
          <Button variant="secondary" icon={<BookOpen size={16} />} to={paths.topic(topic.id)}>{tr('Mavzu sahifasi')}</Button>
        </div>
      </section>
    </div>
  );
}
