-- Primary 5 and Primary 6 questions are kept apart, so each student gets their own level.
alter table public.question_bank add column grade text not null default 'P6' check (grade in ('P5', 'P6'));
drop index public.question_bank_pick;
create index question_bank_pick on public.question_bank (grade, subject, topic, difficulty) where verified;

alter table public.bank_refills add column grade text not null default 'P6' check (grade in ('P5', 'P6'));
alter table public.bank_refills drop constraint bank_refills_pkey;
alter table public.bank_refills add primary key (grade, subject, topic, difficulty);

drop view public.bank_stock;
create view public.bank_stock with (security_invoker = true) as
select grade, subject, topic, difficulty, count(*)::int as stock
from public.question_bank
where verified
group by grade, subject, topic, difficulty;
revoke all on public.bank_stock from anon, authenticated;

drop function public.draw_bank_questions(uuid, text, text, text, int);
drop function public.count_unseen_questions(uuid, text, text, text);
drop function public.claim_bank_refill(text, text, text);

create function public.count_unseen_questions(p_user uuid, p_grade text, p_subject text, p_topic text, p_difficulty text) returns int
language sql security definer stable set search_path = '' as $$
  select count(*)::int from public.question_bank b
  where b.verified and b.grade = p_grade and b.subject = p_subject and b.topic = p_topic and b.difficulty = p_difficulty
    and not exists (select 1 from public.question_seen s where s.user_id = p_user and s.question_id = b.id);
$$;

create function public.draw_bank_questions(p_user uuid, p_grade text, p_subject text, p_topic text, p_difficulty text, p_limit int)
returns table (id uuid, question jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('draw:' || p_user::text));
  if public.count_unseen_questions(p_user, p_grade, p_subject, p_topic, p_difficulty) < p_limit then
    return;
  end if;
  return query
  with picked as (
    select b.id, b.question from public.question_bank b
    where b.verified and b.grade = p_grade and b.subject = p_subject and b.topic = p_topic and b.difficulty = p_difficulty
      and not exists (select 1 from public.question_seen s where s.user_id = p_user and s.question_id = b.id)
    order by random() limit p_limit
  ), marked as (
    insert into public.question_seen (user_id, question_id) select p_user, picked.id from picked on conflict do nothing
  )
  select picked.id, picked.question from picked;
end;
$$;

create function public.claim_bank_refill(p_grade text, p_subject text, p_topic text, p_difficulty text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_ok boolean;
begin
  insert into public.bank_refills as r (grade, subject, topic, difficulty) values (p_grade, p_subject, p_topic, p_difficulty)
  on conflict (grade, subject, topic, difficulty) do update set started_at = now()
  where r.started_at < now() - interval '3 minutes'
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

revoke all on function public.draw_bank_questions(uuid, text, text, text, text, int) from public, anon, authenticated;
revoke all on function public.count_unseen_questions(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.claim_bank_refill(text, text, text, text) from public, anon, authenticated;
