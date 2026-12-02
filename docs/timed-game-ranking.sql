begin;
create table if not exists public.econ_timed_game_best (
  student_id uuid not null references auth.users(id) on delete cascade,
  game text not null check (game in ('graph', 'matching', 'situation', 'runner', 'target')),
  topic integer not null check (topic between 0 and 25),
  correct integer not null check (correct between 0 and 10000),
  duration_ms integer not null check (duration_ms between 1 and 86400000),
  primary key (student_id, game, topic)
);
alter table public.econ_timed_game_best enable row level security;
revoke all on public.econ_timed_game_best from public, anon, authenticated;

create or replace function public.econ_save_timed_game(game_key text, topic_key integer, correct_count integer, elapsed_ms integer)
returns void language sql security definer set search_path = ''
as $$
  insert into public.econ_timed_game_best as best (student_id, game, topic, correct, duration_ms)
  select auth.uid(), game_key, topic_key, correct_count, elapsed_ms
  where exists (select from public.profiles p where p.id = auth.uid() and p.role = 'student' and p.group_id is distinct from 900000)
    and case when game_key in ('matching', 'situation') then topic_key between 1 and 25 else topic_key = 0 end
    and (game_key <> 'graph' or correct_count = 10)
    and (game_key not in ('matching', 'situation') or correct_count between 0 and 10)
  on conflict (student_id, game, topic) do update
  set correct = excluded.correct, duration_ms = excluded.duration_ms
  where excluded.correct > best.correct
    or (excluded.correct = best.correct and excluded.duration_ms < best.duration_ms);
$$;

create or replace function public.econ_timed_game_top(game_key text, topic_key integer)
returns table(name text, points integer, elapsed_ms integer)
language sql stable security definer set search_path = ''
as $$
  select concat_ws(' ', p.first_name, p.last_name), b.correct, b.duration_ms
  from public.econ_timed_game_best b join public.profiles p on p.id = b.student_id
  where auth.uid() is not null and b.game = game_key and b.topic = topic_key
    and p.role = 'student' and p.group_id is distinct from 900000
  order by b.correct desc, b.duration_ms, b.student_id
  limit 3;
$$;

revoke all on function public.econ_save_timed_game(text,integer,integer,integer), public.econ_timed_game_top(text,integer) from public, anon;
grant execute on function public.econ_save_timed_game(text,integer,integer,integer), public.econ_timed_game_top(text,integer) to authenticated;
commit;
