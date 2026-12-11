import { useCallback, useEffect, useState } from 'react'

const PREFIX = 'saudi-calc:'

function load<T extends Record<string, string>>(key: string, defaults: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return defaults
    const stored: unknown = JSON.parse(raw)
    if (typeof stored !== 'object' || stored === null) return defaults
    const out = { ...defaults }
    for (const k of Object.keys(defaults) as (keyof T)[]) {
      const v = (stored as Record<string, unknown>)[k as string]
      if (typeof v === 'string') out[k] = v as T[keyof T]
    }
    return out
  } catch {
    return defaults
  }
}

/** Form state of string fields, remembered in this browser only. Storage may be missing or full: failures are ignored. */
export function usePersistedForm<T extends Record<string, string>>(key: string, defaults: T) {
  const [values, setValues] = useState<T>(() => load(key, defaults))

  useEffect(() => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(values))
    } catch {
      /* storage unavailable: keep working without it */
    }
  }, [key, values])

  const set = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }))
  }, [])

  return [values, set] as const
}

/** Returns `value` if it is one of `allowed`, else `fallback` — guards enum fields read from storage. */
export function pickEnum<E extends string>(value: string, allowed: readonly E[], fallback: E): E {
  return (allowed as readonly string[]).includes(value) ? (value as E) : fallback
}
