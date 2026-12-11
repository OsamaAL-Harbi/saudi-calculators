import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { normalizeSearch } from '@/lib/text'
import type { CalculatorSlug, Citation, RuleSet } from '@/types/rules'

export const PAGE_SIZE = 10

export const SearchParamsSchema = z.object({
  q: z.string().trim().max(100).default(''),
  calculator: z.enum(['end-of-service', 'zakat', 'salary', 'vat']).nullable().default(null),
  domain: z
    .string()
    .regex(/^([a-z0-9-]+\.)+gov\.sa$/)
    .nullable()
    .default(null),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  page: z.number().int().min(1).max(1000).default(1),
})
export type SearchParams = z.infer<typeof SearchParamsSchema>

const RpcRowSchema = z.object({ key: z.string(), total: z.coerce.number().int().nonnegative() })

export interface SearchResult {
  items: Citation[]
  total: number
}

export class RateLimitedError extends Error {}

function matchesLocally(c: Citation, p: SearchParams): boolean {
  if (p.calculator && c.calculator !== p.calculator) return false
  if (p.domain && c.domain !== p.domain) return false
  if (p.from && c.publishedAt < p.from) return false
  if (p.to && c.publishedAt > p.to) return false
  if (!p.q) return true
  const hay = normalizeSearch([c.labelAr, c.labelEn, c.sectionAr, c.sectionEn, c.sourceNameAr, c.sourceNameEn, c.key].join(' '))
  return normalizeSearch(p.q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w))
}

/** Filters the rules already loaded (used for the bundled snapshot, or when no database is configured). */
export function searchLocally(ruleSet: RuleSet, p: SearchParams): SearchResult {
  const all = ruleSet.citations.filter((c) => matchesLocally(c, p))
  const start = (p.page - 1) * PAGE_SIZE
  return { items: all.slice(start, start + PAGE_SIZE), total: all.length }
}

/**
 * Full-text search (Arabic and English) on the server, with filters and pagination. The server returns
 * keys and the total; display data comes from the rule set the page already loaded, which has the same
 * published rules.
 */
export async function searchRules(ruleSet: RuleSet, p: SearchParams): Promise<SearchResult> {
  if (!supabase || ruleSet.origin === 'snapshot') return searchLocally(ruleSet, p)
  const { data, error } = await supabase.rpc('search_rules', {
    _q: p.q,
    _calculator: p.calculator,
    _domain: p.domain,
    _from: p.from,
    _to: p.to,
    _limit: PAGE_SIZE,
    _offset: (p.page - 1) * PAGE_SIZE,
  })
  if (error) {
    if (error.code === 'P0429') throw new RateLimitedError(error.message)
    throw error
  }
  const rows = z.array(RpcRowSchema).parse(data)
  const byKey = new Map(ruleSet.citations.map((c) => [c.key, c]))
  return {
    items: rows.flatMap((r) => {
      const c = byKey.get(r.key)
      return c ? [c] : []
    }),
    total: rows[0]?.total ?? 0,
  }
}

export function distinctDomains(ruleSet: RuleSet): { domain: string; nameAr: string; nameEn: string }[] {
  const seen = new Map<string, { domain: string; nameAr: string; nameEn: string }>()
  for (const c of ruleSet.citations) if (!seen.has(c.domain)) seen.set(c.domain, { domain: c.domain, nameAr: c.sourceNameAr, nameEn: c.sourceNameEn })
  return [...seen.values()]
}

export const CALCULATOR_SLUGS: readonly CalculatorSlug[] = ['end-of-service', 'zakat', 'salary', 'vat']
