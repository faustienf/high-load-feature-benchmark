import type { ReactNode } from 'react'
import { keyLineLook } from './blockLooks.ts'
import { HollowSquareKeyMark } from './DotStrip.tsx'

export function LostKeyMark({ color }: { color?: string }) {
  return (
    <span aria-hidden="true" className="inline-flex h-5 shrink-0 items-center align-top">
      <span
        className={`size-2 border-2 forced-color-adjust-none ${color === undefined ? 'border-accent' : ''}`}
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
      <span aria-hidden="true" className="inline-flex h-5 shrink-0 items-center">
        <HollowSquareKeyMark color={color} />
      </span>
      <span>{children}</span>
    </p>
  )
}
