import { useCopy } from '@/hooks/useCopy'
import { formatAmount } from '@/lib/format'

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
  /** Set for values that are Arabic text rather than a bare number, so they read right to left. */
  text?: boolean
}

interface Props {
  id: string
  label: string
  amount: number
  note: string
  segments: BarSegment[]
  legend: LegendItem[]
  lines: ResultLine[]
  copyText: string
}

const SWATCH = { a: 'bg-series-a', b: 'bg-series-b' } as const
const COPY_LABEL = { idle: 'نسخ النتيجة', copied: 'تم النسخ', failed: 'ما قدرنا ننسخ' } as const

export function ResultPanel({ id, label, amount, note, segments, legend, lines, copyText }: Props) {
  const { state, copy } = useCopy()
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1

  return (
    <section aria-labelledby={`${id}-label`} className="flex flex-col rounded-lg bg-result p-[clamp(18px,3vw,28px)] text-result-ink">
      <h3 id={`${id}-label`} className="m-0 text-[15px] font-normal opacity-80">
        {label}
      </h3>
      <div aria-live="polite">
        <p
          id={`${id}-out`}
          dir="ltr"
          className="my-1.5 text-right font-num text-[clamp(38px,7vw,64px)] font-bold leading-[1.05]"
        >
          {formatAmount(amount)} <span className="font-sans text-xl font-medium">ريال</span>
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
            <dd dir={l.text ? 'rtl' : 'ltr'} className={`m-0 font-num font-bold ${l.text ? 'text-left' : 'whitespace-nowrap'} ${l.highlight ? 'text-accent' : ''}`}>
              {l.value}
            </dd>
          </div>
        ))}
      </dl>

      <button
        type="button"
        onClick={() => void copy(copyText)}
        className="mt-4 min-h-[44px] self-start rounded-sm bg-accent px-[18px] py-2 text-[15px] font-bold text-accent-ink"
      >
        {COPY_LABEL[state]}
      </button>
    </section>
  )
}
