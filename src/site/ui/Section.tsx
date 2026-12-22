import type { ReactNode } from 'react'
import { Panel } from './Panel.tsx'

type SectionProps = {
  id: string
  title: string
  lead?: ReactNode
  actions?: ReactNode
  mark?: string
  children?: ReactNode
}

export function Section({ id, title, lead, actions, mark, children }: SectionProps) {
  const titleId = `${id}-title`
  return (
    <Panel
      as="section"
      id={id}
      titleId={titleId}
      title={title}
      mark={mark}
      anchor={{ id, label: title }}
      actions={actions}
    >
      {lead === undefined ? null : (
        <p className="max-w-prose text-sm leading-6 text-ink-muted">{lead}</p>
      )}
      {children === undefined ? null : (
        <div className={lead === undefined ? undefined : 'mt-3 sm:mt-4'}>{children}</div>
      )}
    </Panel>
  )
}
