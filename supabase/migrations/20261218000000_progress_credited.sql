-- Status bars show progress inside a tier, so progress() also returns each muscle's credited sets.
-- Same credit rule as before (direct 1, indirect 0.5); tiers_until now reads it from credited_until.
create function public.credited_until(p_until timestamptz)
returns table (muscle public.muscle, credited numeric)
language sql stable security invoker set search_path = ''
as $$
  select m.muscle, coalesce(c.credited, 0)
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

create or replace function public.tiers_until(p_until timestamptz)
returns table (muscle public.muscle, tier text)
language sql stable security invoker set search_path = ''
as $$
  select c.muscle, public.tier_for(c.credited) from public.credited_until(p_until) c order by c.muscle
$$;

create or replace function public.progress(tz text default 'UTC')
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
    'ranks', (select jsonb_agg(jsonb_build_object('muscle', c.muscle, 'tier', public.tier_for(c.credited), 'credited', c.credited) order by c.muscle)
              from public.credited_until('infinity') c))
  from x, public.level_for_xp(x.xp) l, st
$$;

revoke execute on function public.credited_until(timestamptz) from public, anon;
grant execute on function public.credited_until(timestamptz) to authenticated;
