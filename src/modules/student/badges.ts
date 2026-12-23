import type { GameKey, GameRecord } from './gameStats';
import { spent, type LoyaltyData } from './loyalty';
import { tr } from '@/i18n';

export type BadgeIcon = 'flame' | 'award' | 'medal' | 'star' | 'rocket' | 'crosshair' | 'puzzle' | 'lightbulb' | 'trending' | 'gamepad' | 'grad' | 'crown' | 'shield' | 'gem' | 'heart';
export interface Badge {
  id: string;
  group: 'test' | 'game' | 'special';
  title: string;
  text: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legend';
  icon: BadgeIcon;
  earned: boolean;
  progress: number;
  goal: number;
  /** Progress yozuvi (masalan, vaqt). Bo‘lmasa "progress / goal" ko‘rsatiladi. */
  progressLabel?: string;
  /** Tafsilot oynasida ko‘rsatiladigan qo‘shimcha satrlar. */
  lines?: string[];
}

export interface AttemptLike { points: number; total: number; test_scope: number | null; taken_at: string }

/** Mavzulashtirilgan (test_scope > 0) testlar ketma-ketligidagi eng uzun va joriy "bexato" seriya. */
export function flawlessStreak(attempts: AttemptLike[]) {
  const topic = attempts.filter(a => a.test_scope && a.test_scope > 0 && a.total > 0)
    .sort((a, b) => new Date(a.taken_at).getTime() - new Date(b.taken_at).getTime());
  let best = 0;
  let run = 0;
  for (const attempt of topic) {
    run = attempt.points === attempt.total ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { best, current: run };
}

const PART1 = Array.from({ length: 12 }, (_, i) => i + 1);
const PART2 = Array.from({ length: 13 }, (_, i) => i + 13);

const best = (records: GameRecord[], game: GameKey) => Math.max(0, ...records.filter(r => r.game === game).map(r => r.score));
const sum = (records: GameRecord[], game: GameKey) => records.filter(r => r.game === game).reduce((s, r) => s + r.score, 0);

export function computeBadges(
  attempts: AttemptLike[] | undefined,
  _topics: Map<number, { total: number; correct: number }>,
  games: GameRecord[],
  loyalty?: LoyaltyData,
): Badge[] {
  const list = attempts ?? [];
  const streak = flawlessStreak(list);
  const perfect = list.filter(a => a.total > 0 && a.points === a.total).length;
  /** Mavzu bo‘yicha eng yaxshi mavzulashtirilgan test natijasi (0..1); test ishlanmagan bo‘lsa — undefined. */
  const bestScoped = (n: number) => {
    const tries = list.filter(a => a.test_scope === n && a.total > 0);
    return tries.length ? Math.max(...tries.map(a => a.points / a.total)) : undefined;
  };
  const reached = (part: number[], min: number) => part.filter(n => { const r = bestScoped(n); return r !== undefined && r >= min; }).length;
  const masteredTopics = reached([...PART1, ...PART2], 0.8);
  const firm = (part: number[]) => reached(part, 0.9);
  const flawlessTopics = (part: number[]) => reached(part, 1);
  const firm1 = firm(PART1);
  const firm2 = firm(PART2);
  const played = new Set(games.map(g => g.game).filter(g => g !== 'graphwin')).size;
  const mk = (b: Omit<Badge, 'earned'>): Badge => ({ ...b, earned: b.progress >= b.goal });

  const loyal = loyaltyBadge(loyalty);

  return [
    mk({ id: 'first-test', group: 'test', title: tr('Birinchi qadam'), text: tr('Birinchi testni topshiring.'), tier: 'bronze', icon: 'star', progress: Math.min(list.length, 1), goal: 1 }),
    mk({ id: 'perfect', group: 'test', title: tr('Bexato test'), text: tr('Bitta testni xatosiz yeching.'), tier: 'bronze', icon: 'award', progress: Math.min(perfect, 1), goal: 1 }),
    mk({ id: 'streak3', group: 'test', title: tr('Ketma-ket 3 ta bexato'), text: tr('Ketma-ket 3 ta mavzulashtirilgan testni xatosiz yeching.'), tier: 'silver', icon: 'flame', progress: Math.min(streak.best, 3), goal: 3 }),
    mk({ id: 'streak5', group: 'test', title: tr('Ketma-ket 5 ta bexato'), text: tr('Ketma-ket 5 ta mavzulashtirilgan testni xatosiz yeching.'), tier: 'gold', icon: 'flame', progress: Math.min(streak.best, 5), goal: 5 }),
    mk({ id: 'master1', group: 'test', title: tr('Mavzu ustasi'), text: tr('Biror mavzu bo‘yicha mavzulashtirilgan testda 80% va undan yuqori natija ko‘rsating.'), tier: 'silver', icon: 'grad', progress: Math.min(masteredTopics, 1), goal: 1 }),
    mk({ id: 'master5', group: 'test', title: tr('Keng bilimdon'), text: tr('5 ta turli mavzu bo‘yicha mavzulashtirilgan testda 80% va undan yuqori natija ko‘rsating.'), tier: 'gold', icon: 'medal', progress: Math.min(masteredTopics, 5), goal: 5 }),

    mk({ id: 'firm1', group: 'test', title: tr('Qat‘iyatli: 1-qism'), text: tr('Iqtisodiyot nazariyasi 1 ning barcha 12 ta mavzusi bo‘yicha mavzulashtirilgan testda 90% va undan yuqori natija ko‘rsating.'), tier: 'gold', icon: 'shield', progress: firm1, goal: 12 }),
    mk({ id: 'firm2', group: 'test', title: tr('Qat‘iyatli: 2-qism'), text: tr('Iqtisodiyot nazariyasi 2 ning barcha 13 ta mavzusi bo‘yicha mavzulashtirilgan testda 90% va undan yuqori natija ko‘rsating.'), tier: 'gold', icon: 'shield', progress: firm2, goal: 13 }),
    mk({ id: 'firm-all', group: 'test', title: tr('Qat‘iyatli: butun kurs'), text: tr('Ikkala qism bo‘yicha ham “Qat‘iyatli” nishonini oling: barcha 25 ta mavzu bo‘yicha mavzulashtirilgan testda 90% va undan yuqori natija.'), tier: 'legend', icon: 'crown', progress: firm1 + firm2, goal: 25 }),
    mk({ id: 'flawless1', group: 'test', title: tr('Benuqson: 1-qism'), text: tr('1-qismning har bir mavzusi bo‘yicha mavzulashtirilgan testni xatosiz (100%) yeching — 12 ta mavzu.'), tier: 'legend', icon: 'gem', progress: flawlessTopics(PART1), goal: 12 }),
    mk({ id: 'flawless2', group: 'test', title: tr('Benuqson: 2-qism'), text: tr('2-qismning har bir mavzusi bo‘yicha mavzulashtirilgan testni xatosiz (100%) yeching — 13 ta mavzu.'), tier: 'legend', icon: 'gem', progress: flawlessTopics(PART2), goal: 13 }),

    mk({ id: 'mergan', group: 'game', title: tr('Mergan'), text: tr('Mergan o‘yinida bir raundda kamida 50 ball to‘plang.'), tier: 'silver', icon: 'crosshair', progress: Math.min(best(games, 'target'), 50), goal: 50 }),
    mk({ id: 'mergan-gold', group: 'game', title: tr('Oltin mergan'), text: tr('Mergan o‘yinida bir raundda kamida 100 ball to‘plang.'), tier: 'gold', icon: 'crosshair', progress: Math.min(best(games, 'target'), 100), goal: 100 }),
    mk({ id: 'pilot', group: 'game', title: tr('Eng zo‘r haydovchi'), text: tr('Uchar kemada kamida 10 ta to‘siqdan o‘ting.'), tier: 'silver', icon: 'rocket', progress: Math.min(best(games, 'runner'), 10), goal: 10 }),
    mk({ id: 'pilot-gold', group: 'game', title: tr('Kema kapitani'), text: tr('Uchar kemada kamida 25 ta to‘siqdan o‘ting.'), tier: 'gold', icon: 'rocket', progress: Math.min(best(games, 'runner'), 25), goal: 25 }),
    mk({ id: 'matcher', group: 'game', title: tr('Tushuncha ustasi'), text: tr('Moslashtirish o‘yinida jami 5 ta to‘g‘ri javob bering.'), tier: 'bronze', icon: 'puzzle', progress: Math.min(sum(games, 'matching'), 5), goal: 5 }),
    mk({ id: 'strategist', group: 'game', title: tr('Strateg'), text: tr('Vaziyatli qaror o‘yinida jami 5 ta to‘g‘ri javob bering.'), tier: 'bronze', icon: 'lightbulb', progress: Math.min(sum(games, 'situation'), 5), goal: 5 }),
    mk({ id: 'grapher', group: 'game', title: tr('Grafik ustasi'), text: tr('Grafikni boshqar o‘yinida jami 5 ta to‘g‘ri javob bering.'), tier: 'bronze', icon: 'trending', progress: Math.min(sum(games, 'graph'), 5), goal: 5 }),
    mk({ id: 'grand-graph', group: 'game', title: tr('Grafik grossmeysteri'), text: tr('Sayt bo‘yicha eng qiyin topshiriq: Grafikni boshqar o‘yinida tasodifiy 10 ta murakkab savolni bitta ham xatosiz va vaqtida yeching.'), tier: 'legend', icon: 'crown', progress: Math.min(sum(games, 'graphwin'), 1), goal: 1 }),
    mk({ id: 'all-games', group: 'game', title: tr('Barcha o‘yinlar'), text: tr('Beshta o‘yinning har birini kamida bir marta o‘ynang.'), tier: 'gold', icon: 'gamepad', progress: Math.min(played, 5), goal: 5 }),
    loyal,
  ];
}

/** Sodiqlik nishoni: faol vaqti eng ko‘p talabaga (kamida 10 soat), bir vaqtda faqat bittasiga. */
function loyaltyBadge(data?: LoyaltyData): Badge {
  const base = {
    id: 'loyalty', group: 'special' as const, title: tr('Sodiqlik nishoni'), tier: 'legend' as const, icon: 'heart' as const,
    text: tr('Saytda eng ko‘p faol vaqt o‘tkazgan talabaga beriladi (kamida 10 soat). Nishon bir vaqtda faqat bitta talabada bo‘ladi.'),
  };
  const rules = [
    tr('Qoida: kamida 10 soat faol vaqt kerak; harakatsiz (hech narsa bosilmagan, sahifa ochiq turgan) paytlar hisoblanmaydi.'),
    tr('Nishon boshqa talabaga o‘tib ketishi mumkin: kimning faol vaqti ko‘p bo‘lsa, o‘shaning qo‘lida turadi.'),
    tr('Semestr yakunida o‘qituvchi nishon egasiga imtiyoz beradi.'),
  ];
  if (!data) {
    return { ...base, earned: false, progress: 0, goal: 1, progressLabel: tr('Yuklanmoqda…'), lines: [...rules, tr('Vaqt hisobi hozircha yuklanmadi.')] };
  }
  const min = data.min_seconds;
  const mine = data.me?.seconds ?? 0;
  const [first, second] = data.top;
  const holder = first && first.seconds >= min ? first : undefined;
  const iAmHolder = Boolean(holder?.me);
  const lines = [...rules, tr('Sizning faol vaqtingiz: {0}.', spent(mine))];
  if (holder) {
    lines.push(iAmHolder ? tr('Hozir nishon egasi — siz.') : tr('Hozirgi egasi: {0} ({1}).', holder.name, spent(holder.seconds)));
  } else if (first) {
    lines.push(tr('Nishon hali hech kimda emas: eng ko‘p vaqt {0} da ({1}).', first.name, spent(first.seconds)));
  }
  if (second && first) {
    lines.push(tr(iAmHolder ? 'Eng yaqin taqibchi: {0} ({1}, farq {2}).' : 'Ikkinchi o‘rin: {0} ({1}, farq {2}).',
      !iAmHolder && second.me ? tr('siz') : second.name, spent(second.seconds), spent(first.seconds - second.seconds)));
  }
  if (!iAmHolder) {
    const toMin = Math.max(0, min - mine);
    const toLead = holder ? Math.max(0, holder.seconds - mine) + 60 : toMin;
    lines.push(tr('Egasi bo‘lish uchun yana kamida {0} faol vaqt kerak (egasi ham vaqt o‘tkazishda davom etadi).', spent(Math.max(toMin, toLead))));
  }
  const goal = iAmHolder ? Math.max(min, mine) : Math.max(min, (holder?.seconds ?? 0) + 60);
  return {
    ...base, earned: iAmHolder, progress: Math.min(mine, goal), goal, lines,
    progressLabel: spent(mine) + ' / ' + spent(goal),
  };
}
