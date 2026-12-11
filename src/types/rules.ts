export type CalculatorSlug = 'end-of-service' | 'zakat' | 'salary' | 'vat'

/** A resignation bracket: from `minYears` of service upward, the employee receives `factor` of the full award. */
export interface ResignationBracket {
  minYears: number
  factor: number
}

export interface RateStep {
  /** YYYY-MM-DD the rate applies from. */
  from: string
  pct: number
}

export interface EndOfServiceRules {
  firstYears: number
  firstRate: number
  laterRate: number
  resignation: ResignationBracket[]
}

export interface ZakatRules {
  nisabGoldGrams: number
  nisabSilverGrams: number | null
  rateHijri: number
  rateGregorian: number | null
}

export interface GosiRules {
  wageCap: number
  annuityLegacyPct: number
  annuityNewSchedule: RateStep[] | null
  sanedPct: number
  hazardsPct: number | null
}

export interface VatRules {
  rate: number
}

export interface Rules {
  endOfService: EndOfServiceRules | null
  zakat: ZakatRules | null
  gosi: GosiRules | null
  vat: VatRules | null
}

/** Where a figure comes from. Every rule shown on the site has one. */
export interface Citation {
  key: string
  calculator: CalculatorSlug
  value: unknown
  unit: string
  labelAr: string
  labelEn: string
  sectionAr: string
  sectionEn: string
  sourceSlug: string
  sourceNameAr: string
  sourceNameEn: string
  sourceShortAr: string
  sourceShortEn: string
  domain: string
  url: string
  publishedAt: string
  verifiedAt: string | null
  linkStatus: 'unverified' | 'ok' | 'broken'
}

export interface RuleSet {
  rules: Rules
  citations: Citation[]
  origin: 'live' | 'snapshot'
  snapshotDate: string
}
