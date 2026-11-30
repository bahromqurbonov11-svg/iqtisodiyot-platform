begin;

create or replace function public.econ_record_timed_answer_with_feedback(
  attempt_id uuid, question_index integer, choice integer
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb;
  correct_index integer;
begin
  result := public.econ_record_timed_answer(attempt_id, question_index, choice);
  select (a.answer_keys ->> question_index)::integer into correct_index
  from public.econ_test_attempts a
  where a.id = attempt_id and a.user_id = auth.uid()
    and question_index >= 0 and question_index < cardinality(a.timed_answers);
  return result || jsonb_build_object('correctIndex', correct_index);
end;
$$;
revoke all on function public.econ_record_timed_answer_with_feedback(uuid, integer, integer) from public, anon;
grant execute on function public.econ_record_timed_answer_with_feedback(uuid, integer, integer) to authenticated;

create or replace function public.econ_test_counts()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with permitted as materialized (
    select topic from public.econ_test_questions
    where auth.uid() is not null and (coalesce(public.is_admin(), false)
      or topic <= public.econ_topic_mastery_limit()
      or (topic is null and public.econ_topic_mastery_limit() = 25))
  )
  select jsonb_build_object('all', count(*), '-1', count(*) filter (where topic between 1 and 12),
    '-2', count(*) filter (where topic between 13 and 25))
    || coalesce((select jsonb_object_agg(topic, n)
      from (select t.topic, count(p.topic) n from generate_series(1, 25) t(topic)
        left join permitted p on p.topic = t.topic group by t.topic) counts), '{}'::jsonb)
  from permitted;
$$;

commit;
