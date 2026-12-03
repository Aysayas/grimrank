-- Daily ping target for the keep-alive worker: reads no tables, returns 1.
create function public.keep_alive()
returns int
language sql
immutable
set search_path = ''
as $$ select 1 $$;

-- The cloud project has auto API grants off, so grants are explicit here.
revoke execute on function public.keep_alive() from public, anon, authenticated, service_role;
grant execute on function public.keep_alive() to anon, authenticated;
