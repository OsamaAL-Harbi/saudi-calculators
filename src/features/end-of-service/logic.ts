import type { EndOfServiceRules } from '@/types/rules'

export type EosReason = 'end' | 'resign' | 'full'

export interface EosInput {
  days: number
  wage: number
  reason: EosReason
}

export type EosOutcome = 'full' | 'resign-none' | 'resign-third' | 'resign-two-thirds' | 'resign-full'

export interface EosResult {
  days: number
  years: number
  wholeYears: number
  extraMonths: number
  firstPart: number
  laterPart: number
  fullAward: number
  factor: number
  amount: number
  outcome: EosOutcome
}

const OUTCOME_BY_FACTOR: [number, EosOutcome][] = [
  [0, 'resign-none'],
  [1 / 3, 'resign-third'],
  [2 / 3, 'resign-two-thirds'],
  [1, 'resign-full'],
]

export function resignationFactor(years: number, rules: EndOfServiceRules): number {
  let factor = 0
  for (const b of rules.resignation) if (years >= b.minYears) factor = b.factor
  return factor
}

/** Labor Law arts. 84–85: half a month per year for the first five years, a full month after; resignation scales the award. */
export function calcEndOfService(input: EosInput, rules: EndOfServiceRules): EosResult {
  const days = Math.max(0, input.days)
  const wage = Math.max(0, input.wage)
  const years = days / rules.daysPerYear
  const firstPart = Math.min(years, rules.firstYears) * wage * rules.firstRate
  const laterPart = Math.max(years - rules.firstYears, 0) * wage * rules.laterRate
  const fullAward = firstPart + laterPart

  let factor = 1
  let outcome: EosOutcome = 'full'
  if (input.reason === 'resign') {
    factor = resignationFactor(years, rules)
    outcome = OUTCOME_BY_FACTOR.find(([f]) => Math.abs(f - factor) < 1e-9)?.[1] ?? 'resign-full'
  }

  const wholeYears = Math.floor(years)
  return {
    days,
    years,
    wholeYears,
    extraMonths: Math.floor((years - wholeYears) * 12),
    firstPart,
    laterPart,
    fullAward,
    factor,
    amount: fullAward * factor,
    outcome,
  }
}

export const OUTCOME_TEXT: Record<EosOutcome, string> = {
  full: 'تستحق المكافأة كاملة.',
  'resign-none': 'خدمة أقل من سنتين عند الاستقالة: ما فيه مكافأة.',
  'resign-third': 'استقالة بعد 2 إلى أقل من 5 سنوات: ثلث المكافأة.',
  'resign-two-thirds': 'استقالة بعد 5 إلى أقل من 10 سنوات: ثلثا المكافأة.',
  'resign-full': 'استقالة بعد 10 سنوات فأكثر: المكافأة كاملة.',
}
