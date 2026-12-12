import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router'
import { Layout } from '@/components/layout/Layout'
import { Skeleton } from '@/components/ui/Skeleton'
import EndOfServicePage from '@/features/end-of-service/EndOfServicePage'
import HomePage from '@/features/home/HomePage'
import AdminGate from '@/features/AdminGate'
import NotFoundPage from '@/features/NotFoundPage'
import SalaryPage from '@/features/salary/SalaryPage'
import VatPage from '@/features/vat/VatPage'
import ZakatPage from '@/features/zakat/ZakatPage'

const RulesPage = lazy(() => import('@/features/rules/RulesPage'))
const SavedPage = lazy(() => import('@/features/saved/SavedPage'))
const AboutPage = lazy(() => import('@/features/about/AboutPage'))
const PrivacyPage = lazy(() => import('@/features/privacy/PrivacyPage'))

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Skeleton className="h-[320px]" />}>{children}</Suspense>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path=":seg/*" element={<AdminGate />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="end-of-service" element={<EndOfServicePage />} />
        <Route path="zakat" element={<ZakatPage />} />
        <Route path="salary" element={<SalaryPage />} />
        <Route path="vat" element={<VatPage />} />
        <Route path="sources" element={<Lazy><RulesPage /></Lazy>} />
        <Route path="saved" element={<Lazy><SavedPage /></Lazy>} />
        <Route path="about" element={<Lazy><AboutPage /></Lazy>} />
        <Route path="privacy" element={<Lazy><PrivacyPage /></Lazy>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
