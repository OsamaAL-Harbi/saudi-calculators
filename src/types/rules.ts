/** A resignation bracket: from `minYears` of service upward, the employee receives `factor` of the full award. */
export interface ResignationBracket {
  minYears: number
  factor: number
}

export interface EndOfServiceRules {
  /** Years paid at `firstRate` months of wage per year. */
  firstYears: number
  firstRate: number
  laterRate: number
  /** Sorted ascending by minYears. */
  resignation: ResignationBracket[]
  daysPerYear: number
}

export interface ZakatRules {
  nisabGoldGrams: number
  rateHijri: number
  rateGregorian: number
}

export interface GosiRules {
  /** Highest monthly wage (basic + housing) subject to contribution, in SAR. */
  wageCap: number
  /** Default Saudi employee share, in percent. */
  saudiEmployeeRatePct: number
  employerSaudiRatePct: number
  employerNonSaudiRatePct: number
}

export interface VatRules {
  rate: number
}

export interface Rules {
  endOfService: EndOfServiceRules
  zakat: ZakatRules
  gosi: GosiRules
  vat: VatRules
}
