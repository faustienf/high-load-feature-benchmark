import { useId } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'
import { panelFrames } from './panelTint.ts'
import type { PanelTint } from './panelTint.ts'

type PanelSize = 'section' | 'box' | 'caption'

type PanelActionHeight = 'main' | 'compact' | 'inline' | 'text'

const headingTags = { 2: 'h2', 3: 'h3', 4: 'h4' } as const

const titleLooks = {
  section: 'text-base sm:text-lg',
  box: 'text-sm',
  caption: 'text-xs',
} as const satisfies Readonly<Record<PanelSize, string>>

const titleLines = {
  section: '[--title-line:1.5rem] sm:[--title-line:1.75rem]',
  box: '[--title-line:1.5rem]',
  caption: '[--title-line:1.25rem]',
} as const satisfies Readonly<Record<PanelSize, string>>

const titleInks = {
  section: 'text-ink',
  box: 'text-ink',
  caption: 'text-ink-muted',
} as const satisfies Readonly<Record<PanelSize, string>>

const bodyPaddings = {
  section: 'p-3 sm:p-4',
  box: 'p-3',
  caption: 'p-3',
} as const satisfies Readonly<Record<PanelSize, string>>

const edgeHeights = {
  text: '[--edge:var(--title-line)]',
  inline: '[--edge:max(var(--title-line),1.5rem)]',
  compact: '[--edge:max(var(--title-line),2rem)]',
  main: '[--edge:max(var(--title-line),2.75rem)]',
} as const satisfies Readonly<Record<PanelActionHeight, string>>

const onEdge = 'mt-[calc(var(--edge)/2)] border-t'

type PanelProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'aria-labelledby'> & {
  title: ReactNode
  as?: 'section' | 'div' | 'figure' | 'li'
  titleId?: string
  titleAs?: 'heading' | 'text' | 'hidden'
  headingLevel?: 2 | 3 | 4
  size?: PanelSize
  tint?: PanelTint
  mark?: string
  actions?: ReactNode
  actionHeight?: PanelActionHeight
  bodyClassName?: string
}

type PanelTitleProps = {
  id: string
  titleAs: NonNullable<PanelProps['titleAs']>
  headingLevel: NonNullable<PanelProps['headingLevel']>
  className: string
  children: ReactNode
}

function PanelTitle({ id, titleAs, headingLevel, className, children }: PanelTitleProps) {
  if (titleAs === 'hidden') {
    return (
      <span aria-hidden="true" className={className}>
        {children}
      </span>
    )
  }
  if (titleAs === 'text') {
    return (
      <p id={id} className={className}>
        {children}
      </p>
    )
  }
  const Heading = headingTags[headingLevel]
  return (
    <Heading id={id} className={className}>
      {children}
    </Heading>
  )
}

export function Panel({
  title,
  as: Root = 'div',
  titleId,
  titleAs = 'heading',
  headingLevel = 2,
  size,
  tint = 'neutral',
  mark,
  actions,
  actionHeight = 'main',
  className,
  bodyClassName,
  children,
  ...rest
}: PanelProps) {
  const generatedTitleId = useId()
  const headingId = titleId ?? generatedTitleId
  const isLandmark = Root === 'section' || Root === 'figure'
  const titleSize = size ?? (headingLevel === 2 ? 'section' : 'box')
  const frame = panelFrames[tint]
  const edgeHeight = edgeHeights[actions === undefined ? 'text' : actionHeight]
  return (
    <Root
      {...rest}
      aria-labelledby={isLandmark && titleAs !== 'hidden' ? headingId : undefined}
      className={`flex min-w-0 flex-col ${titleLines[titleSize]} ${edgeHeight} ${className ?? ''}`}
    >
      <div className={`flex items-start ${titleLooks[titleSize]}`}>
        <span
          aria-hidden="true"
          className={`w-2 shrink-0 self-stretch rounded-tl-md border-l sm:w-2.5 ${onEdge} ${frame.border}`}
        />
        <div className="flex min-w-0 items-baseline gap-0.5 px-1 pt-[calc((var(--edge)-var(--title-line))/2)] leading-(--title-line)">
          {mark === undefined ? null : (
            <span
              aria-hidden="true"
              className={`self-start text-[0.6875rem] leading-4 font-bold ${frame.mark}`}
            >
              {mark}
            </span>
          )}
          <PanelTitle
            id={headingId}
            titleAs={titleAs}
            headingLevel={headingLevel}
            className={`min-w-0 font-bold break-words ${titleInks[titleSize]}`}
          >
            {title}
          </PanelTitle>
        </div>
        <span aria-hidden="true" className={`min-w-2 flex-1 ${onEdge} ${frame.border}`} />
        {actions === undefined ? null : (
          <div
            className={`flex min-h-(--edge) shrink-0 items-center gap-2 px-1 font-normal ${actionHeight === 'text' ? 'leading-(--title-line)' : 'text-sm leading-normal'}`}
          >
            {actions}
          </div>
        )}
        <span
          aria-hidden="true"
          className={`w-2 shrink-0 self-stretch rounded-tr-md border-r sm:w-2.5 ${onEdge} ${frame.border}`}
        />
      </div>
      <div
        className={`min-w-0 flex-1 rounded-b-md border-x border-b ${frame.border} ${bodyClassName ?? bodyPaddings[titleSize]}`}
      >
        {children}
      </div>
    </Root>
  )
}
