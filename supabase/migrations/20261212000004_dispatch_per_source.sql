-- Check each official source in its own Edge Function call, so one slow or large source can no longer
-- use up the time of a single run and leave the others unchecked.
-- private.dispatch_source_checks() posts one request per enabled source through pg_net (asynchronous).
-- It is used by pg_cron, and by the Edge Function when an admin presses "check all now".

create or replace function private.dispatch_source_checks()
returns integer
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  base text;
  secret text;
  s record;
  n integer := 0;
begin
  select decrypted_secret into base from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret';
  if base is null or secret is null then
    raise exception 'Vault secrets project_url and cron_secret are required (see docs/SETUP.md)';
  end if;
  for s in select slug from public.sources where is_enabled order by slug loop
    perform net.http_post(
      url := base || '/functions/v1/check-sources',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
      body := jsonb_build_object('trigger', 'cron', 'source', s.slug),
      timeout_milliseconds := 120000);
    n := n + 1;
  end loop;
  return n;
end
$$;

-- Wrapper the Edge Function (service_role) can reach over the API; the private schema is not exposed.
create or replace function public.edge_dispatch_source_checks()
returns integer
language sql volatile security invoker
set search_path = ''
as $$
  select private.dispatch_source_checks()
$$;

revoke all on function private.dispatch_source_checks() from public, anon, authenticated;
revoke all on function public.edge_dispatch_source_checks() from public, anon, authenticated;
grant execute on function private.dispatch_source_checks() to service_role;
grant execute on function public.edge_dispatch_source_checks() to service_role;

do $outer$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'check-sources';
    perform cron.schedule('check-sources', '17 */6 * * *', 'select private.dispatch_source_checks()');
  else
    raise notice 'pg_cron not installed: schedule not changed';
  end if;
end
$outer$;
