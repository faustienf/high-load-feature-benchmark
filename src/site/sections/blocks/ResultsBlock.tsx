import { useId } from 'react'
import type { ReactNode } from 'react'
import { Panel } from '../../ui/Panel.tsx'

type ResultsBlockProps = {
  title: ReactNode
  lead: ReactNode
  children: ReactNode
}

export function ResultsBlock({ title, lead, children }: ResultsBlockProps) {
  const titleId = useId()
  return (
    <Panel
      as="section"
      titleId={titleId}
      title={title}
      headingLevel={3}
      bodyClassName="space-y-3 p-3"
    >
      <p className="max-w-prose text-sm leading-6 text-ink-muted">{lead}</p>
      {children}
    </Panel>
  )
}
