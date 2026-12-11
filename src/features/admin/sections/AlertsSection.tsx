import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { queryKeys } from '@/services/queryKeys'
import { fetchAlerts, resolveAlert } from '../adminService'
import { Card, ErrorText, Loading, Toggle } from '../ui'
import { when } from '../format'

const KIND = { source_failing: 'مصدر يفشل (أكثر من 3 مرات متتالية)', source_changed: 'محتوى المصدر تغيّر: راجع القاعدة', rule_link_broken: 'رابط قاعدة لا يعمل' } as const

export function AlertsSection() {
  const qc = useQueryClient()
  const [all, setAll] = useState(false)
  const q = useQuery({ queryKey: [...queryKeys.admin.alerts, all], queryFn: () => fetchAlerts(all) })
  const m = useMutation({
    mutationFn: resolveAlert,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.alerts })
      void qc.invalidateQueries({ queryKey: queryKeys.admin.overview })
    },
  })
  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">التنبيهات</h1>
      <Card actions={<Toggle label="اعرض المحلولة أيضاً" checked={all} onChange={setAll} />}>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <ErrorText error={q.error} />
        ) : q.data.length === 0 ? (
          <p className="m-0">لا توجد تنبيهات مفتوحة.</p>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {q.data.map((a) => (
              <li key={a.id} className={`rounded-sm border-2 p-3 ${a.resolved_at ? 'border-line opacity-70' : 'border-danger'}`}>
                <p className="m-0 font-bold">{KIND[a.kind]}</p>
                <p className="m-0 break-words text-[14px]">{a.message}</p>
                <p className="m-0 text-[13px] text-soft">
                  {when(a.created_at)}
                  {a.resolved_at && ` · حُلّ ${when(a.resolved_at)}`}
                </p>
                {!a.resolved_at && (
                  <Button variant="ghost" className="mt-2" onClick={() => m.mutate(a.id)} disabled={m.isPending}>
                    تم الحل
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <ErrorText error={m.error} />
      </Card>
    </>
  )
}
