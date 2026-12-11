/** Parses a YYYY-MM-DD string as a calendar day (no time zone shift). Returns null when invalid. */
export function parseIsoDay(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = Date.UTC(y, mo - 1, d)
  const back = new Date(t)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null
  return t
}

/** Whole days from `start` to `end`; null if either date is invalid. */
export function daysBetween(start: string, end: string): number | null {
  const s = parseIsoDay(start)
  const e = parseIsoDay(end)
  if (s === null || e === null) return null
  return Math.round((e - s) / 86_400_000)
}
