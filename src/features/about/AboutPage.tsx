import { Link } from 'react-router'
import { AdSlot } from '@/components/shared/AdSlot'
import { useSeo } from '@/hooks/useSeo'
import { useI18n } from '@/lib/i18n'
import type { DictKey } from '@/lib/i18n/ar'
import { WHITELIST } from '@/services/rulesService'

const SECTIONS = ['rule', 'check', 'ai', 'stale', 'privacy', 'limits', 'report'] as const

export default function AboutPage() {
  const { t } = useI18n()
  useSeo({ title: t('about.title'), description: t('about.lead'), path: '/about' })
  return (
    <article className="max-w-[70ch]">
      <h1 className="m-0 mb-2 text-[clamp(28px,5vw,44px)] font-bold leading-[1.1]">{t('about.title')}</h1>
      <p className="m-0 mb-6 text-lg text-soft">{t('about.lead')}</p>
      {SECTIONS.map((s) => (
        <section key={s} className="mb-6">
          <h2 className="m-0 mb-2 text-xl font-bold">{t(`about.h.${s}` as DictKey)}</h2>
          <p className="m-0">{t(`about.p.${s}` as DictKey)}</p>
          {s === 'rule' && (
            <ul className="mt-2 flex list-none flex-wrap gap-2 p-0" aria-label="whitelist">
              {WHITELIST.map((d) => (
                <li key={d} dir="ltr" className="rounded-sm border border-line px-2 py-0.5 font-num text-[14px]">
                  {d}
                </li>
              ))}
            </ul>
          )}
          {s === 'privacy' && (
            <Link to="/privacy" className="mt-2 inline-flex min-h-[44px] items-center font-bold text-ink underline">
              {t('nav.privacy')}
            </Link>
          )}
          {s === 'report' && (
            <Link to="/sources" className="mt-2 inline-flex min-h-[44px] items-center font-bold text-ink underline">
              {t('nav.sources')}
            </Link>
          )}
        </section>
      ))}
      <AdSlot placement="about" />
    </article>
  )
}
