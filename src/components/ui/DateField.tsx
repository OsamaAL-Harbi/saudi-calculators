import type { DictKey } from '@/lib/i18n/ar'
import { FieldMessage } from './FieldMessage'
import { inputClass, labelClass } from './fieldStyles'

interface Props {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: DictKey | null
}

export function DateField({ id, label, value, onChange, error = null }: Props) {
  const msgId = `${id}-msg`
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? msgId : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
      <FieldMessage id={msgId} error={error} />
    </div>
  )
}
