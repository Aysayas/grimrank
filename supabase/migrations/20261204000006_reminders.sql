-- Workout reminders: one Web Push subscription per browser, reminded once a local day at a whole hour.

create table public.push_subscription (
  endpoint text primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  -- timezone() raises on an unknown zone name, so a bad tz is refused on insert/update.
  tz text not null check (pg_catalog.timezone(tz, '2000-01-01T00:00:00Z'::timestamptz) is not null),
  remind_hour smallint not null default 18 check (remind_hour between 0 and 23),
  last_sent_on date,
  created_at timestamptz default now()
);

alter table public.push_subscription enable row level security;
create policy "own push subscriptions" on public.push_subscription for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- Auto API grants are off in the cloud project; the worker deletes gone endpoints with the secret key.
revoke all on public.push_subscription from public, anon, authenticated;
grant select, insert, update, delete on public.push_subscription to authenticated;
grant delete on public.push_subscription to service_role;

-- Marks and returns subscriptions due at `at`: their local hour, not sent that local day, no finished session started that local day.
create function public.due_reminders(at timestamptz default now())
returns setof text
language sql volatile security definer set search_path = ''
as $$
  update public.push_subscription s
     set last_sent_on = (due_reminders.at at time zone s.tz)::date
   where extract(hour from due_reminders.at at time zone s.tz) = s.remind_hour
     and (s.last_sent_on is null or s.last_sent_on < (due_reminders.at at time zone s.tz)::date)
     and not exists (
       select 1 from public.workout_session w
        where w.owner = s.owner and w.ended_at is not null
          and (w.started_at at time zone s.tz)::date = (due_reminders.at at time zone s.tz)::date)
  returning s.endpoint
$$;

revoke execute on function public.due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.due_reminders(timestamptz) to service_role;
