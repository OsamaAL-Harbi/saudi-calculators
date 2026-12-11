export interface CalculatorMeta {
  slug: string
  path: string
  label: string
  /** Hash used by the first single-page version; kept so old links still open the right calculator. */
  legacyHash: string
}

export const CALCULATORS: CalculatorMeta[] = [
  { slug: 'end-of-service', path: '/end-of-service', label: 'مكافأة نهاية الخدمة', legacyHash: 'eos' },
  { slug: 'zakat', path: '/zakat', label: 'الزكاة', legacyHash: 'zakat' },
  { slug: 'salary', path: '/salary', label: 'الراتب بعد التأمينات', legacyHash: 'salary' },
  { slug: 'vat', path: '/vat', label: 'ضريبة القيمة المضافة', legacyHash: 'vat' },
]

export const DEFAULT_PATH = '/end-of-service'
