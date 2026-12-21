import type { ReactNode } from 'react'
import { plotPlateLook } from './plotPlate.ts'

type ChartPaneProps = {
  note: ReactNode
  children: ReactNode
}

export function ChartPane({ note, children }: ChartPaneProps) {
  return (
    <div className={`min-w-0 px-2 pt-1 pb-1.5 ${plotPlateLook}`}>
      <p className="text-xs leading-6 text-ink-muted">{note}</p>
      {children}
    </div>
  )
}
