import { CalculatorPage } from '@/components/layout/CalculatorPage'
import { CalculatorShell, FormPanel } from '@/components/shared/CalculatorShell'
import { ResultPanel } from '@/components/shared/ResultPanel'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { formatAmount, formatPercent } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { amountSchema, parseField } from '@/lib/validation'
import type { VatRules } from '@/types/rules'
import { calculatorMeta } from '../registry'
import { calcVat, type VatMode } from './logic'

const META = calculatorMeta('vat')
const MODES = ['extract', 'add'] as const satisfies readonly VatMode[]
const DEFAULTS = { amount: '1150', mode: 'extract' }

export default function VatPage() {
  return (
    <CalculatorPage meta={META}>
      <CalculatorShell calculator="vat" pick="vat">
        {(rules) => <Vat rules={rules} />}
      </CalculatorShell>
    </CalculatorPage>
  )
}

function Vat({ rules }: { rules: VatRules }) {
  const { t } = useI18n()
  const [f, set] = usePersistedForm('vat', DEFAULTS)
  const mode = pickEnum(f.mode, MODES, 'extract')
  const amount = parseField(amountSchema, f.amount, 0)
  const r = calcVat(amount.value, mode, rules)
  const rate = formatPercent(rules.rate)

  return (
    <>
      <FormPanel title={t('calc.vat')} description={t('vat.desc', { rate })}>
        <NumberField id="v-amt" label={t('vat.amount')} value={f.amount} onChange={(v) => set('amount', v)} error={amount.error} />
        <Segmented
          id="v-mode"
          label={t('vat.mode')}
          value={mode}
          onChange={(v) => set('mode', v)}
          options={MODES.map((m) => ({ value: m, label: t(`vat.mode.${m}`) }))}
        />
      </FormPanel>
      <ResultPanel
        id="v"
        calculator="vat"
        path={META.path}
        inputs={{ ...f, mode }}
        label={t('vat.result')}
        amount={r.tax}
        note={t(`vat.note.${mode}`)}
        segments={[
          { value: r.net, color: 'a' },
          { value: r.tax, color: 'b' },
        ]}
        legend={[
          { label: t('vat.legend.net'), color: 'a' },
          { label: t('vat.legend.tax', { rate }), color: 'b' },
        ]}
        lines={[
          { label: t('vat.net'), value: formatAmount(r.net) },
          { label: t('vat.tax', { rate }), value: formatAmount(r.tax), highlight: true },
          { label: t('vat.total'), value: formatAmount(r.total) },
        ]}
        copyText={t('vat.copy', { net: formatAmount(r.net), rate, tax: formatAmount(r.tax), total: formatAmount(r.total) })}
      />
    </>
  )
}
