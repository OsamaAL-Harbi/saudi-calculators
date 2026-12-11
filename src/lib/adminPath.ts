import { env } from './env'

const SHAPE = /^ctrl-[a-z0-9]{12,40}$/

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * True when `segment` is the private admin path. Only the hash ships in the bundle. This is an extra
 * hiding layer; the real protection is the admin role + MFA check enforced by the database on every request.
 */
export async function isAdminSegment(segment: string, expectedHash: string = env.adminPathHash): Promise<boolean> {
  if (!expectedHash || !SHAPE.test(segment) || !crypto?.subtle) return false
  return (await sha256Hex(segment)) === expectedHash
}
