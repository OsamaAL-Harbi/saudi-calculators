import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { queryKeys } from '@/services/queryKeys'
import { fetchAdminSources, fetchChecks, fetchRuns } from '../adminService'
import { Card, ErrorText, Loading, Table, Toggle } from '../ui'
import { td, when } from '../format'

export function JobsSection() {
  const [onlyFailed, setOnlyFailed] = useState(true)
  const runs = useQuery({ queryKey: queryKeys.admin.runs, queryFn: fetchRuns, refetchInterval: 60_000 })
  const checks = useQuery({ queryKey: [...queryKeys.admin.checks, onlyFailed], queryFn: () => fetchChecks(onlyFailed) })
  const sources = useQuery({ queryKey: queryKeys.admin.sources, queryFn: fetchAdminSources })
  const name = (id: string) => sources.data?.find((s) => s.id === id)?.name_ar ?? id

  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">المهام المجدولة والأخطاء</h1>
      <Card title="آخر تشغيلات المهمة (كل 6 ساعات تقريباً)">
        {runs.isPending ? (
          <Loading />
        ) : runs.isError ? (
          <ErrorText error={runs.error} />
        ) : runs.data.length === 0 ? (
          <p className="m-0 text-soft">لم تعمل المهمة بعد. تأكد من إعداد pg_cron وأسرار Vault (انظر docs/SETUP.md).</p>
        ) : (
          <Table head={['البدء', 'الانتهاء', 'المصدر', 'الحالة', 'التفاصيل']}>
            {runs.data.map((r) => (
              <tr key={r.id}>
                <td className={td}>{when(r.started_at)}</td>
                <td className={td}>{when(r.finished_at)}</td>
                <td className={td}>{r.trigger === 'cron' ? 'مجدول' : 'يدوي'}</td>
                <td className={`${td} font-bold ${r.status === 'failed' ? 'text-danger' : ''}`}>{r.status}</td>
                <td className={`${td} font-num text-[12px]`} dir="ltr">
                  {JSON.stringify(r.details)}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card title="سجل فحص المصادر" actions={<Toggle label="الأخطاء فقط" checked={onlyFailed} onChange={setOnlyFailed} />}>
        {checks.isPending ? (
          <Loading />
        ) : checks.isError ? (
          <ErrorText error={checks.error} />
        ) : checks.data.length === 0 ? (
          <p className="m-0 text-soft">لا شيء هنا.</p>
        ) : (
          <Table head={['الوقت', 'المصدر', 'النتيجة', 'HTTP', 'المدة', 'الخطأ']}>
            {checks.data.map((c) => (
              <tr key={c.id}>
                <td className={td}>{when(c.checked_at)}</td>
                <td className={td}>{name(c.source_id)}</td>
                <td className={`${td} font-bold ${c.status === 'failed' ? 'text-danger' : ''}`}>{c.status}</td>
                <td className={`${td} font-num`}>{c.http_status ?? '—'}</td>
                <td className={`${td} font-num`}>{c.duration_ms === null ? '—' : `${c.duration_ms}ms`}</td>
                <td className={`${td} max-w-[320px] break-words text-[12px]`}>{c.error ?? '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  )
}
