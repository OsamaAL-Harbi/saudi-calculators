/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'

/**
 * The admin path is a build-time secret (ADMIN_PATH, no VITE_ prefix, so Vite never exposes it).
 * Only its SHA-256 reaches the browser bundle; the app compares the visited path against the hash.
 */
const adminPath = process.env.ADMIN_PATH ?? ''
if (adminPath && !/^ctrl-[a-z0-9]{12,40}$/.test(adminPath)) throw new Error('ADMIN_PATH must look like ctrl-<12-40 lowercase letters or digits>')
const adminPathHash = adminPath ? createHash('sha256').update(adminPath).digest('hex') : ''

export default defineConfig({
  plugins: [react()],
  define: { 'import.meta.env.VITE_ADMIN_PATH_SHA256': JSON.stringify(adminPathHash) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/_shared/**/*.test.ts'],
  },
})
