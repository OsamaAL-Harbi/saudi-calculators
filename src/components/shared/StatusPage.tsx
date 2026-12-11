import type { ReactNode } from 'react'
import { Panel } from '@/components/ui/Panel'

export function StatusPage({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Panel>
      <h1 className="m-0 mb-2 text-[clamp(26px,4vw,36px)] font-bold">{title}</h1>
      <p className="m-0 mb-4 text-soft">{body}</p>
      {action}
    </Panel>
  )
}
