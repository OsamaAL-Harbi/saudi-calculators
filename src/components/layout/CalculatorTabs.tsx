import { NavLink } from 'react-router-dom'
import { CALCULATORS } from '@/features/registry'

export function CalculatorTabs() {
  return (
    <nav aria-label="الحاسبات" className="mb-5 flex gap-2 overflow-x-auto pb-1">
      {CALCULATORS.map((c) => (
        <NavLink
          key={c.slug}
          to={c.path}
          className={({ isActive }) =>
            `flex min-h-[44px] flex-none items-center rounded-full border-2 border-ink px-[18px] py-2.5 font-medium no-underline ${
              isActive ? 'bg-ink text-bg' : 'text-ink'
            }`
          }
        >
          {c.label}
        </NavLink>
      ))}
    </nav>
  )
}
