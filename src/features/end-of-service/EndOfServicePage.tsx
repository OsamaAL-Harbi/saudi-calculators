import { CalculatorPage } from '@/components/layout/CalculatorPage'
import { CalculatorShell, FormPanel, TwoCols } from '@/components/shared/CalculatorShell'
import { ResultPanel } from '@/components/shared/ResultPanel'
import { DateField } from '@/components/ui/DateField'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { daysBetween } from '@/lib/dates'
import { formatAmount } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { DictKey } from '@/lib/i18n/ar'
import { amountSchema, parseField } from '@/lib/validation'
import type { EndOfServiceRules } from '@/types/rules'
import { calculatorMeta } from '../registry'
import { calcEndOfService, type EosReason } from './logic'

const META = calculatorMeta('end-of-service')
const REASONS = ['end', 'resign', 'full'] as const satisfies readonly EosReason[]
const DEFAULTS = { start: '2019-03-01', end: '2026-12-01', wage: '12000', reason: 'end' }

export default function EndOfServicePage() {
  return (
    <CalculatorPage meta={META}>
      <CalculatorShell calculator="end-of-service" pick="endOfService">
        {(rules) => <EndOfService rules={rules} />}
      </CalculatorShell>
    </CalculatorPage>
  )
}

function EndOfService({ rules }: { rules: EndOfServiceRules }) {
  const { t } = useI18n()
  const [f, set] = usePersistedForm('end-of-service', DEFAULTS)
  const reason = pickEnum(f.reason, REASONS, 'end')
  const wage = parseField(amountSchema, f.wage, 0)

  const rawDays = daysBetween(f.start, f.end)
  const dateError: DictKey | null = rawDays === null ? 'field.invalidDate' : rawDays < 0 ? 'field.endBeforeStart' : null

  const r = calcEndOfService({ days: rawDays ?? 0, wage: wage.value, reason }, rules)
  const note = t(`eos.outcome.${r.outcome}`)
  const duration = t('eos.durationShort', { years: r.wholeYears, months: r.extraMonths })
  const fy = rules.firstYears

  return (
    <>
      <FormPanel title={t('calc.end-of-service')} description={t('calc.end-of-service.desc')}>
        <TwoCols>
          <DateField id="e-start" label={t('eos.start')} value={f.start} onChange={(v) => set('start', v)} />
          <DateField id="e-end" label={t('eos.end')} value={f.end} onChange={(v) => set('end', v)} error={dateError} />
        </TwoCols>
        <NumberField id="e-wage" label={t('eos.wage')} value={f.wage} onChange={(v) => set('wage', v)} error={wage.error} />
        <Segmented
          id="e-reason"
          label={t('eos.reason')}
          value={reason}
          onChange={(v) => set('reason', v)}
          options={REASONS.map((v) => ({ value: v, label: t(`eos.reason.${v}`) }))}
        />
      </FormPanel>
      <ResultPanel
        id="e"
        calculator="end-of-service"
        path={META.path}
        inputs={{ ...f, reason }}
        label={t('eos.result')}
        amount={r.amount}
        note={note}
        segments={[
          { value: r.firstPart, color: 'a' },
          { value: r.laterPart, color: 'b' },
        ]}
        legend={[
          { label: t('eos.legend.first', { years: fy }), color: 'a' },
          { label: t('eos.legend.later', { years: fy }), color: 'b' },
        ]}
        lines={[
          { label: t('eos.duration'), value: t('eos.durationValue', { years: r.wholeYears, months: r.extraMonths, days: r.days }), text: true },
          { label: t('eos.firstPart', { years: fy }), value: formatAmount(r.firstPart) },
          { label: t('eos.laterPart', { years: fy }), value: formatAmount(r.laterPart) },
          { label: t('eos.full'), value: formatAmount(r.fullAward) },
          { label: t('eos.factor'), value: `${Math.round(r.factor * 100)}%` },
          { label: t('eos.amount'), value: formatAmount(r.amount), highlight: true },
        ]}
        copyText={t('eos.copy', { amount: formatAmount(r.amount), duration, note })}
      />
    </>
  )
}
