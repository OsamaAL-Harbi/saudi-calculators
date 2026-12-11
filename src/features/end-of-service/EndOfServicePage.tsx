import { CalculatorShell, FormPanel, TwoCols } from '@/components/shared/CalculatorShell'
import { ResultPanel } from '@/components/shared/ResultPanel'
import { DateField } from '@/components/ui/DateField'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { daysBetween } from '@/lib/dates'
import { formatAmount } from '@/lib/format'
import { amountSchema, parseField } from '@/lib/validation'
import type { EndOfServiceRules } from '@/types/rules'
import { calcEndOfService, OUTCOME_TEXT, type EosReason } from './logic'

const REASONS = ['end', 'resign', 'full'] as const satisfies readonly EosReason[]
const DEFAULTS = { start: '2019-03-01', end: '2026-12-01', wage: '12000', reason: 'end' }

export default function EndOfServicePage() {
  useDocumentTitle('حاسبة مكافأة نهاية الخدمة')
  return <CalculatorShell>{(rules) => <EndOfService rules={rules.endOfService} />}</CalculatorShell>
}

function EndOfService({ rules }: { rules: EndOfServiceRules }) {
  const [f, set] = usePersistedForm('end-of-service', DEFAULTS)
  const reason = pickEnum(f.reason, REASONS, 'end')
  const wage = parseField(amountSchema, f.wage, 0)

  const rawDays = daysBetween(f.start, f.end)
  const dateError = rawDays === null ? 'اختر تاريخاً صحيحاً' : rawDays < 0 ? 'تاريخ النهاية قبل تاريخ البداية' : null

  const r = calcEndOfService({ days: rawDays ?? 0, wage: wage.value, reason }, rules)
  const note = OUTCOME_TEXT[r.outcome]
  const duration = `${r.wholeYears} سنة و${r.extraMonths} شهر`

  return (
    <>
      <FormPanel title="مكافأة نهاية الخدمة" description="حسب المادتين 84 و85 من نظام العمل.">
        <TwoCols>
          <DateField id="e-start" label="تاريخ بداية العمل" value={f.start} onChange={(v) => set('start', v)} />
          <DateField id="e-end" label="تاريخ نهاية العمل" value={f.end} onChange={(v) => set('end', v)} error={dateError} />
        </TwoCols>
        <NumberField
          id="e-wage"
          label="آخر أجر شهري فعلي (أساسي + سكن + بدلات ثابتة)"
          value={f.wage}
          onChange={(v) => set('wage', v)}
          error={wage.error}
        />
        <Segmented
          id="e-reason"
          label="سبب انتهاء العلاقة"
          value={reason}
          onChange={(v) => set('reason', v)}
          options={[
            { value: 'end', label: 'انتهاء العقد أو إنهاء من صاحب العمل' },
            { value: 'resign', label: 'استقالة' },
            { value: 'full', label: 'ترك العمل لحالة تستحق كامل المكافأة (م81 أو م87)' },
          ]}
        />
      </FormPanel>
      <ResultPanel
        id="e"
        label="المكافأة المستحقة تقريباً"
        amount={r.amount}
        note={note}
        segments={[
          { value: r.firstPart, color: 'a' },
          { value: r.laterPart, color: 'b' },
        ]}
        legend={[
          { label: 'أول 5 سنوات: نصف شهر عن كل سنة', color: 'a' },
          { label: 'بعد 5 سنوات: شهر كامل عن كل سنة', color: 'b' },
        ]}
        lines={[
          { label: 'مدة الخدمة', value: `${duration} (${r.days} يوم)`, text: true },
          { label: 'عن أول 5 سنوات', value: formatAmount(r.firstPart) },
          { label: 'عن ما بعد 5 سنوات', value: formatAmount(r.laterPart) },
          { label: 'المكافأة الكاملة', value: formatAmount(r.fullAward) },
          { label: 'نسبة الاستحقاق', value: `${Math.round(r.factor * 100)}%` },
          { label: 'المستحق', value: formatAmount(r.amount), highlight: true },
        ]}
        copyText={`مكافأة نهاية الخدمة: ${formatAmount(r.amount)} ريال\nمدة الخدمة: ${duration}\n${note}`}
      />
    </>
  )
}
