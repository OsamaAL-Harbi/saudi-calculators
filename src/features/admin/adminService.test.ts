import { csvCell, DomainSchema, NewSourceSchema, parseRuleValue, toCsv } from './adminService'

describe('admin CSV export', () => {
  it('quotes cells and neutralises spreadsheet formulas', () => {
    expect(csvCell('plain')).toBe('"plain"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
    expect(csvCell('+1')).toBe('"\'+1"')
    expect(csvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"')
    expect(csvCell(null)).toBe('""')
    expect(csvCell({ a: 1 })).toBe('"{""a"":1}"')
  })
  it('writes a header row', () => {
    expect(toCsv([]).split('\r\n')[0]).toBe('id,created_at,actor,action,table_name,record_id,old_data,new_data')
  })
})

describe('rule value validation', () => {
  it('accepts values that match the rule shape', () => {
    expect(parseRuleValue('vat.rate', '0.15')).toBe(0.15)
  })
  it('rejects bad JSON, unknown keys and out-of-range values', () => {
    expect(() => parseRuleValue('vat.rate', 'abc')).toThrow()
    expect(() => parseRuleValue('nope.key', '1')).toThrow()
    expect(() => parseRuleValue('vat.rate', '5')).toThrow()
    expect(() => parseRuleValue('eos.resignation', '[{"minYears":5,"factor":1},{"minYears":2,"factor":0.3}]')).toThrow()
  })
})

describe('source whitelist checks in the admin forms', () => {
  const base = {
    slug: 'new-src',
    domain: 'zatca.gov.sa',
    name_ar: 'مصدر',
    name_en: 'Source',
    short_ar: 'هيئة',
    short_en: 'ZATCA',
    homepage_url: 'https://zatca.gov.sa/ar',
    check_url: 'https://zatca.gov.sa/ar/x.pdf',
    fetch_method: 'page_hash',
  }
  it('accepts https gov.sa links', () => expect(NewSourceSchema.safeParse(base).success).toBe(true))
  it('rejects non-government or plain http links', () => {
    expect(NewSourceSchema.safeParse({ ...base, check_url: 'https://zatca.gov.sa.evil.com/x' }).success).toBe(false)
    expect(NewSourceSchema.safeParse({ ...base, check_url: 'http://zatca.gov.sa/x' }).success).toBe(false)
    expect(NewSourceSchema.safeParse({ ...base, homepage_url: 'https://example.com' }).success).toBe(false)
  })
  it('allows only gov.sa domains in the whitelist', () => {
    expect(DomainSchema.safeParse({ domain: 'mof.gov.sa', entity_ar: 'وزارة', entity_en: 'Ministry' }).success).toBe(true)
    expect(DomainSchema.safeParse({ domain: 'gov.sa.example.com', entity_ar: 'x x', entity_en: 'x x' }).success).toBe(false)
  })
})
