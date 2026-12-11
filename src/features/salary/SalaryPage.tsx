import { CalculatorPage } from '@/components/layout/CalculatorPage'
import { CalculatorShell, FormPanel, TwoCols } from '@/components/shared/CalculatorShell'
import { ResultPanel, type ResultLine } from '@/components/shared/ResultPanel'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { todayLocal } from '@/lib/dates'
import { formatAmount } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { amountSchema, parseField, percentSchema } from '@/lib/validation'
import type { GosiRules } from '@/types/rules'
import { calculatorMeta } from '../registry'
import { annuityPctFor, calcSalary, type Membership, type Nationality } from './logic'

const META = calculatorMeta('salary')
const NATIONALITIES = ['saudi', 'non-saudi'] as const satisfies readonly Nationality[]
const MEMBERSHIPS = ['legacy', 'new'] as const satisfies readonly Membership[]
/** rate: empty means "use the official rate"; a number typed by the user overrides it. */
const DEFAULTS = { basic: '8000', housing: '2000', other: '800', nationality: 'saudi', membership: 'legacy', rate: '' }

export default function SalaryPage() {
  return (
    <CalculatorPage meta={META}>
      <CalculatorShell calculator="salary" pick="gosi">
        {(rules) => <Salary rules={rules} />}
      </CalculatorShell>
    </CalculatorPage>
  )
}

function Salary({ rules }: { rules: GosiRules }) {
  const { t } = useI18n()
  const [f, set] = usePersistedForm('salary', DEFAULTS)
  const today = todayLocal()
  const nationality = pickEnum(f.nationality, NATIONALITIES, 'saudi')
  const membership = rules.annuityNewSchedule ? pickEnum(f.membership, MEMBERSHIPS, 'legacy') : 'legacy'
  const saudi = nationality === 'saudi'
  const basic = parseField(amountSchema, f.basic, 0)
  const housing = parseField(amountSchema, f.housing, 0)
  const other = parseField(amountSchema, f.other, 0)
  const rate = parseField(percentSchema, f.rate, 0)
  const override = f.rate.trim() === '' || rate.error ? null : rate.value

  const r = calcSalary(
    { basic: basic.value, housing: housing.value, other: other.value, nationality, membership, employeeRateOverridePct: override, today },
    rules,
  )
  const annuity = annuityPctFor(membership, rules, today)
  const cap = formatAmount(rules.wageCap)
  const note = saudi ? (r.capped ? t('salary.note.capped', { cap }) : t('salary.note.saudi')) : t('salary.note.nonSaudi')

  const lines: ResultLine[] = [
    { label: t('salary.gross'), value: formatAmount(r.gross) },
    { label: t('salary.contributory'), value: formatAmount(r.contributoryWage) },
    { label: t('salary.deduction'), value: formatAmount(r.deduction), highlight: true },
    { label: t('salary.netYearly'), value: formatAmount(r.netYearly) },
  ]
  if (r.employerShare !== null) lines.push({ label: t('salary.employer'), value: formatAmount(r.employerShare) })

  return (
    <>
      <FormPanel title={t('calc.salary')} description={t('salary.desc', { cap })}>
        <TwoCols>
          <NumberField id="s-basic" label={t('salary.basic')} value={f.basic} onChange={(v) => set('basic', v)} error={basic.error} />
          <NumberField id="s-house" label={t('salary.housing')} value={f.housing} onChange={(v) => set('housing', v)} error={housing.error} />
        </TwoCols>
        <NumberField id="s-other" label={t('salary.other')} value={f.other} onChange={(v) => set('other', v)} error={other.error} />
        <Segmented
          id="s-nat"
          label={t('salary.nationality')}
          value={nationality}
          onChange={(v) => set('nationality', v)}
          options={[
            { value: 'saudi', label: t('salary.saudi') },
            { value: 'non-saudi', label: t('salary.nonSaudi') },
          ]}
        />
        {saudi && rules.annuityNewSchedule && (
          <Segmented
            id="s-mem"
            label={t('salary.membership')}
            value={membership}
            onChange={(v) => set('membership', v)}
            options={MEMBERSHIPS.map((m) => ({ value: m, label: t(`salary.membership.${m}`) }))}
          />
        )}
        <NumberField
          id="s-rate"
          label={t('salary.rate')}
          value={f.rate === '' ? '' : f.rate}
          onChange={(v) => set('rate', v)}
          error={f.rate.trim() === '' ? null : rate.error}
          disabled={!saudi}
          step={0.25}
          max={100}
          hint={t('salary.rateHint', { annuity: annuity, saned: rules.sanedPct, total: +(annuity + rules.sanedPct).toFixed(2) })}
        />
      </FormPanel>
      <ResultPanel
        id="s"
        calculator="salary"
        path={META.path}
        inputs={{ ...f, nationality, membership }}
        label={t('salary.result')}
        amount={r.net}
        note={note}
        segments={[
          { value: r.net, color: 'a' },
          { value: r.deduction, color: 'b' },
        ]}
        legend={[
          { label: t('salary.legend.net'), color: 'a' },
          { label: t('salary.legend.deduction'), color: 'b' },
        ]}
        lines={lines}
        copyText={t('salary.copy', { net: formatAmount(r.net), gross: formatAmount(r.gross), deduction: formatAmount(r.deduction) })}
      />
    </>
  )
}
