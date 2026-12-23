-- Progress saved to the account, a shared bank of checked questions, and spaced review.
-- Everything here is new; nothing existing is changed or removed.

-- Game progress --------------------------------------------------------------
create table public.game_states (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null check (pg_column_size(state) < 65536),
  rev int not null default 1,
  updated_at timestamptz not null default now()
);

-- Question bank --------------------------------------------------------------
-- Questions carry their answers, so there are no policies: only the server can read them.
create table public.question_bank (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  topic text not null,
  difficulty text not null check (difficulty in ('foundation', 'standard', 'challenging')),
  question jsonb not null,
  fingerprint text not null unique,
  -- True once a second, independent solve agreed with the answer key.
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index question_bank_pick on public.question_bank (subject, topic, difficulty) where verified;

create table public.question_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.question_bank (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- One refill per topic at a time, however many students are waiting.
create table public.bank_refills (
  subject text not null,
  topic text not null,
  difficulty text not null,
  started_at timestamptz not null default now(),
  primary key (subject, topic, difficulty)
);

-- Checked questions this student hasn't had yet, marked as seen in the same step.
create function public.draw_bank_questions(p_user uuid, p_subject text, p_topic text, p_difficulty text, p_limit int)
returns table (id uuid, question jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('draw:' || p_user::text));
  if (
    select count(*) from public.question_bank b
    where b.verified and b.subject = p_subject and b.topic = p_topic and b.difficulty = p_difficulty
      and not exists (select 1 from public.question_seen s where s.user_id = p_user and s.question_id = b.id)
  ) < p_limit then
    return;
  end if;
  return query
  with picked as (
    select b.id, b.question from public.question_bank b
    where b.verified and b.subject = p_subject and b.topic = p_topic and b.difficulty = p_difficulty
      and not exists (select 1 from public.question_seen s where s.user_id = p_user and s.question_id = b.id)
    order by random() limit p_limit
  ), marked as (
    insert into public.question_seen (user_id, question_id) select p_user, picked.id from picked on conflict do nothing
  )
  select picked.id, picked.question from picked;
end;
$$;

create function public.count_unseen_questions(p_user uuid, p_subject text, p_topic text, p_difficulty text) returns int
language sql security definer stable set search_path = '' as $$
  select count(*)::int from public.question_bank b
  where b.verified and b.subject = p_subject and b.topic = p_topic and b.difficulty = p_difficulty
    and not exists (select 1 from public.question_seen s where s.user_id = p_user and s.question_id = b.id);
$$;

-- True for the one caller that should write more questions now. A claim lapses after 3 minutes.
create function public.claim_bank_refill(p_subject text, p_topic text, p_difficulty text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_ok boolean;
begin
  insert into public.bank_refills as r (subject, topic, difficulty) values (p_subject, p_topic, p_difficulty)
  on conflict (subject, topic, difficulty) do update set started_at = now()
  where r.started_at < now() - interval '3 minutes'
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- Second catch: missed questions come back on a widening schedule --------------
create table public.review_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject text not null,
  topic text not null,
  -- Holds the answer, so students never read this table directly.
  question jsonb not null,
  fingerprint text not null,
  box int not null default 0 check (box between 0 and 4),
  due_on date not null,
  misses int not null default 1,
  caught_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);
create index review_items_due on public.review_items (user_id, due_on) where caught_at is null;

-- What a student did each Singapore day, for the progress page and the parent report.
create view public.daily_activity with (security_invoker = true) as
select
  user_id,
  (created_at at time zone 'Asia/Singapore')::date as day,
  count(*)::int as answered,
  count(*) filter (where correct)::int as correct
from public.quiz_answers
group by user_id, 2;
create index quiz_answers_user_created on public.quiz_answers (user_id, created_at desc);

-- Security -------------------------------------------------------------------
alter table public.game_states enable row level security;
alter table public.question_bank enable row level security;
alter table public.question_seen enable row level security;
alter table public.bank_refills enable row level security;
alter table public.review_items enable row level security;

create policy "own game state" on public.game_states for select using ((select auth.uid()) = user_id);

revoke all on function public.draw_bank_questions(uuid, text, text, text, int) from public, anon, authenticated;
revoke all on function public.count_unseen_questions(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.claim_bank_refill(text, text, text) from public, anon, authenticated;
