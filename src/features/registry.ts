import type { DictKey } from '@/lib/i18n/ar'
import type { CalculatorSlug } from '@/types/rules'

export interface CalculatorMeta {
  slug: CalculatorSlug
  path: string
  label: DictKey
  title: DictKey
  description: DictKey
  /** Hash used by the first single-page version; kept so old links still open the right calculator. */
  legacyHash: string
  keywords: string
}

export const CALCULATORS: CalculatorMeta[] = [
  { slug: 'end-of-service', path: '/end-of-service', label: 'calc.end-of-service', title: 'calc.end-of-service.title', description: 'calc.end-of-service.desc', legacyHash: 'eos', keywords: 'نهاية الخدمة مكافاه استقاله نظام العمل end of service gratuity resignation labor' },
  { slug: 'zakat', path: '/zakat', label: 'calc.zakat', title: 'calc.zakat.title', description: 'calc.zakat.desc', legacyHash: 'zakat', keywords: 'زكاه نصاب ذهب فضه مال zakat nisab gold silver' },
  { slug: 'salary', path: '/salary', label: 'calc.salary', title: 'calc.salary.title', description: 'calc.salary.desc', legacyHash: 'salary', keywords: 'راتب تامينات اجتماعيه صافي خصم ساند salary gosi net deduction' },
  { slug: 'vat', path: '/vat', label: 'calc.vat', title: 'calc.vat.title', description: 'calc.vat.desc', legacyHash: 'vat', keywords: 'ضريبه القيمه المضافه 15 vat tax' },
]

export const STATIC_PAGES = ['/', '/sources', '/saved', '/about', '/privacy'] as const

export function calculatorMeta(slug: CalculatorSlug): CalculatorMeta {
  const meta = CALCULATORS.find((c) => c.slug === slug)
  if (!meta) throw new Error(`unknown calculator ${slug}`)
  return meta
}
