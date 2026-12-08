import type { ScaleMismatch } from '../../../analysis/scaleVerdicts.ts'
import { subscriptionsText } from '../../data/scaleText.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { Readout } from '../../ui/Readout.tsx'
import type { HeadroomFormats, HeadroomPoint } from './headroomDetails.ts'
import { readoutRows } from './headroomDetails.ts'

type HeadroomReadoutProps = {
  point: HeadroomPoint | null
  style: TechnologyStyle | null
  formats: HeadroomFormats
  lineCount: number
  isLive: boolean
}

export function HeadroomReadout({
  point,
  style,
  formats,
  lineCount,
  isLive,
}: HeadroomReadoutProps) {
  return (
    <Readout lines={lineCount} label="Selected cell" isLive={isLive}>
      {point === null || style === null ? (
        <p className="text-ink-muted">No cell selected</p>
      ) : (
        <>
          <p className="flex items-center gap-2">
            <Marker slot={style} />
            <span className="min-w-0 font-semibold break-words">{style.label}</span>
          </p>
          <p className="text-ink-muted">
            Scale {point.cell.scale} · {subscriptionsText(point.cell.scale)}
          </p>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
            {readoutRows(point, formats).map((row) => (
              <div key={row.id} className="col-span-2 grid grid-cols-subgrid">
                <dt className="text-ink-muted">{row.label}</dt>
                <dd className="text-right break-words">
                  {row.value}
                  {row.note === undefined ? null : (
                    <span className="block text-xs leading-6 text-ink-muted">{row.note}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Readout>
  )
}

type MismatchListProps = {
  mismatch: ScaleMismatch
  summary: string
}

export function MismatchList({ mismatch, summary }: MismatchListProps) {
  return (
    <Disclosure summary={summary}>
      <div className="max-w-prose space-y-1 text-ink-muted">
        <p>
          The screen differed from the store in up to {mismatch.count} places at scale{' '}
          {mismatch.scale}, in {mismatch.runs} of {mismatch.total} runs. First differences:
        </p>
        <ul className="list-disc space-y-0.5 pl-5 break-words">
          {mismatch.examples.map((example, index) => (
            <li key={index}>{example}</li>
          ))}
        </ul>
      </div>
    </Disclosure>
  )
}
