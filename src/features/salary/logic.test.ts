import { OFFICIAL } from '@/test/officialRules'
import { calcSalary } from './logic'

const rules = OFFICIAL.gosi

describe('calcSalary', () => {
  it('matches the first version for the sample inputs', () => {
    const r = calcSalary({ basic: 8000, housing: 2000, other: 800, nationality: 'saudi', membership: 'legacy' as const, employeeRateOverridePct: null, today: '2026-12-11' }, rules)
    expect(r.gross).toBe(10800)
    expect(r.deduction).toBeCloseTo(975)
    expect(r.net).toBeCloseTo(9825)
    expect(r.employerShare).toBeCloseTo(1175)
  })

  it('caps the contributory wage at 45,000', () => {
    const r = calcSalary({ basic: 50000, housing: 10000, other: 0, nationality: 'saudi', membership: 'legacy' as const, employeeRateOverridePct: null, today: '2026-12-11' }, rules)
    expect(r.contributoryWage).toBe(45000)
    expect(r.capped).toBe(true)
    expect(r.deduction).toBeCloseTo(4387.5)
  })

  it('deducts nothing for non-Saudis and charges the employer 2%', () => {
    const r = calcSalary({ basic: 8000, housing: 2000, other: 800, nationality: 'non-saudi', membership: 'legacy' as const, employeeRateOverridePct: null, today: '2026-12-11' }, rules)
    expect(r.deduction).toBe(0)
    expect(r.net).toBe(10800)
    expect(r.employerShare).toBeCloseTo(200)
  })

  it('uses the gradual schedule for new members', () => {
    const base = { basic: 10000, housing: 0, other: 0, nationality: 'saudi' as const, membership: 'new' as const, employeeRateOverridePct: null }
    expect(calcSalary({ ...base, today: '2025-06-30' }, rules).annuityPct).toBe(9)
    expect(calcSalary({ ...base, today: '2025-07-01' }, rules).annuityPct).toBe(9.5)
    expect(calcSalary({ ...base, today: '2026-12-11' }, rules).annuityPct).toBe(10)
    expect(calcSalary({ ...base, today: '2026-12-11' }, rules).deduction).toBeCloseTo(1075)
  })

  it('lets the user override the employee rate', () => {
    const r = calcSalary({ basic: 10000, housing: 0, other: 0, nationality: 'saudi', membership: 'legacy', employeeRateOverridePct: 5, today: '2026-12-11' }, rules)
    expect(r.deduction).toBeCloseTo(500)
    expect(r.officialEmployeePct).toBeCloseTo(9.75)
  })
})
