import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="grid justify-items-center gap-3 rounded-xs border border-dashed border-line-strong px-4 py-10 text-center">
      <p className="text-base font-bold">{title}</p>
      {children === undefined ? null : (
        <div className="max-w-prose text-sm text-ink-muted">{children}</div>
      )}
      {action}
    </div>
  )
}
