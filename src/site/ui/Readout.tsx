import type { ReactNode } from 'react'

type ReadoutProps = {
  id?: string
  lines: number
  label?: string
  isLive?: boolean
  children: ReactNode
}

export function Readout({ id, lines, label, isLive = true, children }: ReadoutProps) {
  return (
    <div
      id={id}
      aria-label={label}
      aria-live={isLive ? 'polite' : 'off'}
      aria-atomic="true"
      className="rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm leading-6"
      style={{ minHeight: `calc(${lines} * 1.5rem + 1rem + 2px)` }}
    >
      {children}
    </div>
  )
}
