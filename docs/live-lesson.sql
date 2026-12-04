begin;
create table if not exists public.econ_lessons (
  id uuid primary key default gen_random_uuid(),
  teacher uuid not null references auth.users(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null default now() + interval '4 hours',
  ended_at timestamptz
);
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

create or replace function public.econ_live_lesson(action text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  uid uuid := auth.uid();
  lesson public.econ_lessons;
  pin text := payload->>'code';
  now_at timestamptz := clock_timestamp();
  roster jsonb;
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  if action in ('open','report','end') then
    if not coalesce(public.is_admin(),false) then raise exception 'Administrator required'; end if;
    if action = 'open' then
      if coalesce(pin,'') !~ '^[0-9]{6}$' then raise exception 'Invalid code'; end if;
      update public.econ_lessons set ended_at=now_at
        where ended_at is null and (expires_at<=now_at or teacher=uid and code<>pin);
      insert into public.econ_lessons(teacher,code) values(uid,pin)
        on conflict (teacher) where ended_at is null do nothing;
    elsif action = 'end' then
      update public.econ_lessons set ended_at=now_at where teacher=uid and ended_at is null;
    end if;
    select * into lesson from public.econ_lessons where teacher=uid and ended_at is null and expires_at>now_at;
    if not found then return '{}'::jsonb; end if;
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
    return jsonb_build_object('id',lesson.id,'code',lesson.code,'students',roster);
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
      return jsonb_build_object('id',payload->>'id');
    end if;
    update public.econ_lesson_presence p set visible=coalesce((payload->>'visible')::boolean,false),
      seen_at=now_at, section=left(payload->>'section',24)
    from public.econ_lessons l where p.lesson=l.id and p.student=uid
      and l.id=(payload->>'id')::uuid and l.ended_at is null and l.expires_at>now_at;
    if not found then return '{}'::jsonb; end if;
    return jsonb_build_object('id',payload->>'id');
  end if;
  return jsonb_build_object('id',lesson.id);
end;
$$;
revoke all on function public.econ_live_lesson(text,jsonb) from public,anon;
grant execute on function public.econ_live_lesson(text,jsonb) to authenticated;
commit;
