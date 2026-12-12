import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { isRuleKey, RULE_VALUE_SCHEMAS } from '@/services/ruleSchemas'
import { AdsSchema, AnnouncementSchema, MaintenanceSchema, TextsSchema } from '@/services/siteConfigService'

/**
 * Data access for the admin panel. Every call runs as the signed-in user, so the database's RLS policies
 * (admin role + MFA, checked by private.is_admin()) decide what is allowed. Nothing here is trusted on its own.
 */
export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

const uuid = z.string().uuid()
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const ts = z.string()
const govUrl = z
  .string()
  .trim()
  .max(2000)
  .url()
  .refine((u) => {
    try {
      const url = new URL(u)
      return url.protocol === 'https:' && /(^|\.)([a-z0-9-]+\.)*gov\.sa$/.test(url.hostname)
    } catch {
      return false
    }
  }, 'يجب أن يكون رابط https على نطاق gov.sa')

function check<T>(schema: z.ZodType<T>, data: unknown): T {
  return schema.parse(data)
}
async function run<T>(p: PromiseLike<{ data: T; error: { message: string; code?: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data
}

// ---------- overview ----------
export const OverviewSchema = z.object({
  views_today: z.coerce.number(),
  views_30d: z.coerce.number(),
  top_paths: z.array(z.object({ path: z.string(), views: z.coerce.number() })),
  views_by_day: z.array(z.object({ day: isoDay, views: z.coerce.number() })),
  sources_total: z.coerce.number(),
  sources_failing: z.coerce.number(),
  rules_published: z.coerce.number(),
  rules_unverified: z.coerce.number(),
  open_alerts: z.coerce.number(),
  last_run: z.object({ job: z.string(), status: z.string(), started_at: ts, finished_at: ts.nullable() }).passthrough().nullable(),
})
export type Overview = z.infer<typeof OverviewSchema>
export const fetchOverview = async () => check(OverviewSchema, await run(db().rpc('admin_overview')))

// ---------- rules ----------
export const AdminRuleSchema = z.object({
  id: uuid,
  key: z.string(),
  calculator: z.string(),
  value: z.unknown(),
  unit: z.string(),
  label_ar: z.string(),
  label_en: z.string(),
  source_id: uuid,
  source_name: z.string(),
  source_url: z.string(),
  section_ar: z.string(),
  section_en: z.string(),
  published_at: isoDay,
  fetched_at: ts,
  verified_at: ts.nullable(),
  content_hash: z.string(),
  is_published: z.boolean(),
  verification_note: z.string().nullable(),
  updated_at: ts,
})
export type AdminRule = z.infer<typeof AdminRuleSchema>
const RULE_COLS = 'id, key, calculator, value, unit, label_ar, label_en, source_id, source_name, source_url, section_ar, section_en, published_at, fetched_at, verified_at, content_hash, is_published, verification_note, updated_at'
export const fetchAdminRules = async () => check(z.array(AdminRuleSchema), await run(db().from('rules').select(RULE_COLS).order('calculator').order('key')))

export const RuleEditSchema = z.object({
  valueJson: z.string().max(5000),
  source_url: govUrl,
  published_at: isoDay,
  label_ar: z.string().trim().min(2).max(300),
  label_en: z.string().trim().min(2).max(300),
  section_ar: z.string().trim().min(2).max(300),
  section_en: z.string().trim().min(2).max(300),
  verification_note: z.string().trim().max(1000),
  is_published: z.boolean(),
})
export type RuleEdit = z.infer<typeof RuleEditSchema>

/** Validates the value against the rule's own schema before it is sent. The database re-checks the source URL. */
export function parseRuleValue(key: string, json: string): unknown {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('القيمة ليست JSON صالحاً')
  }
  if (!isRuleKey(key)) throw new Error('مفتاح قاعدة غير معروف')
  const r = RULE_VALUE_SCHEMAS[key].safeParse(parsed)
  if (!r.success) throw new Error(`القيمة لا تطابق شكل القاعدة: ${r.error.issues[0]?.message ?? ''}`)
  return r.data
}

export async function updateRule(rule: AdminRule, edit: RuleEdit) {
  const e = RuleEditSchema.parse(edit)
  const value = parseRuleValue(rule.key, e.valueJson)
  await run(
    db()
      .from('rules')
      .update({
        value,
        source_url: e.source_url,
        published_at: e.published_at,
        label_ar: e.label_ar,
        label_en: e.label_en,
        section_ar: e.section_ar,
        section_en: e.section_en,
        verification_note: e.verification_note || null,
        is_published: e.is_published,
      })
      .eq('id', rule.id),
  )
}
export const setRulePublished = async (id: string, is_published: boolean) => run(db().from('rules').update({ is_published }).eq('id', uuid.parse(id)))
export const deleteRule = async (id: string) => run(db().from('rules').delete().eq('id', uuid.parse(id)))

// ---------- calculators ----------
export const CalculatorRowSchema = z.object({ slug: z.string(), is_hidden: z.boolean(), is_pinned: z.boolean(), sort_order: z.number().int() })
export type CalculatorRow = z.infer<typeof CalculatorRowSchema>
export const fetchCalculators = async () =>
  check(z.array(CalculatorRowSchema), await run(db().from('calculators').select('slug, is_hidden, is_pinned, sort_order').order('sort_order')))
export const updateCalculator = async (slug: string, patch: Partial<Omit<CalculatorRow, 'slug'>>) =>
  run(
    db()
      .from('calculators')
      .update(CalculatorRowSchema.omit({ slug: true }).partial().extend({ sort_order: z.number().int().min(-1000).max(1000).optional() }).parse(patch))
      .eq('slug', z.enum(['end-of-service', 'zakat', 'salary', 'vat']).parse(slug)),
  )

// ---------- sources & whitelist ----------
export const AdminSourceSchema = z.object({
  id: uuid,
  slug: z.string(),
  domain: z.string(),
  name_ar: z.string(),
  name_en: z.string(),
  short_ar: z.string(),
  short_en: z.string(),
  homepage_url: z.string(),
  check_url: z.string(),
  fetch_method: z.enum(['page_hash', 'rss', 'api']),
  is_enabled: z.boolean(),
  link_status: z.enum(['unverified', 'ok', 'broken']),
  last_checked_at: ts.nullable(),
  last_success_at: ts.nullable(),
  last_error: z.string().nullable(),
  consecutive_failures: z.number().int(),
  total_checks: z.number().int(),
  failed_checks: z.number().int(),
})
export type AdminSource = z.infer<typeof AdminSourceSchema>
export const fetchAdminSources = async () =>
  check(
    z.array(AdminSourceSchema),
    await run(
      db()
        .from('sources')
        .select('id, slug, domain, name_ar, name_en, short_ar, short_en, homepage_url, check_url, fetch_method, is_enabled, link_status, last_checked_at, last_success_at, last_error, consecutive_failures, total_checks, failed_checks')
        .order('slug'),
    ),
  )

export const NewSourceSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]{2,60}$/, 'حروف إنجليزية صغيرة وأرقام وشرطة فقط'),
  domain: z.string().regex(/^([a-z0-9-]+\.)+gov\.sa$/),
  name_ar: z.string().trim().min(2).max(300),
  name_en: z.string().trim().min(2).max(300),
  short_ar: z.string().trim().min(2).max(80),
  short_en: z.string().trim().min(2).max(80),
  homepage_url: govUrl,
  check_url: govUrl,
  fetch_method: z.enum(['page_hash', 'rss', 'api']),
})
export type NewSource = z.infer<typeof NewSourceSchema>
export const addSource = async (s: NewSource) => run(db().from('sources').insert(NewSourceSchema.parse(s)))
export const setSourceEnabled = async (id: string, is_enabled: boolean) => run(db().from('sources').update({ is_enabled }).eq('id', uuid.parse(id)))

export const DomainSchema = z.object({
  domain: z.string().trim().toLowerCase().regex(/^([a-z0-9-]+\.)+gov\.sa$/, 'نطاق gov.sa فقط'),
  entity_ar: z.string().trim().min(2).max(200),
  entity_en: z.string().trim().min(2).max(200),
})
export type Domain = z.infer<typeof DomainSchema>
export const fetchDomains = async () => check(z.array(DomainSchema), await run(db().from('allowed_domains').select('domain, entity_ar, entity_en').order('domain')))
export const addDomain = async (d: Domain) => run(db().from('allowed_domains').insert(DomainSchema.parse(d)))
export const deleteDomain = async (domain: string) => run(db().from('allowed_domains').delete().eq('domain', DomainSchema.shape.domain.parse(domain)))

/** Asks the check-sources Edge Function to run now. It re-checks the admin role and MFA itself. */
export async function fetchNow(sourceSlug?: string) {
  const body = sourceSlug ? { trigger: 'manual', source: NewSourceSchema.shape.slug.parse(sourceSlug) } : { trigger: 'manual' }
  const { data, error } = await db().functions.invoke('check-sources', { body })
  if (error) throw new Error(error.message)
  return FetchNowResultSchema.parse(data)
}
export const FetchNowResultSchema = z.union([
  z.object({ status: z.literal('dispatched'), dispatched: z.number().int() }),
  z.object({ status: z.string(), results: z.record(z.string(), z.string()) }),
])

// ---------- monitoring ----------
export const CronRunSchema = z.object({
  id: z.number(),
  job: z.string(),
  trigger: z.string(),
  started_at: ts,
  finished_at: ts.nullable(),
  status: z.string(),
  details: z.unknown(),
})
export const fetchRuns = async () =>
  check(z.array(CronRunSchema), await run(db().from('cron_runs').select('id, job, trigger, started_at, finished_at, status, details').order('started_at', { ascending: false }).limit(50)))

export const CheckSchema = z.object({
  id: z.number(),
  source_id: uuid,
  checked_at: ts,
  status: z.enum(['ok', 'changed', 'failed']),
  http_status: z.number().nullable(),
  content_hash: z.string().nullable(),
  error: z.string().nullable(),
  duration_ms: z.number().nullable(),
})
export const fetchChecks = async (onlyFailed: boolean) => {
  let q = db().from('source_checks').select('id, source_id, checked_at, status, http_status, content_hash, error, duration_ms').order('checked_at', { ascending: false }).limit(100)
  if (onlyFailed) q = q.eq('status', 'failed')
  return check(z.array(CheckSchema), await run(q))
}

export const AlertSchema = z.object({
  id: z.number(),
  source_id: uuid.nullable(),
  kind: z.enum(['source_failing', 'source_changed', 'rule_link_broken']),
  message: z.string(),
  created_at: ts,
  resolved_at: ts.nullable(),
})
export type Alert = z.infer<typeof AlertSchema>
export const fetchAlerts = async (includeResolved: boolean) => {
  let q = db().from('alerts').select('id, source_id, kind, message, created_at, resolved_at').order('created_at', { ascending: false }).limit(100)
  if (!includeResolved) q = q.is('resolved_at', null)
  return check(z.array(AlertSchema), await run(q))
}
export async function resolveAlert(id: number) {
  const { data } = await db().auth.getUser()
  return run(db().from('alerts').update({ resolved_at: new Date().toISOString(), resolved_by: data.user?.id ?? null }).eq('id', z.number().int().parse(id)))
}

// ---------- users & roles ----------
export const AdminUserSchema = z.object({
  id: uuid,
  email: z.string().nullable(),
  created_at: ts,
  last_sign_in_at: ts.nullable(),
  is_admin: z.boolean(),
  mfa_enabled: z.boolean(),
})
export type AdminUser = z.infer<typeof AdminUserSchema>
export const fetchUsers = async () => check(z.array(AdminUserSchema), await run(db().rpc('admin_list_users')))
export const grantAdmin = async (userId: string) => run(db().from('user_roles').insert({ user_id: uuid.parse(userId), role: 'admin' }))
export const revokeAdmin = async (userId: string) => run(db().from('user_roles').delete().eq('user_id', uuid.parse(userId)).eq('role', 'admin'))

// ---------- audit ----------
export const AuditSchema = z.object({
  id: z.number(),
  actor: uuid.nullable(),
  action: z.string(),
  table_name: z.string(),
  record_id: z.string().nullable(),
  old_data: z.unknown(),
  new_data: z.unknown(),
  created_at: ts,
})
export type AuditRow = z.infer<typeof AuditSchema>
export const AuditFilterSchema = z.object({
  table: z.string().regex(/^[a-z_]{0,40}$/).default(''),
  action: z.enum(['', 'INSERT', 'UPDATE', 'DELETE', 'RPC']).default(''),
  actor: z.string().regex(/^[0-9a-f-]{0,36}$/).default(''),
  from: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(''),
  to: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(''),
  page: z.number().int().min(1).default(1),
})
export type AuditFilter = z.infer<typeof AuditFilterSchema>
export const AUDIT_PAGE = 25

function auditQuery(f: AuditFilter, count: boolean) {
  let q = db()
    .from('audit_logs')
    .select('id, actor, action, table_name, record_id, old_data, new_data, created_at', count ? { count: 'exact' } : undefined)
    .order('created_at', { ascending: false })
  if (f.table) q = q.eq('table_name', f.table)
  if (f.action) q = q.eq('action', f.action)
  if (f.actor && uuid.safeParse(f.actor).success) q = q.eq('actor', f.actor)
  if (f.from) q = q.gte('created_at', `${f.from}T00:00:00Z`)
  if (f.to) q = q.lte('created_at', `${f.to}T23:59:59Z`)
  return q
}
export async function fetchAudit(filter: AuditFilter) {
  const f = AuditFilterSchema.parse(filter)
  const start = (f.page - 1) * AUDIT_PAGE
  const { data, error, count } = await auditQuery(f, true).range(start, start + AUDIT_PAGE - 1)
  if (error) throw new Error(error.message)
  return { rows: check(z.array(AuditSchema), data), total: count ?? 0 }
}

/** Escapes a CSV cell, and neutralises values a spreadsheet would run as a formula. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}
export function toCsv(rows: AuditRow[]): string {
  const head = ['id', 'created_at', 'actor', 'action', 'table_name', 'record_id', 'old_data', 'new_data']
  return [head.join(','), ...rows.map((r) => [r.id, r.created_at, r.actor, r.action, r.table_name, r.record_id, r.old_data, r.new_data].map(csvCell).join(','))].join('\r\n')
}
export async function exportAudit(filter: AuditFilter): Promise<string> {
  const f = AuditFilterSchema.parse({ ...filter, page: 1 })
  const { data, error } = await auditQuery(f, false).range(0, 4999)
  if (error) throw new Error(error.message)
  return toCsv(check(z.array(AuditSchema), data))
}

// ---------- settings ----------
export const SETTING_SCHEMAS = { maintenance: MaintenanceSchema, announcement: AnnouncementSchema, ads: AdsSchema, texts: TextsSchema } as const
export type SettingKey = keyof typeof SETTING_SCHEMAS
export const fetchSettings = async () =>
  check(z.array(z.object({ key: z.string(), value: z.unknown(), updated_at: ts })), await run(db().from('site_settings').select('key, value, updated_at')))
export async function saveSetting<K extends SettingKey>(key: K, value: z.input<(typeof SETTING_SCHEMAS)[K]>) {
  const parsed: unknown = SETTING_SCHEMAS[key].parse(value)
  return run(db().from('site_settings').update({ value: parsed }).eq('key', key))
}
