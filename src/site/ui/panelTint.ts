export type PanelTint = 1 | 2 | 3 | 4 | 'neutral'

const cycledTints = [1, 2, 3, 4] as const

export function panelTintAt(position: number): PanelTint {
  const index = ((position % cycledTints.length) + cycledTints.length) % cycledTints.length
  return cycledTints[index] ?? 1
}

export const panelFrames = {
  1: {
    border: 'border-frame-1',
    mark: 'text-tint-1',
    color: 'var(--color-tint-1)',
    fill: 'bg-tint-1',
  },
  2: {
    border: 'border-frame-2',
    mark: 'text-tint-2',
    color: 'var(--color-tint-2)',
    fill: 'bg-tint-2',
  },
  3: {
    border: 'border-frame-3',
    mark: 'text-tint-3',
    color: 'var(--color-tint-3)',
    fill: 'bg-tint-3',
  },
  4: {
    border: 'border-frame-4',
    mark: 'text-tint-4',
    color: 'var(--color-tint-4)',
    fill: 'bg-tint-4',
  },
  neutral: {
    border: 'border-line-strong',
    mark: 'text-ink-muted',
    color: 'var(--color-ink)',
    fill: 'bg-ink',
  },
} as const satisfies Readonly<
  Record<PanelTint, { border: string; mark: string; color: string; fill: string }>
>
