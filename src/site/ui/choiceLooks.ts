export const pressedLook =
  'aria-pressed:bg-select aria-pressed:font-bold aria-pressed:text-select-ink aria-pressed:forced-color-adjust-none'

export const checkedLook =
  'has-checked:bg-select has-checked:font-bold has-checked:text-select-ink has-checked:forced-color-adjust-none'

export const currentRowLook =
  'aria-[current=location]:bg-select aria-[current=location]:font-bold aria-[current=location]:text-select-ink aria-[current=location]:forced-color-adjust-none aria-[current=location]:shadow-[inset_2px_0_0_var(--color-accent)]'

export const checkedRowLook =
  'has-checked:bg-select has-checked:font-bold has-checked:text-select-ink has-checked:forced-color-adjust-none has-checked:shadow-[inset_2px_0_0_var(--color-accent)]'

export const toggleLook =
  'control-frame fill-inset text-ink-muted [--frame-style:dashed] hover:bg-surface-raised hover:text-ink hover:[--frame-color:var(--color-ink-muted)] aria-pressed:font-bold aria-pressed:text-ink aria-pressed:[--frame-style:solid] aria-pressed:hover:[--frame-color:var(--color-ink-muted)] has-checked:font-bold has-checked:text-ink has-checked:[--frame-style:solid] has-checked:hover:[--frame-color:var(--color-ink-muted)]'

export const labelFocusLook =
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'

const choiceMarkLook =
  'shrink-0 cursor-pointer appearance-none border bg-clip-content p-[3px] disabled:cursor-not-allowed disabled:opacity-40 forced-colors:appearance-auto'

const checkboxSizes = {
  regular: 'size-4',
  large: 'size-5',
} as const

export function checkboxLook(size: keyof typeof checkboxSizes = 'regular') {
  return `${checkboxSizes[size]} ${choiceMarkLook} border-ink-muted checked:bg-ink`
}

export function checkPointLook(isOn: boolean) {
  return `size-4 shrink-0 border bg-clip-content p-[3px] border-ink-muted ${isOn ? 'bg-ink' : ''}`
}

export const radioLook = `size-4 ${choiceMarkLook} rounded-full border-ink-muted checked:bg-ink`
