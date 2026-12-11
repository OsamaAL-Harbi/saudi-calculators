import { DEFAULT_RULES } from '@/services/rulesService'
import { calcEndOfService, resignationFactor } from './logic'

const rules = DEFAULT_RULES.endOfService

describe('calcEndOfService', () => {
  it('matches the first version for 7y9m at 12,000 (contract end)', () => {
    const r = calcEndOfService({ days: 2832, wage: 12000, reason: 'end' }, rules)
    expect(r.firstPart).toBeCloseTo(30000, 6)
    expect(r.amount).toBeCloseTo(63106.849, 2)
    expect(r.wholeYears).toBe(7)
    expect(r.extraMonths).toBe(9)
    expect(r.outcome).toBe('full')
  })

  it('gives two thirds on resignation after 5–10 years', () => {
    const r = calcEndOfService({ days: 2832, wage: 12000, reason: 'resign' }, rules)
    expect(r.factor).toBeCloseTo(2 / 3)
    expect(r.amount).toBeCloseTo(42071.23, 2)
    expect(r.outcome).toBe('resign-two-thirds')
  })

  it('pays half a month per year up to five years', () => {
    expect(calcEndOfService({ days: 365 * 3, wage: 10000, reason: 'end' }, rules).amount).toBeCloseTo(15000)
  })

  it('pays nothing on resignation under two years, but full for art. 81/87', () => {
    expect(calcEndOfService({ days: 700, wage: 10000, reason: 'resign' }, rules).amount).toBe(0)
    expect(calcEndOfService({ days: 700, wage: 10000, reason: 'full' }, rules).amount).toBeGreaterThan(0)
  })

  it('treats negative days and wage as zero', () => {
    expect(calcEndOfService({ days: -50, wage: -1, reason: 'end' }, rules).amount).toBe(0)
  })
})

describe('resignationFactor', () => {
  it.each([
    [0, 0],
    [1.99, 0],
    [2, 1 / 3],
    [4.99, 1 / 3],
    [5, 2 / 3],
    [9.99, 2 / 3],
    [10, 1],
    [25, 1],
  ])('%s years → %s', (years, factor) => {
    expect(resignationFactor(years, rules)).toBeCloseTo(factor)
  })
})
