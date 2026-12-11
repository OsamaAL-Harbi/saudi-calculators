import type { ReactNode } from 'react'
import { useSeo } from '@/hooks/useSeo'
import { useI18n } from '@/lib/i18n'
import { env } from '@/lib/env'
import type { CalculatorMeta } from '@/features/registry'
import { CalculatorTabs } from './CalculatorTabs'

export function CalculatorPage({ meta, children }: { meta: CalculatorMeta; children: ReactNode }) {
  const { t, lang } = useI18n()
  useSeo({
    title: t(meta.title),
    description: `${t(meta.title)}: ${t(meta.description)} ${t('site.description')}`,
    path: meta.path,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: t(meta.title),
      description: t(meta.description),
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      inLanguage: lang,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'SAR' },
      ...(env.siteUrl ? { url: `${env.siteUrl.replace(/\/$/, '')}${meta.path}` } : {}),
    },
  })
  return (
    <>
      <h1 className="m-0 mb-2 text-[clamp(28px,5vw,44px)] font-bold leading-[1.1]">{t(meta.title)}</h1>
      <p className="m-0 mb-5 max-w-[62ch] text-soft">{t('hero.lead')}</p>
      <CalculatorTabs />
      {children}
    </>
  )
}
