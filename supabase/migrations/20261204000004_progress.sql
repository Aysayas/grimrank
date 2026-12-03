-- Ranks, XP, levels, the session reward and the day streak, computed from the caller's own rows (RLS) on every call.
-- Nothing is stored, so there is no rank/XP/level row a user could write. Rules and numbers are slice 14's.

-- Ascend's ladder: tier k (F = 0) needs 1 + 5·k(k+1)/2 credited sets; null below 1, capped at DX.
create function public.tier_for(credited numeric)
returns text
language sql immutable security invoker set search_path = ''
as $$
  select (array['F','E','D','C','C+','B','B+','A','A+','S-','S','S+','SS-','SS','SS+','SSS-','SSS','SSS+',
                'SR','SR+','SSR','SSR+','UR','UR+','LR','LR+','MR','MR+','X','XX','XXX','EX','DX'])[max(k) + 1]
  from generate_series(0, 32) k
  where 1 + 5 * k * (k + 1) / 2.0 <= credited
$$;

-- Level 1 at 0 XP; going from L to L + 1 takes 100·L, so level L starts at 50·L(L-1).
create function public.level_for_xp(xp int)
returns table (level int, xp_into int, xp_next int)
language sql immutable security invoker set search_path = ''
as $$
  select l, xp - 50 * l * (l - 1), 100 * l
  from (select floor((1 + sqrt(1 + xp / 12.5)) / 2)::int l) t
$$;

-- One session's XP: 20 per set, +50 when it came from a routine and every routine exercise has a set.
create function public.session_xp(p_session uuid)
returns table (xp int, quest boolean)
language sql stable security invoker set search_path = ''
as $$
  with sets as (
    select se.exercise_id from public.session_set ss
    join public.session_exercise se on se.session_id = ss.session_id and se.position = ss.position
    where ss.session_id = p_session),
  q as (
    select exists (select 1 from public.routine_exercise re where re.routine_id = w.routine_id)
      and not exists (select 1 from public.routine_exercise re where re.routine_id = w.routine_id
                        and re.exercise_id not in (select exercise_id from sets)) quest
    from public.workout_session w where w.id = p_session)
  select (20 * (select count(*) from sets) + case when q.quest then 50 else 0 end)::int, q.quest from q
$$;

-- Total XP of the caller's sessions finished at or before p_until.
create function public.xp_until(p_until timestamptz)
returns int
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(x.xp), 0)::int
  from public.workout_session w, public.session_xp(w.id) x
  where w.ended_at <= p_until
$$;

-- Every muscle in enum order with its tier over the caller's sessions finished at or before p_until.
-- Each set credits its exercise's direct muscles 1 and indirect muscles 0.5.
create function public.tiers_until(p_until timestamptz)
returns table (muscle public.muscle, tier text)
language sql stable security invoker set search_path = ''
as $$
  select m.muscle, public.tier_for(coalesce(c.credited, 0))
  from unnest(enum_range(null::public.muscle)) m(muscle)
  left join (
    select em.muscle, sum(case em.role when 'direct' then 1 else 0.5 end) credited
    from public.workout_session w
    join public.session_set ss on ss.session_id = w.id
    join public.session_exercise se on se.session_id = ss.session_id and se.position = ss.position
    join public.exercise_muscle em on em.exercise_id = se.exercise_id
    where w.ended_at <= p_until
    group by em.muscle) c on c.muscle = m.muscle
  order by m.muscle
$$;

-- The caller's progress. Streak: training days are distinct dates of started_at in tz; a gap of 4+ days
-- starts a new run; the current streak counts from the last run's start when it ended at most 3 days ago.
create function public.progress(tz text default 'UTC')
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with x as (select public.xp_until('infinity') xp),
  t as (select (now() at time zone tz)::date today),
  days as (select distinct (started_at at time zone tz)::date dy from public.workout_session where ended_at is not null),
  g as (
    select dy, count(*) filter (where gap >= 4) over (order by dy) run
    from (select dy, dy - lag(dy) over (order by dy) gap from days) d),
  lr as (select min(dy) s, max(dy) e from g group by run order by run desc limit 1),
  st as (select coalesce((select t.today - lr.s + 1 from lr, t where t.today - lr.e <= 3), 0) n)
  select jsonb_build_object(
    'xp', x.xp, 'level', l.level, 'xp_into', l.xp_into, 'xp_next', l.xp_next, 'streak', st.n,
    'ranks', (select jsonb_agg(jsonb_build_object('muscle', r.muscle, 'tier', r.tier) order by r.muscle)
              from public.tiers_until('infinity') r))
  from x, public.level_for_xp(x.xp) l, st
$$;

-- One finished session's reward: everything finished up to and including it against everything finished
-- before it (by ended_at; timestamptz resolution is 1 microsecond). Null when unfinished or not the caller's.
create function public.session_reward(p_session uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'xp', sx.xp, 'quest', sx.quest, 'level', la.level, 'level_up', la.level > lb.level,
    'rank_ups', coalesce((
      select jsonb_agg(jsonb_build_object('muscle', a.muscle, 'tier', a.tier) order by a.muscle)
      from public.tiers_until(s.ended_at) a
      join public.tiers_until(s.ended_at - interval '1 microsecond') b using (muscle)
      where a.tier is distinct from b.tier), '[]'::jsonb))
  from public.workout_session s,
    public.session_xp(s.id) sx,
    public.level_for_xp(public.xp_until(s.ended_at)) la,
    public.level_for_xp(public.xp_until(s.ended_at - interval '1 microsecond')) lb
  where s.id = p_session and s.ended_at is not null
$$;

revoke execute on function public.tier_for(numeric), public.level_for_xp(int), public.session_xp(uuid),
  public.xp_until(timestamptz), public.tiers_until(timestamptz), public.progress(text), public.session_reward(uuid)
  from public, anon;
grant execute on function public.tier_for(numeric), public.level_for_xp(int), public.session_xp(uuid),
  public.xp_until(timestamptz), public.tiers_until(timestamptz), public.progress(text), public.session_reward(uuid)
  to authenticated;
