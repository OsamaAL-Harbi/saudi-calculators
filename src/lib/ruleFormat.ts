import type { Citation } from '@/types/rules'
import type { TFn } from './i18n'
import { formatAmount } from './format'

/** Shows a rule's value in words a reader understands, in the page's language. */
export function formatRuleValue(c: Citation, lang: 'ar' | 'en', t: TFn): string {
  const v = c.value
  const num = typeof v === 'number' ? v : null
  switch (c.unit) {
    case 'fraction':
      return num === null ? '' : `${+(num * 100).toFixed(4)}%`
    case 'percent':
      return num === null ? '' : `${num}%`
    case 'sar':
      return num === null ? '' : `${formatAmount(num)} ${t('currency')}`
    case 'grams':
      return num === null ? '' : lang === 'ar' ? `${num} غرام` : `${num} g`
    case 'years':
      return num === null ? '' : lang === 'ar' ? `${num} سنوات` : `${num} years`
    case 'months_per_year':
      return num === null ? '' : lang === 'ar' ? `${num} شهر عن كل سنة` : `${num} month(s) per year`
    case 'brackets':
      return Array.isArray(v)
        ? v
            .map((b: { minYears: number; factor: number }) =>
              lang === 'ar' ? `${b.minYears}+ سنة: ${Math.round(b.factor * 100)}%` : `${b.minYears}+ yrs: ${Math.round(b.factor * 100)}%`,
            )
            .join(' · ')
        : ''
    case 'schedule':
      return Array.isArray(v)
        ? v.map((s: { from: string; pct: number }) => (lang === 'ar' ? `من ${s.from}: ${s.pct}%` : `from ${s.from}: ${s.pct}%`)).join(' · ')
        : ''
    default:
      return typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v)
  }
}
