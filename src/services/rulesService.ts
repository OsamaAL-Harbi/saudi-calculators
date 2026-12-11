import type { Rules } from '@/types/rules'

/**
 * Rates and limits used by every calculator, kept apart from UI and logic.
 * Phase 1: static values. Phase 2 moves them to the database, each with its official source.
 */
export const DEFAULT_RULES: Rules = {
  endOfService: {
    firstYears: 5,
    firstRate: 0.5,
    laterRate: 1,
    resignation: [
      { minYears: 0, factor: 0 },
      { minYears: 2, factor: 1 / 3 },
      { minYears: 5, factor: 2 / 3 },
      { minYears: 10, factor: 1 },
    ],
    daysPerYear: 365,
  },
  zakat: { nisabGoldGrams: 85, rateHijri: 0.025, rateGregorian: 0.025775 },
  gosi: {
    wageCap: 45000,
    saudiEmployeeRatePct: 9.75,
    employerSaudiRatePct: 11.75,
    employerNonSaudiRatePct: 2,
  },
  vat: { rate: 0.15 },
}

export async function fetchRules(): Promise<Rules> {
  return DEFAULT_RULES
}
