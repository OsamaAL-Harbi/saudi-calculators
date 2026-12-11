import { daysBetween, parseIsoDay } from './dates'
import { formatAmount } from './format'
import { amountSchema, parseField, percentSchema } from './validation'

describe('dates', () => {
  it('counts calendar days', () => {
    expect(daysBetween('2019-03-01', '2026-12-01')).toBe(2832)
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2)
  })
  it('rejects impossible dates', () => {
    expect(parseIsoDay('2023-02-30')).toBeNull()
    expect(daysBetween('', '2024-01-01')).toBeNull()
  })
})

describe('formatAmount', () => {
  it('rounds to two decimals with separators', () => {
    expect(formatAmount(63106.849315)).toBe('63,106.85')
    expect(formatAmount(2000)).toBe('2,000')
  })
})

describe('validation', () => {
  it('treats empty as zero', () => {
    expect(parseField(amountSchema, '', 0)).toEqual({ value: 0, error: null })
  })
  it('rejects negatives with a message and falls back', () => {
    const r = parseField(amountSchema, '-5', 0)
    expect(r.value).toBe(0)
    expect(r.error).toBeTruthy()
  })
  it('limits percentages to 100', () => {
    expect(parseField(percentSchema, '120', 0).error).toBeTruthy()
    expect(parseField(percentSchema, '9.75', 0).value).toBe(9.75)
  })
})

describe('isAdminSegment', () => {
  it('matches only the path whose hash was built in', async () => {
    const { isAdminSegment } = await import('./adminPath')
    // sha256('ctrl-abc123def456ghi')
    const hash = 'cdb1860308997d162341ef2c9314bd479ec9a8a0f2d673c38cc3b200daed49db'
    expect(await isAdminSegment('ctrl-abc123def456ghi', hash)).toBe(true)
    expect(await isAdminSegment('ctrl-abc123def456ghi', '')).toBe(false)
    expect(await isAdminSegment('ctrl-abc123def456ghx', hash)).toBe(false)
    expect(await isAdminSegment('zakat', hash)).toBe(false)
  })
})
