import type { ReactNode } from 'react'
import type { AxisKind } from '../../charts/chartTypes.ts'
import { DotSample } from '../../charts/DotSample.tsx'
import type { SampleColumn } from '../../charts/DotSample.tsx'
import { keyColor } from '../../ui/dotLooks.ts'

const sampleRows = 3

const columnShapes = {
  flat: [{ filled: 2 }, { filled: 2 }, { filled: 2 }, { filled: 2 }],
  climbing: [{ filled: 1 }, { filled: 1 }, { filled: 2 }, { filled: 3 }],
  missing: [{ filled: 1 }, { filled: 2 }, 'missing', 'missing'],
  zero: ['zero', 'zero', 'zero', 'zero'],
} as const satisfies Record<string, readonly SampleColumn[]>

type ColumnsReadingProps = { shape: keyof typeof columnShapes; children: ReactNode }

export function ColumnsReading({ shape, children }: ColumnsReadingProps) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-5 shrink-0 items-center">
        <DotSample rows={sampleRows} columns={columnShapes[shape]} lastColor={keyColor} />
      </span>
      <p className="min-w-0">{children}</p>
    </div>
  )
}

export function DotStepLimit({ axisKind }: { axisKind: AxisKind }) {
  return (
    <p>
      1 row of dots = 1 step of the axis, not an exact number: point at a column for its numbers, or
      open the Table.
      {axisKind === 'log'
        ? ' On the log scale a step multiplies: twice as high is not twice as much.'
        : null}
    </p>
  )
}
