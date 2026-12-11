import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CALCULATORS } from '@/features/registry'
import { InfoSection } from '@/components/shared/InfoSection'
import { CalculatorTabs } from './CalculatorTabs'
import { Footer } from './Footer'
import { Header } from './Header'

/** Sends links from the first version (#eos, #zakat, ...) to the calculator's own page. */
function useLegacyHashRedirect() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const target = CALCULATORS.find((c) => `#${c.legacyHash}` === hash)
    if (target) navigate(target.path, { replace: true })
  }, [hash, navigate])
}

export function Layout() {
  useLegacyHashRedirect()
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:right-4 focus:top-4 focus:z-10 focus:rounded-sm focus:bg-accent focus:p-3 focus:text-accent-ink">
        تخطَّ إلى المحتوى
      </a>
      <Header />
      <main id="main" className="px-gutter py-[clamp(24px,4vw,56px)]">
        <div className="mx-auto max-w-content">
          <h1 className="m-0 mb-2 text-[clamp(30px,5vw,48px)] font-bold leading-[1.1]">احسبها في ثواني</h1>
          <p className="m-0 mb-5 max-w-[62ch] text-soft">
            اكتب أرقامك وتطلع لك النتيجة مع تفصيل الحساب. كل الحسابات تتم في جهازك وما ننقل أي بيانات.
          </p>
          <CalculatorTabs />
          <Outlet />
        </div>
      </main>
      <InfoSection />
      <Footer />
    </>
  )
}
