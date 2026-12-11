import { CalculatorPage } from '@/components/layout/CalculatorPage'
import { CalculatorShell, FormPanel, TwoCols } from '@/components/shared/CalculatorShell'
import { ResultPanel, type ResultLine } from '@/components/shared/ResultPanel'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { formatAmount, formatPercent } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { amountSchema, parseField } from '@/lib/validation'
import type { ZakatRules } from '@/types/rules'
import { calculatorMeta } from '../registry'
import { calcZakat, type ZakatYear } from './logic'

const META = calculatorMeta('zakat')
const YEARS = ['hijri', 'gregorian'] as const satisfies readonly ZakatYear[]
const DEFAULTS = { cash: '60000', gold: '10000', investments: '15000', receivables: '0', debts: '5000', goldPrice: '420', silverPrice: '', year: 'hijri' }

export default function ZakatPage() {
  return (
    <CalculatorPage meta={META}>
      <CalculatorShell calculator="zakat" pick="zakat">
        {(rules) => <Zakat rules={rules} />}
      </CalculatorShell>
    </CalculatorPage>
  )
}

function Zakat({ rules }: { rules: ZakatRules }) {
  const { t } = useI18n()
  const [f, set] = usePersistedForm('zakat', DEFAULTS)
  const year = rules.rateGregorian === null ? 'hijri' : pickEnum(f.year, YEARS, 'hijri')
  const field = (k: 'cash' | 'gold' | 'investments' | 'receivables' | 'debts' | 'goldPrice' | 'silverPrice') => parseField(amountSchema, f[k], 0)
  const cash = field('cash')
  const gold = field('gold')
  const investments = field('investments')
  const receivables = field('receivables')
  const debts = field('debts')
  const goldPrice = field('goldPrice')
  const silverPrice = field('silverPrice')

  const r = calcZakat(
    {
      cash: cash.value,
      gold: gold.value,
      investments: investments.value,
      receivables: receivables.value,
      debts: debts.value,
      goldPricePerGram: goldPrice.value,
      silverPricePerGram: rules.nisabSilverGrams === null ? 0 : silverPrice.value,
      year,
    },
    rules,
  )
  const pct = (rate: number) => formatPercent(rate, rate === 0.025 ? 1 : 4)

  const lines: ResultLine[] = [
    { label: t('zakat.assets'), value: formatAmount(r.assets) },
    { label: t('zakat.net'), value: formatAmount(r.net) },
    { label: t('zakat.nisabGold', { grams: rules.nisabGoldGrams }), value: formatAmount(r.nisabGold) },
  ]
  if (r.nisabSilver !== null && rules.nisabSilverGrams !== null) {
    lines.push({ label: t('zakat.nisabSilver', { grams: rules.nisabSilverGrams }), value: formatAmount(r.nisabSilver) })
    lines.push({ label: t('zakat.nisabUsed'), value: formatAmount(r.nisab) })
  }
  lines.push({ label: t('zakat.rate'), value: pct(r.rate) }, { label: t('zakat.amount'), value: formatAmount(r.zakat), highlight: true })

  return (
    <>
      <FormPanel title={t('calc.zakat')} description={t('calc.zakat.desc')}>
        <TwoCols>
          <NumberField id="z-cash" label={t('zakat.cash')} value={f.cash} onChange={(v) => set('cash', v)} error={cash.error} />
          <NumberField id="z-gold" label={t('zakat.gold')} value={f.gold} onChange={(v) => set('gold', v)} error={gold.error} />
          <NumberField id="z-inv" label={t('zakat.investments')} value={f.investments} onChange={(v) => set('investments', v)} error={investments.error} />
          <NumberField id="z-rec" label={t('zakat.receivables')} value={f.receivables} onChange={(v) => set('receivables', v)} error={receivables.error} />
        </TwoCols>
        <NumberField id="z-debt" label={t('zakat.debts')} value={f.debts} onChange={(v) => set('debts', v)} error={debts.error} />
        <NumberField
          id="z-gp"
          label={t('zakat.goldPrice')}
          value={f.goldPrice}
          onChange={(v) => set('goldPrice', v)}
          error={goldPrice.error}
          hint={t('zakat.goldPriceHint', { grams: rules.nisabGoldGrams })}
        />
        {rules.nisabSilverGrams !== null && (
          <NumberField
            id="z-sp"
            label={t('zakat.silverPrice')}
            value={f.silverPrice}
            onChange={(v) => set('silverPrice', v)}
            error={silverPrice.error}
            hint={t('zakat.silverPriceHint', { grams: rules.nisabSilverGrams })}
          />
        )}
        {rules.rateGregorian !== null && (
          <Segmented
            id="z-year"
            label={t('zakat.year')}
            value={year}
            onChange={(v) => set('year', v)}
            options={[
              { value: 'hijri', label: t('zakat.year.hijri', { rate: pct(rules.rateHijri) }) },
              { value: 'gregorian', label: t('zakat.year.gregorian', { rate: pct(rules.rateGregorian) }) },
            ]}
          />
        )}
      </FormPanel>
      <ResultPanel
        id="z"
        calculator="zakat"
        path={META.path}
        inputs={{ ...f, year }}
        label={t('zakat.result')}
        amount={r.zakat}
        note={t(`zakat.status.${r.status}`)}
        segments={[
          { value: Math.min(r.net, r.nisab), color: 'a' },
          { value: Math.max(r.net - r.nisab, 0), color: 'a' },
          { value: Math.max(r.nisab - r.net, 0), color: 'b' },
        ]}
        legend={[
          { label: t('zakat.legend.wealth'), color: 'a' },
          { label: t('zakat.legend.nisab'), color: 'b' },
        ]}
        lines={lines}
        copyText={t('zakat.copy', { amount: formatAmount(r.zakat), net: formatAmount(r.net), nisab: formatAmount(r.nisab) })}
      />
    </>
  )
}
