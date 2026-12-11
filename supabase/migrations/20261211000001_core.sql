-- Saudi calculators — core schema.
-- Golden rule: every rule shown on the site carries an official Saudi government source whose
-- URL is on the allowed_domains whitelist. Enforced here, in the database, not only in the UI.

create extension if not exists pgcrypto with schema extensions;

-- Privileged helpers live in `private`, which the REST API does not expose. Policies may still call them.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- ───────────────────────── Roles ─────────────────────────
create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles (user_id);

create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- An admin request must carry an MFA-verified session (aal2).
create or replace function private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and private.has_role(auth.uid(), 'admin'::public.app_role)
$$;

-- What the app calls to decide whether to show the admin panel. Runs as the caller.
create or replace function public.is_admin()
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select private.is_admin()
$$;

-- ───────────────────────── Whitelist ─────────────────────────
create table public.allowed_domains (
  domain text primary key
    check (domain ~ '^([a-z0-9-]+\.)+gov\.sa$'),
  entity_ar text not null check (length(entity_ar) between 2 and 200),
  entity_en text not null check (length(entity_en) between 2 and 200),
  created_at timestamptz not null default now()
);

-- Host of an https URL, lower-cased; null for anything that is not a plain https URL.
create or replace function public.url_host(_url text)
returns text
language sql immutable
set search_path = ''
as $$
  select lower(substring(_url from '^https://([a-zA-Z0-9.-]+)(?:[/?#]|$)'))
$$;

create or replace function public.host_in_domain(_host text, _domain text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select _host is not null and (_host = _domain or _host like '%.' || _domain)
$$;

create or replace function private.is_whitelisted_url(_url text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.allowed_domains d
    where public.host_in_domain(public.url_host(_url), d.domain)
  )
$$;

-- ───────────────────────── Sources ─────────────────────────
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  domain text not null references public.allowed_domains (domain) on update cascade,
  name_ar text not null check (length(name_ar) between 2 and 300),
  name_en text not null check (length(name_en) between 2 and 300),
  short_ar text not null check (length(short_ar) between 2 and 80),
  short_en text not null check (length(short_en) between 2 and 80),
  homepage_url text not null,
  check_url text not null,
  fetch_method text not null default 'page_hash' check (fetch_method in ('page_hash', 'rss', 'api')),
  is_enabled boolean not null default true,
  link_status text not null default 'unverified' check (link_status in ('unverified', 'ok', 'broken')),
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_content_hash text,
  last_error text,
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  total_checks integer not null default 0,
  failed_checks integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sources_domain_idx on public.sources (domain);

create or replace function public.enforce_source_urls()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.host_in_domain(public.url_host(new.homepage_url), new.domain)
     or not public.host_in_domain(public.url_host(new.check_url), new.domain) then
    raise exception 'source URLs must be https links on the official domain %', new.domain
      using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end
$$;
create trigger sources_enforce_urls before insert or update on public.sources
  for each row execute function public.enforce_source_urls();

-- ───────────────────────── Rules ─────────────────────────
create table public.rules (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+\.[a-z_]+$'),
  calculator text not null check (calculator in ('end-of-service', 'zakat', 'salary', 'vat')),
  value jsonb not null,
  unit text not null check (length(unit) between 1 and 40),
  label_ar text not null check (length(label_ar) between 2 and 300),
  label_en text not null check (length(label_en) between 2 and 300),
  source_id uuid not null references public.sources (id),
  source_name text not null,
  source_url text not null,
  section_ar text not null check (length(section_ar) between 2 and 300),
  section_en text not null check (length(section_en) between 2 and 300),
  published_at date not null,
  fetched_at timestamptz not null default now(),
  verified_at timestamptz,
  content_hash text not null unique,
  is_published boolean not null default true,
  verification_note text check (verification_note is null or length(verification_note) <= 1000),
  search_vector tsvector generated always as (
    to_tsvector('arabic'::regconfig, coalesce(label_ar, '') || ' ' || coalesce(section_ar, ''))
    || to_tsvector('english'::regconfig, coalesce(label_en, '') || ' ' || coalesce(section_en, ''))
  ) stored,
  updated_at timestamptz not null default now()
);
create index rules_source_id_idx on public.rules (source_id);
create index rules_calculator_idx on public.rules (calculator);
create index rules_search_idx on public.rules using gin (search_vector);

-- Whitelist, source name and content hash are set by the server; whatever the client sent is ignored.
create or replace function public.enforce_rule_source()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  src public.sources%rowtype;
begin
  select * into src from public.sources where id = new.source_id;
  if not found then
    raise exception 'unknown source' using errcode = 'foreign_key_violation';
  end if;
  if not private.is_whitelisted_url(new.source_url)
     or not public.host_in_domain(public.url_host(new.source_url), src.domain) then
    raise exception 'source_url must be an https link on % (official whitelist)', src.domain
      using errcode = 'check_violation';
  end if;
  new.source_name := src.name_ar;
  new.content_hash := encode(
    extensions.digest(new.key || '|' || new.value::text || '|' || new.source_url || '|' || new.published_at::text, 'sha256'),
    'hex');
  new.updated_at := now();
  if tg_op = 'UPDATE' and (new.value is distinct from old.value or new.source_url is distinct from old.source_url) then
    new.fetched_at := now();
    new.verified_at := null;
  end if;
  return new;
end
$$;
create trigger rules_enforce_source before insert or update on public.rules
  for each row execute function public.enforce_rule_source();

-- ───────────────────────── Monitoring ─────────────────────────
create table public.source_checks (
  id bigint generated always as identity primary key,
  source_id uuid not null references public.sources (id) on delete cascade,
  checked_at timestamptz not null default now(),
  status text not null check (status in ('ok', 'changed', 'failed')),
  http_status integer,
  content_hash text,
  error text check (error is null or length(error) <= 2000),
  duration_ms integer
);
create index source_checks_source_idx on public.source_checks (source_id, checked_at desc);

create table public.alerts (
  id bigint generated always as identity primary key,
  source_id uuid references public.sources (id) on delete cascade,
  kind text not null check (kind in ('source_failing', 'source_changed', 'rule_link_broken')),
  message text not null check (length(message) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);
create index alerts_open_idx on public.alerts (created_at desc) where resolved_at is null;
create index alerts_source_idx on public.alerts (source_id);
create index alerts_resolved_by_idx on public.alerts (resolved_by);

create table public.cron_runs (
  id bigint generated always as identity primary key,
  job text not null check (length(job) <= 80),
  trigger text not null check (trigger in ('cron', 'manual')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'partial', 'failed')),
  details jsonb not null default '{}'::jsonb
);
create index cron_runs_started_idx on public.cron_runs (started_at desc);

-- ───────────────────────── Site content ─────────────────────────
create table public.calculators (
  slug text primary key check (slug in ('end-of-service', 'zakat', 'salary', 'vat')),
  is_hidden boolean not null default false,
  is_pinned boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key check (key in ('maintenance', 'announcement', 'ads', 'texts')),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index site_settings_updated_by_idx on public.site_settings (updated_by);

create or replace function public.validate_site_setting()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.key = 'maintenance' and not (jsonb_typeof(new.value -> 'enabled') = 'boolean') then
    raise exception 'maintenance needs {"enabled": boolean}' using errcode = 'check_violation';
  elsif new.key = 'announcement' and not (
      jsonb_typeof(new.value -> 'enabled') = 'boolean'
      and jsonb_typeof(new.value -> 'text_ar') = 'string'
      and jsonb_typeof(new.value -> 'text_en') = 'string'
      and length(new.value ->> 'text_ar') <= 500 and length(new.value ->> 'text_en') <= 500) then
    raise exception 'announcement needs enabled, text_ar, text_en (≤500 chars)' using errcode = 'check_violation';
  elsif new.key = 'ads' and not (
      jsonb_typeof(new.value -> 'enabled') = 'boolean'
      and coalesce(new.value ->> 'client', '') ~ '^(ca-pub-[0-9]{10,20})?$'
      and coalesce(new.value ->> 'slot', '') ~ '^[0-9]{0,20}$') then
    raise exception 'ads needs enabled, client (ca-pub-…), slot (digits)' using errcode = 'check_violation';
  elsif new.key = 'texts' and not (jsonb_typeof(new.value) = 'object' and length(new.value::text) <= 5000) then
    raise exception 'texts must be an object under 5000 chars' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end
$$;
create trigger site_settings_validate before insert or update on public.site_settings
  for each row execute function public.validate_site_setting();

-- Daily page counters: no IPs, no user ids.
create table public.page_views (
  path text not null check (path ~ '^/[a-z0-9/-]{0,60}$'),
  day date not null default current_date,
  views integer not null default 0,
  primary key (path, day)
);

-- ───────────────────────── Rate limiting ─────────────────────────
create table private.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);

-- Counts a hit for _bucket in the current window; returns false once _max is exceeded.
create or replace function private.hit_rate_limit(_bucket text, _max integer, _window_seconds integer)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / _window_seconds) * _window_seconds);
  n integer;
begin
  insert into private.rate_limits (bucket, window_start, hits) values (_bucket, w, 1)
  on conflict (bucket, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into n;
  delete from private.rate_limits where window_start < now() - interval '1 day';
  return n <= _max;
end
$$;

-- Caller key for anonymous rate limits: hashed client IP from the API gateway headers.
create or replace function private.client_key()
returns text
language sql stable
set search_path = ''
as $$
  select encode(extensions.digest(coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip',
    split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1),
    'unknown'), 'sha256'), 'hex')
$$;

-- ───────────────────────── Audit log ─────────────────────────
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'RPC')),
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor);

-- Logs every change made by a signed-in user. System jobs (no user) log to source_checks / cron_runs instead.
create or replace function private.audit_trigger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;
  insert into public.audit_logs (actor, action, table_name, record_id, old_data, new_data)
  values (
    auth.uid(), tg_op, tg_table_name,
    coalesce(rec ->> 'id', rec ->> 'key', rec ->> 'slug', rec ->> 'domain'),
    case when tg_op <> 'INSERT' then to_jsonb(old) - 'search_vector' end,
    case when tg_op <> 'DELETE' then to_jsonb(new) - 'search_vector' end);
  return coalesce(new, old);
end
$$;

create trigger audit_rules after insert or update or delete on public.rules for each row execute function private.audit_trigger();
create trigger audit_sources after insert or update or delete on public.sources for each row execute function private.audit_trigger();
create trigger audit_allowed_domains after insert or update or delete on public.allowed_domains for each row execute function private.audit_trigger();
create trigger audit_calculators after insert or update or delete on public.calculators for each row execute function private.audit_trigger();
create trigger audit_site_settings after insert or update or delete on public.site_settings for each row execute function private.audit_trigger();
create trigger audit_user_roles after insert or update or delete on public.user_roles for each row execute function private.audit_trigger();
create trigger audit_alerts after update or delete on public.alerts for each row execute function private.audit_trigger();

-- The last admin cannot be removed (locks everyone out).
create or replace function private.keep_one_admin()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and (select count(*) from public.user_roles where role = 'admin' and id <> old.id) = 0 then
    raise exception 'cannot remove the last admin' using errcode = 'check_violation';
  end if;
  return old;
end
$$;
create trigger user_roles_keep_one_admin before delete on public.user_roles
  for each row execute function private.keep_one_admin();

-- ───────────────────────── Row level security ─────────────────────────
alter table public.user_roles enable row level security;
alter table public.allowed_domains enable row level security;
alter table public.sources enable row level security;
alter table public.rules enable row level security;
alter table public.source_checks enable row level security;
alter table public.alerts enable row level security;
alter table public.cron_runs enable row level security;
alter table public.calculators enable row level security;
alter table public.site_settings enable row level security;
alter table public.page_views enable row level security;
alter table private.rate_limits enable row level security;
revoke all on private.rate_limits from public, anon, authenticated;
create policy "no direct access" on private.rate_limits for all to anon, authenticated using (false) with check (false);
alter table public.audit_logs enable row level security;

-- Start from nothing, then grant exactly what each role needs.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Public content: published rules from enabled sources, the whitelist, visible calculator flags, settings.
grant select on public.allowed_domains, public.calculators, public.site_settings to anon, authenticated;
grant select (id, slug, domain, name_ar, name_en, short_ar, short_en, homepage_url, is_enabled, link_status, last_success_at)
  on public.sources to anon, authenticated;
grant select (id, key, calculator, value, unit, label_ar, label_en, source_id, source_name, source_url,
              section_ar, section_en, published_at, fetched_at, verified_at, content_hash, is_published, search_vector)
  on public.rules to anon, authenticated;

create policy "public reads whitelist" on public.allowed_domains for select to anon, authenticated using (true);
create policy "public reads enabled sources" on public.sources for select to anon, authenticated using (is_enabled or (select private.is_admin()));
create policy "public reads published rules" on public.rules for select to anon, authenticated
  using ((is_published and exists (select 1 from public.sources s where s.id = source_id and s.is_enabled)) or (select private.is_admin()));
create policy "public reads calculators" on public.calculators for select to anon, authenticated using (true);
create policy "public reads settings" on public.site_settings for select to anon, authenticated using (true);

-- Admin writes (MFA session enforced by is_admin()).
grant select, insert, update, delete on public.allowed_domains, public.sources, public.rules, public.calculators to authenticated;
grant select, update on public.site_settings, public.alerts to authenticated;
grant select on public.source_checks, public.cron_runs, public.page_views, public.audit_logs to authenticated;
grant select, insert, delete on public.user_roles to authenticated;
grant select on public.sources to authenticated;
grant select on public.rules to authenticated;

create policy "admin adds domains" on public.allowed_domains for insert to authenticated with check ((select private.is_admin()));
create policy "admin edits domains" on public.allowed_domains for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin removes domains" on public.allowed_domains for delete to authenticated using ((select private.is_admin()));
create policy "admin inserts sources" on public.sources for insert to authenticated with check ((select private.is_admin()));
create policy "admin updates sources" on public.sources for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin deletes sources" on public.sources for delete to authenticated using ((select private.is_admin()));
create policy "admin inserts rules" on public.rules for insert to authenticated with check ((select private.is_admin()));
create policy "admin updates rules" on public.rules for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin deletes rules" on public.rules for delete to authenticated using ((select private.is_admin()));
create policy "admin updates calculators" on public.calculators for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin inserts calculators" on public.calculators for insert to authenticated with check ((select private.is_admin()));
create policy "admin deletes calculators" on public.calculators for delete to authenticated using ((select private.is_admin()));
create policy "admin updates settings" on public.site_settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin reads checks" on public.source_checks for select to authenticated using ((select private.is_admin()));
create policy "admin reads alerts" on public.alerts for select to authenticated using ((select private.is_admin()));
create policy "admin resolves alerts" on public.alerts for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin reads cron runs" on public.cron_runs for select to authenticated using ((select private.is_admin()));
create policy "admin reads page views" on public.page_views for select to authenticated using ((select private.is_admin()));
create policy "admin reads audit log" on public.audit_logs for select to authenticated using ((select private.is_admin()));
create policy "users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "admin grants roles" on public.user_roles for insert to authenticated with check ((select private.is_admin()));
create policy "admin revokes roles" on public.user_roles for delete to authenticated using ((select private.is_admin()));

-- ───────────────────────── Public RPCs ─────────────────────────
create or replace function public.normalize_ar(_t text)
returns text
language sql immutable
set search_path = ''
as $$
  select translate(regexp_replace(coalesce(_t, ''), '[ً-ْـ]', '', 'g'), 'أإآٱةى', 'اااايه')
$$;

-- Search rate limit: 60 a minute per client. The bucket is derived server-side, never from the caller.
create or replace function private.check_search_rate()
returns boolean
language sql volatile security definer
set search_path = ''
as $$
  select private.hit_rate_limit('search:' || private.client_key(), 60, 60)
$$;

-- Full-text search over published rules (Arabic + English), with filters and paging. Rate limited per client.
create or replace function public.search_rules(
  _q text default '',
  _calculator text default null,
  _domain text default null,
  _from date default null,
  _to date default null,
  _limit integer default 10,
  _offset integer default 0
)
returns table (
  id uuid, key text, calculator text, value jsonb, unit text, label_ar text, label_en text,
  source_id uuid, source_name text, source_url text, section_ar text, section_en text,
  published_at date, verified_at timestamptz, domain text, total bigint
)
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  q tsquery;
begin
  if not private.check_search_rate() then
    raise exception 'too many searches, try again in a minute' using errcode = 'P0429';
  end if;
  if length(coalesce(_q, '')) > 100 or _limit not between 1 and 50 or _offset < 0 or _offset > 10000 then
    raise exception 'invalid search parameters' using errcode = 'invalid_parameter_value';
  end if;
  if nullif(trim(_q), '') is not null then
    q := websearch_to_tsquery('arabic'::regconfig, public.normalize_ar(_q))
      || websearch_to_tsquery('english'::regconfig, _q);
  end if;
  return query
  select r.id, r.key, r.calculator, r.value, r.unit, r.label_ar, r.label_en, r.source_id, r.source_name,
         r.source_url, r.section_ar, r.section_en, r.published_at, r.verified_at, s.domain,
         count(*) over () as total
  from public.rules r
  join public.sources s on s.id = r.source_id
  where (q is null or r.search_vector @@ q
         or public.normalize_ar(r.label_ar) like '%' || public.normalize_ar(_q) || '%')
    and (_calculator is null or r.calculator = _calculator)
    and (_domain is null or s.domain = _domain)
    and (_from is null or r.published_at >= _from)
    and (_to is null or r.published_at <= _to)
  order by case when q is null then 0 else ts_rank(r.search_vector, q) end desc, r.calculator, r.key
  limit _limit offset _offset;
end
$$;

-- Counts one page view for a public path. Rate limited per client (120 a minute).
create or replace function private.track_view(_path text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  if _path !~ '^/[a-z0-9/-]{0,60}$' then
    return;
  end if;
  if not private.hit_rate_limit('view:' || private.client_key(), 120, 60) then
    return;
  end if;
  insert into public.page_views (path, day, views) values (_path, current_date, 1)
  on conflict (path, day) do update set views = public.page_views.views + 1;
end
$$;

create or replace function public.track_view(_path text)
returns void
language sql volatile security invoker
set search_path = ''
as $$
  select private.track_view(_path)
$$;


-- ───────────────────────── Admin RPCs ─────────────────────────
create or replace function private.admin_list_users()
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, is_admin boolean, mfa_enabled boolean)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at,
         exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin'),
         exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified')
  from auth.users u
  order by u.created_at desc
  limit 500;
end
$$;

create or replace function private.admin_overview()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'views_today', (select coalesce(sum(views), 0) from public.page_views where day = current_date),
    'views_30d', (select coalesce(sum(views), 0) from public.page_views where day > current_date - 30),
    'top_paths', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select path, sum(views)::int as views from public.page_views where day > current_date - 30
        group by path order by 2 desc limit 10) t),
    'views_by_day', (select coalesce(jsonb_agg(t order by t.day), '[]'::jsonb) from (
        select day, sum(views)::int as views from public.page_views where day > current_date - 30 group by day) t),
    'sources_total', (select count(*) from public.sources),
    'sources_failing', (select count(*) from public.sources where is_enabled and consecutive_failures > 0),
    'rules_published', (select count(*) from public.rules where is_published),
    'rules_unverified', (select count(*) from public.rules where is_published and verified_at is null),
    'open_alerts', (select count(*) from public.alerts where resolved_at is null),
    'last_run', (select to_jsonb(c) from public.cron_runs c order by started_at desc limit 1)
  );
end
$$;

-- ───────────────────────── Public wrappers for admin RPCs ─────────────────────────
create or replace function public.admin_list_users()
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, is_admin boolean, mfa_enabled boolean)
language sql stable security invoker
set search_path = ''
as $$
  select * from private.admin_list_users()
$$;

create or replace function public.admin_overview()
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select private.admin_overview()
$$;

-- ───────────────────────── Function privileges ─────────────────────────
-- Revoke everything (Supabase grants new functions to the API roles by default), then allow only these.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

-- Public API (all SECURITY INVOKER):
grant execute on function public.search_rules(text, text, text, date, date, integer, integer) to anon, authenticated;
grant execute on function public.track_view(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.normalize_ar(text) to anon, authenticated;
grant execute on function public.url_host(text) to anon, authenticated;
grant execute on function public.host_in_domain(text, text) to anon, authenticated;

-- Private helpers reached through policies, triggers and the wrappers above (not exposed over REST):
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.is_whitelisted_url(text) to anon, authenticated;
grant execute on function private.check_search_rate() to anon, authenticated;
grant execute on function private.track_view(text) to anon, authenticated;
grant execute on function private.admin_list_users() to authenticated;
grant execute on function private.admin_overview() to authenticated;

-- Rate limit for Edge Functions. Only the service role (inside Edge Functions) may call it.
create or replace function public.edge_hit_rate_limit(_bucket text, _max integer, _window_seconds integer)
returns boolean
language sql volatile security invoker
set search_path = ''
as $$
  select private.hit_rate_limit('edge:' || _bucket, _max, _window_seconds)
$$;
revoke execute on function public.edge_hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.edge_hit_rate_limit(text, integer, integer) to service_role;
grant execute on function private.hit_rate_limit(text, integer, integer) to service_role;
