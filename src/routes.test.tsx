import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { I18nProvider, type Lang } from '@/lib/i18n'
import { createQueryClient } from '@/lib/queryClient'
import { AppRoutes } from './routes'

function renderAt(path: string, lang: Lang = 'ar') {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <I18nProvider lang={lang}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => localStorage.clear())

describe('routes', () => {
  it('shows the home page with every calculator', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'احسبها في ثواني' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /افتح الحاسبة/ })).toHaveLength(4)
  })

  it('filters calculators on the home page, folding Arabic letter forms', async () => {
    renderAt('/')
    fireEvent.change(await screen.findByLabelText('ابحث عن حاسبة'), { target: { value: 'الزكاة' } })
    expect(screen.getAllByRole('link', { name: /افتح الحاسبة/ })).toHaveLength(1)
  })

  it('end of service shows the sample result and its official source', async () => {
    renderAt('/end-of-service')
    expect(await screen.findByRole('heading', { level: 1, name: 'حاسبة مكافأة نهاية الخدمة' })).toBeInTheDocument()
    await waitFor(() => expect(document.getElementById('e-out')?.textContent ?? '').toContain('63,106.85'))
    const src = screen.getAllByRole('link', { name: /المصدر الأصلي/ })
    expect(src.length).toBeGreaterThan(0)
    for (const a of src) expect(new URL(a.getAttribute('href') ?? '').hostname.endsWith('.gov.sa')).toBe(true)
  })

  it.each([
    ['/zakat', 'z-out', '2,000'],
    ['/salary', 's-out', '9,825'],
    ['/vat', 'v-out', '150'],
  ])('%s shows its sample result', async (path, outId, expected) => {
    renderAt(path)
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(document.getElementById(outId)?.textContent ?? '').toContain(expected))
  })

  it('works in English with left-to-right direction', async () => {
    renderAt('/zakat', 'en')
    expect(await screen.findByRole('heading', { level: 1, name: 'Zakat calculator' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
  })

  it('redirects legacy #hash links', async () => {
    renderAt('/#zakat')
    expect(await screen.findByRole('heading', { level: 1, name: 'حاسبة الزكاة' })).toBeInTheDocument()
  })

  it('shows a field error for negative amounts', async () => {
    renderAt('/vat')
    fireEvent.change(await screen.findByLabelText('المبلغ (ريال)'), { target: { value: '-3' } })
    expect(screen.getByRole('alert')).toHaveTextContent('المبلغ لا يكون بالسالب')
  })

  it('lists rules with official links on the sources page', async () => {
    renderAt('/sources')
    expect(await screen.findByRole('heading', { level: 1, name: 'القواعد والمصادر' })).toBeInTheDocument()
    expect(await screen.findByText(/14 قاعدة/)).toBeInTheDocument()
  })

  it('shows an empty state on the saved page', async () => {
    renderAt('/saved')
    expect(await screen.findByText(/ما حفظت أي حساب/)).toBeInTheDocument()
  })

  it('opens the about page', async () => {
    renderAt('/about')
    expect(await screen.findByRole('heading', { level: 1, name: 'عن المنصة ومنهجيتها' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown paths, including a guessed admin path', async () => {
    renderAt('/ctrl-guessedpath123456')
    expect(await screen.findByRole('heading', { name: 'الصفحة غير موجودة' })).toBeInTheDocument()
  })

  it('shows the privacy policy with the Google ads disclosure', async () => {
    renderAt('/privacy')
    expect(await screen.findByRole('heading', { level: 1, name: 'سياسة الخصوصية' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /إعدادات الإعلانات في Google/ })).toHaveAttribute('href', 'https://adssettings.google.com/')
  })
})
