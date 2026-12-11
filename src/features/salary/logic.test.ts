import { DEFAULT_RULES } from '@/services/rulesService'
import { calcSalary } from './logic'

const rules = DEFAULT_RULES.gosi

describe('calcSalary', () => {
  it('matches the first version for the sample inputs', () => {
    const r = calcSalary({ basic: 8000, housing: 2000, other: 800, nationality: 'saudi', employeeRatePct: 9.75 }, rules)
    expect(r.gross).toBe(10800)
    expect(r.deduction).toBeCloseTo(975)
    expect(r.net).toBeCloseTo(9825)
    expect(r.employerShare).toBeCloseTo(1175)
  })

  it('caps the contributory wage at 45,000', () => {
    const r = calcSalary({ basic: 50000, housing: 10000, other: 0, nationality: 'saudi', employeeRatePct: 9.75 }, rules)
    expect(r.contributoryWage).toBe(45000)
    expect(r.capped).toBe(true)
    expect(r.deduction).toBeCloseTo(4387.5)
  })

  it('deducts nothing for non-Saudis and charges the employer 2%', () => {
    const r = calcSalary({ basic: 8000, housing: 2000, other: 800, nationality: 'non-saudi', employeeRatePct: 9.75 }, rules)
    expect(r.deduction).toBe(0)
    expect(r.net).toBe(10800)
    expect(r.employerShare).toBeCloseTo(200)
  })
})
