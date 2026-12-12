import { useEffect, useRef } from 'react'
import { useSiteConfig } from '@/hooks/useSiteConfig'
import { useI18n } from '@/lib/i18n'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

/** Where an ad sits. Ads only go on pages with real content, never on the admin panel, 404, or empty states. */
export type AdPlacement = 'home' | 'calculator' | 'rules' | 'about'

const SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'

/** Loads the AdSense script once, as soon as an admin enabled ads with a publisher ID (also what AdSense site review needs). */
function useAdsScript(client: string, on: boolean) {
  useEffect(() => {
    if (!on || document.querySelector('script[data-ads]')) return
    const s = document.createElement('script')
    s.async = true
    s.dataset.ads = '1'
    s.crossOrigin = 'anonymous'
    s.src = `${SCRIPT}?client=${encodeURIComponent(client)}`
    document.head.appendChild(s)
  }, [client, on])
}

/**
 * One responsive AdSense unit. Shows nothing and loads nothing until an admin turns ads on and sets valid IDs
 * in the panel. Space is reserved up front so the page does not jump when the ad arrives.
 */
export function AdSlot({ placement }: { placement: AdPlacement }) {
  const { ads } = useSiteConfig()
  const { t } = useI18n()
  const pushed = useRef(false)
  const scriptOn = ads.enabled && ads.client !== ''
  const unitOn = scriptOn && ads.slot !== ''
  useAdsScript(ads.client, scriptOn)

  useEffect(() => {
    if (!unitOn || pushed.current) return
    try {
      ;(window.adsbygoogle = window.adsbygoogle ?? []).push({})
      pushed.current = true
    } catch {
      /* blocked by an ad blocker */
    }
  }, [unitOn])

  if (!unitOn) return null
  return (
    <aside aria-label={t('ad.label')} data-ad-placement={placement} className="col-span-full my-6 text-center">
      <p className="m-0 mb-1 text-[13px] text-soft">{t('ad.label')}</p>
      <div className="min-h-[100px] overflow-hidden">
        <ins
          className="adsbygoogle block"
          data-ad-client={ads.client}
          data-ad-slot={ads.slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  )
}
