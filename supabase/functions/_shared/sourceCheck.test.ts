import { decide, isGone, fetchWhitelisted, metadataFingerprint, readCapped, isWhitelisted, jwtClaims, normalizeBody, safeEqual, sha256Hex, urlHost } from './sourceCheck'

const DOMAINS = ['zatca.gov.sa', 'gosi.gov.sa']
const enc = (s: string) => new TextEncoder().encode(s)
const dec = (b: Uint8Array) => new TextDecoder().decode(b)

describe('whitelist', () => {
  it.each([
    ['https://zatca.gov.sa/ar/x', true],
    ['https://www.zatca.gov.sa', true],
    ['https://awareness.gosi.gov.sa/pdf/a.pdf', true],
    ['http://zatca.gov.sa/x', false],
    ['https://zatca.gov.sa.evil.com/x', false],
    ['https://evilzatca.gov.sa/x', false],
    ['https://example.com', false],
    ['javascript:alert(1)', false],
    ['https://zatca.gov.sa@evil.com/', false],
  ])('%s → %s', (url, ok) => {
    expect(isWhitelisted(url, DOMAINS)).toBe(ok)
  })

  it('extracts the host', () => {
    expect(urlHost('https://Zatca.GOV.sa:443/x')).toBeNull()
    expect(urlHost('https://ZATCA.gov.sa/x')).toBe('zatca.gov.sa')
  })
})

describe('normalizeBody', () => {
  it('ignores scripts, comments and whitespace in HTML', () => {
    const a = normalizeBody(enc('<p>نسبة   15%</p><script>var t=1</script>'), 'text/html', 'page_hash')
    const b = normalizeBody(enc('<p>نسبة 15%</p><!-- x --><script>var t=2</script>'), 'text/html', 'page_hash')
    expect(dec(a)).toBe(dec(b))
  })
  it('keeps PDFs byte for byte', () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 1, 2, 3])
    expect(normalizeBody(bytes, 'application/pdf', 'page_hash')).toBe(bytes)
  })
  it('reduces RSS to titles and links', () => {
    const xml = '<rss><channel><lastBuildDate>now</lastBuildDate><item><title>خبر</title><link>https://spa.gov.sa/1</link></item></channel></rss>'
    expect(dec(normalizeBody(enc(xml), 'application/rss+xml', 'rss'))).toBe('خبر|https://spa.gov.sa/1')
  })
  it('sorts JSON keys for APIs', () => {
    const a = normalizeBody(enc('{"b":1,"a":2}'), 'application/json', 'api')
    const b = normalizeBody(enc('{"a":2, "b":1}'), 'application/json', 'api')
    expect(dec(a)).toBe(dec(b))
  })
})

describe('decide', () => {
  it('marks a first successful check ok without a change alert', () => {
    expect(decide({ last_content_hash: null, consecutive_failures: 2 }, true, 'h1')).toEqual({ status: 'ok', consecutive_failures: 0, link_status: 'ok', alert: null })
  })
  it('flags a changed page', () => {
    expect(decide({ last_content_hash: 'h1', consecutive_failures: 0 }, true, 'h2').alert).toBe('source_changed')
  })
  it('alerts once, on the fourth failure in a row (more than 3)', () => {
    const alerts = [0, 1, 2, 3, 4, 5].map((n) => decide({ last_content_hash: 'h', consecutive_failures: n }, false, null).alert)
    expect(alerts).toEqual([null, null, null, 'source_failing', null, null])
  })
})

describe('fetchWhitelisted', () => {
  const page = 'x'.repeat(100)
  it('follows redirects inside the whitelist', async () => {
    const calls: string[] = []
    const f = async (url: string) => {
      calls.push(url)
      return url.endsWith('/old')
        ? new Response(null, { status: 301, headers: { location: '/new' } })
        : new Response(page, { status: 200, headers: { 'content-type': 'text/html' } })
    }
    const r = await fetchWhitelisted('https://zatca.gov.sa/old', DOMAINS, f)
    expect(r.ok).toBe(true)
    expect(r.finalUrl).toBe('https://zatca.gov.sa/new')
    expect(calls).toHaveLength(2)
  })
  it('refuses a redirect off the whitelist', async () => {
    const f = async () => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } })
    const r = await fetchWhitelisted('https://zatca.gov.sa/x', DOMAINS, f)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('not on the official whitelist')
  })
  it('never fetches a non-whitelisted URL', async () => {
    let called = false
    const r = await fetchWhitelisted('https://example.com', DOMAINS, async () => {
      called = true
      return new Response(page)
    })
    expect(r.ok).toBe(false)
    expect(called).toBe(false)
  })
  it('reports HTTP errors and timeouts', async () => {
    expect((await fetchWhitelisted('https://zatca.gov.sa/x', DOMAINS, async () => new Response('no', { status: 404 }))).error).toBe('HTTP 404')
    const slow = (_u: string, init: RequestInit) =>
      new Promise<Response>((_r, reject) => init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
    expect((await fetchWhitelisted('https://zatca.gov.sa/x', DOMAINS, slow, { timeoutMs: 10 })).error).toBe('timeout')
  })
})

describe('helpers', () => {
  it('hashes with sha256', async () => {
    expect(await sha256Hex(enc('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
  it('compares secrets', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('', '')).toBe(false)
  })
  it('reads JWT claims', () => {
    const payload = btoa(JSON.stringify({ sub: 'u1', aal: 'aal2' })).replace(/=+$/, '')
    expect(jwtClaims(`h.${payload}.s`)).toEqual({ sub: 'u1', aal: 'aal2' })
    expect(jwtClaims('garbage')).toEqual({})
  })

  it('identifies a file that is too large by its headers instead of downloading it', async () => {
    let pulled = false
    const body = new ReadableStream({ pull: () => { pulled = true } }, { highWaterMark: 0 })
    const r = await fetchWhitelisted('https://gosi.gov.sa/big.pdf', DOMAINS, async () =>
      new Response(body, { headers: { 'content-length': '50000000', etag: '"v7"', 'last-modified': 'Mon, 01 Dec 2026 00:00:00 GMT' } }), { maxBytes: 1000 })
    expect(r.ok).toBe(true)
    expect(r.fingerprint).toBe('metadata')
    expect(new TextDecoder().decode(r.bytes)).toContain('etag="v7"')
    expect(pulled).toBe(false)
  })

  it('stops reading a stream without length as soon as it passes the cap', async () => {
    let sent = 0
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => { sent += 1; c.enqueue(new Uint8Array(500)) } })
    const r = await fetchWhitelisted('https://gosi.gov.sa/stream', DOMAINS, async () => new Response(endless), { maxBytes: 2000 })
    expect(r).toMatchObject({ ok: false, error: 'response too large' })
    expect(sent).toBeLessThan(10)
  })
})

describe('large-file helpers', () => {
  it('needs an ETag or Last-Modified to fingerprint by metadata', () => {
    expect(metadataFingerprint(new Headers({ 'content-length': '10' }))).toBeNull()
    expect(metadataFingerprint(new Headers({ 'last-modified': 'x' }))).toContain('modified=x')
  })
  it('reads small bodies whole', async () => {
    expect((await readCapped(new Response('abc'), 10))?.byteLength).toBe(3)
    expect(await readCapped(new Response('abcdef'), 3)).toBeNull()
  })
})

describe('broken vs unreachable', () => {
  const prev = { last_content_hash: 'h', consecutive_failures: 0 }
  it('marks a link broken only when the page is gone', () => {
    expect(decide(prev, false, null, 404).link_status).toBe('broken')
    expect(decide(prev, false, null, 410).link_status).toBe('broken')
  })
  it('keeps timeouts, blocks and server errors as unverified, but still counts the failure', () => {
    for (const status of [null, 403, 429, 500, 503]) {
      const d = decide(prev, false, null, status)
      expect(d.link_status).toBe('unverified')
      expect(d.consecutive_failures).toBe(1)
    }
    expect(isGone(200)).toBe(false)
  })
})
