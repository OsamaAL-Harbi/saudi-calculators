import { CalculatorShell, FormPanel } from '@/components/shared/CalculatorShell'
import { ResultPanel } from '@/components/shared/ResultPanel'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatAmount, formatPercent } from '@/lib/format'
import { amountSchema, parseField } from '@/lib/validation'
import type { VatRules } from '@/types/rules'
import { calcVat, type VatMode } from './logic'

const MODES = ['extract', 'add'] as const satisfies readonly VatMode[]
const DEFAULTS = { amount: '1150', mode: 'extract' }

export default function VatPage() {
  useDocumentTitle('حاسبة ضريبة القيمة المضافة')
  return <CalculatorShell>{(rules) => <Vat rules={rules.vat} />}</CalculatorShell>
}

function Vat({ rules }: { rules: VatRules }) {
  const [f, set] = usePersistedForm('vat', DEFAULTS)
  const mode = pickEnum(f.mode, MODES, 'extract')
  const amount = parseField(amountSchema, f.amount, 0)
  const r = calcVat(amount.value, mode, rules)
  const pct = formatPercent(rules.rate)

  return (
    <>
      <FormPanel title="ضريبة القيمة المضافة" description={`النسبة في السعودية ${pct}.`}>
        <NumberField id="v-amt" label="المبلغ (ريال)" value={f.amount} onChange={(v) => set('amount', v)} error={amount.error} />
        <Segmented
          id="v-mode"
          label="نوع الحساب"
          value={mode}
          onChange={(v) => set('mode', v)}
          options={[
            { value: 'extract', label: 'المبلغ يشمل الضريبة (استخراجها)' },
            { value: 'add', label: 'المبلغ بدون ضريبة (إضافتها)' },
          ]}
        />
      </FormPanel>
      <ResultPanel
        id="v"
        label="قيمة الضريبة"
        amount={r.tax}
        note={mode === 'extract' ? 'استخرجنا الضريبة من المبلغ الإجمالي.' : 'أضفنا الضريبة على المبلغ.'}
        segments={[
          { value: r.net, color: 'a' },
          { value: r.tax, color: 'b' },
        ]}
        legend={[
          { label: 'المبلغ قبل الضريبة', color: 'a' },
          { label: `الضريبة ${pct}`, color: 'b' },
        ]}
        lines={[
          { label: 'قبل الضريبة', value: formatAmount(r.net) },
          { label: `الضريبة ${pct}`, value: formatAmount(r.tax), highlight: true },
          { label: 'الإجمالي مع الضريبة', value: formatAmount(r.total) },
        ]}
        copyText={`قبل الضريبة: ${formatAmount(r.net)} ريال\nالضريبة ${pct}: ${formatAmount(r.tax)} ريال\nالإجمالي: ${formatAmount(r.total)} ريال`}
      />
    </>
  )
}
