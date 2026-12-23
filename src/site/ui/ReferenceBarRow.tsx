import type { ReactNode } from 'react'
import { countsOverReferenceText } from '../format/referenceChange.ts'
import { DotReferenceBar } from './DotReferenceBar.tsx'
import { keyColor } from './dotLooks.ts'
import { shareOfLargest } from './shares.ts'

type ReferenceBarListProps = {
  label: string
  children: ReactNode
}

export function ReferenceBarList({ label, children }: ReferenceBarListProps) {
  return (
    <ul
      aria-label={label}
      className="grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2.5 text-sm leading-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-y-1"
    >
      {children}
    </ul>
  )
}

type ReferenceBarRowProps = {
  label: ReactNode
  actual: number
  reference: number
  largest: number
  changeText: ReactNode
}

export function ReferenceBarRow({
  label,
  actual,
  reference,
  largest,
  changeText,
}: ReferenceBarRowProps) {
  const countsText = countsOverReferenceText({ actual, reference })
  return (
    <li className="col-span-2 grid grid-cols-subgrid items-center gap-y-1 sm:col-span-3">
      <span className="min-w-0 truncate text-[0.8125rem]">{label}</span>
      <span className="text-right text-xs sm:order-3 sm:text-sm">
        <span className="text-ink-muted">{countsText}</span> {changeText}
      </span>
      <span className="col-span-2 min-w-0 py-1.25 sm:order-2 sm:col-span-1">
        <DotReferenceBar
          share={shareOfLargest(actual, largest)}
          referenceShare={shareOfLargest(reference, largest)}
          color={keyColor}
        />
      </span>
    </li>
  )
}
