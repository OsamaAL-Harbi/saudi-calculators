import { DEFAULT_RULES } from '@/services/rulesService'
import { calcZakat } from './logic'

const rules = DEFAULT_RULES.zakat
const base = { cash: 60000, gold: 10000, investments: 15000, receivables: 0, debts: 5000, goldPricePerGram: 420, year: 'hijri' as const }

describe('calcZakat', () => {
  it('matches the first version for the sample inputs', () => {
    const r = calcZakat(base, rules)
    expect(r.net).toBe(80000)
    expect(r.nisab).toBe(35700)
    expect(r.zakat).toBe(2000)
    expect(r.status).toBe('due')
  })

  it('uses 2.5775% for a Gregorian year', () => {
    expect(calcZakat({ ...base, year: 'gregorian' }, rules).zakat).toBeCloseTo(2062)
  })

  it('is zero below the nisab', () => {
    const r = calcZakat({ ...base, cash: 10000, gold: 0, investments: 0 }, rules)
    expect(r.status).toBe('below-nisab')
    expect(r.zakat).toBe(0)
  })

  it('needs a gold price', () => {
    expect(calcZakat({ ...base, goldPricePerGram: 0 }, rules).status).toBe('no-price')
  })

  it('never lets debts push wealth below zero', () => {
    expect(calcZakat({ ...base, debts: 1e6 }, rules).net).toBe(0)
  })
})
