import type { GosiRules, RateStep } from '@/types/rules'

export type Nationality = 'saudi' | 'non-saudi'
export type Membership = 'legacy' | 'new'

export interface SalaryInput {
  basic: number
  housing: number
  other: number
  nationality: Nationality
  membership: Membership
  /** Employee share in percent typed by the user; null means use the official rate. Saudis only. */
  employeeRateOverridePct: number | null
  /** YYYY-MM-DD used to pick the step of the gradual schedule. */
  today: string
}

export interface SalaryResult {
  gross: number
  contributoryWage: number
  capped: boolean
  annuityPct: number
  officialEmployeePct: number
  employeePct: number
  deduction: number
  net: number
  netYearly: number
  employerShare: number | null
}

/** The rate of the latest step that has started by `today` (dates compare as YYYY-MM-DD strings). */
export function rateOn(schedule: readonly RateStep[], today: string): number | null {
  let pct: number | null = null
  for (const step of [...schedule].sort((a, b) => a.from.localeCompare(b.from))) if (step.from <= today) pct = step.pct
  return pct
}

export function annuityPctFor(membership: Membership, rules: GosiRules, today: string): number {
  if (membership === 'new' && rules.annuityNewSchedule) return rateOn(rules.annuityNewSchedule, today) ?? rules.annuityLegacyPct
  return rules.annuityLegacyPct
}

export function calcSalary(input: SalaryInput, rules: GosiRules): SalaryResult {
  const saudi = input.nationality === 'saudi'
  const gross = input.basic + input.housing + input.other
  const contributoryWage = Math.min(input.basic + input.housing, rules.wageCap)
  const annuityPct = annuityPctFor(input.membership, rules, input.today)
  const officialEmployeePct = annuityPct + rules.sanedPct
  const employeePct = saudi ? (input.employeeRateOverridePct ?? officialEmployeePct) : 0
  const deduction = (contributoryWage * employeePct) / 100
  const net = gross - deduction
  const employerPct =
    rules.hazardsPct === null ? null : saudi ? annuityPct + rules.sanedPct + rules.hazardsPct : rules.hazardsPct
  return {
    gross,
    contributoryWage,
    capped: input.basic + input.housing > rules.wageCap,
    annuityPct,
    officialEmployeePct,
    employeePct,
    deduction,
    net,
    netYearly: net * 12,
    employerShare: employerPct === null ? null : (contributoryWage * employerPct) / 100,
  }
}
