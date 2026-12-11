// Browser check: every calculator gives the same numbers as the first single-file version,
// on a phone-sized screen, with no page errors and no sideways scroll.
// Usage: node e2e/smoke.mjs <new-app-url> [path-to-original-index.html]
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const APP = process.argv[2] ?? 'http://localhost:4173'
const ORIGINAL = process.argv[3]

const cases = [
  { calc: 'eos', path: '/end-of-service', fields: { 'e-start': '2019-03-01', 'e-end': '2026-12-01', 'e-wage': '12000' }, seg: ['e-reason', 'end', 'end'] },
  { calc: 'eos', path: '/end-of-service', fields: { 'e-start': '2015-01-10', 'e-end': '2026-06-30', 'e-wage': '23500' }, seg: ['e-reason', 'resign', 'resign'] },
  { calc: 'eos', path: '/end-of-service', fields: { 'e-start': '2024-05-01', 'e-end': '2026-02-15', 'e-wage': '7000' }, seg: ['e-reason', 'resign', 'resign'] },
  { calc: 'eos', path: '/end-of-service', fields: { 'e-start': '2022-01-01', 'e-end': '2025-08-20', 'e-wage': '9100.5' }, seg: ['e-reason', 'full', 'full'] },
  { calc: 'zakat', path: '/zakat', fields: { 'z-cash': '60000', 'z-gold': '10000', 'z-inv': '15000', 'z-rec': '0', 'z-debt': '5000', 'z-gp': '420' }, seg: ['z-year', 'h', 'hijri'] },
  { calc: 'zakat', path: '/zakat', fields: { 'z-cash': '125000', 'z-gold': '0', 'z-inv': '40000', 'z-rec': '8000', 'z-debt': '0', 'z-gp': '455' }, seg: ['z-year', 'g', 'gregorian'] },
  { calc: 'zakat', path: '/zakat', fields: { 'z-cash': '20000', 'z-gold': '0', 'z-inv': '0', 'z-rec': '0', 'z-debt': '1000', 'z-gp': '420' }, seg: ['z-year', 'h', 'hijri'] },
  { calc: 'salary', path: '/salary', fields: { 's-basic': '8000', 's-house': '2000', 's-other': '800', 's-rate': '9.75' }, seg: ['s-nat', 'sa', 'saudi'] },
  { calc: 'salary', path: '/salary', fields: { 's-basic': '42000', 's-house': '10500', 's-other': '3000', 's-rate': '10' }, seg: ['s-nat', 'sa', 'saudi'] },
  { calc: 'salary', path: '/salary', fields: { 's-basic': '6000', 's-house': '1500', 's-other': '500', 's-rate': '9.75' }, seg: ['s-nat', 'nsa', 'non-saudi'] },
  { calc: 'vat', path: '/vat', fields: { 'v-amt': '1150' }, seg: ['v-mode', 'ex', 'extract'] },
  { calc: 'vat', path: '/vat', fields: { 'v-amt': '87.4' }, seg: ['v-mode', 'add', 'add'] },
]

const prefix = { eos: 'e', zakat: 'z', salary: 's', vat: 'v' }
const nums = (t) => (t.match(/[\d,]+(?:\.\d+)?/g) ?? []).join(' ')

async function readResult(page, p) {
  const out = await page.textContent(`#${p}-out`)
  const lines = await page.textContent(`#${p}-lines`)
  return `${nums(out)} | ${nums(lines)}`
}

async function fillAll(page, fields) {
  for (const [id, v] of Object.entries(fields)) await page.fill(`#${id}`, v)
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
const errors = []
let failures = 0

const app = await ctx.newPage()
app.on('pageerror', (e) => errors.push(`app: ${e.message}`))
app.on('console', (m) => m.type() === 'error' && errors.push(`app console: ${m.text()}`))
const orig = ORIGINAL ? await ctx.newPage() : null
if (orig) await orig.goto(`file://${ORIGINAL}`)

for (const c of cases) {
  const p = prefix[c.calc]
  await app.goto(APP + c.path)
  await app.waitForSelector(`#${p}-out`)
  await fillAll(app, c.fields)
  await app.click(`#${c.seg[0]} [data-value="${c.seg[2]}"]`)
  const got = await readResult(app, p)

  if (orig) {
    await orig.evaluate((h) => (location.hash = h), c.calc)
    await fillAll(orig, c.fields)
    await orig.click(`#${c.seg[0]} [data-v="${c.seg[1]}"]`)
    const want = await readResult(orig, p)
    const ok = got === want
    if (!ok) failures++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${c.calc} ${JSON.stringify(c.fields)} ${c.seg[2]}\n  new: ${got}${ok ? '' : `\n  old: ${want}`}`)
  } else {
    console.log(`RUN  ${c.calc}: ${got}`)
  }

  const sw = await app.evaluate(() => document.documentElement.scrollWidth)
  if (sw > 390) {
    failures++
    console.log(`FAIL sideways scroll on ${c.path}: ${sw}px`)
  }
}

// Remembered inputs survive a reload.
await app.goto(APP + '/vat')
await app.fill('#v-amt', '999')
await app.reload()
const kept = await app.inputValue('#v-amt')
console.log(`${kept === '999' ? 'PASS' : 'FAIL'} inputs remembered after reload`)
if (kept !== '999') failures++

// Legacy hash link.
await app.goto(APP + '/#salary')
await app.waitForURL(/\/salary$/)
console.log('PASS legacy #salary link opens /salary')

// Keyboard: tab reaches the tabs and a field.
await app.goto(APP + '/end-of-service')
await app.keyboard.press('Tab')
const first = await app.evaluate(() => document.activeElement?.textContent?.trim())
console.log(`${first === 'تخطَّ إلى المحتوى' ? 'PASS' : 'FAIL'} first Tab lands on skip link (${first})`)
if (first !== 'تخطَّ إلى المحتوى') failures++

await app.screenshot({ path: 'e2e/screenshots/mobile.png', fullPage: true })
await browser.close()

if (errors.length) {
  failures += errors.length
  console.log('Page errors:\n' + errors.join('\n'))
}
console.log(failures ? `\n${failures} problem(s)` : '\nAll browser checks passed')
process.exit(failures ? 1 : 0)
