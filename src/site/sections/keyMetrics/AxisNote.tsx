import type { ChartLook, ValueAxis } from '../../charts/chartTypes.ts'
import { RoomRule } from '../blocks/RoomRule.tsx'
import { directionNote } from '../metricCharts/directionNote.ts'
import type { Direction } from '../metricCharts/directionNote.ts'

type AxisNoteProps = { axis: ValueAxis; better: Direction; look?: ChartLook }

export function AxisNote({ axis, better, look }: AxisNoteProps) {
  return (
    <>
      {directionNote(axis, better)}
      {look?.limitLines === undefined ? null : (
        <>
          <span className="max-sm:hidden"> · </span>
          <span className="max-sm:block">
            <RoomRule />
          </span>
        </>
      )}
    </>
  )
}
