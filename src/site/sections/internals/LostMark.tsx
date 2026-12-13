import type { ReactNode } from 'react'
import { keyLineLook } from './internalsLooks.ts'

export function LostKeyMark({ color }: { color?: string }) {
  return (
    <span aria-hidden="true" className="inline-flex h-5 shrink-0 items-center align-top">
      <span
        className={`size-2 border-2 forced-color-adjust-none ${color === undefined ? 'border-ink-muted' : ''}`}
        style={color === undefined ? undefined : { borderColor: color }}
      />
    </span>
  )
}

type LostKeyProps = {
  color?: string
  children: ReactNode
}

export function LostKey({ color, children }: LostKeyProps) {
  return (
    <p className={`flex items-start gap-1.5 ${keyLineLook}`}>
      <LostKeyMark color={color} />
      <span>{children}</span>
    </p>
  )
}
