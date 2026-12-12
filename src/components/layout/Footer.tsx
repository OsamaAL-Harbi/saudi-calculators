import { Link } from 'react-router'
import { useI18n } from '@/lib/i18n'

export function Footer() {
  const { t } = useI18n()
  return (
    <footer className="bg-ink px-gutter py-[clamp(24px,4vw,56px)] text-sm text-bg">
      <div className="mx-auto grid max-w-content gap-3">
        <p className="m-0 max-w-[80ch] opacity-85">{t('footer.disclaimer')}</p>
        <p className="m-0 flex flex-wrap gap-4">
          <Link to="/about" className="text-bg">
            {t('nav.about')}
          </Link>
          <Link to="/sources" className="text-bg">
            {t('nav.sources')}
          </Link>
          <Link to="/privacy" className="text-bg">
            {t('nav.privacy')}
          </Link>
        </p>
        <p className="m-0 opacity-85">{t('footer.rights')}</p>
      </div>
    </footer>
  )
}
