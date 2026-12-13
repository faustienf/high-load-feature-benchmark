import type { ReactNode } from 'react'
import type { ColumnUnit } from '../../format/alignedFormat.ts'
import { withColumnUnit } from '../../format/alignedFormat.ts'
import { listText } from '../../format/listText.ts'

export type ArrowValue = {
  number: string
  unit: ColumnUnit
  look?: string
  spoken?: string
}

export type ArrowPart = {
  scale: number
  value: ArrowValue | null
}

const missingMark = '–'

function sharedUnitOf(parts: readonly ArrowPart[]) {
  const units = new Set(parts.flatMap(({ value }) => (value === null ? [] : [value.unit])))
  const [only] = units
  return units.size === 1 && only !== undefined ? only : null
}

function speechOf(parts: readonly ArrowPart[], missingText: string) {
  return listText(
    parts.map(({ scale, value }) =>
      value === null
        ? `${missingText} at scale ${scale}`
        : `${value.spoken ?? withColumnUnit(value.number, value.unit)} at scale ${scale}`,
    ),
  )
}

type ArrowLineProps = {
  parts: readonly ArrowPart[]
  missingText: string
  lead?: ReactNode
  className?: string
}

export function ArrowLine({ parts, missingText, lead, className = '' }: ArrowLineProps) {
  const sharedUnit = sharedUnitOf(parts)
  const last = parts.length - 1
  return (
    <p className={`flex items-baseline gap-x-2 ${className}`}>
      {lead}
      <span className="min-w-0">
        <span aria-hidden="true">
          {parts.map(({ scale, value }, index) => {
            const text =
              value === null
                ? missingMark
                : sharedUnit !== null && index < last
                  ? value.number
                  : withColumnUnit(value.number, value.unit)
            const tail =
              sharedUnit !== null && index === last && value === null ? ` ${sharedUnit}` : ''
            return (
              <span key={scale}>
                <span className="whitespace-nowrap">
                  <span className={value === null ? 'text-ink-muted' : (value.look ?? '')}>
                    {text}
                  </span>
                  {tail}
                  {index < last ? ' →' : ''}
                </span>
                {index < last ? ' ' : ''}
              </span>
            )
          })}
        </span>
        <span className="sr-only">{speechOf(parts, missingText)}</span>
      </span>
    </p>
  )
}
