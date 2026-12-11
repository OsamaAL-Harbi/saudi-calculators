import type { VatRules } from '@/types/rules'

export type VatMode = 'extract' | 'add'

export interface VatResult {
  net: number
  tax: number
  total: number
}

export function calcVat(amount: number, mode: VatMode, rules: VatRules): VatResult {
  const net = mode === 'extract' ? amount / (1 + rules.rate) : amount
  const tax = net * rules.rate
  return { net, tax, total: net + tax }
}
