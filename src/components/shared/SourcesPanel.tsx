import { useI18n } from '@/lib/i18n'
import { formatDate } from '@/lib/dates'
import { formatRuleValue } from '@/lib/ruleFormat'
import type { CalculatorSlug, Citation, RuleSet } from '@/types/rules'
import { EntityBadge } from './EntityBadge'

/** The official source behind every figure the calculator uses, with a direct link. */
export function SourcesPanel({ ruleSet, calculator }: { ruleSet: RuleSet; calculator: CalculatorSlug }) {
  const { t, lang } = useI18n()
  const cites = ruleSet.citations.filter((c) => c.calculator === calculator)
  const groups = new Map<string, Citation[]>()
  for (const c of cites) groups.set(c.url, [...(groups.get(c.url) ?? []), c])

  return (
    <section aria-labelledby={`src-${calculator}`} className="col-span-full rounded-lg border-2 border-line bg-card p-[clamp(16px,3vw,24px)]">
      <h2 id={`src-${calculator}`} className="m-0 mb-3 text-lg font-bold">
        {t('sources.title')}
      </h2>
      {ruleSet.origin === 'snapshot' && (
        <p className="m-0 mb-3 text-[13px] text-soft">{t('sources.snapshot', { date: formatDate(ruleSet.snapshotDate, lang) })}</p>
      )}
      <ul className="m-0 grid list-none gap-4 p-0">
        {[...groups.entries()].map(([url, items]) => {
          const first = items[0]
          if (!first) return null
          return (
            <li key={url} className="grid gap-2 border-t border-line pt-4 first:border-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-3">
                <EntityBadge short={first.sourceShortEn} />
                <div className="min-w-0 flex-1">
                  <p className="m-0 font-bold">{lang === 'ar' ? first.sourceNameAr : first.sourceNameEn}</p>
                  <p className="m-0 text-[13px] text-soft" dir="ltr">
                    {first.domain}
                  </p>
                </div>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer external"
                  className="inline-flex min-h-[44px] items-center rounded-sm bg-ink px-4 text-[15px] font-bold text-bg no-underline"
                >
                  {t('sources.original')}
                  <span className="sr-only"> {t('sources.newTab')}</span>
                </a>
              </div>
              <dl className="m-0 grid gap-1 text-[14px]">
                {items.map((c) => (
                  <div key={c.key} className="flex flex-wrap justify-between gap-x-3">
                    <dt className="text-soft">
                      {lang === 'ar' ? c.labelAr : c.labelEn} — <span>{lang === 'ar' ? c.sectionAr : c.sectionEn}</span>
                    </dt>
                    <dd className="m-0 font-num font-bold">{formatRuleValue(c, lang, t)}</dd>
                  </div>
                ))}
              </dl>
              <p className="m-0 text-[13px] text-soft">
                {t('sources.published')}: {formatDate(first.publishedAt, lang)} ·{' '}
                {first.linkStatus === 'broken'
                  ? t('sources.broken')
                  : first.verifiedAt
                    ? `${t('sources.verified')}: ${formatDate(first.verifiedAt, lang)}`
                    : t('sources.notVerified')}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
