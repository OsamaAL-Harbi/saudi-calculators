-- Security tests: run against a fresh database after the shim and all migrations.
-- Each block raises an exception on failure; psql -v ON_ERROR_STOP=1 makes any failure fatal.
\set QUIET on
\pset tuples_only on

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'user@example.test');
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-00000000000a', 'verified');
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000a', 'admin');

create or replace function pg_temp.as_role(_role text, _sub text default null, _aal text default 'aal1')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when _sub is null then json_build_object('role', _role)::text
         else json_build_object('role', _role, 'sub', _sub, 'aal', _aal)::text end, true);
  perform set_config('request.headers', '{"x-forwarded-for":"203.0.113.7"}', true);
  execute format('set local role %I', _role);
end $$;

create or replace function pg_temp.expect_denied(_sql text, _label text)
returns void language plpgsql as $$
begin
  begin
    execute _sql;
  exception when others then
    -- Only real refusals count: no privilege, check/constraint violation, or our own raised errors.
    if sqlstate not in ('42501', '23514', '23503', 'P0001', 'P0002', '22023') then
      raise exception 'FAIL % failed for the wrong reason: % %', _label, sqlstate, sqlerrm;
    end if;
    raise notice 'ok   denied: % [%]', _label, sqlstate;
    return;
  end;
  raise exception 'FAIL not denied: %', _label;
end $$;

create or replace function pg_temp.expect_rows(_sql text, _expected bigint, _label text)
returns void language plpgsql as $$
declare n bigint;
begin
  execute format('with t as (%s) select count(*) from t', _sql) into n;
  if n <> _expected then
    raise exception 'FAIL %: expected % rows, got %', _label, _expected, n;
  end if;
  raise notice 'ok   % (% rows)', _label, n;
end $$;

-- ── Anonymous visitor ──
begin;
select pg_temp.as_role('anon');
select pg_temp.expect_rows('select key, value, source_url from public.rules', 14, 'anon reads published rules');
select pg_temp.expect_denied('select * from public.rules', 'anon select * (includes internal columns)');
select pg_temp.expect_rows('select id, slug, name_ar, homepage_url from public.sources', 4, 'anon reads enabled sources');
select pg_temp.expect_denied('select last_error from public.sources', 'anon reads internal source columns');
select pg_temp.expect_denied('select verification_note from public.rules', 'anon reads internal rule notes');
select pg_temp.expect_denied($$insert into public.rules (key, calculator, value, unit, label_ar, label_en, source_id, source_name, source_url, section_ar, section_en, published_at, content_hash)
  select 'x.y', 'vat', '1', 'u', 'لا لا', 'no no', id, 'x', check_url, 'قسم', 'sec', current_date, 'h' from public.sources limit 1$$, 'anon inserts a rule');
select pg_temp.expect_denied($$update public.rules set value = '0.5' where key = 'vat.rate'$$, 'anon updates a rule');
select pg_temp.expect_denied($$delete from public.rules$$, 'anon deletes rules');
select pg_temp.expect_denied('select * from public.audit_logs', 'anon reads audit log');
select pg_temp.expect_denied('select * from public.source_checks', 'anon reads source checks');
select pg_temp.expect_denied('select * from public.alerts', 'anon reads alerts');
select pg_temp.expect_denied('select * from public.cron_runs', 'anon reads cron runs');
select pg_temp.expect_denied('select * from private.rate_limits', 'anon reads rate limits');
select pg_temp.expect_denied('select * from public.user_roles', 'anon reads roles');
select pg_temp.expect_denied('select * from public.page_views', 'anon reads page views');
select pg_temp.expect_denied('select * from public.admin_list_users()', 'anon lists users');
select pg_temp.expect_denied('select public.admin_overview()', 'anon reads admin overview');
select pg_temp.expect_denied($$select private.hit_rate_limit('x', 1, 60)$$, 'anon calls hit_rate_limit directly');
select pg_temp.expect_denied('select public.edge_dispatch_source_checks()', 'anon triggers source checks');
select pg_temp.expect_denied('select private.dispatch_source_checks()', 'anon calls the dispatcher directly');
select pg_temp.expect_denied($$update public.site_settings set value = '{"enabled": true}' where key = 'maintenance'$$, 'anon enables maintenance');
select pg_temp.expect_rows($$select * from public.search_rules('نصاب')$$, 2, 'anon Arabic search finds the two nisab rules');
select pg_temp.expect_rows($$select * from public.search_rules('VAT')$$, 1, 'anon English search finds VAT');
select pg_temp.expect_rows($$select * from public.search_rules('', 'salary')$$, 5, 'filter by calculator');
select pg_temp.expect_rows($$select * from public.search_rules('', null, 'zatca.gov.sa')$$, 5, 'filter by entity domain');
select pg_temp.expect_rows($$select * from public.search_rules('', null, null, '2024-01-01', '2024-12-31')$$, 5, 'filter by date range');
select pg_temp.expect_rows($$select * from public.search_rules('', null, null, null, null, 3, 0)$$, 3, 'page size');
select pg_temp.expect_denied($$select * from public.search_rules(repeat('x', 200))$$, 'over-long query');
select public.track_view('/zakat');
select public.track_view('/<script>');
rollback;

-- ── Rate limit: 61st search in a minute fails ──
begin;
select pg_temp.as_role('anon');
do $$ begin
  for i in 1..60 loop perform * from public.search_rules('زكاة'); end loop;
  begin
    perform * from public.search_rules('زكاة');
  exception when sqlstate 'P0429' then
    raise notice 'ok   61st search is rate limited';
    return;
  end;
  raise exception 'FAIL search not rate limited';
end $$;
rollback;

-- ── Signed-in non-admin ──
begin;
select pg_temp.as_role('authenticated', '00000000-0000-0000-0000-00000000000b', 'aal2');
select pg_temp.expect_rows('select * from public.user_roles', 0, 'user sees only own roles (none)');
select pg_temp.expect_denied($$insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000b', 'admin')$$, 'user grants self admin');
select pg_temp.expect_rows('select * from public.audit_logs', 0, 'user sees no audit rows');
select pg_temp.expect_rows('select * from public.alerts', 0, 'user sees no alerts');
select pg_temp.expect_rows($$update public.rules set value = '0.5' where key = 'vat.rate' returning 1$$, 0, 'user cannot edit rules');
select pg_temp.expect_rows($$delete from public.rules returning 1$$, 0, 'user cannot delete rules');
select pg_temp.expect_denied('select * from public.admin_list_users()', 'user lists users');
select pg_temp.expect_denied('select public.edge_dispatch_source_checks()', 'signed-in user triggers source checks');
select pg_temp.expect_denied('select public.admin_overview()', 'user reads admin overview');
rollback;

-- ── Admin without MFA (aal1) is treated as a normal user ──
begin;
select pg_temp.as_role('authenticated', '00000000-0000-0000-0000-00000000000a', 'aal1');
select pg_temp.expect_rows($$update public.rules set value = '0.5' where key = 'vat.rate' returning 1$$, 0, 'admin without MFA cannot edit');
select pg_temp.expect_denied('select public.admin_overview()', 'admin without MFA reads overview');
rollback;

-- ── Admin with MFA ──
begin;
select pg_temp.as_role('authenticated', '00000000-0000-0000-0000-00000000000a', 'aal2');
select pg_temp.expect_rows('select public.admin_overview()', 1, 'admin reads overview');
select pg_temp.expect_rows('select * from public.admin_list_users()', 2, 'admin lists users');
select pg_temp.expect_rows($$update public.rules set value = '0.15', content_hash = 'forged' where key = 'vat.rate' returning 1$$, 1, 'admin edits a rule');
do $$ begin
  if (select content_hash from public.rules where key = 'vat.rate') = 'forged' then
    raise exception 'FAIL client-supplied content_hash was kept';
  end if;
  raise notice 'ok   content_hash is computed by the server';
end $$;
select pg_temp.expect_rows($$select * from public.audit_logs where table_name = 'rules' and actor = '00000000-0000-0000-0000-00000000000a'$$, 1, 'admin edit is in the audit log');
select pg_temp.expect_denied($$update public.rules set source_url = 'https://example.com/fake' where key = 'vat.rate'$$, 'rule with non-government URL');
select pg_temp.expect_denied($$update public.rules set source_url = 'http://zatca.gov.sa/x' where key = 'vat.rate'$$, 'rule with plain http URL');
select pg_temp.expect_denied($$update public.rules set source_url = 'https://zatca.gov.sa.evil.com/x' where key = 'vat.rate'$$, 'look-alike host');
select pg_temp.expect_denied($$update public.rules set source_url = 'https://evilzatca.gov.sa/x' where key = 'vat.rate'$$, 'unlisted gov.sa host');
select pg_temp.expect_denied($$update public.rules set source_url = 'https://www.gosi.gov.sa/x' where key = 'vat.rate'$$, 'whitelisted URL from another entity than the rule source');
select pg_temp.expect_denied($$insert into public.allowed_domains (domain, entity_ar, entity_en) values ('example.com', 'مثال', 'Example')$$, 'non-gov.sa domain in whitelist');
select pg_temp.expect_denied($$update public.sources set check_url = 'https://example.com' where slug = 'zatca-vat'$$, 'source check_url off its domain');
select pg_temp.expect_rows($$update public.rules set source_url = 'https://zatca.gov.sa/ar/MediaCenter/News/Pages/News-342.aspx' where key = 'vat.rate' returning 1$$, 1, 'subpage on the same official domain is accepted');
select pg_temp.expect_rows($$update public.rules set is_published = false where key = 'vat.rate' returning 1$$, 1, 'admin hides a rule');
select pg_temp.expect_denied($$update public.site_settings set value = '{"enabled": "yes"}' where key = 'maintenance'$$, 'malformed setting');
select pg_temp.expect_denied($$update public.site_settings set value = '{"enabled": true, "client": "<script>", "slot": ""}' where key = 'ads'$$, 'malformed ads client');
select pg_temp.expect_denied($$delete from public.user_roles where user_id = '00000000-0000-0000-0000-00000000000a'$$, 'removing the last admin');
-- hidden rule is invisible to the public
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select pg_temp.expect_rows($$select key from public.rules where key = 'vat.rate'$$, 0, 'hidden rule is invisible to anon');
rollback;

-- ── Disabled source hides its rules ──
begin;
update public.sources set is_enabled = false where slug = 'zatca-vat';
select pg_temp.as_role('anon');
select pg_temp.expect_rows($$select key from public.rules where calculator = 'vat'$$, 0, 'rules of a disabled source are hidden');
rollback;

-- ── page view counter ──
begin;
select pg_temp.as_role('anon');
select public.track_view('/vat');
select public.track_view('/vat');
reset role;
select pg_temp.expect_rows($$select * from public.page_views where path = '/vat' and views = 2$$, 1, 'track_view counts');
rollback;

\echo 'ALL RLS TESTS PASSED'
