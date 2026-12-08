import type { ReactNode } from 'react'

type SectionProps = {
  id: string
  title: string
  lead?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}

export function Section({ id, title, lead, actions, children }: SectionProps) {
  const titleId = `${id}-title`
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="rounded-xl border border-line bg-surface p-4 sm:p-6"
    >
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight text-balance sm:text-xl">
          {title}
        </h2>
        {lead === undefined ? null : (
          <p className="col-span-2 max-w-prose text-sm text-ink-muted sm:col-span-1 sm:col-start-1 sm:text-base">
            {lead}
          </p>
        )}
        {actions === undefined ? null : (
          <div className="col-start-2 row-start-1 flex items-center gap-2 self-start sm:row-end-3">
            {actions}
          </div>
        )}
      </header>
      {children === undefined ? null : <div className="mt-4 sm:mt-5">{children}</div>}
    </section>
  )
}
