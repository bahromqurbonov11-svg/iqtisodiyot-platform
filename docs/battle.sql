begin;
create table if not exists public.econ_battle_rooms (
  code text primary key,
  host uuid not null references auth.users(id) on delete cascade,
  topic integer not null check (topic between 1 and 25),
  round integer not null default 0,
  prompt text, options jsonb, answer integer, deadline timestamptz, reveal_until timestamptz,
  used text[] not null default '{}',
  finished boolean not null default false,
  expires_at timestamptz not null default now() + interval '2 hours'
);
create table if not exists public.econ_battle_players (
  code text references public.econ_battle_rooms on delete cascade,
  player uuid references auth.users(id) on delete cascade,
  name text not null,
  score integer not null default 0,
  correct integer not null default 0,
  responses integer not null default 0,
  correct_ms bigint not null default 0,
  answered_round integer not null default 0,
  last_answer integer,
  primary key (code, player)
);
alter table public.econ_battle_rooms enable row level security;
alter table public.econ_battle_players enable row level security;
revoke all on public.econ_battle_rooms, public.econ_battle_players from public, anon, authenticated;

create or replace function public.econ_battle(operation text, room_code text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r public.econ_battle_rooms;
  p public.econ_battle_players;
  task record;
  candidate text;
  requested integer;
  answer_choice integer;
  participants integer;
  answered integer;
  at_time timestamptz;
  remaining numeric;
  standings jsonb;
  personal jsonb;
begin
  if uid is null or not exists (select from public.profiles where id=uid and role in ('student','admin'))
  then raise exception 'Sign-in required'; end if;
  if operation='create' then
    requested := (payload->>'topic')::integer;
    if requested is null or requested not between 1 and 25 or
      (not coalesce(public.is_admin(),false) and requested > coalesce(public.econ_topic_mastery_limit(),0))
    then raise exception 'Topic unavailable'; end if;
    if (select count(distinct lower(btrim(question))) from public.econ_test_questions where topic=requested)<10
    then raise exception 'Question bank exhausted'; end if;
    loop
      candidate := upper(substr(gen_random_uuid()::text,1,6));
      insert into public.econ_battle_rooms(code,host,topic) values(candidate,uid,requested)
      on conflict do nothing returning * into r;
      exit when found;
    end loop;
  else
    select * into r from public.econ_battle_rooms where code=upper(btrim(room_code)) for update;
    if not found or r.expires_at<=clock_timestamp() then raise exception 'Room unavailable'; end if;
  end if;

  if operation in ('create','join') and r.round=0 then
    if not coalesce(public.is_admin(),false) and r.topic > coalesce(public.econ_topic_mastery_limit(),0)
    then raise exception 'Topic unavailable'; end if;
    insert into public.econ_battle_players(code,player,name)
    select r.code,uid,coalesce(nullif(btrim(concat_ws(' ',first_name,last_name)),''),'Talaba')
    from public.profiles where id=uid on conflict do nothing;
  end if;
  select * into p from public.econ_battle_players where code=r.code and player=uid;
  if not found then raise exception 'Join required'; end if;
  at_time := clock_timestamp();
  select count(*) into participants from public.econ_battle_players where code=r.code;

  if operation='answer' then
    if r.finished or r.reveal_until is not null or r.deadline is null or r.deadline<=at_time
      or (payload->>'round')::integer is distinct from r.round then raise exception 'Round closed'; end if;
    if coalesce(payload->>'answer','') !~ '^[0-3]$' then raise exception 'Invalid answer'; end if;
    answer_choice := (payload->>'answer')::integer;
    remaining := least(30, extract(epoch from r.deadline-at_time));
    update public.econ_battle_players set answered_round=r.round,last_answer=answer_choice,
      responses=responses+1,correct=correct+case when answer_choice=r.answer then 1 else 0 end,
      score=score+case when answer_choice=r.answer then 100+floor(50*remaining/30)::integer else 0 end,
      correct_ms=correct_ms+case when answer_choice=r.answer then round((30-remaining)*1000)::bigint else 0 end
    where code=r.code and player=uid and answered_round<r.round;
  elsif operation='start' then
    if uid<>r.host or participants<2 or r.round<>0 then raise exception 'Cannot start'; end if;
  elsif operation not in ('create','join','state') then raise exception 'Unknown operation';
  end if;

  select count(*) into answered from public.econ_battle_players where code=r.code and answered_round=r.round and r.round>0;
  if not r.finished and r.round>0 and r.reveal_until is null and (answered=participants or r.deadline<=at_time) then
    update public.econ_battle_rooms set reveal_until=at_time+interval '5 seconds' where code=r.code returning * into r;
  end if;
  if operation='start' or (not r.finished and r.reveal_until<=at_time) then
    if r.round<10 then
      select q.question, lower(btrim(q.question)) as ref, shuffled.options, shuffled.answer into task
      from (select * from public.econ_test_questions where topic=r.topic
        and not (lower(btrim(question))=any(r.used)) order by random() limit 1) q
      cross join lateral (
        select jsonb_agg(o.option order by o.position) as options,
          (max(o.position) filter (where o.original=q.correct_index+1)-1)::integer as answer
        from (select source.option,source.original,row_number() over(order by random()) position
          from unnest(q.options) with ordinality source(option,original)) o
      ) shuffled;
      if task.question is null then raise exception 'Question bank exhausted'; end if;
      update public.econ_battle_rooms set round=r.round+1,prompt=task.question,options=task.options,answer=task.answer,
        used=array_append(r.used,task.ref),deadline=clock_timestamp()+interval '30 seconds',reveal_until=null
        where code=r.code returning * into r;
      answered := 0;
    else
      update public.econ_battle_rooms set finished=true where code=r.code returning * into r;
    end if;
  end if;

  select * into p from public.econ_battle_players where code=r.code and player=uid;
  with ranked as (
    select *, row_number() over(order by score desc,correct desc,correct_ms,player) as place
    from public.econ_battle_players where code=r.code
  ), entries as (
    select player,place,jsonb_build_object('name',name,'score',score,'correct',correct,'responses',responses,'place',place) entry
    from ranked
  )
  select coalesce(jsonb_agg(entry order by place),'[]'), (select entry from entries where player=uid)
  into standings,personal from entries;
  return jsonb_build_object('code',r.code,'topic',r.topic,'host',uid=r.host,'round',r.round,
    'roundKind','quiz','fixedRounds',true,'prompt',r.prompt,'options',r.options,'deadline',r.deadline,
    'serverNow',clock_timestamp(),'closed',r.reveal_until is not null,'finished',r.finished,
    'answer',case when r.reveal_until is not null then r.answer end,
    'own',case when p.answered_round=r.round then p.last_answer end,
    'players',participants,'answered',answered,'top',jsonb_path_query_array(standings,'$[0 to 2]'),
    'personal',personal,'ranking',case when r.finished or r.round=0 then standings end);
end;
$$;
revoke all on function public.econ_battle(text,text,jsonb) from public, anon;
grant execute on function public.econ_battle(text,text,jsonb) to authenticated;
commit;
