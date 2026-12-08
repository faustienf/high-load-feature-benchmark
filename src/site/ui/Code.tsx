import type { ReactNode } from 'react'

export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-surface-raised px-1 py-px font-mono text-[0.875em] break-words">
      {children}
    </code>
  )
}
