-- Test savollarini teng taqsimlash: avval so'nggi 24 soatda, keyin umuman eng kam tushgan savollar tanlanadi.
-- Tenglarida tanlov, savollar tartibi va variantlar avvalgidek tasodifiy. Boshlangan testlarga ta'sir qilmaydi.
-- Tekshirish: scripts/test-even-questions.sh
begin;
CREATE OR REPLACE FUNCTION public.econ_start_selected_test(wanted_topic integer, question_limit integer)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); maximum integer:=case when coalesce(public.is_admin(),false) then 25 else public.econ_topic_mastery_limit() end; attempt_id uuid; questions jsonb; keys jsonb; refs jsonb; deadline timestamptz;
begin
if uid is null or wanted_topic>maximum then raise exception 'Topic test is unavailable' using errcode='42501'; end if;
-- Bir vaqtda boshlagan talabalar bir-birining savollarini hisobga olishi uchun navbat bilan tanlanadi.
perform pg_advisory_xact_lock(hashtextextended('public.econ_start_selected_test',0));
with used as materialized (
  select r.item->>'bank' as bank,(r.item->>'number')::integer as source_number,
    count(*) filter(where a.created_at>now()-interval '24 hours') as recent,count(*) as total
  from public.econ_test_attempts a cross join lateral jsonb_array_elements(a.question_refs) r(item)
  where question_limit is not null and a.archived_at is null
    and (wanted_topic is null or wanted_topic<1 or a.test_scope is null or a.test_scope<1 or a.test_scope=wanted_topic)
    -- Tashlab ketilgan testlar statistikaga kirmaydi, shuning uchun bu yerda ham sanalmaydi.
    and (a.score is not null or a.question_deadline>now()-interval '10 minutes')
  group by 1,2
), sampled as materialized (select q.bank,q.source_number,q.topic,q.question,q.options,q.correct_index from public.econ_test_questions q left join used u on u.bank=q.bank and u.source_number=q.source_number where (q.topic<=maximum or(q.topic is null and maximum=25)) and (wanted_topic is null or q.topic=wanted_topic or(wanted_topic=-1 and q.topic between 1 and 12) or(wanted_topic=-2 and q.topic between 13 and 25)) order by coalesce(u.recent,0),coalesce(u.total,0),random() limit case when question_limit is null then null else greatest(1,question_limit) end),
shuffled as (select s.*,v.choices,v.answer from sampled s cross join lateral (select jsonb_agg(o.option order by o.position) as choices,max(o.position-1) filter(where o.original-1=s.correct_index) as answer from (select u.option,u.original,row_number() over(order by random()) as position from unnest(s.options) with ordinality as u(option,original)) o) v), numbered as (select *,row_number() over(order by random()) as ord from shuffled)
select jsonb_agg(jsonb_build_object('question',question,'options',choices) order by ord),jsonb_agg(answer order by ord),jsonb_agg(jsonb_build_object('bank',bank,'number',source_number,'topic',topic,'question',question) order by ord) into questions,keys,refs from numbered;
if keys is null then return jsonb_build_object('questions','[]'::jsonb); end if;
deadline:=clock_timestamp()+interval '90 seconds';
insert into public.econ_test_attempts(user_id,answer_keys,test_scope,question_refs,question_deadline,timed_answers) values(uid,keys,wanted_topic,refs,deadline,array[]::integer[]) returning id into attempt_id;
return jsonb_build_object('id',attempt_id,'questions',questions,'deadline',deadline,'serverNow',clock_timestamp());
end; $function$;
revoke all on function public.econ_start_selected_test(integer,integer) from public, anon;
grant execute on function public.econ_start_selected_test(integer,integer) to authenticated;
commit;
