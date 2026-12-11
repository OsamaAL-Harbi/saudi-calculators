import type { ZakatRules } from '@/types/rules'

export type ZakatYear = 'hijri' | 'gregorian'

export interface ZakatInput {
  cash: number
  gold: number
  investments: number
  receivables: number
  debts: number
  goldPricePerGram: number
  year: ZakatYear
}

export type ZakatStatus = 'no-price' | 'due' | 'below-nisab'

export interface ZakatResult {
  assets: number
  net: number
  nisab: number
  rate: number
  zakat: number
  status: ZakatStatus
}

export function calcZakat(input: ZakatInput, rules: ZakatRules): ZakatResult {
  const assets = input.cash + input.gold + input.investments + input.receivables
  const net = Math.max(assets - input.debts, 0)
  const nisab = rules.nisabGoldGrams * input.goldPricePerGram
  const rate = input.year === 'hijri' ? rules.rateHijri : rules.rateGregorian
  const status: ZakatStatus = nisab <= 0 ? 'no-price' : net >= nisab ? 'due' : 'below-nisab'
  return { assets, net, nisab, rate, zakat: status === 'due' ? net * rate : 0, status }
}

export const STATUS_TEXT: Record<ZakatStatus, string> = {
  'no-price': 'اكتب سعر غرام الذهب عشان نحسب النصاب.',
  due: 'مالك بلغ النصاب، فتجب الزكاة إذا حال عليه الحول.',
  'below-nisab': 'مالك أقل من النصاب، فما عليك زكاة.',
}
