import { useRules } from '@/hooks/useRules'
import { formatAmount } from '@/lib/format'
import { useI18n } from '@/lib/i18n'

export function InfoSection() {
  const { t } = useI18n()
  const { data } = useRules()
  if (!data) return null
  const { endOfService, zakat, gosi } = data.rules
  const items = [
    endOfService && { title: t('info.eos.title'), body: t('info.eos.body') },
    zakat && { title: t('info.zakat.title'), body: t('info.zakat.body', { gold: zakat.nisabGoldGrams }) },
    gosi && gosi.hazardsPct !== null && {
      title: t('info.gosi.title'),
      body: t('info.gosi.body', { hazards: gosi.hazardsPct, cap: formatAmount(gosi.wageCap) }),
    },
  ].filter((x): x is { title: string; body: string } => Boolean(x))
  if (items.length === 0) return null
  return (
    <section aria-label={t('nav.about')} className="px-gutter pb-[clamp(24px,4vw,56px)]">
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
