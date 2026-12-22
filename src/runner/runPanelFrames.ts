export type RunPanelTone = 'neutral' | 'bad'

export const runPanelFrames = {
  neutral: { border: 'border-line-strong', mark: 'text-ink-muted' },
  bad: { border: 'border-bad', mark: 'text-bad' },
} as const satisfies Readonly<Record<RunPanelTone, { border: string; mark: string }>>
