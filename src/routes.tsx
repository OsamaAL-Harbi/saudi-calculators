import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import EndOfServicePage from '@/features/end-of-service/EndOfServicePage'
import NotFoundPage from '@/features/NotFoundPage'
import { DEFAULT_PATH } from '@/features/registry'
import SalaryPage from '@/features/salary/SalaryPage'
import VatPage from '@/features/vat/VatPage'
import ZakatPage from '@/features/zakat/ZakatPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={DEFAULT_PATH} replace />} />
        <Route path="end-of-service" element={<EndOfServicePage />} />
        <Route path="zakat" element={<ZakatPage />} />
        <Route path="salary" element={<SalaryPage />} />
        <Route path="vat" element={<VatPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
