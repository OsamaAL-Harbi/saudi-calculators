// After `vite build`: gives each public route its own HTML head (title, description, canonical, Open Graph,
// hreflang), writes sitemap.xml and robots.txt, stamps the service worker with a build id, and writes the
// hosting headers. The private admin path is never written into the sitemap or robots.txt; it only gets a
// noindex header in dist/_headers, which hosts read but do not serve.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ar } from '../src/lib/i18n/ar.ts'
import { en } from '../src/lib/i18n/en.ts'
import { CALCULATORS, STATIC_PAGES } from '../src/features/registry.ts'

const dist = new URL('../dist/', import.meta.url).pathname
const site = (process.env.VITE_SITE_URL ?? '').replace(/\/$/, '')
const adminPath = (process.env.ADMIN_PATH ?? '').trim()
if (adminPath && !/^ctrl-[a-z0-9]{12,40}$/.test(adminPath)) throw new Error('ADMIN_PATH must look like ctrl-<12-40 lowercase letters or digits>')
// The noindex header needs the real path; only emit it when ADMIN_PATH matches the committed hash (if any).
const committedAdminHash = existsSync('admin-path.sha256') ? readFileSync('admin-path.sha256', 'utf8').trim() : ''
const headerAdminPath = adminPath && (!committedAdminHash || createHash('sha256').update(adminPath).digest('hex') === committedAdminHash) ? adminPath : ''
if (!site) console.warn('[postbuild] VITE_SITE_URL is not set: canonical links and sitemap use relative paths only')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const abs = (p) => `${site}${p}`

const pages = [
  { path: '/', title: ar['site.name'], description: ar['seo.home'] },
  ...CALCULATORS.map((c) => ({ path: c.path, title: `${ar[c.title]} | ${ar['site.name']}`, description: `${ar[c.title]}: ${ar[c.description]} ${ar['site.description']}` })),
  { path: '/sources', title: `${ar['rules.title']} | ${ar['site.name']}`, description: ar['rules.lead'] },
  { path: '/about', title: `${ar['about.title']} | ${ar['site.name']}`, description: ar['about.lead'] },
  { path: '/privacy', title: `${ar['privacy.title']} | ${ar['site.name']}`, description: ar['privacy.lead'] },
  { path: '/saved', title: `${ar['saved.title']} | ${ar['site.name']}`, description: ar['saved.lead'], noindex: true },
]
for (const p of STATIC_PAGES) if (!pages.some((x) => x.path === p)) throw new Error(`no SEO entry for ${p}`)

const template = readFileSync(join(dist, 'index.html'), 'utf8')
function headFor(p) {
  let html = template
    .replace(/<title>.*?<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${esc(p.description)}" />`)
    .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${esc(p.title)}" />`)
    .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${esc(p.description)}" />`)
    .replace(/<meta name="robots" content=".*?" \/>/, `<meta name="robots" content="${p.noindex ? 'noindex, nofollow' : 'index, follow'}" />`)
  const extra = [
    site && `<link rel="canonical" href="${abs(p.path)}" />`,
    site && `<meta property="og:url" content="${abs(p.path)}" />`,
    site && `<meta property="og:image" content="${abs('/icons/og.png')}" />`,
    site && `<link rel="alternate" hreflang="ar" href="${abs(p.path)}" />`,
    site && `<link rel="alternate" hreflang="en" href="${abs(p.path)}?lang=en" />`,
    site && `<link rel="alternate" hreflang="x-default" href="${abs(p.path)}" />`,
  ].filter(Boolean)
  if (site) html = html.replace(/<meta property="og:image" content=".*?" \/>\n?\s*/, '')
  return html.replace('</head>', `    ${extra.join('\n    ')}\n  </head>`)
}
for (const p of pages) {
  const dir = p.path === '/' ? dist : join(dist, p.path.slice(1))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), headFor(p))
}
// Unknown paths (and the admin path) get a neutral, non-indexable shell.
writeFileSync(join(dist, '404.html'), headFor({ path: '/404', title: ar['notFound.title'], description: ar['notFound.body'], noindex: true }).replace(/\s*<link rel="(canonical|alternate)"[^>]*>/g, ''))

const today = new Date().toISOString().slice(0, 10)
const indexed = pages.filter((p) => !p.noindex)
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${indexed
  .map(
    (p) => `  <url>
    <loc>${abs(p.path)}</loc>
    <lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="ar" href="${abs(p.path)}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${abs(p.path)}?lang=en"/>
  </url>`,
  )
  .join('\n')}
</urlset>
`,
)
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /saved\n${site ? `\nSitemap: ${abs('/sitemap.xml')}\n` : ''}`)

// Stamp the service worker so each deploy gets a fresh cache.
const assets = readdirSync(join(dist, 'assets')).sort().join(',')
const buildId = createHash('sha256').update(assets).digest('hex').slice(0, 12)
const swPath = join(dist, 'sw.js')
if (existsSync(swPath)) writeFileSync(swPath, readFileSync(swPath, 'utf8').replace('__BUILD_ID__', buildId))

// Hosting headers (Netlify / Cloudflare Pages read dist/_headers; Vercel reads vercel.json).
const base = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
const adminBlock = headerAdminPath ? `\n/${headerAdminPath}\n  X-Robots-Tag: noindex, nofollow, noarchive\n  Cache-Control: no-store\n/${headerAdminPath}/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  Cache-Control: no-store\n` : ''
writeFileSync(join(dist, '_headers'), base + adminBlock)
// Unknown paths: the SPA shell. Hosts that honour _redirects serve the app; the app itself shows 404 content.
console.info(`[postbuild] ${pages.length} route heads, sitemap (${indexed.length} urls), robots.txt, sw ${buildId}${headerAdminPath ? ', admin noindex header' : ''}`)
