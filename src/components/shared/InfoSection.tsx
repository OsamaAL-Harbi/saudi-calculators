import { useRules } from '@/hooks/useRules'
import { formatAmount } from '@/lib/format'

export function InfoSection() {
  const { data: rules } = useRules()
  if (!rules) return null
  const items = [
    {
      title: 'نهاية الخدمة عند الاستقالة',
      body: 'أقل من سنتين ما فيه مكافأة، ومن 2 إلى أقل من 5 سنوات ثلث المكافأة، ومن 5 إلى أقل من 10 سنوات ثلثيها، و10 سنوات فأكثر المكافأة كاملة. أجزاء السنة تُحسب بنسبتها.',
    },
    {
      title: 'نصاب الزكاة',
      body: `النصاب قيمة ${rules.zakat.nisabGoldGrams} غرام ذهب. إذا كان مجموع مالك بعد خصم الديون الحالّة أقل من النصاب فما عليك زكاة.`,
    },
    {
      title: 'اشتراك التأمينات',
      body: `غير السعودي ما يُخصم من راتبه شيء، وصاحب العمل يدفع عنه ${rules.gosi.employerNonSaudiRatePct}% للأخطار المهنية. للسعودي يدفع صاحب العمل تقريباً ${rules.gosi.employerSaudiRatePct}% إضافية، بحد أعلى للأجر ${formatAmount(rules.gosi.wageCap)} ريال.`,
    },
  ]
  return (
    <section aria-label="معلومات" className="px-gutter pb-[clamp(24px,4vw,56px)]">
      <div className="mx-auto grid max-w-content grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
        {items.map((i) => (
          <div key={i.title}>
            <h2 className="m-0 mb-1.5 text-lg font-bold">{i.title}</h2>
            <p className="m-0 text-[15px] text-soft">{i.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
