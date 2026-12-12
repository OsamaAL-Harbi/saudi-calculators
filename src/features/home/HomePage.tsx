import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AdSlot } from '@/components/shared/AdSlot'
import { useSeo } from '@/hooks/useSeo'
import { useSiteConfig } from '@/hooks/useSiteConfig'
import { useVisibleCalculators } from '@/hooks/useVisibleCalculators'
import { env } from '@/lib/env'
import { useI18n } from '@/lib/i18n'
import { inputClass, labelClass } from '@/components/ui/fieldStyles'
import { normalizeSearch } from '@/lib/text'

export default function HomePage() {
  const { t, lang } = useI18n()
  const { texts } = useSiteConfig()
  const calculators = useVisibleCalculators()
  const [q, setQ] = useState('')
  const lead = (lang === 'ar' ? texts.hero_ar : texts.hero_en) || t('hero.lead')

  useSeo({
    title: t('site.name'),
    description: t('seo.home'),
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: t('site.name'),
      description: t('seo.home'),
      inLanguage: lang,
      ...(env.siteUrl ? { url: env.siteUrl } : {}),
    },
  })

  const shown = useMemo(() => {
    const words = normalizeSearch(q).split(/\s+/).filter(Boolean)
    if (words.length === 0) return calculators
    return calculators.filter((c) => {
      const hay = normalizeSearch(`${t(c.label)} ${t(c.title)} ${t(c.description)} ${c.keywords}`)
      return words.every((w) => hay.includes(w))
    })
  }, [calculators, q, t])

  return (
    <>
      <h1 className="m-0 mb-2 text-[clamp(30px,6vw,52px)] font-bold leading-[1.1]">{t('hero.title')}</h1>
      <p className="m-0 mb-6 max-w-[62ch] text-soft">{lead}</p>
      <div role="search" className="mb-6 max-w-xl">
        <label htmlFor="home-q" className={labelClass}>
          {t('home.search')}
        </label>
        <input
          id="home-q"
          type="search"
          value={q}
          maxLength={60}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('home.searchPlaceholder')}
          className={inputClass}
          aria-controls="home-list"
        />
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {shown.length === 0 ? t('home.noResults') : ''}
      </p>
      {shown.length === 0 ? (
        <p className="text-soft">{t('home.noResults')}</p>
      ) : (
        <ul id="home-list" className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
          {shown.map((c) => (
            <li key={c.slug}>
              <Link
                to={c.path}
                className="flex h-full flex-col gap-2 rounded-lg border-2 border-line bg-card p-5 text-ink no-underline transition-colors hover:border-ink focus-visible:border-ink"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-xl font-bold">{t(c.label)}</span>
                  {c.isPinned && <span className="rounded-sm bg-accent px-2 py-0.5 text-[13px] font-bold text-accent-ink">{t('home.pinned')}</span>}
                </span>
                <span className="text-[15px] text-soft">{t(c.description)}</span>
                <span className="mt-auto pt-2 text-[15px] font-bold underline">{t('home.open')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {shown.length > 0 && <AdSlot placement="home" />}
    </>
  )
}
