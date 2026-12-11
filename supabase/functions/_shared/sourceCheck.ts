// Pure logic for checking official sources. No Deno or Node APIs, so Vitest and Deno both run it.

export type FetchMethod = 'page_hash' | 'rss' | 'api'
export type CheckStatus = 'ok' | 'changed' | 'failed'

/** Alerts fire when a source has failed MORE than this many times in a row. */
export const FAILURE_ALERT_THRESHOLD = 3

export function urlHost(url: string): string | null {
  const m = /^https:\/\/([a-zA-Z0-9.-]+)(?:[/?#]|$)/.exec(url)
  return m?.[1] ? m[1].toLowerCase() : null
}

export function hostInDomain(host: string | null, domain: string): boolean {
  return host !== null && (host === domain || host.endsWith(`.${domain}`))
}

export function isWhitelisted(url: string, domains: readonly string[]): boolean {
  const host = urlHost(url)
  return domains.some((d) => hostInDomain(host, d))
}

const decoder = new TextDecoder()

/** Reduces a response to the part that matters, so cosmetic changes (scripts, whitespace) don't count as changes. */
export function normalizeBody(bytes: Uint8Array, contentType: string, method: FetchMethod): Uint8Array {
  const ct = contentType.toLowerCase()
  const isText = ct.includes('html') || ct.includes('xml') || ct.includes('json') || ct.startsWith('text/')
  if (!isText) return bytes
  let text = decoder.decode(bytes)
  if (method === 'rss') {
    const items = [...text.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].map((m) => {
      const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(m[0])?.[1] ?? ''
      const link = /<link[^>]*>([\s\S]*?)<\/link>/i.exec(m[0])?.[1] ?? /<link[^>]*href=["']([^"']+)/i.exec(m[0])?.[1] ?? ''
      return `${title.trim()}|${link.trim()}`
    })
    text = items.join('\n')
  } else if (method === 'api' && ct.includes('json')) {
    try {
      text = canonicalJson(JSON.parse(text))
    } catch {
      /* not JSON after all: hash as text */
    }
  } else if (ct.includes('html')) {
    text = text
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<input[^>]*type=["']hidden["'][^>]*>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
  }
  return new TextEncoder().encode(text.replace(/\s+/g, ' ').trim())
}

export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(',')}}`
  }
  return JSON.stringify(v)
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(data))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface FetchOutcome {
  ok: boolean
  status: number | null
  bytes?: Uint8Array
  contentType?: string
  finalUrl?: string
  error?: string
}

export interface FetchOptions {
  timeoutMs?: number
  maxBytes?: number
  maxRedirects?: number
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>

/** Fetches a whitelisted URL, following redirects by hand so every hop is checked against the whitelist. */
export async function fetchWhitelisted(
  url: string,
  domains: readonly string[],
  fetchImpl: FetchLike,
  { timeoutMs = 20_000, maxBytes = 15_000_000, maxRedirects = 4 }: FetchOptions = {},
): Promise<FetchOutcome> {
  let current = url
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!isWhitelisted(current, domains)) {
      return { ok: false, status: null, error: `blocked: ${urlHost(current) ?? current} is not on the official whitelist` }
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    let res: Response
    try {
      res = await fetchImpl(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'SaudiCalculatorsSourceCheck/1.0', Accept: '*/*' },
      })
    } catch (e) {
      clearTimeout(timer)
      return { ok: false, status: null, error: e instanceof Error ? (e.name === 'AbortError' ? 'timeout' : e.message) : 'network error' }
    }
    if (res.status >= 300 && res.status < 400) {
      clearTimeout(timer)
      const loc = res.headers.get('location')
      if (!loc) return { ok: false, status: res.status, error: 'redirect without location' }
      current = new URL(loc, current).toString()
      continue
    }
    try {
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` }
      const buf = new Uint8Array(await res.arrayBuffer())
      if (buf.byteLength > maxBytes) return { ok: false, status: res.status, error: 'response too large' }
      if (buf.byteLength < 64) return { ok: false, status: res.status, error: 'empty response' }
      return { ok: true, status: res.status, bytes: buf, contentType: res.headers.get('content-type') ?? '', finalUrl: current }
    } finally {
      clearTimeout(timer)
    }
  }
  return { ok: false, status: null, error: 'too many redirects' }
}

export interface SourceState {
  last_content_hash: string | null
  consecutive_failures: number
}

export interface Decision {
  status: CheckStatus
  consecutive_failures: number
  link_status: 'ok' | 'broken'
  alert: 'source_failing' | 'source_changed' | null
}

export function decide(prev: SourceState, ok: boolean, hash: string | null): Decision {
  if (!ok) {
    const n = prev.consecutive_failures + 1
    return {
      status: 'failed',
      consecutive_failures: n,
      link_status: 'broken',
      alert: n === FAILURE_ALERT_THRESHOLD + 1 ? 'source_failing' : null,
    }
  }
  const changed = prev.last_content_hash !== null && hash !== null && hash !== prev.last_content_hash
  return { status: changed ? 'changed' : 'ok', consecutive_failures: 0, link_status: 'ok', alert: changed ? 'source_changed' : null }
}

/** Constant-time string comparison for the cron secret. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Reads the claims of a JWT that Supabase Auth has already verified. */
export function jwtClaims(token: string): Record<string, unknown> {
  const part = token.split('.')[1]
  if (!part) return {}
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')
    return JSON.parse(atob(b64)) as Record<string, unknown>
  } catch {
    return {}
  }
}
