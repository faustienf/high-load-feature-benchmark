const variants = {
  outline: 'border border-line-strong bg-surface text-ink hover:bg-surface-raised',
  quiet: 'text-ink-muted hover:bg-surface-raised hover:text-ink',
  solid: 'bg-ink text-surface hover:opacity-90',
} as const

const sizes = {
  main: 'min-h-11 rounded-lg px-4 text-sm',
  compact: 'min-h-8 rounded-lg px-3 text-sm',
  inline:
    'relative min-h-6 rounded-md px-2 text-xs before:absolute before:inset-x-0 before:-inset-y-1.5',
} as const

export type ButtonVariant = keyof typeof variants

export type ButtonSize = keyof typeof sizes

export function buttonClassName(variant: ButtonVariant, size: ButtonSize) {
  return `inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${sizes[size]}`
}
