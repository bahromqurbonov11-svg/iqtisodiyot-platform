#!/usr/bin/env bash
# Test savollari talabalarga teng taqsimlanishini vaqtinchalik mahalliy PostgreSQL'da tekshiradi.
# Ishlatish: scripts/test-even-questions.sh [funksiya.sql]   (jonli bazaga ulanmaydi)
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
sql=$(realpath "${1:-$root/docs/even-question-distribution.sql}")
bin=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | tail -1)}
work=$(mktemp -d)
as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
if [ "$(id -u)" = 0 ]; then chown postgres "$work"; fi
cleanup() { as_pg "$bin/pg_ctl" -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
as_pg "$bin/initdb" -D "$work/data" -U postgres -A trust >/dev/null
as_pg "$bin/pg_ctl" -D "$work/data" -w -l "$work/log" -o "-k $work -c listen_addresses='' -c max_connections=60" start >/dev/null
q() { psql -h "$work" -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }

q <<'SQL'
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function public.is_admin() returns boolean language sql stable as $$ select false $$;
create function public.econ_topic_mastery_limit() returns integer language sql stable as $$ select 12 $$;
create table public.econ_test_questions(bank text, source_number integer, question text, options text[], correct_index integer, difficulty integer, topic integer, primary key(bank, source_number));
create table public.econ_test_attempts(id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz not null default now(), answer_keys jsonb not null, score integer, test_scope integer, submitted_at timestamptz, question_refs jsonb, selected_answers integer[], question_deadline timestamptz, timed_answers integer[], archived_at timestamptz);
insert into public.econ_test_questions
  select 'b', t * 100 + n, 'q' || t || '-' || n, array['togri','x','y','z'], 0, 1, t
  from generate_series(9, 13) t, generate_series(1, 45) n;
create view used as
  select q.topic, q.source_number, count(r.value) as n
  from public.econ_test_questions q
  left join (select e.value from public.econ_test_attempts a, jsonb_array_elements(a.question_refs) e
    where a.archived_at is null and (a.score is not null or a.question_deadline > now())) r
    on (r.value ->> 'number')::integer = q.source_number
  group by 1, 2;
SQL
q -f "$sql"

start() { q -c "select set_config('test.uid', gen_random_uuid()::text, false)" -c "select public.econ_start_selected_test($1, $2)" >/dev/null; }
class() { local i pids=(); for i in $(seq 30); do start "$1" "$2" & pids+=($!); done; for i in "${pids[@]}"; do wait "$i"; done; }
failed=0
check() { if [ "$2" = "$3" ]; then echo "ok    $1 ($2)"; else echo "XATO  $1: kutilgan $3, chiqdi $2"; failed=1; fi; }
spread() { q -c "select min(n) || '-' || max(n) from used where topic = $1"; }
reset() { q -c "truncate public.econ_test_attempts"; }

class 10 10
check "30 talaba bir vaqtda: har savol 6-7 marta" "$(spread 10)" "6-7"
check "har talabaga 10 ta turli savol" "$(q -c "select count(*) from public.econ_test_attempts a where (select count(distinct e->>'number') from jsonb_array_elements(a.question_refs) e) = 10")" 30
check "javob kaliti aralashgan variantga mos" "$(q -c "select set_config('test.uid', gen_random_uuid()::text, false)" -c "with t as materialized (select public.econ_start_selected_test(10, 10) as r) select r from t" | tail -1 > "$work/r.json"; q -v r="$(cat "$work/r.json")" <<'SQL'
select count(*) from public.econ_test_attempts a, generate_series(0, 9) i
where a.id = (:'r'::jsonb ->> 'id')::uuid
  and :'r'::jsonb -> 'questions' -> i -> 'options' ->> (a.answer_keys ->> i)::integer = 'togri';
SQL
)" 10

# Eski notekislik yangi guruhga ko'chmasin.
reset
q -c "insert into public.econ_test_attempts(user_id, created_at, answer_keys, score, test_scope, question_refs)
  select gen_random_uuid(), now() - interval '20 days', '[0]', 1, 10, jsonb_build_array(jsonb_build_object('bank', 'b', 'number', 1000 + n))
  from generate_series(1, 20) n, generate_series(1, 9)"
class 10 10
check "eski natijalar yangi guruhni buzmaydi" "$(q -c "select min(c) || '-' || max(c) from (select count(*) c from public.econ_test_attempts a, jsonb_array_elements(a.question_refs) e where a.created_at > now() - interval '1 day' group by e->>'number') s")" "6-7"

# Tashlab ketilgan va arxivlangan testlar hisobga olinmasin.
reset
q -c "insert into public.econ_test_attempts(user_id, created_at, answer_keys, test_scope, question_refs, question_deadline, timed_answers, archived_at, score)
  select gen_random_uuid(), now() - interval '2 hours', '[0]', 10, jsonb_build_array(jsonb_build_object('bank', 'b', 'number', 1000 + n)),
    now() - interval '1 hour', '{}', case when k > 5 then now() end, case when k > 5 then 1 end
  from generate_series(1, 20) n, generate_series(1, 10) k"
class 10 10
check "tashlab ketilgan testlar hisobga olinmaydi" "$(spread 10)" "6-7"

# Aralash test va barcha savollar.
reset
class -1 20
check "1-qism aralash testi ham teng" "$(q -c "select max(n) - min(n) <= 1 from used where topic between 9 and 12")" t
check "yopiq mavzu savoli tushmaydi" "$(q -c "select sum(n) from used where topic = 13")" 0
reset
start 10 null
check "'Barchasi' tanlansa 45 savol" "$(q -c "select jsonb_array_length(question_refs) from public.econ_test_attempts")" 45
check "yopiq mavzu rad etiladi" "$(start 13 10 2>&1 | grep -c 'Topic test is unavailable' || true)" 1
exit $failed
