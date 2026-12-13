export type RunPanelTint = 1 | 2 | 3 | 4 | 'neutral' | 'ok' | 'bad'

export const runPanelFrames = {
  1: { border: 'border-frame-1', mark: 'text-tint-1' },
  2: { border: 'border-frame-2', mark: 'text-tint-2' },
  3: { border: 'border-frame-3', mark: 'text-tint-3' },
  4: { border: 'border-frame-4', mark: 'text-tint-4' },
  neutral: { border: 'border-line-strong', mark: 'text-ink-muted' },
  ok: { border: 'border-ok', mark: 'text-ok' },
  bad: { border: 'border-bad', mark: 'text-bad' },
} as const satisfies Readonly<Record<RunPanelTint, { border: string; mark: string }>>
