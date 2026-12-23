-- Kaki: initial schema. Apply with `supabase db push` or the SQL editor.

-- Profiles ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  tutor_language text not null default 'en' check (tutor_language in ('en', 'zh', 'ms', 'ta')),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Tutor chats --------------------------------------------------------------
create table public.chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New chat' check (char_length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chats_user_updated on public.chats (user_id, updated_at desc);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  text text not null default '' check (char_length(text) <= 20000),
  image_path text,
  created_at timestamptz not null default now()
);
create index chat_messages_chat_created on public.chat_messages (chat_id, created_at);

-- Practice -----------------------------------------------------------------
-- Questions shown to the student (no answers).
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject text not null,
  topic text not null,
  difficulty text not null check (difficulty in ('foundation', 'standard', 'challenging')),
  questions jsonb not null,
  total int not null check (total > 0),
  correct int not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index quizzes_user_created on public.quizzes (user_id, created_at desc);

-- Answer keys. No policies: only the server (secret key) can read them.
create table public.quiz_keys (
  quiz_id uuid primary key references public.quizzes (id) on delete cascade,
  questions jsonb not null
);

create table public.quiz_answers (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  question_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  response jsonb not null,
  correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (quiz_id, question_id)
);

-- Per-topic accuracy for the progress page.
create view public.topic_progress with (security_invoker = true) as
select
  q.user_id,
  q.subject,
  q.topic,
  count(a.*)::int as answered,
  count(a.*) filter (where a.correct)::int as correct,
  max(a.created_at) as last_practised
from public.quizzes q
join public.quiz_answers a on a.quiz_id = q.id
group by q.user_id, q.subject, q.topic;

-- Daily AI usage -------------------------------------------------------------
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Singapore')::date,
  count int not null default 0,
  primary key (user_id, day)
);

-- Atomically counts one request; returns false when the daily limit is reached.
create function public.consume_ai_request(p_user uuid, p_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  insert into public.ai_usage as u (user_id, day, count)
  values (p_user, (now() at time zone 'Asia/Singapore')::date, 1)
  on conflict (user_id, day) do update set count = u.count + 1
  where u.count < p_limit
  returning u.count into v_count;
  return v_count is not null;
end;
$$;
revoke all on function public.consume_ai_request(uuid, int) from public, anon, authenticated;

-- Row-level security ---------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.chats enable row level security;
alter table public.chat_messages enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_keys enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.ai_usage enable row level security;

create policy "own profile" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "update own profile" on public.profiles
  for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "own chats" on public.chats
  for select using ((select auth.uid()) = user_id);
create policy "delete own chats" on public.chats
  for delete using ((select auth.uid()) = user_id);

create policy "own messages" on public.chat_messages
  for select using ((select auth.uid()) = user_id);

create policy "own quizzes" on public.quizzes
  for select using ((select auth.uid()) = user_id);

create policy "own answers" on public.quiz_answers
  for select using ((select auth.uid()) = user_id);

create policy "own usage" on public.ai_usage
  for select using ((select auth.uid()) = user_id);

-- Writes to chats, messages, quizzes and answers go through the server routes,
-- which verify the user and then write with the secret key.

-- Homework photos ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('homework', 'homework', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Students can view their own photos; files live under <user_id>/...
create policy "read own homework" on storage.objects
  for select using (
    bucket_id = 'homework' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
