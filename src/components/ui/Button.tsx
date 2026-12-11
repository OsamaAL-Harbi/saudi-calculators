import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'accent' | 'ghost' | 'danger'

const STYLES: Record<Variant, string> = {
  primary: 'bg-ink text-bg',
  accent: 'bg-accent text-accent-ink',
  ghost: 'border-2 border-current bg-transparent',
  danger: 'bg-danger text-white',
}

export function Button({ variant = 'primary', className = '', type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-2 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-50 ${STYLES[variant]} ${className}`}
      {...rest}
    />
  )
}
