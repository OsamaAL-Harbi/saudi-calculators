import { createContext, useContext } from 'react'
import { ar, type DictKey } from './ar'
import { en } from './en'

export type Lang = 'ar' | 'en'
export type TFn = (key: DictKey, params?: Record<string, string | number>) => string
const DICTS = { ar, en } as const

export function translate(lang: Lang, key: DictKey, params?: Record<string, string | number>): string {
  const text: string = DICTS[lang][key]
  return params ? text.replace(/\{(\w+)\}/g, (m, p: string) => (p in params ? String(params[p]) : m)) : text
}

export interface I18n {
  lang: Lang
  dir: 'rtl' | 'ltr'
  t: TFn
  setLang: (l: Lang) => void
}

export const Ctx = createContext<I18n | null>(null)

export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('useI18n must be used inside <I18nProvider>')
  return v
}
