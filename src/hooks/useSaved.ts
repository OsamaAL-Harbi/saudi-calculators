import { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'

const KEY = 'saudi-calc:saved'
const MAX = 50

const SavedSchema = z.object({
  id: z.string().max(40),
  calculator: z.enum(['end-of-service', 'zakat', 'salary', 'vat']),
  amount: z.number().finite(),
  inputs: z.record(z.string().max(40), z.string().max(40)),
  savedAt: z.string().max(40),
})
export type SavedCalc = z.infer<typeof SavedSchema>

function read(): SavedCalc[] {
  try {
    const parsed = z.array(SavedSchema).safeParse(JSON.parse(localStorage.getItem(KEY) ?? '[]'))
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

function write(list: SavedCalc[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
    window.dispatchEvent(new Event('saudi-calc:saved'))
  } catch {
    /* storage unavailable */
  }
}

/** Saved calculations, kept in this browser only. */
export function useSaved() {
  const [list, setList] = useState<SavedCalc[]>(read)

  useEffect(() => {
    const sync = () => setList(read())
    window.addEventListener('saudi-calc:saved', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('saudi-calc:saved', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const add = useCallback((item: Omit<SavedCalc, 'id' | 'savedAt'>) => {
    const entry: SavedCalc = { ...item, id: crypto.randomUUID(), savedAt: new Date().toISOString() }
    write([entry, ...read()].slice(0, MAX))
  }, [])
  const remove = useCallback((id: string) => write(read().filter((s) => s.id !== id)), [])
  const clear = useCallback(() => write([]), [])

  return { list, add, remove, clear }
}
