import { useMemo } from 'react'
import { useSiteConfig } from '@/hooks/useSiteConfig'
import { useI18n } from '@/lib/i18n'
import { sanitizeAnnouncement } from '@/lib/sanitize'

export function AnnouncementBanner() {
  const { announcement } = useSiteConfig()
  const { lang } = useI18n()
  const raw = lang === 'ar' ? announcement.text_ar : announcement.text_en
  const html = useMemo(() => sanitizeAnnouncement(raw), [raw])
  if (!announcement.enabled || html.trim() === '') return null
  return (
    <div role="region" aria-label="announcement" className="bg-accent px-gutter py-2.5 text-center text-[15px] font-medium text-accent-ink [&_a]:underline">
      <p className="m-0" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}
