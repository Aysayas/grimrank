-- Routines and workout sessions, each row owned by its creator (auth.uid()).
create table public.routine (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (length(trim(name)) > 0)
);

create table public.routine_exercise (
  routine_id uuid not null references public.routine on delete cascade,
  exercise_id uuid not null references public.exercise,
  position int not null,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (routine_id, position)
);

create table public.workout_session (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  routine_id uuid references public.routine on delete set null
);

create table public.session_exercise (
  session_id uuid not null references public.workout_session on delete cascade,
  exercise_id uuid not null references public.exercise,
  position int not null,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (session_id, position)
);

alter table public.routine enable row level security;
alter table public.routine_exercise enable row level security;
alter table public.workout_session enable row level security;
alter table public.session_exercise enable row level security;

create policy "own routines" on public.routine for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "own routine exercises" on public.routine_exercise for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and exists (select 1 from public.routine r where r.id = routine_id and r.owner = (select auth.uid())));
create policy "own sessions" on public.workout_session for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and (routine_id is null or exists (select 1 from public.routine r where r.id = routine_id and r.owner = (select auth.uid()))));
create policy "own session exercises" on public.session_exercise for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and exists (select 1 from public.workout_session s where s.id = session_id and s.owner = (select auth.uid())));

-- The cloud project has auto API grants off, so grants are explicit here; anon gets nothing.
revoke all on public.routine, public.routine_exercise, public.workout_session, public.session_exercise from public, anon, authenticated;
grant select, insert, update, delete on public.routine, public.routine_exercise, public.workout_session, public.session_exercise to authenticated;

-- One-tap start: creates the session and its exercise list in one transaction, under the caller's RLS.
create function public.start_workout(from_routine uuid default null, repeat_last boolean default false)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  last_id uuid;
  new_id uuid;
begin
  if repeat_last then
    select id into last_id from public.workout_session where owner = auth.uid() order by started_at desc limit 1;
    if last_id is null then raise exception 'no previous workout'; end if;
  end if;
  insert into public.workout_session (routine_id) values (from_routine) returning id into new_id;
  if from_routine is not null then
    insert into public.session_exercise (session_id, exercise_id, position)
    select new_id, exercise_id, position from public.routine_exercise where routine_id = from_routine;
  elsif last_id is not null then
    insert into public.session_exercise (session_id, exercise_id, position)
    select new_id, exercise_id, position from public.session_exercise where session_id = last_id;
  end if;
  return new_id;
end
$$;

revoke execute on function public.start_workout(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.start_workout(uuid, boolean) to authenticated;
