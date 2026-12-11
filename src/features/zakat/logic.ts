import type { ZakatRules } from '@/types/rules'

export type ZakatYear = 'hijri' | 'gregorian'

export interface ZakatInput {
  cash: number
  gold: number
  investments: number
  receivables: number
  debts: number
  goldPricePerGram: number
  /** 0 when not given: the nisab is then based on gold only. */
  silverPricePerGram: number
  year: ZakatYear
}

export type ZakatStatus = 'no-price' | 'due' | 'below-nisab'

export interface ZakatResult {
  assets: number
  net: number
  nisabGold: number
  nisabSilver: number | null
  nisab: number
  rate: number
  zakat: number
  status: ZakatStatus
}

/** ZATCA individuals' guide: the nisab for money is the lower of the gold and silver nisab. */
export function calcZakat(input: ZakatInput, rules: ZakatRules): ZakatResult {
  const assets = input.cash + input.gold + input.investments + input.receivables
  const net = Math.max(assets - input.debts, 0)
  const nisabGold = rules.nisabGoldGrams * input.goldPricePerGram
  const nisabSilver =
    rules.nisabSilverGrams !== null && input.silverPricePerGram > 0 ? rules.nisabSilverGrams * input.silverPricePerGram : null
  const nisab = nisabSilver !== null && nisabGold > 0 ? Math.min(nisabGold, nisabSilver) : nisabGold
  const rate = input.year === 'gregorian' && rules.rateGregorian !== null ? rules.rateGregorian : rules.rateHijri
  const status: ZakatStatus = nisab <= 0 ? 'no-price' : net >= nisab ? 'due' : 'below-nisab'
  return { assets, net, nisabGold, nisabSilver, nisab, rate, zakat: status === 'due' ? net * rate : 0, status }
}
