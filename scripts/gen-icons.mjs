// Renders the PWA icons and the social preview image from SVG with the preinstalled Chromium.
// Run once after changing the logo: node scripts/gen-icons.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require('/opt/node-tools/node_modules/playwright') }

const out = new URL('../public/icons/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
const mark = (size, pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
<rect width="64" height="64" rx="${pad ? 0 : 14}" fill="#ff2e7e"/>
<text x="32" y="${pad ? 41 : 44}" font-family="Arial, sans-serif" font-size="${pad ? 26 : 34}" font-weight="700" text-anchor="middle" fill="#06222e">%</text></svg>`
const og = `<div dir="rtl" style="width:1200px;height:630px;box-sizing:border-box;padding:80px;background:#06222e;font-family:'IBM Plex Sans Arabic',Arial,sans-serif;display:flex;flex-direction:column;justify-content:center;gap:24px">
<div style="width:140px;height:140px;border-radius:30px;background:#ff2e7e;color:#06222e;font:700 80px Arial;display:flex;align-items:center;justify-content:center">%</div>
<div style="color:#e4f3f8;font-size:96px;font-weight:700;line-height:1.1">حاسبات سعودية</div>
<div style="color:#9cc0cd;font-size:40px">نهاية الخدمة · الزكاة · الراتب · الضريبة — بمصادر رسمية</div></div>`

const browser = await pw.chromium.launch()
const page = await browser.newPage()
const shots = [
  ['icon-192.png', mark(192, false), 192, 192],
  ['icon-512.png', mark(512, false), 512, 512],
  ['maskable-512.png', mark(512, true), 512, 512],
  ['apple-touch-icon.png', mark(180, true), 180, 180],
  ['og.png', og, 1200, 630],
]
for (const [name, svg, w, h] of shots) {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`)
  await page.screenshot({ path: out + name, clip: { x: 0, y: 0, width: w, height: h } })
}
await browser.close()
console.info('icons written to', out)
