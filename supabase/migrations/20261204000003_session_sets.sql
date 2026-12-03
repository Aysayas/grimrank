-- Logged sets and per-exercise rest time. Set ids are made by the client so an offline set sent twice is stored once.
alter table public.session_exercise add column rest_seconds int not null default 90 check (rest_seconds > 0);

create table public.session_set (
  id uuid primary key,
  session_id uuid not null,
  position int not null,
  set_number int not null,
  weight_kg numeric,
  reps int not null check (reps > 0),
  logged_at timestamptz not null default now(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  foreign key (session_id, position) references public.session_exercise (session_id, position) on delete cascade
);

alter table public.session_set enable row level security;

create policy "own session sets" on public.session_set for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and exists (select 1 from public.workout_session s where s.id = session_id and s.owner = (select auth.uid())));

-- Explicit grants (auto API grants are off in the cloud project); anon gets nothing.
revoke all on public.session_set from public, anon, authenticated;
grant select, insert, update, delete on public.session_set to authenticated;
