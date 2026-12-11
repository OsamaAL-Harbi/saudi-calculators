import { Link } from 'react-router-dom'

export function Header() {
  return (
    <header className="bg-ink px-gutter py-4 text-bg">
      <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 text-[22px] font-bold leading-none text-inherit no-underline">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-[9px] bg-accent font-num text-accent-ink">
            ٪
          </span>
          حاسبات سعودية
        </Link>
        <small className="opacity-75">حسابات سريعة حسب الأنظمة في السعودية</small>
      </div>
    </header>
  )
}
