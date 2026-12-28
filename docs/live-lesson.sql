begin;
create table if not exists public.econ_lessons (
  id uuid primary key default gen_random_uuid(),
  teacher uuid not null references auth.users(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null default now() + interval '4 hours',
  ended_at timestamptz
);
-- Dars mavzusi va o‘qituvchi oxirgi marta hammaga ochgan oyna:
-- {id, kind: topic|slides|game|room, topic, slug?, code?, slide, step}. Har ochishda id yangilanadi.
alter table public.econ_lessons add column if not exists topic integer check (topic between 1 and 25);
alter table public.econ_lessons add column if not exists screen jsonb;
alter table public.econ_lessons add column if not exists screen_at timestamptz;
create unique index if not exists econ_lessons_code_active on public.econ_lessons(code) where ended_at is null;
create unique index if not exists econ_lessons_teacher_active on public.econ_lessons(teacher) where ended_at is null;
create table if not exists public.econ_lesson_presence (
  lesson uuid references public.econ_lessons(id) on delete cascade,
  student uuid references auth.users(id) on delete cascade,
  visible boolean not null default true,
  seen_at timestamptz not null default clock_timestamp(),
  section text,
  primary key (lesson, student)
);
alter table public.econ_lessons enable row level security;
alter table public.econ_lesson_presence enable row level security;
revoke all on public.econ_lessons, public.econ_lesson_presence from public, anon, authenticated;
create table if not exists public.econ_lesson_tabs (
  lesson uuid not null,
  student uuid not null,
  tab uuid not null,
  visible boolean not null,
  seen_at timestamptz not null,
  section text,
  primary key (lesson, student, tab),
  foreign key (lesson, student) references public.econ_lesson_presence(lesson,student) on delete cascade
);
alter table public.econ_lesson_tabs enable row level security;
revoke all on public.econ_lesson_tabs from public, anon, authenticated;

-- Darsdagi umumiy test. Funksiyasi: docs/lesson-test.sql (shu fayldan keyin qo‘llanadi).
-- questions: [{ref, topic, question, options[4], answer}] — variantlar tartibi test ochilganda aralashtiriladi.
create table if not exists public.econ_lesson_tests (
  id uuid primary key default gen_random_uuid(),
  lesson uuid not null references public.econ_lessons(id) on delete cascade,
  topic integer not null check (topic between 0 and 25),
  questions jsonb not null,
  opened_at timestamptz not null default clock_timestamp(),
  starts_at timestamptz not null,
  deadline timestamptz not null,
  closed_at timestamptz
);
create index if not exists econ_lesson_tests_lesson on public.econ_lesson_tests(lesson, opened_at desc);
alter table public.econ_lesson_tests enable row level security;
revoke all on public.econ_lesson_tests from public, anon, authenticated;

-- O‘qituvchi shu dars davomida ochgan eng oxirgi o‘yin xonasi.
-- Boshlangan battlga yangi ishtirokchi qo‘shilolmaydi, shuning uchun u faqat ichidagilarga ochiq hisoblanadi.
-- Dars va o‘yin xonalarida ochilgan vaqt expires_at dan (standart muddat) hisoblanadi.
create or replace function public.econ_lesson_last_room(target_lesson uuid, target_student uuid)
returns table (kind text, code text, opened_at timestamptz, available boolean)
language sql stable security definer set search_path=''
as $$
  select room.* from public.econ_lessons l
  cross join lateral (
    select 'jonli' as kind, r.code, r.expires_at-interval '4 hours' as opened_at,
      not r.finished and r.expires_at>clock_timestamp() as available
    from public.econ_live_rooms r where r.host=l.teacher
    union all
    select 'battle', b.code, b.expires_at-interval '2 hours',
      not b.finished and b.expires_at>clock_timestamp() and (b.round=0 or exists(
        select from public.econ_battle_players p where p.code=b.code and p.player=target_student))
    from public.econ_battle_rooms b where b.host=l.teacher
    union all
    select 'debat', d.code, d.created_at, d.phase<>'finished' and d.expires_at>clock_timestamp()
    from public.econ_debate_rooms d where d.host=l.teacher
  ) room
  where l.id=target_lesson and l.ended_at is null and room.opened_at>=l.expires_at-interval '4 hours'
  order by room.opened_at desc limit 1
$$;
revoke all on function public.econ_lesson_last_room(uuid,uuid) from public,anon,authenticated;

-- Talabalar ekranida doim bitta mashg‘ulot: test, o‘yin xonasi yoki o‘qituvchi ochgan oynadan eng oxirgisi.
-- Quyidagi ikki funksiyadan ko‘pi bilan bittasi javob qaytaradi.
create or replace function public.econ_lesson_game(target_lesson uuid, target_student uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('kind',room.kind,'code',room.code)
  from public.econ_lessons l cross join lateral public.econ_lesson_last_room(l.id,target_student) room
  where l.id=target_lesson and room.available
    and room.opened_at>coalesce((select max(t.opened_at) from public.econ_lesson_tests t where t.lesson=l.id),'-infinity')
    and room.opened_at>coalesce(l.screen_at,'-infinity')
$$;
revoke all on function public.econ_lesson_game(uuid,uuid) from public,anon,authenticated;

create or replace function public.econ_lesson_screen(target_lesson uuid, target_student uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select l.screen from public.econ_lessons l
  left join lateral public.econ_lesson_last_room(l.id,target_student) room on true
  where l.id=target_lesson and l.ended_at is null and l.screen is not null
    and not exists(select from public.econ_lesson_tests t where t.lesson=l.id and t.opened_at>=l.screen_at)
    and (room.opened_at is null or room.opened_at<=l.screen_at)
    and (l.screen->>'kind'<>'room' or (room.available and room.code=l.screen->>'code'))
$$;
revoke all on function public.econ_lesson_screen(uuid,uuid) from public,anon,authenticated;

-- Darsga qo‘shilgan talabaga dars mavzusi dars tugaguncha ochiq, hatto u saytda hali yopiq bo‘lsa ham.
create or replace function public.econ_lesson_topic_open(wanted integer)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(select from public.econ_lessons l join public.econ_lesson_presence p on p.lesson=l.id
    where p.student=auth.uid() and l.topic=wanted and l.ended_at is null and l.expires_at>clock_timestamp())
$$;
revoke all on function public.econ_lesson_topic_open(integer) from public;
grant execute on function public.econ_lesson_topic_open(integer) to anon,authenticated;

create or replace function public.econ_topic_folder_open(folder text)
returns boolean language sql stable set search_path=''
as $$
  select case when folder ~ '^in[12]-t[0-9]{2}$' then
    coalesce(public.is_admin(),false)
      or substring(folder from 6)::integer + case when folder like 'in2-%' then 12 else 0 end <= public.econ_topic_mastery_limit()
      or public.econ_lesson_topic_open(substring(folder from 6)::integer + case when folder like 'in2-%' then 12 else 0 end)
  else true end;
$$;
alter policy econ_read_open_topic_content on storage.objects using (
  bucket_id='topic-content' and case when name ~ '^[0-9]{1,2}\.zip$' then
    coalesce(public.is_admin(),false)
      or split_part(name,'.',1)::integer between 1 and public.econ_topic_mastery_limit()
      or public.econ_lesson_topic_open(split_part(name,'.',1)::integer)
  else false end
);

-- Hozir ketayotgan umumiy test (bo‘lmasa null).
create or replace function public.econ_lesson_open_test(target_lesson uuid)
returns uuid language sql stable security definer set search_path=''
as $$
  select id from public.econ_lesson_tests
  where lesson=target_lesson and closed_at is null and deadline>clock_timestamp()
  order by opened_at desc limit 1
$$;
revoke all on function public.econ_lesson_open_test(uuid) from public,anon,authenticated;

-- Talabaga har uch soniyada beriladigan javob.
create or replace function public.econ_lesson_now(target_lesson uuid, target_student uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('id',l.id,'topic',l.topic,'game',public.econ_lesson_game(l.id,target_student),
    'test',public.econ_lesson_open_test(l.id),'screen',public.econ_lesson_screen(l.id,target_student))
  from public.econ_lessons l where l.id=target_lesson
$$;
revoke all on function public.econ_lesson_now(uuid,uuid) from public,anon,authenticated;

create or replace function public.econ_live_lesson(action text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  uid uuid := auth.uid();
  lesson public.econ_lessons;
  pin text := payload->>'code';
  now_at timestamptz := clock_timestamp();
  roster jsonb;
  shown text := payload->>'kind';
  wanted_topic integer := (payload->>'topic')::integer;
  room record;
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  if action in ('open','report','end','show','slide') then
    if not coalesce(public.is_admin(),false) then raise exception 'Administrator required'; end if;
    if action = 'open' then
      if coalesce(pin,'') !~ '^[0-9]{6}$' then raise exception 'Invalid code'; end if;
      update public.econ_lessons set ended_at=now_at
        where ended_at is null and (expires_at<=now_at or teacher=uid and code<>pin);
      insert into public.econ_lessons(teacher,code,topic,screen,screen_at)
        values(uid,pin,wanted_topic,case when wanted_topic is not null then
          jsonb_build_object('id',gen_random_uuid(),'kind','topic','topic',wanted_topic) end,
          case when wanted_topic is not null then now_at end)
        on conflict (teacher) where ended_at is null do nothing;
    elsif action = 'end' then
      update public.econ_lessons set ended_at=now_at where teacher=uid and ended_at is null;
    end if;
    select * into lesson from public.econ_lessons where teacher=uid and ended_at is null and expires_at>now_at;
    if not found then return '{}'::jsonb; end if;
    if action='show' then
      if public.econ_lesson_open_test(lesson.id) is not null then raise exception 'Test already open'; end if;
      wanted_topic := coalesce(wanted_topic,lesson.topic);
      if wanted_topic is null or shown is null or shown not in ('topic','slides','game','room')
        or shown='game' and coalesce(payload->>'slug','') not in ('moslashtirish','vaziyatli-qaror','mergan',
          'grafikni-boshqar','marraga-yugurish','yaim-detektivi','iqtisodiy-zarbalar')
      then raise exception 'Invalid screen'; end if;
      select * into room from public.econ_lesson_last_room(lesson.id,uid);
      if shown='room' and room.available is not true then raise exception 'Room unavailable'; end if;
      update public.econ_lessons set topic=wanted_topic, screen_at=clock_timestamp(),
        screen=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid(),'kind',shown,'topic',wanted_topic,
          'slug',case shown when 'game' then payload->>'slug' when 'room' then room.kind end,
          'code',case when shown='room' then room.code end))
        where id=lesson.id returning * into lesson;
    elsif action='slide' then
      -- Eski oynadan kechikib kelgan so‘rov yangisini o‘zgartirmaydi.
      update public.econ_lessons set screen=screen||jsonb_build_object(
        'slide',least(500,greatest(0,coalesce((payload->>'slide')::integer,0))),
        'step',least(500,greatest(0,coalesce((payload->>'step')::integer,0))))
        where id=lesson.id and screen->>'kind'='slides' and screen->>'id'=payload->>'screen';
      return jsonb_build_object('id',lesson.id);
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id', p.student,
      'name', concat_ws(' ', u.first_name, u.last_name),
      'online', coalesce(t.visible,p.visible) and coalesce(t.seen_at,p.seen_at)>now_at-interval '10 seconds',
      'changedAt', case when coalesce(t.visible,p.visible) then least(now_at,coalesce(t.seen_at,p.seen_at)+interval '10 seconds') else coalesce(t.seen_at,p.seen_at) end,
      'section',coalesce(t.section,p.section)) order by u.last_name,u.first_name,p.student),'[]')
    into roster from public.econ_lesson_presence p join public.profiles u on u.id=p.student
    left join lateral (
      select signal.visible,signal.seen_at,signal.section from (
        select b.visible,b.seen_at,b.section from public.econ_lesson_tabs b
        where b.lesson=p.lesson and b.student=p.student
        union all
        select p.visible,p.seen_at,p.section
        where not exists (
          select from public.econ_lesson_tabs b
          where b.lesson=p.lesson and b.student=p.student and b.seen_at>=p.seen_at
        )
      ) signal
      order by (signal.visible and signal.seen_at>now_at-interval '10 seconds') desc, signal.seen_at desc limit 1
    ) t on true
    where p.lesson=lesson.id;
    select * into room from public.econ_lesson_last_room(lesson.id,uid);
    return jsonb_build_object('id',lesson.id,'code',lesson.code,'students',roster,'topic',lesson.topic,
      'startedAt',lesson.expires_at-interval '4 hours','serverNow',clock_timestamp(),
      'screen',public.econ_lesson_screen(lesson.id,uid),'game',public.econ_lesson_game(lesson.id,uid),
      'room',case when room.available then jsonb_build_object('kind',room.kind,'code',room.code) end);
  end if;

  if action not in ('join','ping') or not exists(select from public.profiles where id=uid and role='student')
    then raise exception 'Student required'; end if;
  if action='join' then
    select * into lesson from public.econ_lessons where code=pin and ended_at is null and expires_at>now_at;
    if not found then raise exception 'Dars kodi topilmadi'; end if;
    insert into public.econ_lesson_presence(lesson,student) values(lesson.id,uid)
      on conflict on constraint econ_lesson_presence_pkey do update set visible=true, seen_at=now_at;
  else
    if payload->>'tab' is not null then
      insert into public.econ_lesson_tabs (lesson,student,tab,visible,seen_at,section)
      select l.id,uid,(payload->>'tab')::uuid,coalesce((payload->>'visible')::boolean,false),now_at,left(payload->>'section',24)
      from public.econ_lessons l join public.econ_lesson_presence p on p.lesson=l.id and p.student=uid
      where l.id=(payload->>'id')::uuid and l.ended_at is null and l.expires_at>now_at
      on conflict on constraint econ_lesson_tabs_pkey do update
        set visible=excluded.visible,seen_at=excluded.seen_at,section=excluded.section;
      if not found then return '{}'::jsonb; end if;
      return public.econ_lesson_now((payload->>'id')::uuid,uid);
    end if;
    update public.econ_lesson_presence p set visible=coalesce((payload->>'visible')::boolean,false),
      seen_at=now_at, section=left(payload->>'section',24)
    from public.econ_lessons l where p.lesson=l.id and p.student=uid
      and l.id=(payload->>'id')::uuid and l.ended_at is null and l.expires_at>now_at;
    if not found then return '{}'::jsonb; end if;
    return public.econ_lesson_now((payload->>'id')::uuid,uid);
  end if;
  return jsonb_build_object('id',lesson.id);
end;
$$;
revoke all on function public.econ_live_lesson(text,jsonb) from public,anon;
grant execute on function public.econ_live_lesson(text,jsonb) to authenticated;
commit;
