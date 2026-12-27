-- JONLI DARSDAGI UMUMIY TEST, REYTING, XATOLAR TAHLILI VA DARS BAHOLARI
-- Avval docs/live-lesson.sql qo‘llanadi (econ_lesson_tests jadvali o‘sha yerda).
begin;
create table if not exists public.econ_lesson_takers (
  test uuid references public.econ_lesson_tests(id) on delete cascade,
  student uuid references auth.users(id) on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  away_count integer not null default 0,
  primary key (test, student)
);
-- Test paytida saytdan chiqib qaytishlar. Ikkinchisidan keyin natija rasmiy emas: ball 0, haqiqiy natija qavsda ko‘rsatiladi.
alter table public.econ_lesson_takers add column if not exists away_count integer not null default 0;
create table if not exists public.econ_lesson_answers (
  test uuid not null,
  student uuid not null,
  question integer not null,
  choice integer not null check (choice between 0 and 3),
  locked boolean not null default false,
  answered_at timestamptz not null default clock_timestamp(),
  primary key (test, student, question),
  foreign key (test, student) references public.econ_lesson_takers(test, student) on delete cascade
);
-- Qabul qilingan javob o‘zgarmaydi. Doskadagi jonli reytingda faqat shular sanaladi: aks holda talaba javobini
-- almashtirib, ballga qarab to‘g‘risini topib olardi.
alter table public.econ_lesson_answers add column if not exists locked boolean not null default false;
-- Faqat o‘qituvchi o‘zgartirgan baholar. Qolganlari natijalardan hisoblanadi.
create table if not exists public.econ_lesson_grades (
  lesson uuid references public.econ_lessons(id) on delete cascade,
  student uuid references auth.users(id) on delete cascade,
  grade integer not null check (grade between 2 and 5),
  primary key (lesson, student)
);
-- Savol izohi: to‘g‘ri javob nima uchun to‘g‘ri. Faqat tahlilda o‘qituvchiga beriladi. Matnlar javobni ochib qo‘yadi,
-- shuning uchun ochiq repozitoriyga yozilmaydi.
create table if not exists public.econ_test_explanations (
  bank text not null,
  source_number integer not null,
  explanation text not null check (length(btrim(explanation)) > 0),
  primary key (bank, source_number),
  foreign key (bank, source_number) references public.econ_test_questions(bank, source_number) on delete cascade
);
alter table public.econ_test_explanations enable row level security;
revoke all on public.econ_test_explanations from public, anon, authenticated;
alter table public.econ_lesson_takers enable row level security;
alter table public.econ_lesson_answers enable row level security;
alter table public.econ_lesson_grades enable row level security;
revoke all on public.econ_lesson_takers, public.econ_lesson_answers, public.econ_lesson_grades from public, anon, authenticated;

-- Dars natijasi: umumiy testlar, jonli aralash o‘yin va Battle. Debat fikr bo‘lgani uchun kirmaydi.
-- Talaba birorta ham javob bermagan mashg‘ulot hisobga olinmaydi (u nol bilim degani emas).
-- Saytdan ikki marta chiqqan talabaning test bali 0, haqiqiy to‘g‘ri javoblari `void` ustunida.
-- Baho chegaralari fan sillabusidan: 90, 70 va 60 foiz.
drop function if exists public.econ_lesson_scores(uuid);
create function public.econ_lesson_scores(target_lesson uuid)
returns table (student uuid, name text, correct integer, total integer, percent integer, suggested integer, grade integer, void integer)
language sql stable security definer set search_path=''
as $$
  with lesson as (
    select l.*, l.expires_at-interval '4 hours' as started_at, coalesce(l.ended_at,l.expires_at) as finished_at
    from public.econ_lessons l where l.id=target_lesson
  ), parts as (
    select x.student, case when x.away_count>=2 then 0 else x.correct end as correct, x.total,
      case when x.away_count>=2 then x.correct else 0 end as void
    from (select a.student, k.away_count, jsonb_array_length(t.questions) as total,
        count(*) filter (where a.choice=(t.questions->a.question->>'answer')::integer) as correct
      from public.econ_lesson_tests t join public.econ_lesson_answers a on a.test=t.id
      join public.econ_lesson_takers k on k.test=a.test and k.student=a.student
      where t.lesson=target_lesson group by a.student, k.away_count, t.id) x
    union all
    select p.player, p.correct_count, r.round, 0
    from lesson l join public.econ_live_rooms r on r.host=l.teacher
      and r.expires_at-interval '4 hours' between l.started_at and l.finished_at
    join public.econ_live_players p on p.code=r.code where p.response_count>0
    union all
    select p.player, p.correct, r.round, 0
    from lesson l join public.econ_battle_rooms r on r.host=l.teacher
      and r.expires_at-interval '2 hours' between l.started_at and l.finished_at
    join public.econ_battle_players p on p.code=r.code where p.responses>0
  ), sums as (
    select p.student, sum(p.correct)::integer as correct, sum(p.total)::integer as total, sum(p.void)::integer as void from parts p group by p.student
  ), rated as (
    select pr.student, coalesce(nullif(btrim(concat_ws(' ',u.last_name,u.first_name)),''),'Talaba') as name,
      coalesce(s.correct,0) as correct, coalesce(s.total,0) as total, coalesce(s.void,0) as void,
      case when s.total>0 then 100.0*s.correct/s.total end as percent
    from public.econ_lesson_presence pr join public.profiles u on u.id=pr.student
    left join sums s on s.student=pr.student where pr.lesson=target_lesson
  )
  select r.student, r.name, r.correct, r.total, floor(r.percent)::integer,
    case when r.percent>=90 then 5 when r.percent>=70 then 4 when r.percent>=60 then 3 when r.percent is not null then 2 end,
    g.grade, r.void
  from rated r left join public.econ_lesson_grades g on g.lesson=target_lesson and g.student=r.student
$$;
revoke all on function public.econ_lesson_scores(uuid) from public, anon, authenticated;

create or replace function public.econ_lesson_test(action text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  uid uuid := auth.uid();
  now_at timestamptz := clock_timestamp();
  staff boolean := coalesce(public.is_admin(),false);
  wanted_topic integer; wanted_count integer; wanted_minutes integer;
  l public.econ_lessons;
  t public.econ_lesson_tests;
  picked jsonb;
  closed boolean;
  result jsonb;
begin
  if uid is null then raise exception 'Sign-in required'; end if;

  if action in ('open','extend','close','grades','grade') and not staff then raise exception 'Administrator required'; end if;

  if action='open' then
    select * into l from public.econ_lessons where teacher=uid and ended_at is null and expires_at>now_at for update;
    if not found then raise exception 'Lesson required'; end if;
    if public.econ_lesson_open_test(l.id) is not null then raise exception 'Test already open'; end if;
    wanted_topic := (payload->>'topic')::integer;
    wanted_count := (payload->>'count')::integer;
    wanted_minutes := (payload->>'minutes')::integer;
    if wanted_topic is null or wanted_topic not between 1 and 25 or wanted_count is null or wanted_count not between 3 and 45
      or wanted_minutes is null or wanted_minutes not between 1 and 90 then raise exception 'Invalid settings'; end if;
    -- Shu darsda berilgan savollar oxirgi navbatda olinadi.
    with unique_questions as (
      select distinct on (lower(btrim(q.question))) q.*, q.bank||':'||q.source_number as ref
      from public.econ_test_questions q where q.topic=wanted_topic order by lower(btrim(q.question)), q.bank, q.source_number
    ), sampled as materialized (
      select u.*, exists(select from public.econ_lesson_tests old cross join lateral jsonb_array_elements(old.questions) x
        where old.lesson=l.id and x->>'ref'=u.ref) as used
      from unique_questions u order by used, random() limit wanted_count
    ), shuffled as materialized (
      select s.ref, s.topic, s.question, v.options, v.answer
      from sampled s cross join lateral (
        select jsonb_agg(o.option order by o.position) as options,
          max(o.position-1) filter (where o.original-1=s.correct_index) as answer
        from (select x.option, x.original, row_number() over (order by random()) as position
          from unnest(s.options) with ordinality x(option,original)) o
      ) v
    )
    select jsonb_agg(jsonb_build_object('ref',ref,'topic',topic,'question',question,'options',options,'answer',answer) order by random())
    into picked from shuffled;
    if coalesce(jsonb_array_length(picked),0)<wanted_count then raise exception 'Question bank exhausted'; end if;
    -- Telefonlar 3 soniyada bir so‘raydi: sanoq hammaga birga boshlash imkonini beradi.
    insert into public.econ_lesson_tests(lesson,topic,questions,opened_at,starts_at,deadline)
    values (l.id,wanted_topic,picked,now_at,now_at+interval '6 seconds',now_at+interval '6 seconds'+make_interval(mins=>wanted_minutes));
  elsif action in ('extend','close') then
    select x.* into t from public.econ_lesson_tests x join public.econ_lessons y on y.id=x.lesson
      where x.id=(payload->>'id')::uuid and y.teacher=uid for update of x;
    if not found or t.closed_at is not null or t.deadline<=now_at then raise exception 'Test closed'; end if;
    if action='extend' then
      update public.econ_lesson_tests set deadline=deadline+interval '2 minutes' where id=t.id;
    else
      update public.econ_lesson_tests set closed_at=now_at where id=t.id;
    end if;
  elsif action='grade' then
    if not exists(select from public.econ_lessons y join public.econ_lesson_presence p on p.lesson=y.id
      where y.id=(payload->>'lesson')::uuid and y.teacher=uid and p.student=(payload->>'student')::uuid)
    then raise exception 'Student required'; end if;
    if payload->>'grade' is null then
      delete from public.econ_lesson_grades g where g.lesson=(payload->>'lesson')::uuid and g.student=(payload->>'student')::uuid;
    else
      insert into public.econ_lesson_grades(lesson,student,grade)
      values ((payload->>'lesson')::uuid,(payload->>'student')::uuid,(payload->>'grade')::integer)
      on conflict on constraint econ_lesson_grades_pkey do update set grade=excluded.grade;
    end if;
  elsif action in ('answer','finish','away') then
    -- Qatorni qulflash yopilish va javob bir vaqtga to‘g‘ri kelishining oldini oladi.
    select x.* into t from public.econ_lesson_tests x join public.econ_lessons y on y.id=x.lesson
      join public.econ_lesson_takers k on k.test=x.id and k.student=uid
      where x.id=(payload->>'id')::uuid and y.ended_at is null for share of x;
    if not found or t.closed_at is not null or t.deadline<=now_at or t.starts_at>now_at
      or exists(select from public.econ_lesson_takers k where k.test=t.id and k.student=uid and k.finished_at is not null)
    then raise exception 'Test closed'; end if;
    if action='answer' then
      if coalesce((payload->>'question')::integer,-1) not between 0 and jsonb_array_length(t.questions)-1
        or coalesce((payload->>'choice')::integer,-1) not between 0 and 3 then raise exception 'Invalid answer'; end if;
      insert into public.econ_lesson_answers as a (test,student,question,choice,locked)
      values (t.id,uid,(payload->>'question')::integer,(payload->>'choice')::integer,coalesce((payload->>'lock')::boolean,false))
      on conflict on constraint econ_lesson_answers_pkey do update
        set choice=excluded.choice, locked=excluded.locked, answered_at=clock_timestamp() where not a.locked;
      return jsonb_build_object('saved',true);
    end if;
    if action='away' then
      -- Telefon umumiy sonni yuboradi: takror so‘rov ikki marta sanalmaydi, son esa kamaymaydi.
      update public.econ_lesson_takers set away_count=greatest(away_count,least(2,coalesce((payload->>'count')::integer,0)))
      where test=t.id and student=uid;
      return jsonb_build_object('saved',true);
    end if;
    update public.econ_lesson_takers set finished_at=now_at where test=t.id and student=uid;
  elsif action not in ('state','grades') then raise exception 'Unknown action';
  end if;

  if action in ('grades','grade') then
    select * into l from public.econ_lessons y where y.teacher=uid
      and (payload->>'lesson' is null or y.id=(payload->>'lesson')::uuid)
      order by (y.ended_at is null and y.expires_at>now_at) desc, y.expires_at desc limit 1;
    if not found then return '{}'::jsonb; end if;
    return jsonb_build_object('lesson',l.id,'startedAt',l.expires_at-interval '4 hours',
      'ended',l.ended_at is not null or l.expires_at<=now_at,
      'rows',(select coalesce(jsonb_agg(jsonb_build_object('id',s.student,'name',s.name,'correct',s.correct,'total',s.total,
        'percent',s.percent,'suggested',s.suggested,'grade',s.grade,'void',s.void) order by s.percent desc nulls last,s.name),'[]')
        from public.econ_lesson_scores(l.id) s));
  end if;

  -- STATE: o‘qituvchi uchun joriy darsi, talaba uchun oxirgi qatnashgan darsi.
  if staff then
    select * into l from public.econ_lessons where teacher=uid and ended_at is null and expires_at>now_at;
  else
    select y.* into l from public.econ_lessons y join public.econ_lesson_presence p on p.lesson=y.id and p.student=uid
      where payload->>'lesson' is null or y.id=(payload->>'lesson')::uuid
      order by y.expires_at desc limit 1;
  end if;
  if not found then return '{}'::jsonb; end if;
  result := jsonb_build_object('lesson',l.id,'ended',l.ended_at is not null or l.expires_at<=now_at,'serverNow',now_at);
  if not staff and (l.ended_at is not null or l.expires_at<=now_at) then
    return result || jsonb_build_object('startedAt',l.expires_at-interval '4 hours','grade',
      (select jsonb_build_object('correct',s.correct,'total',s.total,'percent',s.percent,'grade',coalesce(s.grade,s.suggested),'void',s.void)
        from public.econ_lesson_scores(l.id) s where s.student=uid));
  end if;

  select * into t from public.econ_lesson_tests where lesson=l.id order by opened_at desc limit 1;
  if not found then return result; end if;
  closed := t.closed_at is not null or t.deadline<=now_at;
  if not staff and not closed then
    insert into public.econ_lesson_takers(test,student) values (t.id,uid) on conflict do nothing;
  end if;
  -- Kirganlarning hammasi yakunlagan va saytda ko‘ringanlardan hech kim qolmagan bo‘lsa, test o‘zi yopiladi.
  if not closed and exists(select from public.econ_lesson_takers k where k.test=t.id)
    and not exists(select from public.econ_lesson_takers k where k.test=t.id and k.finished_at is null)
    and not exists(select from public.econ_lesson_tabs b where b.lesson=l.id and b.seen_at>now_at-interval '30 seconds'
      and not exists(select from public.econ_lesson_takers k where k.test=t.id and k.student=b.student))
  then
    update public.econ_lesson_tests set closed_at=now_at where id=t.id and closed_at is null;
    closed := true;
  end if;

  result := result || jsonb_build_object('test',jsonb_build_object('id',t.id,'topic',t.topic,'count',jsonb_array_length(t.questions),
    'startsAt',t.starts_at,'deadline',t.deadline,'closed',closed,
    'takers',(select count(*) from public.econ_lesson_takers where test=t.id),
    'finished',(select count(*) from public.econ_lesson_takers where test=t.id and finished_at is not null)));

  if closed or staff then
    -- Test ketayotganda reyting faqat o‘qituvchida (doska uchun) va qabul qilingan javoblar bo‘yicha.
    -- Yopilgach darsdagi hammaga ko‘rinadi; teng natijalar bir o‘rinni bo‘lishadi.
    result := result || jsonb_build_object('ranking',(select coalesce(jsonb_agg(jsonb_build_object(
        'place',s.place,'name',s.name,'correct',s.official,'actual',s.correct,'void',s.void,'answered',s.answered,'mine',s.student=uid) order by s.place,s.name),'[]')
      from (select y.*, rank() over (order by y.official desc) as place from (
        select x.*, case when x.void then 0 else x.correct end as official from (
        select k.student, k.away_count>=2 as void, coalesce(nullif(btrim(concat_ws(' ',u.last_name,u.first_name)),''),'Talaba') as name,
          count(a.question) as answered,
          count(*) filter (where a.choice=(t.questions->a.question->>'answer')::integer
            and (closed or a.locked or k.finished_at is not null)) as correct
        from public.econ_lesson_takers k join public.profiles u on u.id=k.student
        left join public.econ_lesson_answers a on a.test=k.test and a.student=k.student
        where k.test=t.id group by k.student,k.away_count,u.last_name,u.first_name) x) y) s));
    if staff and closed then
      result := result || jsonb_build_object('analysis',(select jsonb_agg(jsonb_build_object('number',q.position,
          'question',q.item->>'question','options',q.item->'options','answer',(q.item->>'answer')::integer,
          'why',(select e.explanation from public.econ_test_explanations e where e.bank||':'||e.source_number=q.item->>'ref'),
          'picks',c.picks,'correct',c.correct,'wrong',c.answered-c.correct,'blank',c.takers-c.answered)
          order by c.answered-c.correct desc, c.takers-c.answered desc, q.position)
        from jsonb_array_elements(t.questions) with ordinality q(item,position)
        cross join lateral (
          select (select count(*) from public.econ_lesson_takers where test=t.id) as takers,
            count(*) as answered, count(*) filter (where a.choice=(q.item->>'answer')::integer) as correct,
            jsonb_build_array(count(*) filter (where a.choice=0),count(*) filter (where a.choice=1),
              count(*) filter (where a.choice=2),count(*) filter (where a.choice=3)) as picks
          from public.econ_lesson_answers a where a.test=t.id and a.question=q.position-1
        ) c));
    end if;
  elsif not staff then
    result := result || jsonb_build_object(
      'done',exists(select from public.econ_lesson_takers where test=t.id and student=uid and finished_at is not null),
      'away',(select away_count from public.econ_lesson_takers where test=t.id and student=uid),
      'locked',(select coalesce(jsonb_agg(question),'[]') from public.econ_lesson_answers where test=t.id and student=uid and locked),
      'answers',(select coalesce(jsonb_object_agg(question,choice),'{}') from public.econ_lesson_answers where test=t.id and student=uid));
    -- Savollar kalitsiz va faqat bir marta yuboriladi.
    if payload->>'have' is distinct from t.id::text and t.starts_at<=now_at then
      result := result || jsonb_build_object('questions',(select jsonb_agg(jsonb_build_object('question',q.item->>'question','options',q.item->'options') order by q.position)
        from jsonb_array_elements(t.questions) with ordinality q(item,position)));
    end if;
  end if;
  return result;
end;
$$;
revoke all on function public.econ_lesson_test(text,jsonb) from public, anon;
grant execute on function public.econ_lesson_test(text,jsonb) to authenticated;
commit;
