import { DEFAULT_RULES } from '@/services/rulesService'
import { calcVat } from './logic'

const rules = DEFAULT_RULES.vat

describe('calcVat', () => {
  it('extracts 15% from a gross amount', () => {
    const r = calcVat(1150, 'extract', rules)
    expect(r.net).toBeCloseTo(1000)
    expect(r.tax).toBeCloseTo(150)
    expect(r.total).toBeCloseTo(1150)
  })

  it('adds 15% to a net amount', () => {
    const r = calcVat(1000, 'add', rules)
    expect(r.tax).toBeCloseTo(150)
    expect(r.total).toBeCloseTo(1150)
  })
})
