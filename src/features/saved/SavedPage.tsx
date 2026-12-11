import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { CALCULATORS } from '@/features/registry'
import { shareUrl } from '@/hooks/usePersistedForm'
import { useSaved } from '@/hooks/useSaved'
import { useSeo } from '@/hooks/useSeo'
import { formatDate } from '@/lib/dates'
import { formatAmount } from '@/lib/format'
import { useI18n } from '@/lib/i18n'

export default function SavedPage() {
  const { t, lang } = useI18n()
  const { list, remove, clear } = useSaved()
  const [confirming, setConfirming] = useState(false)
  useSeo({ title: t('saved.title'), description: t('saved.lead'), path: '/saved', noindex: true })

  return (
    <>
      <h1 className="m-0 mb-2 text-[clamp(28px,5vw,44px)] font-bold leading-[1.1]">{t('saved.title')}</h1>
      <p className="m-0 mb-5 text-soft">{t('saved.lead')}</p>
      {list.length === 0 ? (
        <Panel>
          <p className="m-0">{t('saved.empty')}</p>
        </Panel>
      ) : (
        <>
          <ul className="m-0 grid list-none gap-3 p-0">
            {list.map((s) => {
              const meta = CALCULATORS.find((c) => c.slug === s.calculator)
              if (!meta) return null
              const url = new URL(shareUrl(meta.path, s.inputs))
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-line bg-card p-4">
                  <div className="min-w-0 flex-1">
                    <p className="m-0 font-bold">{t(meta.label)}</p>
                    <p className="m-0 text-[13px] text-soft">{t('saved.at', { date: formatDate(s.savedAt.slice(0, 10), lang) })}</p>
                  </div>
                  <p className="m-0 font-num text-xl font-bold">
                    {formatAmount(s.amount)} <span className="text-[14px] font-normal">{t('currency')}</span>
                  </p>
                  <div className="flex gap-2">
                    <Link to={`${url.pathname}${url.search}`} className="inline-flex min-h-[44px] items-center rounded-sm bg-ink px-4 font-bold text-bg no-underline">
                      {t('saved.open')}
                    </Link>
                    <Button variant="ghost" onClick={() => remove(s.id)} aria-label={`${t('saved.remove')}: ${t(meta.label)}`}>
                      {t('saved.remove')}
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="mt-5">
            {confirming ? (
              <div role="alertdialog" aria-labelledby="clear-q" className="flex flex-wrap items-center gap-3">
                <p id="clear-q" className="m-0">
                  {t('saved.confirmClear')}
                </p>
                <Button
                  variant="danger"
                  onClick={() => {
                    clear()
                    setConfirming(false)
                  }}
                >
                  {t('saved.yes')}
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)} autoFocus>
                  {t('saved.no')}
                </Button>
              </div>
            ) : (
              <Button variant="ghost" onClick={() => setConfirming(true)}>
                {t('saved.clear')}
              </Button>
            )}
          </div>
        </>
      )}
    </>
  )
}
