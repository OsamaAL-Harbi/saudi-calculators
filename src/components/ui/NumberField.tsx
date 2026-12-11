import type { DictKey } from '@/lib/i18n/ar'
import { FieldMessage } from './FieldMessage'
import { inputClass, labelClass } from './fieldStyles'

interface Props {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: DictKey | null
  hint?: string
  disabled?: boolean
  step?: number
  max?: number
}

export function NumberField({ id, label, value, onChange, error = null, hint, disabled = false, step, max }: Props) {
  const msgId = `${id}-msg`
  const hasMsg = Boolean(error || hint)
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        {...(max !== undefined ? { max } : {})}
        step={step ?? 'any'}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={hasMsg ? msgId : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
      <FieldMessage id={msgId} error={error} {...(hint ? { hint } : {})} />
    </div>
  )
}
