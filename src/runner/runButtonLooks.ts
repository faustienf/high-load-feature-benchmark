const buttonFrame =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 px-4 text-sm whitespace-nowrap'

const insetFill = 'border-3 border-transparent bg-clip-padding'

const outlineFrame =
  'relative after:pointer-events-none after:absolute after:inset-0 after:border after:border-line-strong hover:after:border-ink-muted'

export const startButtonLook = `${buttonFrame} ${insetFill} bg-accent font-bold text-canvas hover:bg-accent/85`

export const restartLinkLook = `${buttonFrame} ${insetFill} ${outlineFrame} text-ink hover:bg-surface-raised`
