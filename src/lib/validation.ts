import { z } from 'zod'
import type { DictKey } from './i18n/ar'

const MAX_AMOUNT = 1_000_000_000

/** A money field typed by the user. Empty means 0. Error messages are dictionary keys. */
export const amountSchema = z
  .string()
  .trim()
  .transform((s, ctx) => {
    if (s === '') return 0
    const n = Number(s)
    const fail = (message: DictKey) => {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message })
      return z.NEVER
    }
    if (!Number.isFinite(n)) return fail('field.invalidNumber')
    if (n < 0) return fail('field.negative')
    if (n > MAX_AMOUNT) return fail('field.tooLarge')
    return n
  })

export const percentSchema = amountSchema.refine((n) => n <= 100, 'field.percentMax' satisfies DictKey)

export interface Parsed<T> {
  value: T
  error: DictKey | null
}

/** Parses a field; on failure returns `fallback` (0 for amounts, like the original site) plus the message key. */
export function parseField<T>(schema: z.ZodType<T, z.ZodTypeDef, string>, raw: string, fallback: T): Parsed<T> {
  const r = schema.safeParse(raw)
  return r.success ? { value: r.data, error: null } : { value: fallback, error: (r.error.issues[0]?.message ?? 'field.invalidNumber') as DictKey }
}
