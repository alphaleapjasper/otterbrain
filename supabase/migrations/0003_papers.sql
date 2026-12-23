-- Exam papers: attempts and per-question marks. Paper content (pages, answer keys)
-- lives in storage / content files, never in tables the browser can read.

create table public.paper_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  paper_id text not null check (paper_id ~ '^[a-z0-9-]{3,80}$'),
  day date not null default (now() at time zone 'Asia/Singapore')::date,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  awarded numeric(5, 1),
  total int,
  percent int check (percent between 0 and 100),
  seconds int check (seconds >= 0)
);
create index paper_attempts_user_day on public.paper_attempts (user_id, day);

create table public.paper_marks (
  attempt_id uuid not null references public.paper_attempts (id) on delete cascade,
  q text not null check (length(q) between 1 and 8),
  verdict text not null check (verdict in ('correct', 'partial', 'wrong', 'blank')),
  marks_awarded numeric(4, 1) not null check (marks_awarded >= 0),
  marks int not null check (marks > 0),
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (attempt_id, q)
);

-- Starts an attempt unless the student has already started p_limit papers today (SGT).
-- Serialised per user with an advisory lock so two tabs can't both slip past the limit.
create function public.start_paper_attempt(p_user uuid, p_paper text, p_limit int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Singapore')::date;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('paper:' || p_user::text));
  if (select count(*) from public.paper_attempts where user_id = p_user and day = v_today) >= p_limit then
    return null;
  end if;
  insert into public.paper_attempts (user_id, paper_id, day) values (p_user, p_paper, v_today) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.start_paper_attempt(uuid, text, int) from public, anon, authenticated;

alter table public.paper_attempts enable row level security;
alter table public.paper_marks enable row level security;

-- Students read their own work; all writes go through server routes (service role).
create policy "own paper attempts" on public.paper_attempts
  for select using (auth.uid() = user_id);
create policy "own paper marks" on public.paper_marks
  for select using (exists (select 1 from public.paper_attempts a where a.id = attempt_id and a.user_id = auth.uid()));

-- Private bucket for paper pages; the app serves them through its own route.
insert into storage.buckets (id, name, public) values ('papers', 'papers', false) on conflict (id) do nothing;
