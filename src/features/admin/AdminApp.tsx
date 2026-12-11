import { NavLink, Route, Routes } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Layout } from '@/components/layout/Layout'
import NotFoundPage from '@/features/NotFoundPage'
import { useSeo } from '@/hooks/useSeo'
import { supabase } from '@/lib/supabase'
import { queryKeys } from '@/services/queryKeys'
import { fetchAlerts } from './adminService'
import { EnrollScreen, LoginScreen, VerifyScreen } from './AuthScreens'
import { AlertsSection } from './sections/AlertsSection'
import { AuditSection } from './sections/AuditSection'
import { ContentSection } from './sections/ContentSection'
import { JobsSection } from './sections/JobsSection'
import { OverviewSection } from './sections/OverviewSection'
import { SettingsSection } from './sections/SettingsSection'
import { SourcesSection } from './sections/SourcesSection'
import { UsersSection } from './sections/UsersSection'
import { useAdminAuth } from './useAdminAuth'

const NAV = [
  ['', 'نظرة عامة'],
  ['content', 'المحتوى'],
  ['sources', 'المصادر'],
  ['jobs', 'المهام والأخطاء'],
  ['alerts', 'التنبيهات'],
  ['users', 'المستخدمون'],
  ['audit', 'سجل التدقيق'],
  ['settings', 'الإعدادات'],
] as const

function NotFound() {
  return (
    <Layout>
      <NotFoundPage />
    </Layout>
  )
}

export default function AdminApp({ basePath }: { basePath: string }) {
  useSeo({ title: 'لوحة', noindex: true })
  if (!supabase) return <NotFound />
  return <Gate basePath={basePath} />
}

function Gate({ basePath }: { basePath: string }) {
  const { state, refresh, signOut } = useAdminAuth()
  const done = () => void refresh()
  const cancel = () => void signOut()
  switch (state.step) {
    case 'loading':
      return null
    case 'denied':
      return <NotFound />
    case 'signed-out':
      return <LoginScreen notice={state.notice} onDone={done} />
    case 'enroll':
      return <EnrollScreen onDone={done} onCancel={cancel} />
    case 'verify':
      return <VerifyScreen factorId={state.factorId} onDone={done} onCancel={cancel} />
    case 'ready':
      return <Panel basePath={basePath} email={state.email} onSignOut={cancel} />
  }
}

function Panel({ basePath, email, onSignOut }: { basePath: string; email: string; onSignOut: () => void }) {
  const alerts = useQuery({ queryKey: queryKeys.admin.alerts, queryFn: () => fetchAlerts(false), refetchInterval: 60_000 })
  const open = alerts.data?.length ?? 0
  return (
    <div dir="rtl" lang="ar" className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line bg-card px-gutter py-3">
        <p className="m-0 font-bold">لوحة التحكم</p>
        <div className="flex flex-wrap items-center gap-3 text-[14px]">
          <span dir="ltr" className="text-soft">
            {email}
          </span>
          <button type="button" onClick={onSignOut} className="min-h-[44px] rounded-sm border-2 border-current px-3 font-bold">
            خروج
          </button>
        </div>
      </header>
      <nav aria-label="أقسام اللوحة" className="overflow-x-auto border-b-2 border-line px-gutter">
        <ul className="m-0 flex list-none gap-1 p-0">
          {NAV.map(([to, label]) => (
            <li key={to}>
              <NavLink
                end={to === ''}
                to={to ? `${basePath}/${to}` : basePath}
                className={({ isActive }) =>
                  `inline-flex min-h-[44px] items-center whitespace-nowrap px-3 font-bold no-underline ${isActive ? 'border-b-4 border-accent text-ink' : 'text-soft'}`
                }
              >
                {label}
                {to === 'alerts' && open > 0 && (
                  <span className="ms-1 rounded-full bg-danger px-2 text-[12px] text-white" aria-label={`${open} تنبيه مفتوح`}>
                    {open}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="mx-auto max-w-content px-gutter py-6">
        <Routes>
          <Route index element={<OverviewSection />} />
          <Route path="content" element={<ContentSection />} />
          <Route path="sources" element={<SourcesSection />} />
          <Route path="jobs" element={<JobsSection />} />
          <Route path="alerts" element={<AlertsSection />} />
          <Route path="users" element={<UsersSection />} />
          <Route path="audit" element={<AuditSection />} />
          <Route path="settings" element={<SettingsSection />} />
          <Route path="*" element={<p>القسم غير موجود.</p>} />
        </Routes>
      </main>
    </div>
  )
}
