export const pressedLook =
  'aria-pressed:bg-select aria-pressed:font-bold aria-pressed:text-select-ink aria-pressed:[--bracket-color:var(--color-ink)]'

export const checkedLook =
  'has-checked:bg-select has-checked:font-bold has-checked:text-select-ink has-checked:[--bracket-color:var(--color-ink)]'

export const currentRowLook =
  'aria-[current=location]:bg-select aria-[current=location]:font-bold aria-[current=location]:text-select-ink'

export const checkedRowLook =
  'has-checked:bg-select has-checked:font-bold has-checked:text-select-ink'

export const toggleLook =
  'bracket-frame fill-inset text-ink-muted [--bracket-color:var(--color-line-strong)] [--bracket-style:dashed] hover:bg-surface-raised hover:text-ink hover:[--bracket-color:var(--color-ink)] aria-pressed:font-bold aria-pressed:text-ink aria-pressed:[--bracket-color:var(--color-ink-muted)] aria-pressed:[--bracket-style:solid] aria-pressed:hover:[--bracket-color:var(--color-ink)] has-checked:font-bold has-checked:text-ink has-checked:[--bracket-color:var(--color-ink-muted)] has-checked:[--bracket-style:solid] has-checked:hover:[--bracket-color:var(--color-ink)]'

export const labelFocusLook =
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'

const choiceMarkLook =
  'shrink-0 cursor-pointer appearance-none border bg-clip-content p-[3px] disabled:cursor-not-allowed disabled:opacity-40 forced-colors:appearance-auto'

const checkboxSizes = {
  regular: 'size-4',
  large: 'size-5',
} as const

export function checkboxLook(size: keyof typeof checkboxSizes = 'regular') {
  return `${checkboxSizes[size]} ${choiceMarkLook} rounded-xs border-ink-muted checked:border-ink checked:bg-ink`
}

export function checkPointLook(isOn: boolean) {
  return `size-4 shrink-0 rounded-xs border bg-clip-content p-[3px] ${isOn ? 'border-ink bg-ink' : 'border-ink-muted'}`
}

export const radioLook = `size-4 ${choiceMarkLook} rounded-full border-current checked:bg-current`
