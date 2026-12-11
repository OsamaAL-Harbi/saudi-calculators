import type { DictKey } from '@/lib/i18n/ar'
import { useI18n } from '@/lib/i18n'

export function FieldMessage({ id, error, hint }: { id: string; error?: DictKey | null; hint?: string }) {
  const { t } = useI18n()
  if (error) {
    return (
      <p id={id} role="alert" className="mt-1.5 text-[13px] font-medium text-danger">
        {t(error)}
      </p>
    )
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 text-[13px] text-soft">
        {hint}
      </p>
    )
  }
  return null
}
