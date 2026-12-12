// check-sources: checks every enabled official source, records the result, raises alerts, and
// verifies the links of published rules. Called by pg_cron every 6 hours (x-cron-secret) or by an
// admin with an MFA session ("fetch now"). It never changes a rule's value: a changed page raises an
// alert for a person to review. No AI, no generated content.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { z } from 'npm:zod@4.6.7'
import {
  decide,
  isGone,
  type FetchMethod,
  fetchWhitelisted,
  jwtClaims,
  normalizeBody,
  safeEqual,
  sha256Hex,
} from '../_shared/sourceCheck.ts'

const SITE_ORIGIN = Deno.env.get('SITE_ORIGIN') ?? ''
const cors = {
  'Access-Control-Allow-Origin': SITE_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
}

const Body = z.object({
  trigger: z.enum(['cron', 'manual']).default('manual'),
  source: z.string().regex(/^[a-z0-9-]{2,60}$/).optional(),
}).strict()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

function log(level: 'info' | 'warn' | 'error', msg: string, extra: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, fn: 'check-sources', msg, ...extra, at: new Date().toISOString() })
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.info(line)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'

  // Slow down anyone guessing the secret or hammering the endpoint, before any auth work.
  const { data: ipOk } = await db.rpc('edge_hit_rate_limit', { _bucket: `check-sources:ip:${ip}`, _max: 20, _window_seconds: 60 })
  if (ipOk === false) return json({ error: 'too many requests' }, 429)

  // ── AuthN/AuthZ: cron secret, or an admin with an MFA (aal2) session ──
  const cronSecret = Deno.env.get('CRON_SECRET') ?? ''
  const isCron = safeEqual(req.headers.get('x-cron-secret') ?? '', cronSecret)
  let actor: string | null = null
  if (!isCron) {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: userData, error } = token ? await db.auth.getUser(token) : { data: null, error: true }
    if (error || !userData?.user) return json({ error: 'not found' }, 404)
    const claims = jwtClaims(token)
    const { data: role } = await db.from('user_roles').select('id').eq('user_id', userData.user.id).eq('role', 'admin').maybeSingle()
    if (!role || claims.aal !== 'aal2') return json({ error: 'not found' }, 404)
    actor = userData.user.id
    const { data: ok } = await db.rpc('edge_hit_rate_limit', { _bucket: `check-sources:user:${actor}`, _max: 5, _window_seconds: 60 })
    if (ok === false) return json({ error: 'too many requests' }, 429)
  }

  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await req.json().catch(() => ({})))
  } catch {
    return json({ error: 'invalid request' }, 400)
  }

  if (isCron) {
    // Per-source calls from the dispatcher get their own small budget; a bare cron call (dispatch) another.
    const bucket = body.source ? `check-sources:cron:${body.source}` : 'check-sources:cron'
    const { data: ok } = await db.rpc('edge_hit_rate_limit', { _bucket: bucket, _max: 3, _window_seconds: 600 })
    if (ok === false) return json({ error: 'too many requests' }, 429)
  }

  // Runs that never finished (the worker was stopped) are closed as failed, so they never look current.
  await db
    .from('cron_runs')
    .update({ finished_at: new Date().toISOString(), status: 'failed', details: { error: 'did not finish (stopped or timed out)' } })
    .eq('status', 'running')
    .lt('started_at', new Date(Date.now() - 10 * 60_000).toISOString())

  // No source named: hand out one call per enabled source (each gets its own time and memory budget).
  if (!body.source) {
    const { data: dispatched, error: dispatchError } = await db.rpc('edge_dispatch_source_checks')
    if (dispatchError) {
      log('error', 'dispatch failed', { error: dispatchError.message })
      return json({ error: 'dispatch failed' }, 500)
    }
    log('info', 'dispatched source checks', { dispatched, actor })
    return json({ status: 'dispatched', dispatched })
  }

  const { data: run } = await db
    .from('cron_runs')
    .insert({ job: 'check-sources', trigger: isCron ? 'cron' : 'manual', details: { source: body.source, ...(actor ? { actor } : {}) } })
    .select('id')
    .single()

  try {
    const { data: domainRows, error: dErr } = await db.from('allowed_domains').select('domain')
    if (dErr) throw dErr
    const domains = (domainRows ?? []).map((d) => d.domain as string)

    const { data: sources, error: sErr } = await db
      .from('sources')
      .select('id, slug, check_url, fetch_method, last_content_hash, consecutive_failures, total_checks, failed_checks')
      .eq('is_enabled', true)
      .eq('slug', body.source)
    if (sErr) throw sErr

    const results: Record<string, string> = {}
    for (const s of sources ?? []) {
      const started = Date.now()
      const r = await fetchWhitelisted(s.check_url, domains, fetch)
      const hash = r.ok && r.bytes ? await sha256Hex(normalizeBody(r.bytes, r.contentType ?? '', s.fetch_method as FetchMethod)) : null
      const d = decide({ last_content_hash: s.last_content_hash, consecutive_failures: s.consecutive_failures }, r.ok, hash, r.status)
      results[s.slug] = d.status

      await db.from('source_checks').insert({
        source_id: s.id, status: d.status, http_status: r.status, content_hash: hash,
        error: r.error?.slice(0, 2000) ?? null, duration_ms: Date.now() - started,
      })
      await db.from('sources').update({
        last_checked_at: new Date().toISOString(),
        ...(r.ok ? { last_success_at: new Date().toISOString(), last_content_hash: hash, last_error: null } : { last_error: r.error ?? 'failed' }),
        consecutive_failures: d.consecutive_failures,
        link_status: d.link_status,
        total_checks: s.total_checks + 1,
        failed_checks: s.failed_checks + (r.ok ? 0 : 1),
      }).eq('id', s.id)

      if (d.alert === 'source_failing') {
        await db.from('alerts').insert({ source_id: s.id, kind: 'source_failing', message: `المصدر ${s.slug} فشل ${d.consecutive_failures} مرات متتالية: ${r.error ?? ''}`.slice(0, 2000) })
      } else if (d.alert === 'source_changed') {
        await db.from('alerts').insert({ source_id: s.id, kind: 'source_changed', message: `تغيّر محتوى المصدر ${s.slug}. راجع القواعد المرتبطة به وتأكد أن الأرقام ما تغيّرت.` })
      }
      if (r.ok) {
        // Rules that cite exactly this document are verified by this successful check.
        await db.from('rules').update({ verified_at: new Date().toISOString() }).eq('source_id', s.id).eq('source_url', s.check_url)
      }
      log(r.ok ? 'info' : 'warn', 'source checked', { source: s.slug, status: d.status, http: r.status, error: r.error, fingerprint: r.fingerprint })
    }

    // Rules citing a different page than their source's check_url: verify that link on its own.
    const checkedIds = (sources ?? []).map((x) => x.id as string)
    const { data: rules } = await db
      .from('rules')
      .select('id, key, source_id, source_url, sources!inner(check_url, is_enabled)')
      .eq('is_published', true)
      .in('source_id', checkedIds)
    const extra = (rules ?? []).filter((x) => {
      const src = x.sources as unknown as { check_url: string; is_enabled: boolean }
      return src.is_enabled && x.source_url !== src.check_url
    })
    for (const rule of extra) {
      const r = await fetchWhitelisted(rule.source_url, domains, fetch)
      if (r.ok) {
        await db.from('rules').update({ verified_at: new Date().toISOString() }).eq('id', rule.id)
      } else if (isGone(r.status)) {
        await db.from('alerts').insert({ source_id: rule.source_id, kind: 'rule_link_broken', message: `رابط القاعدة ${rule.key} لا يعمل: ${r.error ?? ''}`.slice(0, 2000) })
      }
    }

    const failed = Object.values(results).filter((v) => v === 'failed').length
    const checked = Object.keys(results).length
    const status = checked === 0 || failed === checked ? 'failed' : failed === 0 ? 'ok' : 'partial'
    if (checked === 0) results[body.source] = 'not checked: source disabled or unknown'
    if (run) await db.from('cron_runs').update({ finished_at: new Date().toISOString(), status, details: { source: body.source, results, ...(actor ? { actor } : {}) } }).eq('id', run.id)
    return json({ status, results })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    log('error', 'run failed', { error: msg })
    if (run) await db.from('cron_runs').update({ finished_at: new Date().toISOString(), status: 'failed', details: { error: msg.slice(0, 500) } }).eq('id', run.id)
    return json({ error: 'internal error' }, 500)
  }
})
