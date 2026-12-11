import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createQueryClient } from '@/lib/queryClient'
import { ROUTER_FUTURE } from '@/lib/routerFuture'
import { AppRoutes } from './routes'

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]} future={ROUTER_FUTURE}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('routes', () => {
  it('opens end of service by default and shows the result', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'مكافأة نهاية الخدمة' })).toBeInTheDocument()
    expect(document.getElementById('e-out')?.textContent).toContain('63,106.85')
  })

  it.each([
    ['/zakat', 'z-out', '2,000'],
    ['/salary', 's-out', '9,825'],
    ['/vat', 'v-out', '150'],
  ])('%s shows its sample result', async (path, outId, expected) => {
    renderAt(path)
    await screen.findAllByRole('heading')
    expect(document.getElementById(outId)?.textContent).toContain(expected)
  })

  it('redirects legacy #hash links', async () => {
    renderAt('/#zakat')
    expect(await screen.findByRole('heading', { name: 'حاسبة الزكاة' })).toBeInTheDocument()
  })

  it('shows a field error for negative amounts', async () => {
    renderAt('/vat')
    const input = await screen.findByLabelText('المبلغ (ريال)')
    fireEvent.change(input, { target: { value: '-3' } })
    expect(screen.getByRole('alert')).toHaveTextContent('المبلغ لا يكون بالسالب')
  })

  it('shows a not-found page for unknown paths', async () => {
    renderAt('/nope')
    expect(await screen.findByRole('heading', { name: 'الصفحة غير موجودة' })).toBeInTheDocument()
  })
})
