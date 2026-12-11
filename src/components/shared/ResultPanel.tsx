import { useState } from 'react'
import { useCopy } from '@/hooks/useCopy'
import { shareUrl } from '@/hooks/usePersistedForm'
import { useSaved } from '@/hooks/useSaved'
import { formatAmount } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { CalculatorSlug } from '@/types/rules'

export interface BarSegment {
  value: number
  color: 'a' | 'b'
}
export interface LegendItem {
  label: string
  color: 'a' | 'b'
}
export interface ResultLine {
  label: string
  value: string
  highlight?: boolean
  /** Set for values that are text rather than a bare number, so they read in the page's direction. */
  text?: boolean
}

interface Props {
  id: string
  calculator: CalculatorSlug
  path: string
  label: string
  amount: number
  note: string
  segments: BarSegment[]
  legend: LegendItem[]
  lines: ResultLine[]
  copyText: string
  inputs: Record<string, string>
}

const SWATCH = { a: 'bg-series-a', b: 'bg-series-b' } as const
const actionClass = 'min-h-[44px] rounded-sm px-[18px] py-2 text-[15px] font-bold'

export function ResultPanel({ id, calculator, path, label, amount, note, segments, legend, lines, copyText, inputs }: Props) {
  const { t, dir } = useI18n()
  const result = useCopy()
  const link = useCopy()
  const { add } = useSaved()
  const [saved, setSaved] = useState(false)
  const total = segments.reduce((sum, s) => sum + Math.max(s.value, 0), 0) || 1
  const url = shareUrl(path, inputs)

  const share = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: label, text: copyText, url })
        return
      } catch {
        /* cancelled or refused: fall back to copying */
      }
    }
    await link.copy(url)
  }

  return (
    <section aria-labelledby={`${id}-label`} className="flex flex-col rounded-lg bg-result p-[clamp(18px,3vw,28px)] text-result-ink">
      <h2 id={`${id}-label`} className="m-0 text-[15px] font-normal opacity-80">
        {label}
      </h2>
      <div aria-live="polite">
        <p id={`${id}-out`} dir="ltr" className={`my-1.5 font-num text-[clamp(38px,7vw,64px)] font-bold leading-[1.05] ${dir === 'rtl' ? 'text-right' : 'text-left'}`}>
          {dir === 'rtl' ? (
            <>
              {formatAmount(amount)} <span className="font-sans text-xl font-medium">{t('currency')}</span>
            </>
          ) : (
            <>
              <span className="font-sans text-xl font-medium">{t('currency')}</span> {formatAmount(amount)}
            </>
          )}
        </p>
        <p id={`${id}-note`} className="mb-[18px] mt-0 text-[15px] opacity-85">
          {note}
        </p>
      </div>

      <div aria-hidden="true" className="my-1.5 flex h-3.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-result-ink)_20%,transparent)]">
        {segments.map((s, i) => (
          <i key={i} className={`bar-seg block h-full ${SWATCH[s.color]}`} style={{ width: `${(Math.max(s.value, 0) / total) * 100}%` }} />
        ))}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-3.5 p-0 text-[13px] opacity-85">
        {legend.map((l) => (
          <li key={l.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`inline-block size-2.5 rounded-[3px] ${SWATCH[l.color]}`} />
            {l.label}
          </li>
        ))}
      </ul>

      <dl id={`${id}-lines`} className="m-0 mt-[18px] border-t border-[color-mix(in_srgb,var(--color-result-ink)_25%,transparent)]">
        {lines.map((l) => (
          <div key={l.label} className="flex justify-between gap-3 border-b border-[color-mix(in_srgb,var(--color-result-ink)_18%,transparent)] py-2.5 text-[15px]">
            <dt>{l.label}</dt>
            <dd dir={l.text ? undefined : 'ltr'} className={`m-0 font-num font-bold ${l.text ? 'text-end' : 'whitespace-nowrap'} ${l.highlight ? 'text-accent' : ''}`}>
              {l.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => void result.copy(copyText)} className={`${actionClass} bg-accent text-accent-ink`}>
          {result.state === 'copied' ? t('result.copied') : result.state === 'failed' ? t('result.copyFailed') : t('result.copy')}
        </button>
        <button type="button" onClick={() => void share()} className={`${actionClass} border-2 border-result-ink`}>
          {link.state === 'copied' ? t('result.linkCopied') : t('result.share')}
        </button>
        <button type="button" onClick={() => void link.copy(url)} className={`${actionClass} border-2 border-result-ink`}>
          {link.state === 'copied' ? t('result.linkCopied') : t('result.copyLink')}
        </button>
        <button
          type="button"
          disabled={saved}
          onClick={() => {
            add({ calculator, amount, inputs })
            setSaved(true)
          }}
          className={`${actionClass} border-2 border-result-ink disabled:opacity-70`}
        >
          {saved ? t('result.saved') : t('result.save')}
        </button>
      </div>
    </section>
  )
}
