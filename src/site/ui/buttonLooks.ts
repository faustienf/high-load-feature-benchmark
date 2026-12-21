const variants = {
  outline:
    'bracket-frame fill-inset text-ink hover:bg-surface-raised hover:[--bracket-color:var(--color-ink)]',
  quiet: 'text-ink-muted hover:bg-surface-raised hover:text-ink',
  solid:
    'bracket-frame fill-inset bg-select font-bold text-select-ink [--bracket-color:var(--color-ink)] hover:bg-select/70',
} as const

const sizes = {
  main: 'min-h-11 px-4 text-sm',
  compact: 'min-h-8 px-3 text-sm',
  inline: 'relative min-h-6 px-2 text-xs before:absolute before:inset-x-0 before:-inset-y-1.5',
} as const

export type ButtonVariant = keyof typeof variants

export type ButtonSize = keyof typeof sizes

export function buttonClassName(variant: ButtonVariant, size: ButtonSize) {
  return `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${sizes[size]}`
}
