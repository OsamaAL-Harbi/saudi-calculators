import { z } from 'zod'

/** Shape of each rule value, by key. Data from the database is validated against these before use. */
export const RULE_VALUE_SCHEMAS = {
  'eos.first_years': z.number().positive().max(50),
  'eos.first_rate': z.number().positive().max(5),
  'eos.later_rate': z.number().positive().max(5),
  'eos.resignation': z
    .array(z.object({ minYears: z.number().min(0).max(60), factor: z.number().min(0).max(1) }))
    .min(1)
    .refine((a) => a.every((b, i) => i === 0 || b.minYears > (a[i - 1]?.minYears ?? -1)), 'brackets must be ascending'),
  'zakat.nisab_gold_grams': z.number().positive().max(1000),
  'zakat.nisab_silver_grams': z.number().positive().max(10000),
  'zakat.rate_hijri': z.number().positive().max(0.2),
  'zakat.rate_gregorian': z.number().positive().max(0.2),
  'gosi.wage_cap': z.number().positive().max(1_000_000),
  'gosi.annuity_legacy_pct': z.number().min(0).max(50),
  'gosi.annuity_new_schedule': z
    .array(z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), pct: z.number().min(0).max(50) }))
    .min(1),
  'gosi.saned_pct': z.number().min(0).max(20),
  'gosi.hazards_pct': z.number().min(0).max(20),
  'vat.rate': z.number().min(0).max(1),
} as const

export type RuleKey = keyof typeof RULE_VALUE_SCHEMAS
export type RuleValues = { [K in RuleKey]?: z.infer<(typeof RULE_VALUE_SCHEMAS)[K]> }

export const CALCULATOR_KEYS = {
  'end-of-service': { required: ['eos.first_years', 'eos.first_rate', 'eos.later_rate', 'eos.resignation'], optional: [] },
  zakat: { required: ['zakat.nisab_gold_grams', 'zakat.rate_hijri'], optional: ['zakat.nisab_silver_grams', 'zakat.rate_gregorian'] },
  salary: { required: ['gosi.wage_cap', 'gosi.annuity_legacy_pct', 'gosi.saned_pct'], optional: ['gosi.annuity_new_schedule', 'gosi.hazards_pct'] },
  vat: { required: ['vat.rate'], optional: [] },
} as const satisfies Record<string, { required: readonly RuleKey[]; optional: readonly RuleKey[] }>

export function isRuleKey(k: string): k is RuleKey {
  return k in RULE_VALUE_SCHEMAS
}

/** Row shapes as the public API returns them (explicit columns only). */
export const RuleRowSchema = z.object({
  key: z.string(),
  calculator: z.enum(['end-of-service', 'zakat', 'salary', 'vat']),
  value: z.unknown(),
  unit: z.string(),
  label_ar: z.string(),
  label_en: z.string(),
  section_ar: z.string(),
  section_en: z.string(),
  source_id: z.string(),
  source_url: z.string().url().startsWith('https://'),
  published_at: z.string(),
  verified_at: z.string().nullable(),
})

export const SourceRowSchema = z.object({
  id: z.string(),
  slug: z.string(),
  domain: z.string(),
  name_ar: z.string(),
  name_en: z.string(),
  short_ar: z.string(),
  short_en: z.string(),
  link_status: z.enum(['unverified', 'ok', 'broken']),
})

export const RULE_COLUMNS = 'key, calculator, value, unit, label_ar, label_en, section_ar, section_en, source_id, source_url, published_at, verified_at'
export const SOURCE_COLUMNS = 'id, slug, domain, name_ar, name_en, short_ar, short_en, link_status'
