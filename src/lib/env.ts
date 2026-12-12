import { z } from 'zod'

/**
 * Public build-time settings. The anon/publishable key is public by design; no secret ever goes here.
 * Each value is checked on its own, so one badly formatted variable cannot switch the others off.
 */
const raw = import.meta.env as Record<string, unknown>
function pick(name: string, schema: z.ZodType<string>): string {
  const value = typeof raw[name] === 'string' ? raw[name].trim() : ''
  const r = schema.safeParse(value)
  return r.success ? r.data : ''
}

export const env = {
  supabaseUrl: pick('VITE_SUPABASE_URL', z.url().startsWith('https://')).replace(/\/+$/, ''),
  supabaseAnonKey: pick('VITE_SUPABASE_ANON_KEY', z.string().min(20)),
  siteUrl: pick('VITE_SITE_URL', z.url().startsWith('https://')).replace(/\/+$/, ''),
  /** SHA-256 of the private admin path, or empty when the admin panel is not built in. */
  adminPathHash: (() => {
    const h = typeof import.meta.env.VITE_ADMIN_PATH_SHA256 === 'string' ? import.meta.env.VITE_ADMIN_PATH_SHA256 : ''
    return /^[0-9a-f]{64}$/.test(h) ? h : ''
  })(),
}
