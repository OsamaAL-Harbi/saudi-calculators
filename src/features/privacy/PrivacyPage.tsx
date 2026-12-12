import { useSeo } from '@/hooks/useSeo'
import { useI18n } from '@/lib/i18n'
import type { DictKey } from '@/lib/i18n/ar'

const SECTIONS = ['calc', 'saved', 'stats', 'ads', 'choices', 'changes'] as const

/** Google's own pages, linked as required for sites that show AdSense ads. */
const GOOGLE_LINKS = [
  { href: 'https://adssettings.google.com/', label: 'privacy.link.adsSettings' },
  { href: 'https://policies.google.com/technologies/partner-sites', label: 'privacy.link.partners' },
] as const

export default function PrivacyPage() {
  const { t } = useI18n()
  useSeo({ title: t('privacy.title'), description: t('privacy.lead'), path: '/privacy' })
  return (
    <article className="max-w-[70ch]">
      <h1 className="m-0 mb-2 text-[clamp(28px,5vw,44px)] font-bold leading-[1.1]">{t('privacy.title')}</h1>
      <p className="m-0 mb-1 text-lg text-soft">{t('privacy.lead')}</p>
      <p className="m-0 mb-6 text-[14px] text-soft">{t('privacy.updated')}</p>
      {SECTIONS.map((s) => (
        <section key={s} className="mb-6">
          <h2 className="m-0 mb-2 text-xl font-bold">{t(`privacy.h.${s}` as DictKey)}</h2>
          <p className="m-0">{t(`privacy.p.${s}` as DictKey)}</p>
          {s === 'choices' && (
            <ul className="mt-2 list-none p-0">
              {GOOGLE_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noopener noreferrer external" className="inline-flex min-h-[44px] items-center font-bold text-ink underline">
                    {t(l.label)}
                    <span className="sr-only"> {t('sources.newTab')}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  )
}
