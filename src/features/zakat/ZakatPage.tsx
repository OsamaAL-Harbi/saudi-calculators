import { CalculatorShell, FormPanel, TwoCols } from '@/components/shared/CalculatorShell'
import { ResultPanel } from '@/components/shared/ResultPanel'
import { NumberField } from '@/components/ui/NumberField'
import { Segmented } from '@/components/ui/Segmented'
import { pickEnum, usePersistedForm } from '@/hooks/usePersistedForm'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatAmount, formatPercent } from '@/lib/format'
import { amountSchema, parseField } from '@/lib/validation'
import type { ZakatRules } from '@/types/rules'
import { calcZakat, STATUS_TEXT, type ZakatYear } from './logic'

const YEARS = ['hijri', 'gregorian'] as const satisfies readonly ZakatYear[]
const DEFAULTS = { cash: '60000', gold: '10000', investments: '15000', receivables: '0', debts: '5000', goldPrice: '420', year: 'hijri' }

export default function ZakatPage() {
  useDocumentTitle('حاسبة الزكاة')
  return <CalculatorShell>{(rules) => <Zakat rules={rules.zakat} />}</CalculatorShell>
}

function Zakat({ rules }: { rules: ZakatRules }) {
  const [f, set] = usePersistedForm('zakat', DEFAULTS)
  const year = pickEnum(f.year, YEARS, 'hijri')
  const cash = parseField(amountSchema, f.cash, 0)
  const gold = parseField(amountSchema, f.gold, 0)
  const investments = parseField(amountSchema, f.investments, 0)
  const receivables = parseField(amountSchema, f.receivables, 0)
  const debts = parseField(amountSchema, f.debts, 0)
  const goldPrice = parseField(amountSchema, f.goldPrice, 0)

  const r = calcZakat(
    {
      cash: cash.value,
      gold: gold.value,
      investments: investments.value,
      receivables: receivables.value,
      debts: debts.value,
      goldPricePerGram: goldPrice.value,
      year,
    },
    rules,
  )

  return (
    <>
      <FormPanel title="حاسبة الزكاة" description="زكاة المال 2.5% إذا بلغ النصاب وحال عليه الحول.">
        <TwoCols>
          <NumberField id="z-cash" label="النقد والأرصدة البنكية" value={f.cash} onChange={(v) => set('cash', v)} error={cash.error} />
          <NumberField id="z-gold" label="الذهب والفضة المدّخرة (قيمتها)" value={f.gold} onChange={(v) => set('gold', v)} error={gold.error} />
          <NumberField id="z-inv" label="أسهم وعروض تجارة (القيمة السوقية)" value={f.investments} onChange={(v) => set('investments', v)} error={investments.error} />
          <NumberField id="z-rec" label="ديون لك مرجوّ سدادها" value={f.receivables} onChange={(v) => set('receivables', v)} error={receivables.error} />
        </TwoCols>
        <NumberField id="z-debt" label="ديون عليك حالّة (تُخصم)" value={f.debts} onChange={(v) => set('debts', v)} error={debts.error} />
        <NumberField
          id="z-gp"
          label="سعر غرام الذهب عيار 24 اليوم (ريال)"
          value={f.goldPrice}
          onChange={(v) => set('goldPrice', v)}
          error={goldPrice.error}
          hint={`السعر المكتوب مثال فقط، حدّثه بسعر اليوم. النصاب = قيمة ${rules.nisabGoldGrams} غرام ذهب.`}
        />
        <Segmented
          id="z-year"
          label="نوع السنة"
          value={year}
          onChange={(v) => set('year', v)}
          options={[
            { value: 'hijri', label: `سنة هجرية (${formatPercent(rules.rateHijri, 1)})` },
            { value: 'gregorian', label: `سنة ميلادية (${formatPercent(rules.rateGregorian, 4)})` },
          ]}
        />
      </FormPanel>
      <ResultPanel
        id="z"
        label="الزكاة الواجبة"
        amount={r.zakat}
        note={STATUS_TEXT[r.status]}
        segments={[
          { value: Math.min(r.net, r.nisab), color: 'a' },
          { value: Math.max(r.net - r.nisab, 0), color: 'a' },
          { value: Math.max(r.nisab - r.net, 0), color: 'b' },
        ]}
        legend={[
          { label: 'مالك الخاضع للزكاة', color: 'a' },
          { label: 'النصاب', color: 'b' },
        ]}
        lines={[
          { label: 'مجموع الأموال', value: formatAmount(r.assets) },
          { label: 'بعد خصم الديون', value: formatAmount(r.net) },
          { label: `النصاب (${rules.nisabGoldGrams} غرام ذهب)`, value: formatAmount(r.nisab) },
          { label: 'النسبة', value: formatPercent(r.rate, year === 'hijri' ? 1 : 4) },
          { label: 'الزكاة', value: formatAmount(r.zakat), highlight: true },
        ]}
        copyText={`الزكاة الواجبة: ${formatAmount(r.zakat)} ريال\nالمال الخاضع للزكاة: ${formatAmount(r.net)} ريال\nالنصاب: ${formatAmount(r.nisab)} ريال`}
      />
    </>
  )
}
