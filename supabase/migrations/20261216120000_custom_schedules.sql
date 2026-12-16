-- Per-account schedule customisation:
--   retakes        extra weekly classes (amber "Retake" badge)
--   moves          one-date day/time changes for a class in the current week
--   hidden_courses regular section classes the student is not attending
-- Every row is private to its account through RLS.
create table if not exists public.custom_schedules (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  retakes jsonb not null default '[]'::jsonb check (jsonb_typeof(retakes) = 'array'),
  moves jsonb not null default '[]'::jsonb check (jsonb_typeof(moves) = 'array'),
  hidden_courses text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint custom_schedules_payload_size check (
    char_length(retakes::text) <= 20000
    and char_length(moves::text) <= 20000
    and cardinality(hidden_courses) <= 30
  )
);

alter table public.custom_schedules enable row level security;
revoke all on table public.custom_schedules from anon;
grant select, insert, update, delete on table public.custom_schedules to authenticated;

drop policy if exists "custom schedules: own row" on public.custom_schedules;
create policy "custom schedules: own row" on public.custom_schedules
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
