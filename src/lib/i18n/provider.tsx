import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Ctx, translate, type I18n, type Lang } from './context'

const KEY = 'saudi-calc:lang'

function initialLang(): Lang {
  try {
    const q = new URLSearchParams(window.location.search).get('lang')
    if (q === 'ar' || q === 'en') return q
    const stored = localStorage.getItem(KEY)
    if (stored === 'ar' || stored === 'en') return stored
  } catch {
    /* storage unavailable */
  }
  return 'ar'
}

export function I18nProvider({ children, lang: forced }: { children: ReactNode; lang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(() => forced ?? initialLang())

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(KEY, l)
    } catch {
      /* storage unavailable */
    }
  }, [])

  const value = useMemo<I18n>(
    () => ({ lang, dir: lang === 'ar' ? 'rtl' : 'ltr', t: (k, p) => translate(lang, k, p), setLang }),
    [lang, setLang],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

