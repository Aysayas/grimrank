-- Body tracking: one entry per user per day (weight, five measurements, physique note). Photos never reach the server.

create table public.body_entry (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  weight_kg numeric check (weight_kg between 20 and 400),
  waist_cm numeric check (waist_cm between 10 and 300),
  chest_cm numeric check (chest_cm between 10 and 300),
  hips_cm numeric check (hips_cm between 10 and 300),
  arm_cm numeric check (arm_cm between 10 and 300),
  thigh_cm numeric check (thigh_cm between 10 and 300),
  note text check (char_length(note) <= 1000),
  created_at timestamptz default now(),
  primary key (owner, day),
  check (num_nonnulls(weight_kg, waist_cm, chest_cm, hips_cm, arm_cm, thigh_cm) > 0 or btrim(coalesce(note, '')) <> '')
);

alter table public.body_entry enable row level security;
create policy "own body entries" on public.body_entry for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- Auto API grants are off in the cloud project; anon gets nothing.
revoke all on public.body_entry from public, anon, authenticated;
grant select, insert, update, delete on public.body_entry to authenticated;

-- Saving a day again replaces that day's entry: an upsert only merges the columns it sends, so the old row goes first.
-- Security invoker: the delete runs under the caller's RLS, so it can only remove the caller's own row.
create function public.body_entry_replace_day()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.body_entry where owner = new.owner and day = new.day;
  return new;
end
$$;

create trigger body_entry_replace_day before insert on public.body_entry
  for each row execute function public.body_entry_replace_day();
