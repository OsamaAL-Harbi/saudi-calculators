import { useEffect } from 'react'
import { env } from '@/lib/env'
import { useI18n } from '@/lib/i18n'

interface Seo {
  title: string
  description?: string
  path?: string
  noindex?: boolean
  jsonLd?: Record<string, unknown> | null
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

/** Per-page title, description, Open Graph, canonical, robots and JSON-LD. */
export function useSeo({ title, description, path, noindex = false, jsonLd = null }: Seo) {
  const { t, lang } = useI18n()
  const ld = jsonLd && !noindex ? JSON.stringify(jsonLd).replace(/</g, '\\u003c') : ''
  useEffect(() => {
    const site = t('site.name')
    const fullTitle = title === site ? site : `${title} | ${site}`
    const desc = description ?? t('site.description')
    document.title = fullTitle
    setMeta('name', 'description', desc)
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:type', 'website')
    setMeta('property', 'og:locale', lang === 'ar' ? 'ar_SA' : 'en_US')
    setMeta('property', 'og:site_name', site)
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', desc)

    const url = env.siteUrl && path !== undefined ? `${env.siteUrl.replace(/\/$/, '')}${path}` : ''
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (url && !noindex) {
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        document.head.appendChild(canonical)
      }
      canonical.href = url
      setMeta('property', 'og:url', url)
    } else canonical?.remove()

    document.head.querySelector('script[data-seo="ld"]')?.remove()
    if (ld) {
      const s = document.createElement('script')
      s.type = 'application/ld+json'
      s.dataset.seo = 'ld'
      s.textContent = ld
      document.head.appendChild(s)
    }
  }, [title, description, path, noindex, ld, t, lang])
}
