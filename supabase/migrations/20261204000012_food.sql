-- Food log: per-day entries (grams + a snapshot of the food's per-100 g values), custom foods, one nutrition target per user.

create table public.food_entry (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  source text not null check (source in ('off', 'usda', 'ph', 'custom')),
  source_ref text,
  grams numeric not null check (grams > 0 and grams <= 5000),
  kcal_100g numeric not null check (kcal_100g between 0 and 900),
  protein_100g numeric not null check (protein_100g between 0 and 100),
  created_at timestamptz default now()
);
create index food_entry_owner_day on public.food_entry (owner, day);

create table public.custom_food (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kcal_100g numeric not null check (kcal_100g between 0 and 900),
  protein_100g numeric not null check (protein_100g between 0 and 100),
  created_at timestamptz default now()
);

create table public.nutrition_target (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  kcal int not null check (kcal between 500 and 10000),
  protein_g int not null check (protein_g between 0 and 500)
);

alter table public.food_entry enable row level security;
alter table public.custom_food enable row level security;
alter table public.nutrition_target enable row level security;

create policy "own food entries" on public.food_entry for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "own custom foods" on public.custom_food for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "own nutrition target" on public.nutrition_target for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- Auto API grants are off in the cloud project; anon gets nothing.
revoke all on public.food_entry, public.custom_food, public.nutrition_target from public, anon, authenticated;
grant select, insert, update, delete on public.food_entry, public.custom_food, public.nutrition_target to authenticated;
