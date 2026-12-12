import type { ReactNode } from 'react'
import { Panel } from '@/components/ui/Panel'
import { Skeleton } from '@/components/ui/Skeleton'
import { useRules } from '@/hooks/useRules'
import { useI18n } from '@/lib/i18n'
import type { CalculatorSlug, Rules, RuleSet } from '@/types/rules'
import { AdSlot } from './AdSlot'
import { SourcesPanel } from './SourcesPanel'

const GRID = 'grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]'

/**
 * Loads the official rules, then renders the calculator with its sources underneath.
 * If a required figure has no official source, the calculator is paused rather than guessing.
 */
export function CalculatorShell<K extends keyof Rules>({
  calculator,
  pick,
  children,
}: {
  calculator: CalculatorSlug
  pick: K
  children: (rules: NonNullable<Rules[K]>, ruleSet: RuleSet) => ReactNode
}) {
  const { t } = useI18n()
  const { data, isPending, isError, refetch } = useRules()

  if (isPending) {
    return (
      <div className={GRID} aria-busy="true">
        <span className="sr-only">{t('loading.rules')}</span>
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-[420px]" />
      </div>
    )
  }
  if (isError) {
    return (
      <Panel>
        <p role="alert" className="m-0">
          {t('loadError.rules')}
        </p>
        <button type="button" onClick={() => void refetch()} className="mt-3 min-h-[44px] rounded-sm bg-ink px-4 text-bg">
          {t('rules.retry')}
        </button>
      </Panel>
    )
  }
  const rules = data.rules[pick]
  if (rules === null) {
    return (
      <Panel>
        <p role="status" className="m-0">
          {t('calc.unavailable')}
        </p>
      </Panel>
    )
  }
  return (
    <div className={GRID}>
      {children(rules as NonNullable<Rules[K]>, data)}
      <AdSlot placement="calculator" />
      <SourcesPanel ruleSet={data} calculator={calculator} />
    </div>
  )
}

export function FormPanel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Panel>
      <form onSubmit={(e) => e.preventDefault()} noValidate>
        <h2 className="m-0 mb-1 text-2xl font-bold">{title}</h2>
        <p className="m-0 mb-4 text-[15px] text-soft">{description}</p>
        {children}
      </form>
    </Panel>
  )
}

export function TwoCols({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">{children}</div>
}
