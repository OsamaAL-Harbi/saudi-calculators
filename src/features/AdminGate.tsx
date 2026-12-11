import { lazy, Suspense, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import { isAdminSegment } from '@/lib/adminPath'
import NotFoundPage from './NotFoundPage'

/** Separate chunk, only downloaded after the visited path matches the private admin path's hash. */
const AdminApp = lazy(() => import('@/features/admin/AdminApp'))

/** Any unknown first path segment lands here: the admin panel if it is the private path, otherwise a normal 404. */
export default function AdminGate() {
  const { seg = '' } = useParams()
  const [state, setState] = useState<'checking' | 'admin' | 'other'>(seg.startsWith('ctrl-') ? 'checking' : 'other')

  useEffect(() => {
    let live = true
    if (!seg.startsWith('ctrl-')) {
      setState('other')
      return
    }
    setState('checking')
    void isAdminSegment(seg).then((ok) => live && setState(ok ? 'admin' : 'other'))
    return () => {
      live = false
    }
  }, [seg])

  if (state === 'checking') return null
  if (state === 'admin')
    return (
      <Suspense fallback={null}>
        <AdminApp basePath={`/${seg}`} />
      </Suspense>
    )
  return (
    <Layout>
      <NotFoundPage />
    </Layout>
  )
}
