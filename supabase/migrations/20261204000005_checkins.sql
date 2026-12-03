-- Weekly check-in (Ascend's 1-5 scale plus planned training days) and the orc's motivation numbers.

create table public.weekly_checkin (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  energy smallint not null check (energy between 1 and 5),
  soreness smallint not null check (soreness between 1 and 5),
  plan_days smallint not null check (plan_days between 1 and 7),
  created_at timestamptz default now(),
  primary key (owner, week_start)
);

alter table public.weekly_checkin enable row level security;
create policy "own check-ins" on public.weekly_checkin for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- The cloud project has auto API grants off, so grants are explicit here; anon gets nothing. No update: no edit.
revoke all on public.weekly_checkin from public, anon, authenticated;
grant select, insert on public.weekly_checkin to authenticated;

-- Training days are distinct dates of finished sessions' started_at in tz (as progress's streak); the week is ISO, Monday start.
create function public.motivation(tz text default 'UTC')
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with t as (select (now() at time zone tz)::date today),
  w as (select date_trunc('week', t.today)::date ws, t.today from t),
  days as (select distinct (started_at at time zone tz)::date dy from public.workout_session where ended_at is not null)
  select jsonb_build_object(
    'days_since', (select w.today - max(dy) from days),
    'week_start', to_char(w.ws, 'YYYY-MM-DD'),
    'week_days', (select count(*) from days where dy between w.ws and w.today),
    'checkin', (select jsonb_build_object('energy', c.energy, 'soreness', c.soreness, 'plan_days', c.plan_days)
                from public.weekly_checkin c where c.week_start = w.ws))
  from w
$$;

revoke execute on function public.motivation(text) from public, anon;
grant execute on function public.motivation(text) to authenticated;
