import type { ReactNode } from 'react'
import { Meter } from '../../ui/Meter.tsx'
import { ReferenceMeter } from '../../ui/ReferenceMeter.tsx'
import { keyLineLook } from './blockLooks.ts'

type LegendProps = {
  children: ReactNode
}

export function Legend({ children }: LegendProps) {
  return (
    <ul aria-label="Key" className={`flex flex-wrap gap-x-4 gap-y-0.5 ${keyLineLook}`}>
      {children}
    </ul>
  )
}

type LegendItemProps = {
  mark?: ReactNode
  className?: string
  children: ReactNode
}

export function LegendItem({ mark, className = '', children }: LegendItemProps) {
  return (
    <li className={`flex items-center gap-1.5 ${className}`}>
      {mark === undefined ? null : (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {mark}
        </span>
      )}
      <span>{children}</span>
    </li>
  )
}

export function LegendSample({ children }: { children: ReactNode }) {
  return <span className="font-bold text-ink">{children}</span>
}

const legendMarkFill = 'var(--color-ink-muted)'

const legendMeterLook = 'h-2 w-8 forced-color-adjust-none'

export function LegendMeter({ share }: { share: number }) {
  return <Meter share={share} fill={legendMarkFill} className={legendMeterLook} />
}

export function LegendReferenceMeter() {
  return (
    <ReferenceMeter
      share={0.75}
      referenceShare={0.5}
      fill={legendMarkFill}
      className={legendMeterLook}
    />
  )
}

export const tableOnlyLook = 'max-lg:hidden'

export const cardsOnlyLook = 'lg:hidden'
