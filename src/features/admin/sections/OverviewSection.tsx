import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/services/queryKeys'
import { fetchOverview } from '../adminService'
import { Card, ErrorText, Loading } from '../ui'
import { when } from '../format'

function Stat({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div className={`rounded-lg border-2 p-4 ${warn ? 'border-danger' : 'border-line'} bg-card`}>
      <p className="m-0 text-[14px] text-soft">{label}</p>
      <p className="m-0 font-num text-3xl font-bold">{value}</p>
    </div>
  )
}

export function OverviewSection() {
  const q = useQuery({ queryKey: queryKeys.admin.overview, queryFn: fetchOverview, refetchInterval: 60_000 })
  if (q.isPending) return <Loading />
  if (q.isError) return <ErrorText error={q.error} />
  const o = q.data
  const max = Math.max(1, ...o.views_by_day.map((d) => d.views))
  return (
    <>
      <h1 className="m-0 mb-4 text-2xl font-bold">نظرة عامة</h1>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="زيارات اليوم" value={o.views_today} />
        <Stat label="زيارات 30 يوماً" value={o.views_30d} />
        <Stat label="قواعد منشورة" value={o.rules_published} />
        <Stat label="قواعد لم يُتحقق منها آلياً" value={o.rules_unverified} warn={o.rules_unverified > 0} />
        <Stat label="المصادر" value={o.sources_total} />
        <Stat label="مصادر فيها أعطال" value={o.sources_failing} warn={o.sources_failing > 0} />
        <Stat label="تنبيهات مفتوحة" value={o.open_alerts} warn={o.open_alerts > 0} />
        <Stat label="آخر فحص" value={o.last_run ? o.last_run.status : '—'} warn={o.last_run?.status === 'failed'} />
      </div>
      {o.last_run && <p className="text-[14px] text-soft">آخر تشغيل: {when(o.last_run.started_at)}</p>}
      <Card title="الزيارات اليومية (30 يوماً)">
        {o.views_by_day.length === 0 ? (
          <p className="m-0 text-soft">لا توجد زيارات مسجلة بعد.</p>
        ) : (
          <ul className="m-0 grid list-none gap-1 p-0">
            {o.views_by_day.map((d) => (
              <li key={d.day} className="grid grid-cols-[96px_1fr_56px] items-center gap-2 text-[13px]">
                <span className="font-num" dir="ltr">
                  {d.day}
                </span>
                <span className="block h-3 rounded-sm bg-series-a" style={{ width: `${(d.views / max) * 100}%` }} />
                <span className="font-num">{d.views}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="أكثر الصفحات زيارة">
        <ol className="m-0 ps-5">
          {o.top_paths.map((p) => (
            <li key={p.path}>
              <span dir="ltr" className="font-num">
                {p.path}
              </span>{' '}
              — {p.views}
            </li>
          ))}
        </ol>
      </Card>
    </>
  )
}
