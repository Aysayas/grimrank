-- Leaderboard and activity feed. Other users' rows are read only here, filtered by slice 24's visibility rule
-- (profile_visible(visibility, friendship_with(id))). A caller with no profile sees nothing. The week is the ISO week in UTC.

-- scope 'friends': the caller and accepted friends; 'everyone': every profile the caller may see. Ranked by XP from
-- sessions ended this week (ties share a rank, then by username); level from lifetime XP.
create function public.leaderboard(p_scope text)
returns table (rank int, username text, display_name text, week_xp int, level int, is_me boolean)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if p_scope is null or p_scope not in ('friends', 'everyone') then
    raise exception 'Unknown leaderboard scope: %', p_scope;
  end if;
  return query
  with seen as (
    select p.id, p.username, p.display_name
    from public.profile p, lateral (select public.friendship_with(p.id) rel) f
    where exists (select 1 from public.profile me where me.id = auth.uid())
      and public.profile_visible(p.visibility, f.rel)
      and (p_scope = 'everyone' or f.rel in ('self', 'friends'))),
  xp as (
    select s.id, s.username, s.display_name,
           coalesce(sum(x.xp) filter (where w.ended_at >= date_trunc('week', now() at time zone 'UTC') at time zone 'UTC'), 0)::int wk,
           coalesce(sum(x.xp), 0)::int life
    from seen s
    left join public.workout_session w on w.owner = s.id and w.ended_at is not null
    left join lateral public.session_xp(w.id) x on true
    group by s.id, s.username, s.display_name)
  select (rank() over (order by xp.wk desc))::int, xp.username, xp.display_name, xp.wk, l.level, xp.id = auth.uid()
  from xp, public.level_for_xp(xp.life) l
  order by xp.wk desc, xp.username
  limit 50;
end
$$;

-- The caller's and visible accepted friends' finished sessions, newest first. Volume counts bodyweight sets as 0.
create function public.activity_feed()
returns table (username text, display_name text, ended_at timestamptz, sets int, volume_kg numeric, xp int)
language sql stable security definer set search_path = ''
as $$
  select p.username, p.display_name, w.ended_at,
         (select count(*) from public.session_set ss where ss.session_id = w.id)::int,
         (select coalesce(sum(coalesce(ss.weight_kg, 0) * ss.reps), 0) from public.session_set ss where ss.session_id = w.id),
         x.xp
  from public.profile p
  cross join lateral (select public.friendship_with(p.id) rel) f
  join public.workout_session w on w.owner = p.id and w.ended_at is not null
  cross join lateral public.session_xp(w.id) x
  where exists (select 1 from public.profile me where me.id = auth.uid())
    and f.rel in ('self', 'friends')
    and public.profile_visible(p.visibility, f.rel)
  order by w.ended_at desc
  limit 30
$$;

revoke execute on function public.leaderboard(text), public.activity_feed() from public, anon;
grant execute on function public.leaderboard(text), public.activity_feed() to authenticated;
