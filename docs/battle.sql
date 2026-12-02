begin;
create table if not exists public.econ_battle_rooms (
  code text primary key,
  host uuid not null references auth.users(id) on delete cascade,
  topic integer not null check (topic between -1 and 25),
  round integer not null default 0,
  prompt text, options jsonb, answer integer, deadline timestamptz, reveal_until timestamptz,
  used text[] not null default '{}',
  finished boolean not null default false,
  expires_at timestamptz not null default now() + interval '2 hours'
);
alter table public.econ_battle_rooms drop constraint if exists econ_battle_rooms_topic_check;
alter table public.econ_battle_rooms add constraint econ_battle_rooms_topic_check check (topic between -1 and 25);
alter table public.econ_battle_rooms add column if not exists total_rounds integer not null default 10;
alter table public.econ_battle_rooms add column if not exists battle_mode text not null default 'quiz';
alter table public.econ_battle_rooms add column if not exists topic_limit integer not null default 25;
alter table public.econ_battle_rooms add column if not exists round_kind text not null default 'quiz';
alter table public.econ_battle_rooms add column if not exists mixed_answer jsonb;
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
alter table public.econ_battle_players add column if not exists mixed_choice jsonb;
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
  choice jsonb := payload->'answer';
  expected jsonb;
  is_correct boolean;
  maximum integer;
  total integer := coalesce((payload->>'count')::integer,10);
  mode_choice text := coalesce(payload->>'mode','quiz');
  kind text;
  graph_i integer;
  shifts integer[];
  refs text[];
  participants integer;
  answered integer;
  at_time timestamptz;
  remaining numeric;
  standings jsonb;
  personal jsonb;
begin
  if uid is null or not exists (select from public.profiles where id=uid and role in ('student','admin'))
  then raise exception 'Sign-in required'; end if;
  maximum := case when coalesce(public.is_admin(),false) then 25 else coalesce(public.econ_topic_mastery_limit(),0) end;
  if operation='create' then
    requested := (payload->>'topic')::integer;
    if requested is null or requested not between -1 and 25 or requested > maximum
    then raise exception 'Topic unavailable'; end if;
    if total not in (5,10,15,20) or mode_choice not in ('quiz','mixed') then raise exception 'Invalid settings'; end if;
    maximum := case when requested=-1 then least(12,maximum) when requested>0 then requested else maximum end;
    if (select count(distinct lower(btrim(question))) from public.econ_test_questions
      where topic between 1 and maximum and (requested<=0 or topic=requested)) <
      (case when mode_choice='mixed' then ((total+2)/3)+3*((total+1)/3) else total end)
    then raise exception 'Question bank exhausted'; end if;
    loop
      candidate := upper(substr(gen_random_uuid()::text,1,6));
      insert into public.econ_battle_rooms(code,host,topic,total_rounds,battle_mode,topic_limit)
      values(candidate,uid,requested,total,mode_choice,maximum)
      on conflict do nothing returning * into r;
      exit when found;
    end loop;
  else
    select * into r from public.econ_battle_rooms where code=upper(btrim(room_code)) for update;
    if not found or r.expires_at<=clock_timestamp() then raise exception 'Room unavailable'; end if;
  end if;

  if operation in ('create','join') and r.round=0 then
    if (case when r.topic>0 then r.topic else r.topic_limit end) > maximum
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
    if r.round_kind='quiz' then
      if coalesce(payload->>'answer','') !~ '^[0-3]$' then raise exception 'Invalid answer'; end if;
      answer_choice := (payload->>'answer')::integer;
      expected := to_jsonb(r.answer);
    else
      if jsonb_typeof(choice) is distinct from 'array' or jsonb_array_length(choice)<>3 then raise exception 'Invalid answer'; end if;
      expected := r.mixed_answer;
    end if;
    is_correct := choice=expected;
    remaining := least(30, extract(epoch from r.deadline-at_time));
    update public.econ_battle_players set answered_round=r.round,last_answer=answer_choice,
      mixed_choice=choice,responses=responses+1,correct=correct+case when is_correct then 1 else 0 end,
      score=score+case when is_correct then 100+floor(50*remaining/30)::integer else 0 end,
      correct_ms=correct_ms+case when is_correct then round((30-remaining)*1000)::bigint else 0 end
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
    if r.round<r.total_rounds then
      kind := case when r.battle_mode='mixed' then (array['quiz','match','graph'])[1+mod(r.round,3)] else 'quiz' end;
      if kind='match' then
        with candidates as (
          select distinct on (lower(btrim(options[correct_index+1]))) question,
            lower(btrim(question)) ref, options[correct_index+1] label
          from public.econ_test_questions
          where topic between 1 and r.topic_limit and (r.topic<=0 or topic=r.topic)
            and not(lower(btrim(question))=any(r.used))
          order by lower(btrim(options[correct_index+1])), random()
        ), picked as (
          select distinct on (ref) * from candidates order by ref, random()
        ), numbered as (
          select *, row_number() over(order by random()) pos, row_number() over(order by random()) slot
          from (select * from picked order by random() limit 3) s
        )
        select array_agg(ref), string_agg(pos||'. '||question,E'\n' order by pos),
          jsonb_agg(label order by slot), jsonb_agg(slot-1 order by pos)
        into refs,r.prompt,r.options,r.mixed_answer from numbered;
        if cardinality(refs) is distinct from 3 then raise exception 'Question bank exhausted'; end if;
        r.used := r.used || refs;
        r.answer := null;
      elsif kind='graph' then
        graph_i := r.round/3;
        shifts := array[(array[1,-1,2,-2,0,1,-1])[graph_i+1],
          (array[0,1,-1,2,-2,1,-1])[graph_i+1],
          (array[0,-1,1,0,1,-1,0])[graph_i+1]];
        r.prompt := format('Talab: %s. Taklif: %s. Narx: %s.',
          (array['ikki qadam chapga','bir qadam chapga','o‘z joyida','bir qadam o‘ngga','ikki qadam o‘ngga'])[shifts[1]+3],
          (array['ikki qadam chapga','bir qadam chapga','o‘z joyida','bir qadam o‘ngga','ikki qadam o‘ngga'])[shifts[2]+3],
          (array['muvozanatdan past','muvozanatda','muvozanatdan yuqori'])[shifts[3]+2]);
        r.mixed_answer := to_jsonb(shifts);
        r.options := null;
        r.answer := null;
      else
      select q.question, lower(btrim(q.question)) as ref, shuffled.options, shuffled.answer into task
      from (select * from public.econ_test_questions where topic between 1 and r.topic_limit and (r.topic<=0 or topic=r.topic)
        and not (lower(btrim(question))=any(r.used)) order by random() limit 1) q
      cross join lateral (
        select jsonb_agg(o.option order by o.position) as options,
          (max(o.position) filter (where o.original=q.correct_index+1)-1)::integer as answer
        from (select source.option,source.original,row_number() over(order by random()) position
          from unnest(q.options) with ordinality source(option,original)) o
      ) shuffled;
      if task.question is null then raise exception 'Question bank exhausted'; end if;
      r.prompt:=task.question; r.options:=task.options; r.answer:=task.answer;
      r.mixed_answer:=null; r.used:=array_append(r.used,task.ref);
      end if;
      update public.econ_battle_rooms set round=r.round+1,prompt=r.prompt,options=r.options,answer=r.answer,
        round_kind=kind,mixed_answer=r.mixed_answer,used=r.used,deadline=clock_timestamp()+interval '30 seconds',reveal_until=null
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
    'roundKind',r.round_kind,'totalRounds',r.total_rounds,'fixedRounds',true,'prompt',r.prompt,'options',r.options,'deadline',r.deadline,
    'serverNow',clock_timestamp(),'closed',r.reveal_until is not null,'finished',r.finished,
    'answer',case when r.reveal_until is not null then coalesce(r.mixed_answer,to_jsonb(r.answer)) end,
    'own',case when p.answered_round=r.round then coalesce(p.mixed_choice,to_jsonb(p.last_answer)) end,
    'players',participants,'answered',answered,'top',jsonb_path_query_array(standings,'$[0 to 2]'),
    'personal',personal,'ranking',case when r.finished or r.round=0 then standings end);
end;
$$;
revoke all on function public.econ_battle(text,text,jsonb) from public, anon;
grant execute on function public.econ_battle(text,text,jsonb) to authenticated;
commit;
