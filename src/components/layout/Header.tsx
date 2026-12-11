import { Link, NavLink } from 'react-router-dom'
import { useTheme } from '@/hooks/useTheme'
import { useI18n } from '@/lib/i18n'

const NAV = [
  { to: '/', key: 'nav.home' },
  { to: '/sources', key: 'nav.sources' },
  { to: '/saved', key: 'nav.saved' },
  { to: '/about', key: 'nav.about' },
] as const

export function Header() {
  const { t, lang, setLang } = useI18n()
  const { pref, cycle } = useTheme()
  const themeLabel = t(pref === 'system' ? 'theme.system' : pref === 'light' ? 'theme.light' : 'theme.dark')

  return (
    <header className="bg-ink px-gutter py-3 text-bg">
      <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5 text-[22px] font-bold leading-none text-inherit no-underline">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-[9px] bg-accent font-num text-accent-ink">
            %
          </span>
          {t('site.name')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={cycle}
            aria-label={`${t('a11y.theme')}: ${themeLabel}`}
            className="min-h-[44px] rounded-full border-2 border-bg/40 px-3 text-[14px] font-medium"
          >
            {themeLabel}
          </button>
          <button
            type="button"
            lang={lang === 'ar' ? 'en' : 'ar'}
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            aria-label={t('a11y.languageLabel')}
            className="min-h-[44px] rounded-full border-2 border-bg/40 px-3 text-[14px] font-medium"
          >
            {t('a11y.language')}
          </button>
        </div>
        <nav aria-label={t('nav.main')} className="-mx-1 flex w-full gap-1 overflow-x-auto">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex min-h-[44px] flex-none items-center rounded-sm px-3 text-[15px] no-underline ${isActive ? 'bg-bg/15 font-bold text-bg' : 'text-bg/85'}`
              }
            >
              {t(n.key)}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
