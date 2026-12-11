import { useEffect } from 'react'

const SITE = 'حاسبات سعودية'

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | ${SITE}`
  }, [title])
}
