import { Trophy } from 'lucide-react';
import { Card } from '@/components/ui';
import { tr, useI18n } from '@/i18n';

export type RankedPlayer = { name: string; points: number; elapsed_ms?: number };

export function GameTopThree({ players, signedIn, description, error }: {
  players?: RankedPlayer[];
  signedIn: boolean;
  description: string;
  error?: boolean;
}) {
  useI18n();
  return <Card title={tr('Eng yaxshi 3 talaba')}>
    <p className="small muted">{description}</p>
    {!signedIn && <p>{tr('Reytingni ko‘rish uchun tizimga kiring.')}</p>}
    {signedIn && error && <p role="status">{tr('Reytingni yangilab bo‘lmadi.')}</p>}
    {signedIn && !error && players === undefined && <p role="status">{tr('Reyting yuklanmoqda…')}</p>}
    {players?.length === 0 && <p>{tr('Hozircha natijalar yo‘q.')}</p>}
    {!!players?.length && <ol className="game-podium">
      {players.slice(0, 3).map((player, i) => (
        <li key={i}><span className="game-podium__place">{i === 0 && <Trophy size={17} aria-hidden />}{i + 1}</span>
          <strong>{player.name}</strong><span>{player.elapsed_ms === undefined ? tr('{0} ball', player.points) :
            tr('{0} ta to‘g‘ri · {1} s', player.points, (player.elapsed_ms / 1000).toFixed(2))}</span></li>
      ))}
    </ol>}
  </Card>;
}
