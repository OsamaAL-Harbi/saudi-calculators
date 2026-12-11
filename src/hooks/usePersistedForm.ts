import { useCallback, useEffect, useState } from 'react'

const PREFIX = 'saudi-calc:'
const MAX_PARAM = 40

function load<T extends Record<string, string>>(key: string, defaults: T): T {
  const out = { ...defaults }
  try {
    const raw = localStorage.getItem(PREFIX + key)
    const stored: unknown = raw ? JSON.parse(raw) : null
    if (typeof stored === 'object' && stored !== null) {
      for (const k of Object.keys(defaults) as (keyof T)[]) {
        const v = (stored as Record<string, unknown>)[k as string]
        if (typeof v === 'string') out[k] = v as T[keyof T]
      }
    }
  } catch {
    /* corrupt or unavailable storage: use defaults */
  }
  // A shared link wins over what this browser remembered.
  try {
    const params = new URLSearchParams(window.location.search)
    for (const k of Object.keys(defaults) as (keyof T)[]) {
      const v = params.get(k as string)
      if (v !== null && v.length <= MAX_PARAM) out[k] = v as T[keyof T]
    }
  } catch {
    /* no window */
  }
  return out
}

/** Form state of string fields, remembered in this browser only, and pre-filled from a shared link. */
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

/** Returns `value` if it is one of `allowed`, else `fallback` — guards enum fields read from storage or links. */
export function pickEnum<E extends string>(value: string, allowed: readonly E[], fallback: E): E {
  return (allowed as readonly string[]).includes(value) ? (value as E) : fallback
}

/** A link to the current page with the form's values, so a result can be shared. */
export function shareUrl(path: string, values: Record<string, string>): string {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(values)) if (v !== '') params.set(k, v)
  return `${window.location.origin}${path}?${params.toString()}`
}
