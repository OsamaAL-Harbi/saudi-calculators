import { z } from 'zod'
import snapshot from '../../data/official-rules.json'
import { supabase } from '@/lib/supabase'
import type { Citation, Rules, RuleSet } from '@/types/rules'
import {
  isRuleKey,
  RULE_COLUMNS,
  RULE_VALUE_SCHEMAS,
  RuleRowSchema,
  type RuleValues,
  SOURCE_COLUMNS,
  SourceRowSchema,
} from './ruleSchemas'

/** Domain names on the official whitelist. A citation outside it is dropped, so its figure is never used. */
export const WHITELIST = snapshot.allowedDomains.map((d) => d.domain)

export function isOfficialUrl(url: string, domains: readonly string[] = WHITELIST): boolean {
  const host = /^https:\/\/([a-zA-Z0-9.-]+)(?:[/?#]|$)/.exec(url)?.[1]?.toLowerCase()
  return !!host && domains.some((d) => host === d || host.endsWith(`.${d}`))
}

/** Builds the rules a calculator needs. A calculator missing any required, cited figure gets null and is paused. */
export function buildRuleSet(citations: Citation[], origin: RuleSet['origin'], snapshotDate: string): RuleSet {
  const values: RuleValues = {}
  const kept: Citation[] = []
  for (const c of citations) {
    if (!isRuleKey(c.key) || !isOfficialUrl(c.url)) continue
    const parsed = RULE_VALUE_SCHEMAS[c.key].safeParse(c.value)
    if (!parsed.success) continue
    ;(values as Record<string, unknown>)[c.key] = parsed.data
    kept.push(c)
  }
  const v = values
  const [fy, fr, lr, rs] = [v['eos.first_years'], v['eos.first_rate'], v['eos.later_rate'], v['eos.resignation']]
  const [ng, rh] = [v['zakat.nisab_gold_grams'], v['zakat.rate_hijri']]
  const [cap, legacy, saned] = [v['gosi.wage_cap'], v['gosi.annuity_legacy_pct'], v['gosi.saned_pct']]
  const vat = v['vat.rate']

  const rules: Rules = {
    endOfService:
      fy !== undefined && fr !== undefined && lr !== undefined && rs !== undefined
        ? { firstYears: fy, firstRate: fr, laterRate: lr, resignation: rs }
        : null,
    zakat:
      ng !== undefined && rh !== undefined
        ? {
            nisabGoldGrams: ng,
            nisabSilverGrams: v['zakat.nisab_silver_grams'] ?? null,
            rateHijri: rh,
            rateGregorian: v['zakat.rate_gregorian'] ?? null,
          }
        : null,
    gosi:
      cap !== undefined && legacy !== undefined && saned !== undefined
        ? {
            wageCap: cap,
            annuityLegacyPct: legacy,
            annuityNewSchedule: v['gosi.annuity_new_schedule'] ?? null,
            sanedPct: saned,
            hazardsPct: v['gosi.hazards_pct'] ?? null,
          }
        : null,
    vat: vat !== undefined ? { rate: vat } : null,
  }
  return { rules, citations: kept, origin, snapshotDate }
}

export function snapshotCitations(): Citation[] {
  const sources = Object.fromEntries(snapshot.sources.map((s) => [s.slug, s]))
  return snapshot.rules.flatMap((r) => {
    const s = sources[r.source]
    if (!s) return []
    return [
      {
        key: r.key,
        calculator: r.calculator as Citation['calculator'],
        value: r.value,
        unit: r.unit,
        labelAr: r.label_ar,
        labelEn: r.label_en,
        sectionAr: r.section_ar,
        sectionEn: r.section_en,
        sourceSlug: s.slug,
        sourceNameAr: s.name_ar,
        sourceNameEn: s.name_en,
        sourceShortAr: s.short_ar,
        sourceShortEn: s.short_en,
        domain: s.domain,
        url: s.check_url,
        publishedAt: r.published_at,
        verifiedAt: null,
        linkStatus: 'unverified' as const,
      },
    ]
  })
}

export function snapshotRuleSet(): RuleSet {
  return buildRuleSet(snapshotCitations(), 'snapshot', snapshot.snapshotDate)
}

async function fetchLive(): Promise<RuleSet> {
  if (!supabase) throw new Error('no database configured')
  const [rulesRes, sourcesRes] = await Promise.all([
    supabase.from('rules').select(RULE_COLUMNS).eq('is_published', true),
    supabase.from('sources').select(SOURCE_COLUMNS),
  ])
  if (rulesRes.error) throw rulesRes.error
  if (sourcesRes.error) throw sourcesRes.error
  const rows = z.array(RuleRowSchema).parse(rulesRes.data)
  const sources = new Map(z.array(SourceRowSchema).parse(sourcesRes.data).map((s) => [s.id, s]))
  const citations: Citation[] = rows.flatMap((r) => {
    const s = sources.get(r.source_id)
    if (!s) return []
    return [
      {
        key: r.key,
        calculator: r.calculator,
        value: r.value,
        unit: r.unit,
        labelAr: r.label_ar,
        labelEn: r.label_en,
        sectionAr: r.section_ar,
        sectionEn: r.section_en,
        sourceSlug: s.slug,
        sourceNameAr: s.name_ar,
        sourceNameEn: s.name_en,
        sourceShortAr: s.short_ar,
        sourceShortEn: s.short_en,
        domain: s.domain,
        url: r.source_url,
        publishedAt: r.published_at,
        verifiedAt: r.verified_at,
        linkStatus: s.link_status,
      },
    ]
  })
  return buildRuleSet(citations, 'live', new Date().toISOString().slice(0, 10))
}

/**
 * Live rules from the database when configured. If the database cannot be reached, the bundled snapshot
 * is used and the page says so with its date, so an old copy is never presented as current.
 */
export async function fetchRules(): Promise<RuleSet> {
  if (!supabase) return snapshotRuleSet()
  try {
    return await fetchLive()
  } catch {
    return snapshotRuleSet()
  }
}
