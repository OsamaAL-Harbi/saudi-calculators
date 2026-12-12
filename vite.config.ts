/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

/**
 * The admin path itself is never stored in the repo. Only its SHA-256 is, in admin-path.sha256, and that hash
 * is already public in the browser bundle (the app compares the visited path against it), so committing it
 * reveals nothing new; with ~96 random bits in the path it cannot be reversed.
 * The committed hash is the source of truth. ADMIN_PATH (build env, no VITE_ prefix) is only a fallback when
 * the file is absent, and is used by postbuild for the admin noindex header when it matches.
 */
const HASH_RE = /^[0-9a-f]{64}$/
const committedHash = existsSync('admin-path.sha256') ? readFileSync('admin-path.sha256', 'utf8').trim() : ''
if (committedHash && !HASH_RE.test(committedHash)) throw new Error('admin-path.sha256 must hold one lowercase SHA-256 hex digest')
const adminPath = (process.env.ADMIN_PATH ?? '').trim()
if (adminPath && !/^ctrl-[a-z0-9]{12,40}$/.test(adminPath)) throw new Error('ADMIN_PATH must look like ctrl-<12-40 lowercase letters or digits>')
const envHash = adminPath ? createHash('sha256').update(adminPath).digest('hex') : ''
const adminPathHash = committedHash || envHash
if (committedHash && envHash && envHash !== committedHash)
  process.stdout.write('[admin] ADMIN_PATH in the build env does not match admin-path.sha256: the committed hash is used\n')
// Shown in the build log (the path itself is never printed).
process.stdout.write(`${adminPathHash ? `[admin] panel enabled (path hash ${adminPathHash.slice(0, 8)}…)` : '[admin] no admin path configured: admin panel disabled'}\n`)

/**
 * On Vercel production builds, a missing or malformed setting stops the build with a readable reason
 * (names only, never values), instead of shipping a site whose admin panel or live data silently turns off.
 * Vercel keeps serving the last good deployment when a build fails.
 */
if (process.env.VERCEL_ENV === 'production') {
  const val = (n: string) => (process.env[n] ?? '').trim()
  const problems: string[] = []
  if (!adminPathHash) problems.push('no admin path: add admin-path.sha256 or ADMIN_PATH')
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
