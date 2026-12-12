import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { AdSlot } from '@/components/shared/AdSlot'
import { EntityBadge } from '@/components/shared/EntityBadge'
import { Button } from '@/components/ui/Button'
import { inputClass, labelClass } from '@/components/ui/fieldStyles'
import { Panel } from '@/components/ui/Panel'
import { Skeleton } from '@/components/ui/Skeleton'
import { CALCULATORS } from '@/features/registry'
import { useRules } from '@/hooks/useRules'
import { useSeo } from '@/hooks/useSeo'
import { formatDate } from '@/lib/dates'
import { useI18n } from '@/lib/i18n'
import { formatRuleValue } from '@/lib/ruleFormat'
import { queryKeys } from '@/services/queryKeys'
import { distinctDomains, PAGE_SIZE, RateLimitedError, SearchParamsSchema, searchRules, type SearchParams } from '@/services/ruleSearchService'

const EMPTY: SearchParams = SearchParamsSchema.parse({})

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return v
}

export default function RulesPage() {
  const { t, lang } = useI18n()
  const rules = useRules()
  const [params, setParams] = useState<SearchParams>(EMPTY)
  const debounced = useDebounced(params)

  useSeo({ title: t('rules.title'), description: t('rules.lead'), path: '/sources' })

  const search = useQuery({
    queryKey: queryKeys.ruleSearch({ ...debounced, origin: rules.data?.origin }),
    queryFn: () => {
      if (!rules.data) throw new Error('rules not loaded')
      return searchRules(rules.data, SearchParamsSchema.parse(debounced))
    },
    enabled: rules.isSuccess,
    placeholderData: keepPreviousData,
    retry: (n, e) => !(e instanceof RateLimitedError) && n < 1,
  })

  const update = (patch: Partial<SearchParams>) => setParams((p) => ({ ...p, ...patch, page: patch.page ?? 1 }))
  const domains = rules.data ? distinctDomains(rules.data) : []
  const total = search.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <>
      <h1 className="m-0 mb-2 text-[clamp(28px,5vw,44px)] font-bold leading-[1.1]">{t('rules.title')}</h1>
      <p className="m-0 mb-5 max-w-[62ch] text-soft">{t('rules.lead')}</p>

      <Panel>
        <form role="search" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-1 gap-x-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="r-q" className={labelClass}>
              {t('rules.search')}
            </label>
            <input id="r-q" type="search" maxLength={100} value={params.q} onChange={(e) => update({ q: e.target.value })} className={inputClass} />
          </div>
          <div>
            <label htmlFor="r-entity" className={labelClass}>
              {t('rules.entity')}
            </label>
            <select id="r-entity" value={params.domain ?? ''} onChange={(e) => update({ domain: e.target.value || null })} className={inputClass}>
              <option value="">{t('rules.all')}</option>
              {domains.map((d) => (
                <option key={d.domain} value={d.domain}>
                  {lang === 'ar' ? d.nameAr : d.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="r-sector" className={labelClass}>
              {t('rules.sector')}
            </label>
            <select
              id="r-sector"
              value={params.calculator ?? ''}
              onChange={(e) => update({ calculator: CALCULATORS.find((c) => c.slug === e.target.value)?.slug ?? null })}
              className={inputClass}
            >
              <option value="">{t('rules.all')}</option>
              {CALCULATORS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {t(c.label)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="r-from" className={labelClass}>
              {t('rules.from')}
            </label>
            <input id="r-from" type="date" value={params.from ?? ''} onChange={(e) => update({ from: e.target.value || null })} className={inputClass} />
          </div>
          <div>
            <label htmlFor="r-to" className={labelClass}>
              {t('rules.to')}
            </label>
            <input id="r-to" type="date" value={params.to ?? ''} onChange={(e) => update({ to: e.target.value || null })} className={inputClass} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <Button variant="ghost" onClick={() => setParams(EMPTY)}>
              {t('rules.clear')}
            </Button>
            <span role="status" aria-live="polite" className="text-[15px] text-soft">
              {search.data ? t('rules.count', { n: total }) : ''}
            </span>
          </div>
        </form>
      </Panel>

      <div className="mt-5" aria-busy={search.isFetching}>
        {rules.isPending || (search.isPending && !search.isError) ? (
          <div className="grid gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : rules.isError || search.isError ? (
          <Panel>
            <p role="alert" className="m-0 mb-3">
              {search.error instanceof RateLimitedError ? t('rules.tooMany') : t('rules.error')}
            </p>
            <Button onClick={() => void (rules.isError ? rules.refetch() : search.refetch())}>{t('rules.retry')}</Button>
          </Panel>
        ) : search.data && search.data.items.length === 0 ? (
          <Panel>
            <p className="m-0">{t('rules.empty')}</p>
          </Panel>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {search.data?.items.map((c) => (
              <li key={c.key} className="rounded-lg border-2 border-line bg-card p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <EntityBadge short={c.sourceShortEn} />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 font-bold">{lang === 'ar' ? c.labelAr : c.labelEn}</p>
                    <p className="m-0 text-[14px] text-soft">
                      {lang === 'ar' ? c.sourceNameAr : c.sourceNameEn} — {lang === 'ar' ? c.sectionAr : c.sectionEn}
                    </p>
                  </div>
                  <p className="m-0 font-num text-lg font-bold">
                    <span className="sr-only">{t('rules.value')}: </span>
                    {formatRuleValue(c, lang, t)}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-soft">
                  <span>
                    {t('sources.published')}: {formatDate(c.publishedAt, lang)}
                    {' · '}
                    {c.linkStatus === 'broken'
                      ? t('sources.broken')
                      : c.verifiedAt
                        ? `${t('rules.verify')}: ${formatDate(c.verifiedAt, lang)}`
                        : t('sources.notVerified')}
                  </span>
                  <a href={c.url} target="_blank" rel="noopener noreferrer external" className="inline-flex min-h-[44px] items-center font-bold text-ink underline">
                    {t('sources.original')}
                    <span className="sr-only"> {t('sources.newTab')}</span>
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pages > 1 && (
        <nav aria-label={t('rules.page', { page: params.page, pages })} className="mt-5 flex items-center justify-center gap-3">
          <Button variant="ghost" disabled={params.page <= 1} onClick={() => update({ page: params.page - 1 })}>
            {t('rules.prev')}
          </Button>
          <span className="text-[15px]">{t('rules.page', { page: params.page, pages })}</span>
          <Button variant="ghost" disabled={params.page >= pages} onClick={() => update({ page: params.page + 1 })}>
            {t('rules.next')}
          </Button>
        </nav>
      )}
      <AdSlot placement="rules" />
    </>
  )
}
