-- The caller's dashboard, computed from their own finished sessions (RLS) on every call; nothing is stored.
-- muscles: 18 in enum order with tier (= tier_for, as progress().ranks), lifetime and this-ISO-week credited sets
-- (direct 1, indirect 0.5). weekly: the last 8 ISO weeks in tz, oldest first, volume weight_kg × reps (bodyweight 0)
-- and set count. lifts: per exercise with a weighted set, its heaviest weight_kg per training day (started_at in tz).
create function public.dashboard(tz text default 'UTC')
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with t as (
    select today - (extract(isodow from today)::int - 1) monday
    from (select (now() at time zone tz)::date today) d),
  sets as (
    select ss.weight_kg, ss.reps, se.exercise_id, (w.started_at at time zone tz)::date dy
    from public.workout_session w
    join public.session_set ss on ss.session_id = w.id
    join public.session_exercise se on se.session_id = ss.session_id and se.position = ss.position
    where w.ended_at is not null),
  credit as (
    select em.muscle,
      sum(case em.role when 'direct' then 1 else 0.5 end) n,
      coalesce(sum(case em.role when 'direct' then 1 else 0.5 end) filter (where s.dy >= t.monday), 0) week_n
    from sets s cross join t
    join public.exercise_muscle em on em.exercise_id = s.exercise_id
    group by em.muscle),
  weeks as (select t.monday - 7 * k week_start from t, generate_series(7, 0, -1) k),
  lift as (
    select s.exercise_id, count(*) n, e.name
    from sets s join public.exercise e on e.id = s.exercise_id
    where s.weight_kg is not null
    group by s.exercise_id, e.name)
  select jsonb_build_object(
    'muscles', (
      select jsonb_agg(jsonb_build_object('muscle', m.muscle, 'tier', public.tier_for(coalesce(c.n, 0)),
                                          'sets', coalesce(c.n, 0), 'week_sets', coalesce(c.week_n, 0)) order by m.muscle)
      from unnest(enum_range(null::public.muscle)) m(muscle) left join credit c on c.muscle = m.muscle),
    'weekly', (
      select jsonb_agg(jsonb_build_object('week_start', to_char(wk.week_start, 'YYYY-MM-DD'),
                                          'volume', coalesce(v.volume, 0), 'sets', coalesce(v.n, 0)) order by wk.week_start)
      from weeks wk
      left join (
        select s.dy - (extract(isodow from s.dy)::int - 1) week_start, sum(coalesce(s.weight_kg, 0) * s.reps) volume, count(*) n
        from sets s group by 1) v on v.week_start = wk.week_start),
    'lifts', coalesce((
      select jsonb_agg(jsonb_build_object('exercise_id', l.exercise_id, 'name', l.name, 'points', (
               select jsonb_agg(jsonb_build_object('day', to_char(p.dy, 'YYYY-MM-DD'), 'best_kg', p.best) order by p.dy)
               from (select s.dy, max(s.weight_kg) best from sets s
                     where s.exercise_id = l.exercise_id and s.weight_kg is not null group by s.dy) p))
             order by l.n desc, l.name)
      from lift l), '[]'::jsonb))
$$;

revoke execute on function public.dashboard(text) from public, anon;
grant execute on function public.dashboard(text) to authenticated;
