-- Runs check-sources every 6 hours through pg_cron + pg_net.
-- Needs two Vault secrets (see docs/SETUP.md): project_url and cron_secret.
-- Skipped quietly where the extensions are unavailable (e.g. a plain local Postgres).
do $outer$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net with schema extensions;
    perform cron.unschedule(jobid) from cron.job where jobname = 'check-sources';
    perform cron.schedule(
      'check-sources',
      '17 */6 * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/check-sources',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
          body := '{"trigger":"cron"}'::jsonb,
          timeout_milliseconds := 120000)
      $job$);
    perform cron.unschedule(jobid) from cron.job where jobname = 'prune-monitoring';
    perform cron.schedule(
      'prune-monitoring',
      '41 3 * * *',
      $job$
        delete from public.source_checks where checked_at < now() - interval '180 days';
        delete from public.cron_runs where started_at < now() - interval '180 days';
        delete from public.page_views where day < current_date - 400;
      $job$);
  else
    raise notice 'pg_cron/pg_net not available: schedule not created';
  end if;
end
$outer$;
