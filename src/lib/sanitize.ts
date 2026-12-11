import DOMPurify from 'dompurify'

/** Admin-written announcement: only bold, italics, line breaks and https links survive. */
export function sanitizeAnnouncement(html: string): string {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['a', 'strong', 'em', 'b', 'i', 'br'],
    ALLOWED_ATTR: ['href'],
    ALLOWED_URI_REGEXP: /^https:\/\//i,
  })
  // Links open safely in a new tab.
  const doc = new DOMParser().parseFromString(`<div>${clean}</div>`, 'text/html')
  doc.querySelectorAll('a').forEach((a) => {
    a.setAttribute('target', '_blank')
    a.setAttribute('rel', 'noopener noreferrer nofollow')
  })
  return doc.body.firstElementChild?.innerHTML ?? ''
}
