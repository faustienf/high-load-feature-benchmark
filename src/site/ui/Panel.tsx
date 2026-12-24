import { createContext, useContext, useId } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'

type PanelSize = 'section' | 'box' | 'caption'

type PanelActionHeight = 'main' | 'compact' | 'inline' | 'text'

type PanelActionPlace = 'edge' | 'title'

export type PanelLook = 'frame' | 'open' | 'focus'

const headingTags = { 2: 'h2', 3: 'h3', 4: 'h4' } as const

const panelDepth = createContext(0)

const labelLook = 'font-bold uppercase tracking-[0.08em]'

const titleLooks = {
  section: `text-[0.8125rem] ${labelLook} text-ink`,
  box: 'text-sm/(--title-line) font-bold text-ink',
  caption: `text-xs/(--title-line) ${labelLook} text-ink-muted`,
} as const satisfies Readonly<Record<PanelSize, string>>

const actionTextSizes = {
  section: 'text-sm',
  box: 'text-sm',
  caption: 'text-xs',
} as const satisfies Readonly<Record<PanelSize, string>>

const titleLines = {
  section: '[--title-line:1.5rem]',
  box: '[--title-line:1.5rem]',
  caption: '[--title-line:1.25rem]',
} as const satisfies Readonly<Record<PanelSize, string>>

const bodyPaddings = {
  section: 'p-3 sm:p-4',
  box: 'p-3',
  caption: 'p-3',
} as const satisfies Readonly<Record<PanelSize, string>>

const frameBorders = {
  frame: 'border-line-strong',
  focus: 'border-ink-muted',
} as const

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
  look?: PanelLook
  mark?: string
  anchor?: PanelAnchor
  actions?: ReactNode
  actionHeight?: PanelActionHeight
  actionPlace?: PanelActionPlace
  bodyClassName?: string
}

type PanelAnchor = {
  id: string
  label: string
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

function PanelMark({ mark }: { mark: string | undefined }) {
  if (mark === undefined) return null
  return (
    <span aria-hidden="true" className="text-[0.6875rem] font-bold text-ink-muted">
      {mark}
    </span>
  )
}

function PanelAnchorLink({ anchor }: { anchor: PanelAnchor | undefined }) {
  if (anchor === undefined) return null
  return (
    <a
      href={`#${anchor.id}`}
      aria-label={`Link to ${anchor.label}`}
      className="inline-grid min-h-6 min-w-6 shrink-0 place-items-center self-center text-sm font-normal text-ink-muted hover:bg-surface-raised hover:text-accent"
    >
      #
    </a>
  )
}

function lookAtDepth(depth: number): PanelLook {
  return depth === 1 ? 'open' : 'frame'
}

export function Panel({
  title,
  as: Root = 'div',
  titleId,
  titleAs = 'heading',
  headingLevel = 2,
  size,
  look,
  mark,
  anchor,
  actions,
  actionHeight = 'main',
  actionPlace = 'edge',
  className,
  bodyClassName,
  children,
  ...rest
}: PanelProps) {
  const generatedTitleId = useId()
  const depth = useContext(panelDepth)
  const headingId = titleId ?? generatedTitleId
  const isLandmark = Root === 'section' || Root === 'figure'
  const titleSize = size ?? (headingLevel === 2 ? 'section' : 'box')
  const panelLook = look ?? lookAtDepth(depth)
  const edgeHeight = edgeHeights[actions === undefined ? 'text' : actionHeight]
  const titleNode = (
    <PanelTitle
      id={headingId}
      titleAs={titleAs}
      headingLevel={headingLevel}
      className={`min-w-0 break-words ${titleLooks[titleSize]}`}
    >
      {title}
    </PanelTitle>
  )
  const actionsNode =
    actions === undefined ? null : (
      <div
        className={`flex min-h-(--edge) shrink-0 items-center gap-2 font-normal ${actionHeight === 'text' ? `leading-(--title-line) ${actionTextSizes[titleSize]}` : 'text-sm leading-normal'}`}
      >
        {actions}
      </div>
    )
  const rootProps = {
    ...rest,
    'aria-labelledby': isLandmark && titleAs !== 'hidden' ? headingId : undefined,
  }

  if (panelLook === 'open') {
    return (
      <Root
        {...rootProps}
        className={`flex min-w-0 flex-col gap-2 ${titleLines[titleSize]} ${edgeHeight} ${className ?? ''}`}
      >
        <div
          className={`flex flex-wrap items-center gap-x-3 ${actionPlace === 'edge' ? 'justify-between' : ''}`}
        >
          <div className="flex min-h-(--edge) min-w-0 items-center gap-1.5 leading-(--title-line)">
            <PanelMark mark={mark} />
            {titleNode}
            <PanelAnchorLink anchor={anchor} />
          </div>
          {actionsNode}
        </div>
        <panelDepth.Provider value={depth + 1}>
          <div className={`min-w-0 flex-1 ${bodyClassName ?? ''} p-0!`}>{children}</div>
        </panelDepth.Provider>
      </Root>
    )
  }

  const border = frameBorders[panelLook]
  const framedActions = actionsNode === null ? null : <div className="px-1">{actionsNode}</div>
  return (
    <Root
      {...rootProps}
      className={`flex min-w-0 flex-col ${titleLines[titleSize]} ${edgeHeight} ${className ?? ''}`}
    >
      <div className="flex items-start">
        <span
          aria-hidden="true"
          className={`w-2 shrink-0 self-stretch rounded-tl-xs border-l sm:w-2.5 ${onEdge} ${border}`}
        />
        <div className="flex min-w-0 items-baseline gap-1.5 px-1.5 pt-[calc((var(--edge)-var(--title-line))/2)] leading-(--title-line)">
          <PanelMark mark={mark} />
          {titleNode}
          <PanelAnchorLink anchor={anchor} />
        </div>
        {actionPlace === 'title' ? framedActions : null}
        <span aria-hidden="true" className={`min-w-2 flex-1 ${onEdge} ${border}`} />
        {actionPlace === 'edge' ? framedActions : null}
        <span
          aria-hidden="true"
          className={`w-2 shrink-0 self-stretch rounded-tr-xs border-r sm:w-2.5 ${onEdge} ${border}`}
        />
      </div>
      <panelDepth.Provider value={depth + 1}>
        <div
          className={`min-w-0 flex-1 rounded-b-xs border-x border-b ${border} ${bodyClassName ?? bodyPaddings[titleSize]}`}
        >
          {children}
        </div>
      </panelDepth.Provider>
    </Root>
  )
}
