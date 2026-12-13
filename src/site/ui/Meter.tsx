import type { ReactNode } from 'react'
import { meterStyle } from './meterStyle.ts'
import type { MeterLook } from './meterStyle.ts'

type MeterProps = MeterLook & { className?: string; children?: ReactNode }

export function Meter({ className = 'h-2 w-24', children, ...look }: MeterProps) {
  return (
    <span aria-hidden="true" className={`relative block shrink-0 ${className}`}>
      <span className="meter-flush meter-blocks" style={meterStyle(look)}>
        {children}
      </span>
    </span>
  )
}
