import { useEffect, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CALCULATORS } from '@/features/registry'
import { InfoSection } from '@/components/shared/InfoSection'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { StatusPage } from '@/components/shared/StatusPage'
import { useSiteConfig } from '@/hooks/useSiteConfig'
import { useI18n } from '@/lib/i18n'
import { trackView } from '@/services/siteConfigService'
import { AnnouncementBanner } from './AnnouncementBanner'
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

function useTrackPageViews() {
  const { pathname } = useLocation()
  useEffect(() => {
    void trackView(pathname).catch(() => undefined)
  }, [pathname])
}

export function Layout({ children }: { children?: ReactNode }) {
  useLegacyHashRedirect()
  useTrackPageViews()
  const { t } = useI18n()
  const { maintenance } = useSiteConfig()
  const { pathname } = useLocation()

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-10 focus:rounded-sm focus:bg-accent focus:p-3 focus:text-accent-ink">
        {t('a11y.skip')}
      </a>
      <Header />
      <AnnouncementBanner />
      <main id="main" tabIndex={-1} className="px-gutter py-[clamp(24px,4vw,56px)] focus:outline-none">
        <div className="mx-auto max-w-content">
          <ErrorBoundary
            key={pathname}
            fallback={
              <StatusPage
                title={t('error.title')}
                body={t('error.body')}
                action={
                  <button type="button" onClick={() => window.location.reload()} className="min-h-[44px] rounded-sm bg-ink px-4 text-bg">
                    {t('error.reload')}
                  </button>
                }
              />
            }
          >
            {maintenance.enabled ? (
              <StatusPage title={t('maintenance.title')} body={t('maintenance.body')} />
            ) : (
              (children ?? <Outlet />)
            )}
          </ErrorBoundary>
        </div>
      </main>
      {!maintenance.enabled && <InfoSection />}
      <Footer />
    </>
  )
}

export function NotFoundContent() {
  const { t } = useI18n()
  return (
    <StatusPage
      title={t('notFound.title')}
      body={t('notFound.body')}
      action={
        <Link to="/" className="inline-flex min-h-[44px] items-center rounded-sm bg-ink px-4 text-bg no-underline">
          {t('notFound.home')}
        </Link>
      }
    />
  )
}
