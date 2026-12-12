import { render } from '@testing-library/react'
import { I18nProvider } from '@/lib/i18n'
import { DEFAULT_SITE_CONFIG } from '@/services/siteConfigService'

const config = { current: DEFAULT_SITE_CONFIG }
vi.mock('@/hooks/useSiteConfig', () => ({ useSiteConfig: () => config.current }))
const { AdSlot } = await import('./AdSlot')

const renderAd = () =>
  render(
    <I18nProvider lang="ar">
      <AdSlot placement="home" />
    </I18nProvider>,
  )

afterEach(() => document.querySelectorAll('script[data-ads]').forEach((s) => s.remove()))

describe('AdSlot', () => {
  it('renders and loads nothing while ads are off', () => {
    config.current = DEFAULT_SITE_CONFIG
    const { container } = renderAd()
    expect(container).toBeEmptyDOMElement()
    expect(document.querySelector('script[data-ads]')).toBeNull()
  })

  it('loads the script but shows no unit when only the publisher ID is set', () => {
    config.current = { ...DEFAULT_SITE_CONFIG, ads: { enabled: true, client: 'ca-pub-1234567890123456', slot: '' } }
    const { container } = renderAd()
    expect(container).toBeEmptyDOMElement()
    expect(document.querySelector('script[data-ads]')?.getAttribute('src')).toContain('client=ca-pub-1234567890123456')
  })

  it('shows a labelled unit with the configured IDs', () => {
    config.current = { ...DEFAULT_SITE_CONFIG, ads: { enabled: true, client: 'ca-pub-1234567890123456', slot: '1234567890' } }
    const { getByRole, container } = renderAd()
    expect(getByRole('complementary', { name: 'إعلان' })).toHaveAttribute('data-ad-placement', 'home')
    const ins = container.querySelector('ins.adsbygoogle')
    expect(ins).toHaveAttribute('data-ad-client', 'ca-pub-1234567890123456')
    expect(ins).toHaveAttribute('data-ad-slot', '1234567890')
  })
})
