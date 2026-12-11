import { NotFoundContent } from '@/components/layout/Layout'
import { useSeo } from '@/hooks/useSeo'
import { useI18n } from '@/lib/i18n'

export default function NotFoundPage() {
  const { t } = useI18n()
  useSeo({ title: t('notFound.title'), noindex: true })
  return <NotFoundContent />
}
