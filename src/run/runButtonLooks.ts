const buttonFrame =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 px-4 text-sm whitespace-nowrap'

const bracketMask =
  'after:pointer-events-none after:absolute after:border after:[mask-image:linear-gradient(to_right,var(--color-ink)_0.5rem,transparent_0.5rem_calc(100%-0.5rem),var(--color-ink)_calc(100%-0.5rem))]'

const bracketTicks = `relative ${bracketMask} after:inset-0 after:border-ink-muted hover:after:border-ink`

const insetBracketTicks = `relative border-3 border-transparent bg-clip-padding ${bracketMask} after:-inset-[3px] after:border-ink`

export const startButtonLook = `${buttonFrame} ${insetBracketTicks} bg-select font-bold text-select-ink hover:bg-select/70`

export const restartLinkLook = `${buttonFrame} ${bracketTicks} text-ink hover:bg-surface-raised`
