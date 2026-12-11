// Serves dist/ like the production host: route folders, SPA fallback, and the headers from dist/_headers
// (including the CSP), so the browser test also catches Content-Security-Policy violations.
// Usage: node e2e/serve.mjs [port]
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const root = (process.env.DIST ?? new URL('../dist/', import.meta.url).pathname).replace(/\/?$/, '/')
const port = Number(process.argv[2] ?? 4173)
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' }

function headerRules() {
  const rules = []
  let cur = null
  for (const line of readFileSync(join(root, '_headers'), 'utf8').split('\n')) {
    if (!line.trim()) continue
    if (!line.startsWith(' ')) rules.push((cur = { pattern: line.trim(), headers: [] }))
    else if (cur) {
      const i = line.indexOf(':')
      cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()])
    }
  }
  return rules
}
const rules = headerRules()
const matches = (pattern, path) => (pattern.endsWith('/*') ? path.startsWith(pattern.slice(0, -1)) || path === pattern.slice(0, -2) : pattern === path)

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  const path = decodeURIComponent(url.pathname)
  let file = normalize(join(root, path))
  if (!file.startsWith(root)) return res.writeHead(400).end()
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file)) file = join(root, 'index.html')
  for (const r of rules) if (matches(r.pattern, path)) for (const [k, v] of r.headers) res.setHeader(k, v)
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
  res.end(readFileSync(file))
}).listen(port, () => console.info(`serving dist on http://localhost:${port}`))
