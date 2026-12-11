import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { queryKeys } from '@/services/queryKeys'
import { AUDIT_PAGE, AuditFilterSchema, exportAudit, fetchAudit, type AuditFilter } from '../adminService'
import { Card, ErrorText, Field, Loading, Select, Table } from '../ui'
import { td, when } from '../format'

const TABLES = ['', 'rules', 'sources', 'allowed_domains', 'calculators', 'site_settings', 'user_roles', 'alerts']

export function AuditSection() {
  const [f, setF] = useState<AuditFilter>(AuditFilterSchema.parse({}))
  const q = useQuery({ queryKey: queryKeys.admin.audit(f), queryFn: () => fetchAudit(f), placeholderData: keepPreviousData })
  const exp = useMutation({
    mutationFn: () => exportAudit(f),
    onSuccess: (csv) => {
      const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    },
  })
  const set = (patch: Partial<AuditFilter>) => setF((p) => AuditFilterSchema.parse({ ...p, ...patch, page: patch.page ?? 1 }))
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / AUDIT_PAGE))

  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">سجل التدقيق</h1>
      <Card
        actions={
          <Button onClick={() => exp.mutate()} disabled={exp.isPending}>
            تصدير CSV
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select id="au-t" label="الجدول" value={f.table} onChange={(e) => set({ table: e.target.value })}>
            {TABLES.map((t) => (
              <option key={t} value={t}>
                {t || 'الكل'}
              </option>
            ))}
          </Select>
          <Select id="au-a" label="العملية" value={f.action} onChange={(e) => set({ action: AuditFilterSchema.shape.action.parse(e.target.value) })}>
            {['', 'INSERT', 'UPDATE', 'DELETE'].map((a) => (
              <option key={a} value={a}>
                {a || 'الكل'}
              </option>
            ))}
          </Select>
          <Field id="au-u" label="المنفّذ (UUID)" dir="ltr" value={f.actor} maxLength={36} onChange={(e) => set({ actor: e.target.value.toLowerCase().replace(/[^0-9a-f-]/g, '') })} />
          <Field id="au-f" label="من" type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          <Field id="au-to" label="إلى" type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        <ErrorText error={exp.error} />
      </Card>
      <Card title={q.data ? `${q.data.total} سجل` : undefined}>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <ErrorText error={q.error} />
        ) : (
          <Table head={['الوقت', 'المنفّذ', 'العملية', 'الجدول', 'السجل', 'التغيير']}>
            {q.data.rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>{when(r.created_at)}</td>
                <td className={`${td} font-num text-[12px]`} dir="ltr">
                  {r.actor ?? 'system'}
                </td>
                <td className={td}>{r.action}</td>
                <td className={td}>{r.table_name}</td>
                <td className={`${td} font-num text-[12px]`} dir="ltr">
                  {r.record_id}
                </td>
                <td className={td}>
                  <details>
                    <summary className="cursor-pointer">عرض</summary>
                    <pre dir="ltr" className="max-w-[420px] overflow-auto whitespace-pre-wrap text-[11px]">
                      {JSON.stringify({ old: r.old_data, new: r.new_data }, null, 1)}
                    </pre>
                  </details>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {pages > 1 && (
          <nav aria-label="صفحات السجل" className="mt-3 flex items-center justify-center gap-3">
            <Button variant="ghost" disabled={f.page <= 1} onClick={() => set({ page: f.page - 1 })}>
              السابق
            </Button>
            <span>
              {f.page} / {pages}
            </span>
            <Button variant="ghost" disabled={f.page >= pages} onClick={() => set({ page: f.page + 1 })}>
              التالي
            </Button>
          </nav>
        )}
      </Card>
    </>
  )
}
