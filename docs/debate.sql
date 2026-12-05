-- Jonli debat: o'qituvchi (administrator) savol ochadi, talabalar telefonda qatnashadi.
-- Bosqichlar: lobby -> vote -> floor <-> judge -> revote -> finished
begin;

create table if not exists public.econ_debate_rooms (
  code text primary key,
  host uuid not null references auth.users(id) on delete cascade,
  question text not null,
  options text[] not null check (array_length(options, 1) between 2 and 4),
  phase text not null default 'lobby' check (phase in ('lobby','vote','floor','judge','revote','finished')),
  side integer,
  speech uuid,
  revoted boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '4 hours'
);
create table if not exists public.econ_debate_players (
  code text references public.econ_debate_rooms on delete cascade,
  player uuid references auth.users(id) on delete cascade,
  name text not null,
  vote integer,
  final_vote integer,
  hand_at timestamptz,
  primary key (code, player)
);
create table if not exists public.econ_debate_speeches (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.econ_debate_rooms on delete cascade,
  player uuid references auth.users(id) on delete set null,
  name text not null,
  side integer not null,
  started_at timestamptz not null default clock_timestamp()
);
create table if not exists public.econ_debate_ratings (
  speech uuid references public.econ_debate_speeches on delete cascade,
  player uuid references auth.users(id) on delete cascade,
  agree boolean not null,
  primary key (speech, player)
);
create index if not exists econ_debate_speeches_code on public.econ_debate_speeches(code);

alter table public.econ_debate_rooms enable row level security;
alter table public.econ_debate_players enable row level security;
alter table public.econ_debate_speeches enable row level security;
alter table public.econ_debate_ratings enable row level security;
revoke all on public.econ_debate_rooms, public.econ_debate_players,
  public.econ_debate_speeches, public.econ_debate_ratings from public, anon, authenticated;

create or replace function public.econ_debate(operation text, room_code text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r public.econ_debate_rooms;
  p public.econ_debate_players;
  s public.econ_debate_speeches;
  topic text;
  choices text[];
  candidate text;
  pick integer;
  is_host boolean;
begin
  if uid is null then raise exception 'Sign-in required'; end if;

  if operation = 'create' then
    if not coalesce(public.is_admin(), false) then raise exception 'Administrator required'; end if;
    topic := btrim(coalesce(payload->>'question', ''));
    if jsonb_typeof(payload->'options') is distinct from 'array' then raise exception 'Invalid debate'; end if;
    select array_agg(btrim(item) order by position) into choices
      from jsonb_array_elements_text(payload->'options') with ordinality t(item, position)
      where btrim(item) <> '';
    if length(topic) not between 3 and 500 or coalesce(array_length(choices, 1), 0) not between 2 and 4
      or exists (select from unnest(choices) c where length(c) > 150)
    then raise exception 'Invalid debate'; end if;
    loop
      candidate := upper(substr(gen_random_uuid()::text, 1, 6));
      insert into public.econ_debate_rooms (code, host, question, options)
        values (candidate, uid, topic, choices)
        on conflict (code) do nothing returning * into r;
      exit when found;
    end loop;
  else
    if operation = 'state' then
      select * into r from public.econ_debate_rooms where code = upper(btrim(room_code));
    else
      select * into r from public.econ_debate_rooms where code = upper(btrim(room_code)) for update;
    end if;
    if r.code is null or r.expires_at <= clock_timestamp() then raise exception 'Room unavailable'; end if;

    if operation = 'join' and uid <> r.host then
      if r.phase = 'finished' then raise exception 'Room finished'; end if;
      insert into public.econ_debate_players (code, player, name)
        select r.code, uid, coalesce(nullif(btrim(concat_ws(' ', first_name, last_name)), ''), 'Talaba')
        from public.profiles where id = uid
        on conflict do nothing;
    end if;

    select * into p from public.econ_debate_players where code = r.code and player = uid;
    is_host := uid = r.host;
    if not is_host and p.player is null then raise exception 'Join required'; end if;

    if operation in ('open_vote','close_vote','side','call','end_speech','open_revote','finish') then
      if not is_host or not coalesce(public.is_admin(), false) then raise exception 'Host required'; end if;
      if r.phase = 'finished' then raise exception 'Room finished'; end if;

      if operation = 'open_vote' and r.phase = 'lobby' then
        r.phase := 'vote';
      elsif operation = 'close_vote' and r.phase = 'vote' then
        r.phase := 'floor';
      elsif operation = 'side' and r.phase = 'floor' then
        pick := (payload->>'side')::integer;
        if pick is null or pick < 0 or pick >= array_length(r.options, 1) then raise exception 'Invalid side'; end if;
        if pick is distinct from r.side then
          update public.econ_debate_players set hand_at = null where code = r.code;
        end if;
        r.side := pick;
      elsif operation = 'call' and r.phase = 'floor' and r.side is not null then
        if payload->>'player' is null then
          insert into public.econ_debate_speeches (code, name, side)
            values (r.code, 'Auditoriyadan talaba', r.side) returning * into s;
        else
          update public.econ_debate_players set hand_at = null
            where code = r.code and player = (payload->>'player')::uuid and vote = r.side and hand_at is not null
            returning * into p;
          if not found then raise exception 'Speaker unavailable'; end if;
          insert into public.econ_debate_speeches (code, player, name, side)
            values (r.code, p.player, p.name, r.side) returning * into s;
          p := null;
        end if;
        r.speech := s.id;
        r.phase := 'judge';
      elsif operation = 'end_speech' and r.phase = 'judge' then
        r.phase := 'floor';
      elsif operation = 'open_revote' and r.phase = 'floor' and not r.revoted then
        r.phase := 'revote';
        r.revoted := true;
        r.side := null;
        update public.econ_debate_players set hand_at = null where code = r.code;
      elsif operation = 'finish' then
        r.phase := 'finished';
      else
        raise exception 'Wrong phase';
      end if;
      update public.econ_debate_rooms set phase = r.phase, side = r.side, speech = r.speech, revoted = r.revoted
        where code = r.code;
      select * into p from public.econ_debate_players where code = r.code and player = uid;

    elsif operation = 'vote' then
      pick := (payload->>'choice')::integer;
      if p.player is null or r.phase not in ('vote','revote') then raise exception 'Voting closed'; end if;
      if pick is null or pick < 0 or pick >= array_length(r.options, 1) then raise exception 'Invalid choice'; end if;
      update public.econ_debate_players
        set vote = case when r.phase = 'vote' then pick else vote end,
            final_vote = case when r.phase = 'revote' then pick else final_vote end
        where code = r.code and player = uid returning * into p;
    elsif operation = 'hand' then
      if p.player is null or r.phase not in ('floor','judge') or r.side is null or p.vote is distinct from r.side
      then raise exception 'Hand unavailable'; end if;
      update public.econ_debate_players
        set hand_at = case when coalesce((payload->>'up')::boolean, false) then coalesce(hand_at, clock_timestamp()) end
        where code = r.code and player = uid returning * into p;
    elsif operation = 'rate' then
      select * into s from public.econ_debate_speeches where id = r.speech;
      if p.player is null or r.phase <> 'judge' or s.id is null or s.player is not distinct from uid
        or (payload->>'speech')::uuid is distinct from s.id or jsonb_typeof(payload->'agree') is distinct from 'boolean'
      then raise exception 'Rating closed'; end if;
      insert into public.econ_debate_ratings (speech, player, agree) values (s.id, uid, (payload->>'agree')::boolean)
        on conflict (speech, player) do update set agree = excluded.agree;
    elsif operation not in ('join','state') then
      raise exception 'Unknown operation';
    end if;
  end if;

  is_host := uid = r.host;
  return jsonb_build_object(
    'code', r.code, 'host', is_host, 'question', r.question, 'options', to_jsonb(r.options),
    'phase', r.phase, 'side', r.side, 'revoted', r.revoted,
    'players', (select count(*) from public.econ_debate_players where code = r.code),
    'voted', (select count(vote) from public.econ_debate_players where code = r.code),
    'revotedCount', (select count(final_vote) from public.econ_debate_players where code = r.code),
    -- Taqsimot ovoz berish yopilgunicha hech kimga ko'rsatilmaydi.
    'results', case when r.phase not in ('lobby','vote') then
      (select jsonb_agg((select count(*) from public.econ_debate_players where code = r.code and vote = i) order by i)
       from generate_series(0, array_length(r.options, 1) - 1) i) end,
    'finalResults', case when r.revoted and r.phase <> 'revote' then
      (select jsonb_agg((select count(*) from public.econ_debate_players where code = r.code and final_vote = i) order by i)
       from generate_series(0, array_length(r.options, 1) - 1) i) end,
    'own', p.vote, 'ownFinal', p.final_vote, 'handUp', p.hand_at is not null,
    'hands', case when is_host then coalesce((select jsonb_agg(jsonb_build_object('player', player, 'name', name,
        'spoken', (select count(*) from public.econ_debate_speeches x where x.code = r.code and x.player = q.player))
        order by hand_at)
      from public.econ_debate_players q where code = r.code and hand_at is not null), '[]') end,
    'speech', case when r.phase = 'judge' then (select jsonb_build_object('id', x.id, 'name', x.name, 'side', x.side,
        'mine', x.player is not distinct from uid,
        'rated', (select count(*) from public.econ_debate_ratings where speech = x.id),
        'own', (select agree from public.econ_debate_ratings where speech = x.id and player = uid),
        'judges', (select count(*) from public.econ_debate_players where code = r.code and player is distinct from x.player))
      from public.econ_debate_speeches x where x.id = r.speech) end,
    -- Doskada ismlar jonli chiqadi: kim qo'shildi va kim ovoz berdi (qaysi variant ko'rsatilmaydi).
    'roster', case when is_host then coalesce((select jsonb_agg(jsonb_build_object('id', player, 'name', name,
        'done', case when r.phase = 'revote' then final_vote is not null else vote is not null end) order by name, player)
      from public.econ_debate_players where code = r.code), '[]') end,
    -- Faqat yakunlangan chiqishlarning natijasi ochiladi (yangisi birinchi).
    'speeches', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'side', x.side,
        'agree', (select count(*) from public.econ_debate_ratings where speech = x.id and agree),
        'disagree', (select count(*) from public.econ_debate_ratings where speech = x.id and not agree))
        order by x.started_at desc)
      from public.econ_debate_speeches x
      where x.code = r.code and (r.phase <> 'judge' or x.id <> r.speech)), '[]')
  );
end;
$$;
revoke all on function public.econ_debate(text, text, jsonb) from public, anon;
grant execute on function public.econ_debate(text, text, jsonb) to authenticated;
commit;
