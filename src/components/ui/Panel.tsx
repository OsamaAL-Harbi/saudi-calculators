import type { ReactNode } from 'react'

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-lg bg-card p-[clamp(18px,3vw,28px)] ${className}`}>{children}</div>
}
