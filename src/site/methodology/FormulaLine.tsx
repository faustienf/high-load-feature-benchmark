import type { ReactNode } from 'react'

export function FormulaLine({ children }: { children: ReactNode }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs leading-5 text-ink-muted">
      {children}
    </span>
  )
}
