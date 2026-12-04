-- Guilds: up to 10 lifters with profiles share one weekly quest (30 sets per member, ISO week in UTC).
-- All four tables are function-only: RLS on with no policies and no grants; every read and write goes through
-- the security definer functions below. Reports are stored for Phase 8 moderation and readable by nobody here.

create table public.guild (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 30 and name = btrim(name)),
  owner uuid not null references public.profile on delete cascade,
  created_at timestamptz default now()
);
create unique index guild_name on public.guild (lower(name));

-- A lifter is in at most one guild: the member is the primary key.
create table public.guild_member (
  guild_id uuid not null references public.guild on delete cascade,
  member uuid primary key references public.profile on delete cascade,
  joined_at timestamptz default now()
);
create index guild_member_guild on public.guild_member (guild_id);

create table public.guild_kick (
  guild_id uuid not null references public.guild on delete cascade,
  member uuid not null references public.profile on delete cascade,
  primary key (guild_id, member)
);

create table public.guild_report (
  guild_id uuid not null references public.guild on delete cascade,
  reporter uuid not null references public.profile on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz default now(),
  primary key (guild_id, reporter)
);

alter table public.guild enable row level security;
alter table public.guild_member enable row level security;
alter table public.guild_kick enable row level security;
alter table public.guild_report enable row level security;
revoke all on public.guild, public.guild_member, public.guild_kick, public.guild_report from public, anon, authenticated;

-- Raises unless the caller has a profile.
create function public.guild_need_profile()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profile where id = auth.uid()) then
    raise exception 'Make a profile to join a guild.';
  end if;
end
$$;

create function public.create_guild(p_name text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  n text := btrim(coalesce(p_name, ''));
  g uuid;
begin
  perform public.guild_need_profile();
  if char_length(n) not between 3 and 30 then
    raise exception 'A guild name is 3 to 30 characters.';
  end if;
  if exists (select 1 from public.guild_member where member = auth.uid()) then
    raise exception 'You are already in a guild.';
  end if;
  if exists (select 1 from public.guild where lower(name) = lower(n)) then
    raise exception 'That guild name is taken.';
  end if;
  insert into public.guild (name, owner) values (n, auth.uid()) returning id into g;
  insert into public.guild_member (guild_id, member) values (g, auth.uid());
end
$$;

create function public.join_guild(p_name text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  g uuid;
begin
  perform public.guild_need_profile();
  if exists (select 1 from public.guild_member where member = auth.uid()) then
    raise exception 'You are already in a guild.';
  end if;
  -- Row lock so two joins cannot both take the tenth place.
  select id into g from public.guild where lower(name) = lower(btrim(coalesce(p_name, ''))) for update;
  if g is null then
    raise exception 'No guild with that name.';
  end if;
  if exists (select 1 from public.guild_kick where guild_id = g and member = auth.uid()) then
    raise exception 'You were removed from that guild.';
  end if;
  if (select count(*) from public.guild_member where guild_id = g) >= 10 then
    raise exception 'That guild is full.';
  end if;
  insert into public.guild_member (guild_id, member) values (g, auth.uid());
end
$$;

create function public.leave_guild()
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  g public.guild;
begin
  select gu.* into g from public.guild gu join public.guild_member m on m.guild_id = gu.id where m.member = auth.uid() for update of gu;
  if not found then
    raise exception 'You are not in a guild.';
  end if;
  if g.owner = auth.uid() then
    if exists (select 1 from public.guild_member where guild_id = g.id and member <> auth.uid()) then
      raise exception 'The owner can leave only when alone.';
    end if;
    delete from public.guild where id = g.id;
  else
    delete from public.guild_member where member = auth.uid();
  end if;
end
$$;

create function public.kick_member(p_username text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  g uuid;
  target uuid;
begin
  select id into g from public.guild where owner = auth.uid();
  if g is null then
    raise exception 'Only the guild owner can kick.';
  end if;
  select m.member into target from public.guild_member m join public.profile p on p.id = m.member
  where m.guild_id = g and p.username = p_username and m.member <> auth.uid();
  if target is null then
    raise exception 'No other member with that username.';
  end if;
  delete from public.guild_member where member = target;
  insert into public.guild_kick (guild_id, member) values (g, target) on conflict do nothing;
end
$$;

create function public.report_guild(p_name text, p_reason text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  g uuid;
  r text := btrim(coalesce(p_reason, ''));
begin
  if not exists (select 1 from public.profile where id = auth.uid()) then
    raise exception 'Make a profile to report a guild.';
  end if;
  if char_length(r) not between 1 and 500 then
    raise exception 'A reason is 1 to 500 characters.';
  end if;
  select id into g from public.guild where lower(name) = lower(btrim(coalesce(p_name, '')));
  if g is null then
    raise exception 'No guild with that name.';
  end if;
  if exists (select 1 from public.guild_report where guild_id = g and reporter = auth.uid()) then
    raise exception 'You already reported that guild.';
  end if;
  insert into public.guild_report (guild_id, reporter, reason) values (g, auth.uid(), r);
end
$$;

-- The caller's guild with this ISO week's (UTC) quest, or null. Week sets count every set in the member's
-- sessions ended this week, including ones from before they joined.
create function public.my_guild()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with g as (
    select gu.* from public.guild gu join public.guild_member m on m.guild_id = gu.id where m.member = auth.uid()),
  ms as (
    select p.username, p.id = g.owner is_owner,
           case when public.profile_visible(p.visibility, public.friendship_with(p.id)) then p.display_name end display_name,
           (select count(*) from public.workout_session w join public.session_set ss on ss.session_id = w.id
            where w.owner = p.id and w.ended_at >= date_trunc('week', now() at time zone 'UTC') at time zone 'UTC')::int week_sets
    from g join public.guild_member m on m.guild_id = g.id join public.profile p on p.id = m.member)
  select jsonb_build_object(
    'name', g.name,
    'owner_username', (select username from public.profile where id = g.owner),
    'is_owner', g.owner = auth.uid(),
    'target_sets', 30 * (select count(*) from ms),
    'week_sets', (select coalesce(sum(week_sets), 0) from ms),
    'members', (select jsonb_agg(jsonb_build_object('username', username, 'display_name', display_name, 'week_sets', week_sets, 'is_owner', is_owner)
                                 order by week_sets desc, username collate "C") from ms))
  from g
$$;

revoke execute on function public.guild_need_profile() from public, anon, authenticated;
revoke execute on function public.create_guild(text), public.join_guild(text), public.leave_guild(), public.kick_member(text),
  public.report_guild(text, text), public.my_guild() from public, anon;
grant execute on function public.create_guild(text), public.join_guild(text), public.leave_guild(), public.kick_member(text),
  public.report_guild(text, text), public.my_guild() to authenticated;
