import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { queryKeys } from '@/services/queryKeys'
import {
  addDomain,
  addSource,
  deleteDomain,
  DomainSchema,
  fetchAdminSources,
  fetchDomains,
  fetchNow,
  NewSourceSchema,
  setSourceEnabled,
} from '../adminService'
import { Card, ConfirmButton, ErrorText, Field, Loading, Select, Table, Toggle } from '../ui'
import { td, when } from '../format'

export function SourcesSection() {
  const qc = useQueryClient()
  const sources = useQuery({ queryKey: queryKeys.admin.sources, queryFn: fetchAdminSources })
  const invalidate = () => {
    for (const k of [queryKeys.admin.sources, queryKeys.admin.runs, queryKeys.admin.checks, queryKeys.admin.alerts, queryKeys.admin.overview]) void qc.invalidateQueries({ queryKey: k })
  }
  const enable = useMutation({ mutationFn: (v: { id: string; on: boolean }) => setSourceEnabled(v.id, v.on), onSuccess: invalidate })
  const now = useMutation({ mutationFn: (slug?: string) => fetchNow(slug), onSuccess: invalidate })

  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">المصادر الرسمية</h1>
      <Card
        title="المصادر"
        actions={
          <Button onClick={() => now.mutate(undefined)} disabled={now.isPending}>
            {now.isPending ? 'جاري الفحص…' : 'افحص الكل الآن'}
          </Button>
        }
      >
        {now.isSuccess && (
          <p role="status" className="m-0 mb-2">
            {'dispatched' in now.data
              ? `بدأ فحص ${now.data.dispatched} مصدر في الخلفية. حدّث الصفحة بعد دقيقة لترى النتائج.`
              : `تم الفحص: ${Object.entries(now.data.results).map(([k, v]) => `${k} (${v})`).join('، ')}`}
          </p>
        )}
        <ErrorText error={now.error ?? enable.error} />
        {sources.isPending ? (
          <Loading />
        ) : sources.isError ? (
          <ErrorText error={sources.error} />
        ) : (
          <Table head={['المصدر', 'الحالة', 'آخر نجاح', 'نسبة الفشل', 'أعطال متتالية', 'آخر خطأ', '']}>
            {sources.data.map((s) => (
              <tr key={s.id}>
                <td className={td}>
                  <p className="m-0 font-bold">{s.name_ar}</p>
                  <a href={s.check_url} target="_blank" rel="noopener noreferrer" dir="ltr" className="break-all text-[12px] text-soft">
                    {s.check_url}
                  </a>
                </td>
                <td className={td}>
                  <Toggle label={s.is_enabled ? 'مفعّل' : 'معطّل'} checked={s.is_enabled} onChange={(on) => enable.mutate({ id: s.id, on })} />
                  <p className="m-0 text-[12px]">{s.link_status}</p>
                </td>
                <td className={td}>{when(s.last_success_at)}</td>
                <td className={`${td} font-num`}>{s.total_checks ? `${Math.round((s.failed_checks / s.total_checks) * 100)}%` : '—'}</td>
                <td className={`${td} font-num ${s.consecutive_failures > 3 ? 'font-bold text-danger' : ''}`}>{s.consecutive_failures}</td>
                <td className={`${td} max-w-[240px] break-words text-[12px]`}>{s.last_error ?? '—'}</td>
                <td className={td}>
                  <Button variant="ghost" disabled={now.isPending || !s.is_enabled} onClick={() => now.mutate(s.slug)}>
                    افحص الآن
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <AddSourceCard onAdded={invalidate} />
      <DomainsCard />
    </>
  )
}

function AddSourceCard({ onAdded }: { onAdded: () => void }) {
  const domains = useQuery({ queryKey: queryKeys.admin.domains, queryFn: fetchDomains })
  const [error, setError] = useState<unknown>(null)
  const m = useMutation({ mutationFn: addSource, onSuccess: onAdded })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const parsed = NewSourceSchema.safeParse(f)
    if (!parsed.success) return setError(new Error(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' · ')))
    setError(null)
    m.mutate(parsed.data, { onSuccess: () => (e.target as HTMLFormElement).reset() })
  }
  return (
    <Card title="إضافة مصدر">
      <form onSubmit={submit} className="grid grid-cols-1 gap-x-3 sm:grid-cols-2" noValidate>
        <Field id="ns-slug" name="slug" label="المعرف (slug)" dir="ltr" required />
        <Select id="ns-domain" name="domain" label="النطاق (من القائمة البيضاء)" required>
          {domains.data?.map((d) => (
            <option key={d.domain} value={d.domain}>
              {d.domain} — {d.entity_ar}
            </option>
          ))}
        </Select>
        <Field id="ns-name-ar" name="name_ar" label="اسم الوثيقة بالعربي" required />
        <Field id="ns-name-en" name="name_en" label="اسم الوثيقة بالإنجليزي" dir="ltr" required />
        <Field id="ns-short-ar" name="short_ar" label="اسم الجهة المختصر بالعربي" required />
        <Field id="ns-short-en" name="short_en" label="اسم الجهة المختصر بالإنجليزي" dir="ltr" required />
        <Field id="ns-home" name="homepage_url" label="رابط الصفحة الرسمية" dir="ltr" required />
        <Field id="ns-check" name="check_url" label="الرابط الذي يُفحص دورياً" dir="ltr" required />
        <Select id="ns-method" name="fetch_method" label="طريقة الفحص" defaultValue="page_hash">
          <option value="page_hash">بصمة الصفحة / الملف</option>
          <option value="rss">RSS</option>
          <option value="api">API (JSON)</option>
        </Select>
        <div className="mt-4 sm:col-span-2">
          <Button type="submit" disabled={m.isPending}>
            إضافة
          </Button>
          <ErrorText error={error ?? m.error} />
        </div>
      </form>
    </Card>
  )
}

function DomainsCard() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: queryKeys.admin.domains, queryFn: fetchDomains })
  const [error, setError] = useState<unknown>(null)
  const inv = () => void qc.invalidateQueries({ queryKey: queryKeys.admin.domains })
  const add = useMutation({ mutationFn: addDomain, onSuccess: inv })
  const del = useMutation({ mutationFn: deleteDomain, onSuccess: inv })
  return (
    <Card title="القائمة البيضاء للنطاقات الرسمية">
      <p className="m-0 mb-3 text-[14px] text-soft">نطاقات gov.sa فقط. الخادم يرفض أي نطاق آخر، ولا يمكن حذف نطاق تستخدمه مصادر.</p>
      {q.isPending ? (
        <Loading />
      ) : (
        <ul className="m-0 mb-3 grid list-none gap-2 p-0">
          {q.data?.map((d) => (
            <li key={d.domain} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
              <span>
                <span dir="ltr" className="font-num font-bold">
                  {d.domain}
                </span>{' '}
                — {d.entity_ar}
              </span>
              <ConfirmButton label="حذف" confirm={`حذف ${d.domain}؟`} onConfirm={() => del.mutate(d.domain)} />
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid grid-cols-1 gap-x-3 sm:grid-cols-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const parsed = DomainSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)))
          if (!parsed.success) return setError(new Error(parsed.error.issues[0]?.message ?? 'بيانات غير صحيحة'))
          setError(null)
          add.mutate(parsed.data)
        }}
      >
        <Field id="nd-domain" name="domain" label="النطاق" dir="ltr" placeholder="example.gov.sa" />
        <Field id="nd-ar" name="entity_ar" label="الجهة بالعربي" />
        <Field id="nd-en" name="entity_en" label="الجهة بالإنجليزي" dir="ltr" />
        <div className="mt-3 sm:col-span-3">
          <Button type="submit">إضافة نطاق</Button>
          <ErrorText error={error ?? add.error ?? del.error ?? q.error} />
        </div>
      </form>
    </Card>
  )
}
