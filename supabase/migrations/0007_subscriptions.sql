-- Paid plans for a hosted copy. Self-hosted copies leave this table empty.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  customer_id text not null unique,
  -- Stripe's own status, or 'none' before the first checkout is finished.
  status text not null default 'none',
  renews_at timestamptz,
  cancelling boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "own subscription" on public.subscriptions
  for select using ((select auth.uid()) = user_id);

-- The paper limit can now cover several days: p_days = 1 is "today", 7 is "this week".
drop function public.start_paper_attempt(uuid, text, int);
create function public.start_paper_attempt(p_user uuid, p_paper text, p_limit int, p_days int default 1) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Singapore')::date;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('paper:' || p_user::text));
  if (select count(*) from public.paper_attempts where user_id = p_user and day > v_today - p_days) >= p_limit then
    return null;
  end if;
  insert into public.paper_attempts (user_id, paper_id, day) values (p_user, p_paper, v_today) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.start_paper_attempt(uuid, text, int, int) from public, anon, authenticated;
