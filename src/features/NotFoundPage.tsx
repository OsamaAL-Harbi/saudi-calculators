import { Link } from 'react-router-dom'
import { Panel } from '@/components/ui/Panel'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { DEFAULT_PATH } from './registry'

export default function NotFoundPage() {
  useDocumentTitle('الصفحة غير موجودة')
  return (
    <Panel>
      <h2 className="m-0 mb-2 text-2xl font-bold">الصفحة غير موجودة</h2>
      <p className="m-0 mb-4 text-soft">الرابط اللي فتحته ما يوصل لأي حاسبة.</p>
      <Link to={DEFAULT_PATH} className="inline-flex min-h-[44px] items-center rounded-sm bg-ink px-4 text-bg no-underline">
        افتح حاسبة نهاية الخدمة
      </Link>
    </Panel>
  )
}
