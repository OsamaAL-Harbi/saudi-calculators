import { CalculatorShell, FormPanel, TwoCols } from '@/components/shared/CalculatorShell'
import { ResultPanel } from '@/components/shared/ResultPanel'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatAmount } from '@/lib/format'
import { amountSchema, parseField, percentSchema } from '@/lib/validation'
import type { GosiRules } from '@/types/rules'
import { calcSalary, type Nationality } from './logic'

const NATIONALITIES = ['saudi', 'non-saudi'] as const satisfies readonly Nationality[]

export default function SalaryPage() {
  useDocumentTitle('حاسبة الراتب بعد التأمينات')
  return <CalculatorShell>{(rules) => <Salary rules={rules.gosi} />}</CalculatorShell>
}

function Salary({ rules }: { rules: GosiRules }) {
  const [f, set] = usePersistedForm('salary', {
    basic: '8000',
    housing: '2000',
    other: '800',
    nationality: 'saudi',
    rate: String(rules.saudiEmployeeRatePct),
  })
  const nationality = pickEnum(f.nationality, NATIONALITIES, 'saudi')
  const saudi = nationality === 'saudi'
  const basic = parseField(amountSchema, f.basic, 0)
  const housing = parseField(amountSchema, f.housing, 0)
  const other = parseField(amountSchema, f.other, 0)
  const rate = parseField(percentSchema, f.rate, 0)

  const r = calcSalary(
    { basic: basic.value, housing: housing.value, other: other.value, nationality, employeeRatePct: rate.value },
    rules,
  )
  const cap = formatAmount(rules.wageCap)
  const note = saudi
    ? r.capped
      ? `الأجر الخاضع للاشتراك وصل الحد الأعلى ${cap} ريال.`
      : 'خصم الموظف من الأساسي + السكن.'
    : 'غير السعودي ما يُخصم من راتبه للتأمينات.'

  return (
    <>
      <FormPanel title="الراتب بعد التأمينات" description={`الخصم يُحسب على الأساسي + السكن، وأعلى أجر خاضع للاشتراك ${cap} ريال.`}>
        <TwoCols>
          <NumberField id="s-basic" label="الراتب الأساسي" value={f.basic} onChange={(v) => set('basic', v)} error={basic.error} />
          <NumberField id="s-house" label="بدل السكن" value={f.housing} onChange={(v) => set('housing', v)} error={housing.error} />
        </TwoCols>
        <NumberField id="s-other" label="بدلات أخرى (نقل، اتصال...)" value={f.other} onChange={(v) => set('other', v)} error={other.error} />
        <Segmented
          id="s-nat"
          label="الجنسية"
          value={nationality}
          onChange={(v) => set('nationality', v)}
          options={[
            { value: 'saudi', label: 'سعودي' },
            { value: 'non-saudi', label: 'غير سعودي' },
          ]}
        />
        <NumberField
          id="s-rate"
          label="نسبة خصم الموظف % (للسعودي)"
          value={f.rate}
          onChange={(v) => set('rate', v)}
          error={rate.error}
          disabled={!saudi}
          step={0.25}
          max={100}
          hint="9.75% = معاشات 9% + ساند 0.75%، وهي نسبة المسجّلين قبل يوليو 2024. نسبة المسجّلين الجدد بعدها ترتفع تدريجياً، فعدّلها حسب كشف التأمينات حقك."
        />
      </FormPanel>
      <ResultPanel
        id="s"
        label="صافي الراتب الشهري"
        amount={r.net}
        note={note}
        segments={[
          { value: r.net, color: 'a' },
          { value: r.deduction, color: 'b' },
        ]}
        legend={[
          { label: 'الصافي', color: 'a' },
          { label: 'خصم التأمينات', color: 'b' },
        ]}
        lines={[
          { label: 'إجمالي الراتب', value: formatAmount(r.gross) },
          { label: 'الأجر الخاضع للاشتراك', value: formatAmount(r.contributoryWage) },
          { label: 'خصم التأمينات', value: formatAmount(r.deduction), highlight: true },
          { label: 'الصافي السنوي', value: formatAmount(r.netYearly) },
          { label: 'حصة صاحب العمل تقريباً', value: formatAmount(r.employerShare) },
        ]}
        copyText={`صافي الراتب: ${formatAmount(r.net)} ريال\nإجمالي الراتب: ${formatAmount(r.gross)} ريال\nخصم التأمينات: ${formatAmount(r.deduction)} ريال`}
      />
    </>
  )
}
