-- TARJIMALAR JADVALI (rus va ingliz). Jonli bazaga 2026-12-23 da qo‘shilgan.
-- Bu yerda faqat tuzilma: savol, slayd va yechimlar tarjimasi ochiq omborga yozilmaydi.
-- Jadvalni hech kim bevosita o‘qiy olmaydi. econ_translate() matnning o‘zini so‘raydi,
-- shuning uchun o‘zbekcha matnni ko‘ra olmagan odam uning tarjimasini ham ola olmaydi.
create table public.econ_translations (
  id integer generated always as identity primary key,
  kind text not null,
  source text not null,
  hash text generated always as (md5(source)) stored unique,
  ru text,
  en text
);
alter table public.econ_translations enable row level security;
revoke all on public.econ_translations from anon, authenticated;

create function public.econ_translate(texts text[], target text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if target is null or target not in ('ru','en') or coalesce(cardinality(texts),0) > 500 then raise exception 'invalid_request'; end if;
  return coalesce((select jsonb_object_agg(t.source, case target when 'ru' then t.ru else t.en end)
    from public.econ_translations t
    where t.hash in (select md5(x) from unnest(texts) x)
      and case target when 'ru' then t.ru else t.en end is not null), '{}'::jsonb);
end $$;
revoke all on function public.econ_translate(text[], text) from public;
grant execute on function public.econ_translate(text[], text) to anon, authenticated;
