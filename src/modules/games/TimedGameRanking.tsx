import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/services/auth/AuthContext';
import { supabase } from '@/services/supabase';
import { GameTopThree, type RankedPlayer } from './GameTopThree';
import { tr } from '@/i18n';

export function useTimedGameRanking(game: string, topic = 0) {
  const { user } = useAuth();
  const [players, setPlayers] = useState<RankedPlayer[]>();
  const [error, setError] = useState(false);
  const started = useRef<number | undefined>(undefined);
  const [revision, refresh] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void supabase.rpc('econ_timed_game_top', { game_key: game, topic_key: topic }).then(({ data, error }) => {
      if (!active) return;
      setError(Boolean(error));
      if (!error) setPlayers(data ?? []);
    });
    return () => { active = false; };
  }, [game, topic, user, revision]);

  function finish(correct: number) {
    const start = started.current;
    started.current = undefined;
    if (start === undefined || user?.role !== 'student' || user.external) return;
    void supabase.rpc('econ_save_timed_game', {
      game_key: game, topic_key: topic, correct_count: correct,
      elapsed_ms: Math.max(1, Math.round(performance.now() - start)),
    }).then(({ error }) => {
      if (error) setError(true);
      else refresh(value => value + 1);
    });
  }

  return {
    start: () => { started.current = performance.now(); },
    finish,
    ranking: <GameTopThree players={user ? players : undefined} signedIn={Boolean(user)} error={error}
      description={game === 'graph' ? tr('Barcha topshiriqni eng tez bajarganlar.') : tr('To‘g‘ri javoblar soni bo‘yicha. Teng bo‘lsa, tezroq yakunlagan oldinda.')} />,
  };
}
