import { NavLink } from 'react-router-dom'
import { useVisibleCalculators } from '@/hooks/useVisibleCalculators'
import { useI18n } from '@/lib/i18n'

export function CalculatorTabs() {
  const { t } = useI18n()
  const calcs = useVisibleCalculators()
  return (
    <nav aria-label={t('nav.calculators')} className="mb-5 flex gap-2 overflow-x-auto pb-1">
      {calcs.map((c) => (
        <NavLink
          key={c.slug}
          to={c.path}
          className={({ isActive }) =>
            `flex min-h-[44px] flex-none items-center rounded-full border-2 border-ink px-[18px] py-2.5 font-medium no-underline ${
              isActive ? 'bg-ink text-bg' : 'text-ink'
            }`
          }
        >
          {t(c.label)}
        </NavLink>
      ))}
    </nav>
  )
}
