import { useId } from 'react'
import type { ReactNode } from 'react'
import { runPanelFrames } from './runPanelFrames.ts'
import type { RunPanelTone } from './runPanelFrames.ts'

const headings = {
  1: {
    tag: 'h1',
    look: 'text-xl sm:text-2xl',
    line: '[--title-line:1.75rem] sm:[--title-line:2rem]',
  },
  2: {
    tag: 'h2',
    look: 'text-[0.8125rem] uppercase tracking-[0.08em]',
    line: '[--title-line:1.5rem]',
  },
} as const

const onEdge = 'mt-[calc(var(--title-line)/2)] border-t'

type RunPanelProps = {
  title: ReactNode
  tone?: RunPanelTone
  as?: 'section' | 'header' | 'div'
  headingLevel?: 1 | 2
  mark?: string
  actions?: ReactNode
  role?: 'alert'
  'data-count-report'?: string
  className?: string
  bodyClassName?: string
  children?: ReactNode
}

export function RunPanel({
  title,
  tone = 'neutral',
  as: Root = 'section',
  headingLevel = 2,
  mark,
  actions,
  role,
  'data-count-report': countReport,
  className = '',
  bodyClassName = 'p-3 sm:p-4',
  children,
}: RunPanelProps) {
  const titleId = useId()
  const frame = runPanelFrames[tone]
  const heading = headings[headingLevel]
  const Heading = heading.tag
  return (
    <Root
      role={role}
      aria-labelledby={Root === 'section' ? titleId : undefined}
      data-count-report={countReport}
      className={`flex min-w-0 flex-col ${heading.line} ${className}`}
    >
      <div className="flex items-start">
        <span
          aria-hidden="true"
          className={`w-2 shrink-0 self-stretch rounded-tl-xs border-l sm:w-2.5 ${onEdge} ${frame.border}`}
        />
        <div className="flex min-w-0 items-baseline gap-1.5 px-1.5 leading-(--title-line)">
          {mark === undefined ? null : (
            <span aria-hidden="true" className={`text-[0.6875rem] font-bold ${frame.mark}`}>
              {mark}
            </span>
          )}
          <Heading
            id={titleId}
            className={`min-w-0 font-bold break-words ${headingLevel === 1 ? 'text-ink' : 'text-accent'} ${heading.look}`}
          >
            {title}
          </Heading>
        </div>
        <span aria-hidden="true" className={`min-w-2 flex-1 ${onEdge} ${frame.border}`} />
        {actions === undefined ? null : (
          <div className="flex min-h-(--title-line) shrink-0 items-center gap-2 px-1 text-xs leading-normal text-ink-muted">
            {actions}
          </div>
        )}
        <span
          aria-hidden="true"
          className={`w-2 shrink-0 self-stretch rounded-tr-xs border-r sm:w-2.5 ${onEdge} ${frame.border}`}
        />
      </div>
      <div
        className={`min-w-0 flex-1 rounded-b-xs border-x border-b ${frame.border} ${bodyClassName}`}
      >
        {children}
      </div>
    </Root>
  )
}
