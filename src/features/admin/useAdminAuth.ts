import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from './adminService'

export type AdminState =
  | { step: 'loading' }
  | { step: 'signed-out'; notice?: string }
  | { step: 'denied' }
  | { step: 'enroll' }
  | { step: 'verify'; factorId: string }
  | { step: 'ready'; email: string }

export const IDLE_MS = 15 * 60 * 1000

/**
 * Works out where the signed-in user stands: password only, MFA pending, or a verified admin.
 * The final word is always the database's is_admin(), which requires the admin role AND an aal2 (MFA) session.
 */
async function resolve(): Promise<AdminState> {
  const client = db()
  const { data: sessionData } = await client.auth.getSession()
  const session = sessionData.session
  if (!session) return { step: 'signed-out' }

  // Users may read only their own roles (RLS). Non-admins are signed out before any MFA step.
  const { data: roles, error: rolesError } = await client.from('user_roles').select('role').eq('user_id', session.user.id)
  if (rolesError || !roles?.some((r: { role: string }) => r.role === 'admin')) {
    await client.auth.signOut()
    return { step: 'denied' }
  }

  const { data: aal } = await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aal?.currentLevel !== 'aal2') {
    const { data: factors } = await client.auth.mfa.listFactors()
    const verified = factors?.totp.find((f) => f.status === 'verified')
    return verified ? { step: 'verify', factorId: verified.id } : { step: 'enroll' }
  }

  const { data: isAdmin, error } = await client.rpc('is_admin')
  if (error || isAdmin !== true) {
    await client.auth.signOut()
    return { step: 'denied' }
  }
  return { step: 'ready', email: session.user.email ?? '' }
}

export function useAdminAuth() {
  const [state, setState] = useState<AdminState>({ step: 'loading' })
  const timer = useRef<number | undefined>(undefined)

  const refresh = useCallback(async () => {
    try {
      setState(await resolve())
    } catch {
      setState({ step: 'signed-out', notice: 'تعذر التحقق من الجلسة. حاول مرة ثانية.' })
    }
  }, [])

  const signOut = useCallback(async (notice?: string) => {
    await db().auth.signOut()
    setState(notice ? { step: 'signed-out', notice } : { step: 'signed-out' })
  }, [])

  useEffect(() => {
    void refresh()
    const { data } = db().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setState((s) => (s.step === 'signed-out' || s.step === 'denied' ? s : { step: 'signed-out' }))
    })
    return () => data.subscription.unsubscribe()
  }, [refresh])

  // Sign out after 15 minutes without activity.
  const signedIn = state.step === 'ready' || state.step === 'verify' || state.step === 'enroll'
  useEffect(() => {
    if (!signedIn) return
    const reset = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void signOut('انتهت الجلسة بسبب عدم النشاط. سجّل دخولك مرة ثانية.'), IDLE_MS)
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => {
      window.clearTimeout(timer.current)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [signedIn, signOut])

  return { state, refresh, signOut }
}

/** Client-side brake on repeated failed logins (Supabase Auth also rate limits on the server). */
export function useLoginThrottle() {
  const fails = useRef(0)
  const [lockedUntil, setLockedUntil] = useState(0)
  const fail = useCallback(() => {
    fails.current += 1
    if (fails.current >= 5) setLockedUntil(Date.now() + 30_000 * 2 ** Math.min(fails.current - 5, 5))
  }, [])
  const succeed = useCallback(() => {
    fails.current = 0
    setLockedUntil(0)
  }, [])
  return { lockedUntil, fail, succeed }
}
