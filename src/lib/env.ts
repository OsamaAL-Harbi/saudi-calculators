import { z } from 'zod'

const schema = z.object({
  VITE_SUPABASE_URL: z.string().url().startsWith('https://').optional().or(z.literal('')),
  VITE_SUPABASE_ANON_KEY: z.string().min(20).optional().or(z.literal('')),
  VITE_SITE_URL: z.string().url().optional().or(z.literal('')),
  VITE_ADMIN_PATH_SHA256: z.string().regex(/^[0-9a-f]{64}$/).optional().or(z.literal('')),
})

const parsed = schema.safeParse({ ...import.meta.env, VITE_ADMIN_PATH_SHA256: import.meta.env.VITE_ADMIN_PATH_SHA256 })

/** Public build-time settings. The anon key is public by design; no secret ever goes here. */
export const env = {
  supabaseUrl: (parsed.success && parsed.data.VITE_SUPABASE_URL) || '',
  supabaseAnonKey: (parsed.success && parsed.data.VITE_SUPABASE_ANON_KEY) || '',
  siteUrl: (parsed.success && parsed.data.VITE_SITE_URL) || '',
  /** SHA-256 of the private admin path, or empty when the admin panel is not built in. */
  adminPathHash: (parsed.success && parsed.data.VITE_ADMIN_PATH_SHA256) || '',
}
