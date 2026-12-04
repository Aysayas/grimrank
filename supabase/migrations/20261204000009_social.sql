-- Social: one profile per user, friend requests between profiles. Both tables are owner-/party-only;
-- cross-user reads go through the security definer functions below, which apply the profile's visibility.

create table public.profile (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  username text not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  visibility text not null default 'friends' check (visibility in ('public', 'friends', 'private')),
  created_at timestamptz default now()
);
create unique index profile_username on public.profile (username);

alter table public.profile enable row level security;
create policy "own profile" on public.profile for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Auto API grants are off in the cloud project; anon gets nothing. No delete: the profile goes with the account.
revoke all on public.profile from public, anon, authenticated;
grant select, insert, update on public.profile to authenticated;

create table public.friendship (
  requester uuid not null default auth.uid() references public.profile on delete cascade,
  addressee uuid not null references public.profile on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- At most one row per pair, whichever side asked.
create unique index friendship_pair on public.friendship (least(requester, addressee), greatest(requester, addressee));
create index friendship_addressee on public.friendship (addressee);

alter table public.friendship enable row level security;
create policy "parties read" on public.friendship for select to authenticated
  using (auth.uid() in (requester, addressee));
create policy "parties delete" on public.friendship for delete to authenticated
  using (auth.uid() in (requester, addressee));
create policy "request as self" on public.friendship for insert to authenticated
  with check (requester = auth.uid() and status = 'pending');
create policy "addressee accepts" on public.friendship for update to authenticated
  using (addressee = auth.uid()) with check (addressee = auth.uid());

revoke all on public.friendship from public, anon, authenticated;
grant select, insert, delete on public.friendship to authenticated;
grant update (status) on public.friendship to authenticated;

-- Whether `viewer` may see `p`'s display name and friend count, given their friendship ('self', 'friends', ...).
create function public.profile_visible(p_visibility text, p_friendship text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_friendship = 'self' or p_visibility = 'public' or (p_visibility = 'friends' and p_friendship = 'friends')
$$;

-- The caller's relation to profile `p_id`: self, friends, outgoing, incoming or none.
create function public.friendship_with(p_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case when p_id = auth.uid() then 'self' else coalesce((
    select case when f.status = 'accepted' then 'friends' when f.requester = auth.uid() then 'outgoing' else 'incoming' end
    from public.friendship f
    where (f.requester = auth.uid() and f.addressee = p_id) or (f.requester = p_id and f.addressee = auth.uid())
  ), 'none') end
$$;

create function public.send_friend_request(p_username text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target uuid;
begin
  if not exists (select 1 from public.profile where id = auth.uid()) then
    raise exception 'Make a profile before sending requests.';
  end if;
  select id into target from public.profile where username = p_username;
  if target is null then
    raise exception 'No lifter with that username.';
  end if;
  if target = auth.uid() then
    raise exception 'You cannot send a request to yourself.';
  end if;
  if exists (select 1 from public.friendship
             where (requester = auth.uid() and addressee = target) or (requester = target and addressee = auth.uid())) then
    raise exception 'You already have a request or friendship with that lifter.';
  end if;
  insert into public.friendship (requester, addressee) values (auth.uid(), target);
end
$$;

create function public.profile_view(p_username text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  p public.profile;
  rel text;
  can boolean;
begin
  select * into p from public.profile where username = p_username;
  if not found then
    return null;
  end if;
  rel := public.friendship_with(p.id);
  can := public.profile_visible(p.visibility, rel);
  return jsonb_build_object(
    'username', p.username,
    'visibility', p.visibility,
    'display_name', case when can then p.display_name end,
    'friend_count', case when can then (select count(*) from public.friendship f where f.status = 'accepted' and p.id in (f.requester, f.addressee)) end,
    'friendship', rel
  );
end
$$;

-- Every friendship row of the caller. Ordered by the other side's id so the client can pair rows with its own select of friendship.
create function public.my_friends()
returns table (username text, display_name text, status text, direction text)
language sql stable security definer set search_path = ''
as $$
  select p.username,
         case when public.profile_visible(p.visibility, case when f.status = 'accepted' then 'friends' else 'none' end) then p.display_name end,
         f.status,
         case when f.requester = auth.uid() then 'outgoing' else 'incoming' end
  from public.friendship f
  join public.profile p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee)
  order by p.id
$$;

revoke execute on function public.profile_visible(text, text), public.friendship_with(uuid) from public, anon, authenticated;
revoke execute on function public.send_friend_request(text), public.profile_view(text), public.my_friends() from public, anon;
grant execute on function public.send_friend_request(text), public.profile_view(text), public.my_friends() to authenticated;
