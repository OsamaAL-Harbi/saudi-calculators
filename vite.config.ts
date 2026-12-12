/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'

/**
 * The admin path is a build-time secret (ADMIN_PATH, no VITE_ prefix, so Vite never exposes it).
 * Only its SHA-256 reaches the browser bundle; the app compares the visited path against the hash.
 */
const adminPath = (process.env.ADMIN_PATH ?? '').trim()
if (adminPath && !/^ctrl-[a-z0-9]{12,40}$/.test(adminPath)) throw new Error('ADMIN_PATH must look like ctrl-<12-40 lowercase letters or digits>')
const adminPathHash = adminPath ? createHash('sha256').update(adminPath).digest('hex') : ''
// Shown in the build log so a missing ADMIN_PATH is easy to spot (the path itself is never printed).
process.stdout.write(`${adminPath ? `[admin] panel enabled (path hash ${adminPathHash.slice(0, 8)}…)` : '[admin] ADMIN_PATH not set: admin panel disabled'}\n`)

/**
 * On Vercel production builds, a missing or malformed setting stops the build with a readable reason
 * (names only, never values), instead of shipping a site whose admin panel or live data silently turns off.
 * Vercel keeps serving the last good deployment when a build fails.
 */
if (process.env.VERCEL_ENV === 'production') {
  const val = (n: string) => (process.env[n] ?? '').trim()
  const problems: string[] = []
  if (!adminPath) problems.push('ADMIN_PATH is missing (add it for the Production environment)')
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(val('VITE_SUPABASE_URL')))
    problems.push(val('VITE_SUPABASE_URL') ? 'VITE_SUPABASE_URL must look like https://<project-ref>.supabase.co' : 'VITE_SUPABASE_URL is missing')
  if (val('VITE_SUPABASE_ANON_KEY').length < 20) problems.push('VITE_SUPABASE_ANON_KEY is missing or too short (use the publishable key)')
  if (val('VITE_SUPABASE_ANON_KEY').startsWith('sb_secret_')) problems.push('VITE_SUPABASE_ANON_KEY holds the SECRET key: replace it with the publishable key and rotate the secret key in Supabase')
  if (!/^https:\/\/[^\s/]+\/?$/.test(val('VITE_SITE_URL'))) problems.push('VITE_SITE_URL must look like https://your-domain (no path)')
  if (problems.length) throw new Error(`[config] Production build stopped:\n  - ${problems.join('\n  - ')}`)
  process.stdout.write('[config] production settings look valid\n')
}

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Libraries in their own long-cached files; app code changes do not invalidate them.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('@supabase')) return 'supabase'
          if (id.includes('/zod/')) return 'zod'
          if (id.includes('react-router')) return 'router'
          if (id.includes('@tanstack')) return 'query'
          if (/\/react(-dom)?\/|scheduler/.test(id)) return 'react'
          return 'vendor'
        },
      },
    },
  },
  define: { 'import.meta.env.VITE_ADMIN_PATH_SHA256': JSON.stringify(adminPathHash) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/_shared/**/*.test.ts'],
  },
})
