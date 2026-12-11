import type { Config } from 'tailwindcss'

// Every value points at a CSS variable in src/styles/tokens.css — change tokens there, not here.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      bg: 'var(--color-bg)',
      ink: 'var(--color-ink)',
      card: 'var(--color-card)',
      line: 'var(--color-line)',
      soft: 'var(--color-soft)',
      accent: 'var(--color-accent)',
      'accent-ink': 'var(--color-accent-ink)',
      result: 'var(--color-result)',
      'result-ink': 'var(--color-result-ink)',
      'series-a': 'var(--color-series-a)',
      'series-b': 'var(--color-series-b)',
      danger: 'var(--color-danger)',
    },
    fontFamily: {
      sans: 'var(--font-sans)',
      num: 'var(--font-num)',
    },
    borderRadius: {
      none: '0',
      sm: 'var(--radius-sm)',
      lg: 'var(--radius-lg)',
      full: '9999px',
    },
    extend: {
      maxWidth: { content: 'var(--content-max)' },
      spacing: { gutter: 'var(--gutter)' },
    },
  },
  plugins: [],
} satisfies Config
