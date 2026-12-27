-- TEST PAYTIDA SAYTDAN CHIQISH
-- Birinchi chiqishda ogohlantirish beriladi, ikkinchisidan boshlab natija rasmiy hisoblanmaydi:
-- hisobotlarda rasmiy ball 0, haqiqiy to‘g‘ri javoblar soni alohida (`actual`) qaytadi.
-- Haqiqiy javoblar va `score` o‘zgartirilmaydi. Eski urinishlarda away_count = 0, ularga ta’sir qilmaydi.
-- Saytning yangi versiyasidan OLDIN qo‘llanadi; eski versiya ham shu baza bilan ishlayveradi.
begin;

alter table public.econ_test_attempts add column if not exists away_count integer not null default 0;

-- `seen` — brauzerdagi chiqish raqami. Takror yuborilsa ikki marta sanalmaydi va hech qachon kamaymaydi.
-- Hamma savolga javob berilgan bo‘lsa, chiqish hisoblanmaydi.
create or replace function public.econ_test_away(target_attempt uuid, seen integer)
returns integer language plpgsql security definer set search_path=''
as $$
declare result integer;
begin
  update public.econ_test_attempts a set away_count=greatest(a.away_count,least(seen,a.away_count+1))
  where a.id=target_attempt and a.user_id=auth.uid() and a.score is null and seen>0
    and cardinality(a.timed_answers)<jsonb_array_length(a.answer_keys);
  select a.away_count into result from public.econ_test_attempts a where a.id=target_attempt and a.user_id=auth.uid();
  if result is null then raise exception 'Attempt not found'; end if;
  return result;
end;
$$;
revoke all on function public.econ_test_away(uuid,integer) from public, anon;
grant execute on function public.econ_test_away(uuid,integer) to authenticated;

create or replace function public.econ_analytics()
returns jsonb language sql stable security definer set search_path=''
as $$
select coalesce(jsonb_agg(jsonb_build_object('attempt_id',a.id,'student_id',a.user_id,'student',concat_ws(' ',p.first_name,p.last_name),'group_id',p.group_id,'group_name',g.name,'taken_at',coalesce(a.submitted_at,a.created_at),'points',case when a.away_count>=2 then 0 else a.score end,'actual',a.score,'away',a.away_count,'total',jsonb_array_length(a.answer_keys),'test_scope',a.test_scope,'items',d.items) order by coalesce(a.submitted_at,a.created_at) desc),'[]'::jsonb)
from public.econ_test_attempts a left join public.profiles p on p.id=a.user_id left join public.student_groups g on g.id=p.group_id
left join lateral (select jsonb_agg(r.item || jsonb_build_object('correct',a.selected_answers[r.n::integer]=(a.answer_keys->>(r.n::integer-1))::integer)) as items from jsonb_array_elements(a.question_refs) with ordinality r(item,n) where not (coalesce((r.item->>'topic')::int between 13 and 25,false) and coalesce(a.submitted_at,a.created_at)<='2026-11-25 07:50:12.527995+00'::timestamptz) /* archive_existing_topic_details */) d on true
where a.score is not null and a.archived_at is null and (p.group_id is distinct from 900000 or p.role = 'admin') and (a.user_id=auth.uid() or exists(select from public.profiles x where x.id=auth.uid() and x.role='admin')) $$;

create or replace function public.econ_test_results()
returns table(attempt_id uuid, student text, taken_at timestamptz, points integer, total integer, test_scope integer)
language sql stable security definer set search_path=''
as $$ select a.id,coalesce(nullif(concat_ws(' ',p.first_name,p.last_name),''),a.user_id::text), coalesce(a.submitted_at,a.created_at),case when a.away_count>=2 then 0 else a.score end,jsonb_array_length(a.answer_keys),a.test_scope from public.econ_test_attempts a left join public.profiles p on p.id=a.user_id where a.score is not null and a.archived_at is null and (p.group_id is distinct from 900000 or p.role = 'admin') and (a.user_id=auth.uid() or exists(select from public.profiles x where x.id=auth.uid() and x.role='admin')) order by coalesce(a.submitted_at,a.created_at) desc $$;

-- Rasmiy hisoblanmagan natija keyingi mavzuni ochmaydi.
create or replace function public.econ_topic_mastery_limit()
returns integer language sql stable security definer set search_path=''
as $$ with settings as (select public.econ_public_topic_limit() as baseline, exists(select 1 from public.profiles p where p.id=auth.uid() and p.role<>'admin' and p.group_id is distinct from 900000) as eligible) select case when baseline in (0,25) or not eligible then baseline else greatest(baseline,coalesce((select min(topic) from pg_catalog.generate_series(1,24) as series(topic) where not exists(select 1 from public.econ_test_attempts a where a.user_id=auth.uid() and a.test_scope=topic and a.score is not null and a.away_count<2 and jsonb_array_length(a.answer_keys)>0 and a.score::bigint*100>jsonb_array_length(a.answer_keys)::bigint*80)),25)) end from settings; $$;

commit;
