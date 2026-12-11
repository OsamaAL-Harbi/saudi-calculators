import { useMemo } from 'react'
import { CALCULATORS, type CalculatorMeta } from '@/features/registry'
import { useSiteConfig } from './useSiteConfig'

export interface VisibleCalculator extends CalculatorMeta {
  isPinned: boolean
}

/** Calculators an admin has not hidden, pinned ones first, then by the admin's order. */
export function useVisibleCalculators(): VisibleCalculator[] {
  const { calculators } = useSiteConfig()
  return useMemo(() => {
    const flags = new Map(calculators.map((c) => [c.slug, c]))
    return CALCULATORS.filter((c) => !flags.get(c.slug)?.isHidden)
      .map((c) => ({ ...c, isPinned: flags.get(c.slug)?.isPinned ?? false }))
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || (flags.get(a.slug)?.sortOrder ?? 0) - (flags.get(b.slug)?.sortOrder ?? 0))
  }, [calculators])
}
