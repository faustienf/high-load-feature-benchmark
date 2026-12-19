export const noticeLooks = {
  done: { tag: 'ok', fill: 'bg-ok' },
  warn: { tag: 'warn', fill: 'bg-warn' },
  bad: { tag: 'fail', fill: 'bg-bad' },
} as const

export type NoticeTone = keyof typeof noticeLooks

export const noticeLineLook = 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2'
