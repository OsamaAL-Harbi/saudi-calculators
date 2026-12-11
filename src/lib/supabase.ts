import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from './env'

/** null when the site is built without Supabase settings: it then runs on the bundled snapshot of rules. */
export const supabase: SupabaseClient | null =
  env.supabaseUrl && env.supabaseAnonKey
    ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'saudi-calc-auth' },
      })
    : null
