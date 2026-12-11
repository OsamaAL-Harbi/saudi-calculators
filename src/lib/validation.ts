import { z } from 'zod'

const MAX_AMOUNT = 1_000_000_000

/** A money field typed by the user. Empty means 0. */
export const amountSchema = z
  .string()
  .trim()
  .transform((s, ctx) => {
    if (s === '') return 0
    const n = Number(s)
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'اكتب رقماً صحيحاً' })
      return z.NEVER
    }
    if (n < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'المبلغ لا يكون بالسالب' })
      return z.NEVER
    }
    if (n > MAX_AMOUNT) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'المبلغ كبير جداً' })
      return z.NEVER
    }
    return n
  })

export const percentSchema = amountSchema.refine((n) => n <= 100, 'النسبة لا تتجاوز 100%')

export interface Parsed<T> {
  value: T
  error: string | null
}

/** Parses a field; on failure returns `fallback` (0 for amounts, like the original site) plus the message. */
export function parseField<T>(schema: z.ZodType<T, z.ZodTypeDef, string>, raw: string, fallback: T): Parsed<T> {
  const r = schema.safeParse(raw)
  return r.success ? { value: r.data, error: null } : { value: fallback, error: r.error.issues[0]?.message ?? 'قيمة غير صحيحة' }
}
