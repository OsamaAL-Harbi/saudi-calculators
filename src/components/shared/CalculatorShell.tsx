import type { ReactNode } from 'react'
import { useRules } from '@/hooks/useRules'
import type { Rules } from '@/types/rules'
import { Skeleton } from '@/components/ui/Skeleton'
import { Panel } from '@/components/ui/Panel'

/** Loads the rules, then renders the two-column calculator layout. */
export function CalculatorShell({ children }: { children: (rules: Rules) => ReactNode }) {
  const { data, isPending, isError, refetch } = useRules()

  if (isPending) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]" aria-busy="true">
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-[420px]" />
      </div>
    )
  }
  if (isError) {
    return (
      <Panel>
        <p role="alert" className="m-0">ما قدرنا نحمّل النسب المعتمدة للحساب.</p>
        <button type="button" onClick={() => void refetch()} className="mt-3 min-h-[44px] rounded-sm bg-ink px-4 text-bg">
          حاول مرة ثانية
        </button>
      </Panel>
    )
  }
  return <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">{children(data)}</div>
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
