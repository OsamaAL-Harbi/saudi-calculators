import type { GosiRules } from '@/types/rules'

export type Nationality = 'saudi' | 'non-saudi'

export interface SalaryInput {
  basic: number
  housing: number
  other: number
  nationality: Nationality
  /** Employee share in percent; applies to Saudis only. */
  employeeRatePct: number
}

export interface SalaryResult {
  gross: number
  contributoryWage: number
  capped: boolean
  deduction: number
  net: number
  netYearly: number
  employerShare: number
}

export function calcSalary(input: SalaryInput, rules: GosiRules): SalaryResult {
  const saudi = input.nationality === 'saudi'
  const gross = input.basic + input.housing + input.other
  const contributoryWage = Math.min(input.basic + input.housing, rules.wageCap)
  const deduction = saudi ? (contributoryWage * input.employeeRatePct) / 100 : 0
  const net = gross - deduction
  const employerPct = saudi ? rules.employerSaudiRatePct : rules.employerNonSaudiRatePct
  return {
    gross,
    contributoryWage,
    capped: input.basic + input.housing > rules.wageCap,
    deduction,
    net,
    netYearly: net * 12,
    employerShare: (contributoryWage * employerPct) / 100,
  }
}
