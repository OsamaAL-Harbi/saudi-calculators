import { labelClass } from './fieldStyles'

export interface SegmentOption<V extends string> {
  value: V
  label: string
}

interface Props<V extends string> {
  id: string
  label: string
  options: SegmentOption<V>[]
  value: V
  onChange: (value: V) => void
}

export function Segmented<V extends string>({ id, label, options, value, onChange }: Props<V>) {
  return (
    <div>
      <span id={`${id}-label`} className={labelClass}>
        {label}
      </span>
      <div id={id} role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              data-value={o.value}
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`min-h-[44px] flex-[1_1_120px] cursor-pointer rounded-sm border-2 p-2 text-[15px] font-medium ${
                on ? 'border-ink bg-ink text-bg' : 'border-line bg-bg text-ink'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
