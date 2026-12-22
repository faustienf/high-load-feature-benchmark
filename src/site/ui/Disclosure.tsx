import type { ReactNode } from 'react'
import { ChevronRightIcon } from './sectionIcons.tsx'

const looks = {
  inline: {
    details: 'text-sm',
    summary:
      'inline-flex min-h-8 items-center gap-1.5 text-ink-muted select-none hover:text-ink group-open/disclosure:text-ink',
    body: 'mt-1',
  },
  boxed: {
    details: 'rounded-xs border border-line',
    summary:
      'flex min-h-11 items-center gap-2 px-3 text-sm font-bold select-none hover:bg-surface-raised',
    body: 'border-t border-line px-3 py-3',
  },
} as const

type DisclosureProps = {
  summary: ReactNode
  look?: keyof typeof looks
  children: ReactNode
}

export function Disclosure({ summary, look = 'inline', children }: DisclosureProps) {
  const classes = looks[look]
  return (
    <details className={`group/disclosure ${classes.details}`}>
      <summary
        className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${classes.summary}`}
      >
        <ChevronRightIcon className="size-3.5 shrink-0 group-open/disclosure:rotate-90" />
        {summary}
      </summary>
      <div className={classes.body}>{children}</div>
    </details>
  )
}
