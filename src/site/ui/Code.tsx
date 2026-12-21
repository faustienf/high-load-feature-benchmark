import type { ReactNode } from 'react'

export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="bg-surface-raised px-1 py-px font-mono break-words text-ink">{children}</code>
  )
}
