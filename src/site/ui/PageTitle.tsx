import type { ReactNode } from 'react'

type PageTitleProps = {
  id: string
  children: ReactNode
}

export function PageTitle({ id, children }: PageTitleProps) {
  return (
    <h1 id={id} className="max-w-3xl text-2xl font-bold text-balance sm:text-3xl">
      {children}
      <span aria-hidden="true" className="block-cursor [--cursor-color:var(--color-ink-muted)]" />
    </h1>
  )
}
