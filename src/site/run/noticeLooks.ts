export const noticeLooks = {
  done: { tag: 'ok', fill: 'bg-surface-raised text-ink-muted' },
  warn: { tag: 'warn', fill: 'bg-warn text-canvas' },
  bad: { tag: 'fail', fill: 'bg-bad text-canvas' },
} as const

export type NoticeTone = keyof typeof noticeLooks

export const noticeLineLook = 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2'
