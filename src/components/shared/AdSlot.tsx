import { useEffect, useRef } from 'react'
import { useSiteConfig } from '@/hooks/useSiteConfig'
import { useI18n } from '@/lib/i18n'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

/** Shows an AdSense unit only when an admin enabled ads and set valid IDs. Loads nothing otherwise. */
export function AdSlot() {
  const { ads } = useSiteConfig()
  const { t } = useI18n()
  const pushed = useRef(false)
  const on = ads.enabled && ads.client !== '' && ads.slot !== ''

  useEffect(() => {
    if (!on || pushed.current) return
    if (!document.querySelector('script[data-ads]')) {
      const s = document.createElement('script')
      s.async = true
      s.dataset.ads = '1'
      s.crossOrigin = 'anonymous'
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ads.client)}`
      document.head.appendChild(s)
    }
    try {
      ;(window.adsbygoogle = window.adsbygoogle ?? []).push({})
      pushed.current = true
    } catch {
      /* blocked by an ad blocker */
    }
  }, [on, ads.client])

  if (!on) return null
  return (
    <aside aria-label={t('ad.label')} className="col-span-full text-center">
      <p className="m-0 mb-1 text-[13px] text-soft">{t('ad.label')}</p>
      <ins className="adsbygoogle block" data-ad-client={ads.client} data-ad-slot={ads.slot} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  )
}
