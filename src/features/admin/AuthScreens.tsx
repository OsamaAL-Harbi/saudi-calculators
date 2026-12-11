import { useEffect, useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { db } from './adminService'
import { useLoginThrottle } from './useAdminAuth'
import { Card, ErrorText, Field } from './ui'

const LoginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(8).max(200) })
const CodeSchema = z.string().regex(/^\d{6}$/, 'الرمز 6 أرقام')

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main dir="rtl" lang="ar" className="mx-auto max-w-md px-gutter py-12">
      <h1 className="m-0 mb-5 text-2xl font-bold">{title}</h1>
      {children}
    </main>
  )
}

export function LoginScreen({ notice, onDone }: { notice?: string | undefined; onDone: () => void }) {
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const { lockedUntil, fail, succeed } = useLoginThrottle()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (lockedUntil <= Date.now()) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [lockedUntil])
  const locked = lockedUntil > now

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const parsed = LoginSchema.safeParse({ email: form.get('email'), password: form.get('password') })
    if (!parsed.success) {
      setError(new Error('البريد أو كلمة المرور غير صحيحة'))
      return
    }
    setBusy(true)
    setError(null)
    const { error: err } = await db().auth.signInWithPassword(parsed.data)
    setBusy(false)
    if (err) {
      fail()
      // Same message whatever went wrong, so the form does not reveal which accounts exist.
      setError(new Error('البريد أو كلمة المرور غير صحيحة'))
      return
    }
    succeed()
    onDone()
  }

  return (
    <Shell title="تسجيل الدخول">
      <Card>
        {notice && (
          <p role="status" className="m-0 mb-3">
            {notice}
          </p>
        )}
        <form onSubmit={(e) => void submit(e)} noValidate>
          <Field id="a-email" name="email" label="البريد الإلكتروني" type="email" autoComplete="username" required dir="ltr" />
          <Field id="a-pass" name="password" label="كلمة المرور" type="password" autoComplete="current-password" required dir="ltr" />
          <Button type="submit" className="mt-4 w-full" disabled={busy || locked}>
            {locked ? `انتظر ${Math.ceil((lockedUntil - now) / 1000)} ثانية` : busy ? '…' : 'دخول'}
          </Button>
          <ErrorText error={error} />
        </form>
      </Card>
    </Shell>
  )
}

export function EnrollScreen({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let live = true
    void (async () => {
      const client = db()
      // Remove any half-finished enrolment first, then start a fresh one.
      const { data: list } = await client.auth.mfa.listFactors()
      for (const f of list?.all ?? []) if (f.status !== 'verified') await client.auth.mfa.unenroll({ factorId: f.id })
      const { data, error: err } = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: `admin-${Date.now()}` })
      if (!live) return
      if (err || data.type !== 'totp') setError(err ?? new Error('تعذر بدء التفعيل'))
      else setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
    })()
    return () => {
      live = false
    }
  }, [])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!factor) return
    const code = CodeSchema.safeParse(String(new FormData(e.currentTarget).get('code') ?? '').trim())
    if (!code.success) return setError(new Error('الرمز 6 أرقام'))
    const { error: err } = await db().auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.data })
    if (err) return setError(new Error('الرمز غير صحيح'))
    onDone()
  }

  return (
    <Shell title="تفعيل المصادقة الثنائية (إلزامي)">
      <Card>
        <p className="m-0 mb-3">امسح الرمز بتطبيق مصادقة (مثل Google Authenticator أو Microsoft Authenticator)، ثم اكتب الرمز المكوّن من 6 أرقام.</p>
        {factor ? (
          <>
            <img src={factor.qr} alt="رمز QR لتفعيل المصادقة الثنائية" width={200} height={200} className="mx-auto block rounded-sm bg-white p-2" />
            <p className="mt-3 text-[13px] text-soft">
              أو أدخل المفتاح يدوياً: <code dir="ltr" className="break-all font-num">{factor.secret}</code>
            </p>
            <form onSubmit={(e) => void submit(e)} noValidate>
              <Field id="a-code" name="code" label="رمز التحقق" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" required />
              <Button type="submit" className="mt-4 w-full">
                تفعيل
              </Button>
            </form>
          </>
        ) : (
          !error && <p role="status">جاري التحضير…</p>
        )}
        <ErrorText error={error} />
        <Button variant="ghost" className="mt-3" onClick={onCancel}>
          خروج
        </Button>
      </Card>
    </Shell>
  )
}

export function VerifyScreen({ factorId, onDone, onCancel }: { factorId: string; onDone: () => void; onCancel: () => void }) {
  const [error, setError] = useState<unknown>(null)
  const { lockedUntil, fail, succeed } = useLoginThrottle()
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (lockedUntil > Date.now()) return setError(new Error('محاولات كثيرة، انتظر قليلاً'))
    const code = CodeSchema.safeParse(String(new FormData(e.currentTarget).get('code') ?? '').trim())
    if (!code.success) return setError(new Error('الرمز 6 أرقام'))
    const { error: err } = await db().auth.mfa.challengeAndVerify({ factorId, code: code.data })
    if (err) {
      fail()
      return setError(new Error('الرمز غير صحيح'))
    }
    succeed()
    onDone()
  }
  return (
    <Shell title="رمز المصادقة الثنائية">
      <Card>
        <form onSubmit={(e) => void submit(e)} noValidate>
          <Field id="a-code" name="code" label="الرمز من تطبيق المصادقة" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" required autoFocus />
          <Button type="submit" className="mt-4 w-full">
            تحقق
          </Button>
          <ErrorText error={error} />
        </form>
        <Button variant="ghost" className="mt-3" onClick={onCancel}>
          خروج
        </Button>
      </Card>
    </Shell>
  )
}
