import type { ReactNode } from 'react'
import { positionStyle } from './blockLooks.ts'

type StripTrackProps = {
  tickShares: readonly number[]
  className: string
  children: ReactNode
}

export function StripTrack({ tickShares, className, children }: StripTrackProps) {
  return (
    <span aria-hidden="true" className={className}>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ink-muted/50" />
      {tickShares.map((share) => (
        <span
          key={share}
          className="absolute inset-y-0 border-l border-dotted border-line-strong"
          style={positionStyle(share)}
        />
      ))}
      {children}
    </span>
  )
}

export function DottedLineMark() {
  return <span className="block h-3 border-l border-dotted border-line-strong" />
}
