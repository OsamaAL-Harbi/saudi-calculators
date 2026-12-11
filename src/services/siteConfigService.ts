import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { CalculatorSlug } from '@/types/rules'

export const AnnouncementSchema = z.object({ enabled: z.boolean(), text_ar: z.string().max(500), text_en: z.string().max(500) })
export const AdsSchema = z.object({ enabled: z.boolean(), client: z.string().regex(/^(ca-pub-\d{10,20})?$/), slot: z.string().regex(/^\d{0,20}$/) })
export const MaintenanceSchema = z.object({ enabled: z.boolean() })
export const TextsSchema = z.object({ hero_ar: z.string().max(300).optional(), hero_en: z.string().max(300).optional() }).passthrough()

export interface CalculatorFlags {
  slug: CalculatorSlug
  isHidden: boolean
  isPinned: boolean
  sortOrder: number
}

export interface SiteConfig {
  calculators: CalculatorFlags[]
  maintenance: z.infer<typeof MaintenanceSchema>
  announcement: z.infer<typeof AnnouncementSchema>
  ads: z.infer<typeof AdsSchema>
  texts: z.infer<typeof TextsSchema>
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  calculators: [
    { slug: 'end-of-service', isHidden: false, isPinned: false, sortOrder: 1 },
    { slug: 'zakat', isHidden: false, isPinned: false, sortOrder: 2 },
    { slug: 'salary', isHidden: false, isPinned: false, sortOrder: 3 },
    { slug: 'vat', isHidden: false, isPinned: false, sortOrder: 4 },
  ],
  maintenance: { enabled: false },
  announcement: { enabled: false, text_ar: '', text_en: '' },
  ads: { enabled: false, client: '', slot: '' },
  texts: {},
}

const CalcRow = z.object({
  slug: z.enum(['end-of-service', 'zakat', 'salary', 'vat']),
  is_hidden: z.boolean(),
  is_pinned: z.boolean(),
  sort_order: z.number(),
})
const SettingRow = z.object({ key: z.string(), value: z.unknown() })

/** Public site settings. Any part that fails validation falls back to the safe default. */
export async function fetchSiteConfig(): Promise<SiteConfig> {
  if (!supabase) return DEFAULT_SITE_CONFIG
  const [calcs, settings] = await Promise.all([
    supabase.from('calculators').select('slug, is_hidden, is_pinned, sort_order'),
    supabase.from('site_settings').select('key, value'),
  ])
  if (calcs.error || settings.error) return DEFAULT_SITE_CONFIG
  const rows = z.array(CalcRow).safeParse(calcs.data)
  const map = new Map((z.array(SettingRow).safeParse(settings.data).data ?? []).map((r) => [r.key, r.value]))
  const pick = <T,>(schema: z.ZodType<T>, key: string, fallback: T): T => schema.safeParse(map.get(key)).data ?? fallback
  return {
    calculators: rows.success
      ? rows.data.map((r) => ({ slug: r.slug, isHidden: r.is_hidden, isPinned: r.is_pinned, sortOrder: r.sort_order }))
      : DEFAULT_SITE_CONFIG.calculators,
    maintenance: pick(MaintenanceSchema, 'maintenance', DEFAULT_SITE_CONFIG.maintenance),
    announcement: pick(AnnouncementSchema, 'announcement', DEFAULT_SITE_CONFIG.announcement),
    ads: pick(AdsSchema, 'ads', DEFAULT_SITE_CONFIG.ads),
    texts: pick(TextsSchema, 'texts', DEFAULT_SITE_CONFIG.texts),
  }
}

export async function trackView(path: string): Promise<void> {
  if (!supabase || !/^\/[a-z0-9/-]{0,60}$/.test(path)) return
  await supabase.rpc('track_view', { _path: path })
}
