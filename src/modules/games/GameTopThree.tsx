import { Trophy } from 'lucide-react';
import { Card } from '@/components/ui';

export type RankedPlayer = { name: string; points: number; elapsed_ms?: number };

export function GameTopThree({ players, signedIn, description, error }: {
  players?: RankedPlayer[];
  signedIn: boolean;
  description: string;
  error?: boolean;
}) {
  return <Card title="Eng yaxshi 3 talaba">
    <p className="small muted">{description}</p>
    {!signedIn && <p>Reytingni ko‘rish uchun tizimga kiring.</p>}
    {signedIn && error && <p role="status">Reytingni yangilab bo‘lmadi.</p>}
    {signedIn && !error && players === undefined && <p role="status">Reyting yuklanmoqda…</p>}
    {players?.length === 0 && <p>Hozircha natijalar yo‘q.</p>}
    {!!players?.length && <ol className="game-podium">
      {players.slice(0, 3).map((player, i) => (
        <li key={i}><span className="game-podium__place">{i === 0 && <Trophy size={17} aria-hidden />}{i + 1}</span>
          <strong>{player.name}</strong><span>{player.elapsed_ms === undefined ? `${player.points} ball` :
            `${player.points} ta to‘g‘ri · ${(player.elapsed_ms / 1000).toFixed(2)} s`}</span></li>
      ))}
    </ol>}
  </Card>;
}
