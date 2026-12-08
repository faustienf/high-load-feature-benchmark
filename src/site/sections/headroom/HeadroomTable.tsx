import type { ScaleIssues } from '../../../analysis/scaleVerdicts.ts'
import { subscriptionsShortText } from '../../data/scaleText.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { Palette } from '../../palette/palette.ts'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'
import { BandChip, SingleRunMark, UncertainMark } from './BandChip.tsx'
import type { HeadroomFormats, HeadroomPoint, HeadroomRow } from './headroomDetails.ts'
import {
  eventTimeSummary,
  latencySummary,
  loadSummary,
  lostShareText,
  scaleSpanText,
} from './headroomDetails.ts'
import { MismatchList } from './HeadroomReadout.tsx'

function issueLines({ scale, attempts, failedRuns, hiddenRuns }: ScaleIssues) {
  const lines = []
  if (failedRuns > 0) lines.push(`Scale ${scale}: ${failedRuns} of ${attempts} runs timed out`)
  if (hiddenRuns > 0) {
    lines.push(`Scale ${scale}: ${hiddenRuns} of ${attempts} ran in a hidden tab, not counted`)
  }
  return lines
}

function LibraryCell({ row, palette }: { row: HeadroomRow; palette: Palette }) {
  const style = palette.of(row.verdict.technology)
  const { mismatch, issues } = row.verdict
  return (
    <div className="max-w-52 space-y-1 whitespace-normal">
      <span className="flex min-h-6 items-center gap-2">
        <Marker slot={style} />
        <span className="min-w-0 break-words">{style.label}</span>
      </span>
      {issues.flatMap(issueLines).map((line) => (
        <span key={line} className="block text-xs font-normal text-ink-muted">
          {line}
        </span>
      ))}
      {mismatch === null ? null : (
        <div className="font-normal">
          <MismatchList mismatch={mismatch} summary="UI differed from the state" />
        </div>
      )}
    </div>
  )
}

function ScaleCell({ point, formats }: { point: HeadroomPoint | null; formats: HeadroomFormats }) {
  if (point === null) {
    return (
      <span className="text-ink-muted">
        <span aria-hidden="true">—</span>
        <span className="sr-only">no runs</span>
      </span>
    )
  }
  const { cell } = point
  const lost = lostShareText(cell)
  return (
    <div className="space-y-0.5">
      <span className="flex min-h-6 items-center gap-1">
        {cell.band === null ? (
          <span className="text-xs text-ink-muted">no load reading</span>
        ) : (
          <BandChip band={cell.band} isTimedOut={cell.isTimedOut} />
        )}
        {cell.isBandUncertain ? <UncertainMark /> : null}
        {cell.endLoadRunCount === 1 ? <SingleRunMark /> : null}
      </span>
      {cell.isTimedOut ? (
        <span className="block text-xs text-ink-muted">every run timed out</span>
      ) : (
        <>
          <span className="block text-xs text-ink-muted">
            {loadSummary(cell, formats.load(cell.scale))}
          </span>
          <span className="block text-xs text-ink-muted">
            p95 {latencySummary(cell, formats.latency(cell.scale))}
          </span>
          {lost === null ? null : (
            <span className="block text-xs font-medium text-bad">{lost} lost</span>
          )}
        </>
      )}
    </div>
  )
}

function columnsOf(
  scales: readonly number[],
  palette: Palette,
  formats: HeadroomFormats,
): DataColumn<HeadroomRow>[] {
  return [
    {
      id: 'library',
      header: 'Library',
      cell: (row) => <LibraryCell row={row} palette={palette} />,
    },
    ...scales.map((scale, column): DataColumn<HeadroomRow> => ({
      id: `scale-${scale}`,
      header: (
        <>
          <span className="block">Scale {scale}</span>
          <span className="block font-normal">{subscriptionsShortText(scale)}</span>
        </>
      ),
      cell: (row) => <ScaleCell point={row.points[column] ?? null} formats={formats} />,
    })),
    {
      id: 'event-time',
      header: 'Event time',
      cell: ({ verdict }) => (
        <>
          <span className="flex min-h-6 items-center">
            {eventTimeSummary(verdict, formats.eventTime)}
          </span>
          <span className="block text-xs text-ink-muted">{scaleSpanText(verdict)}</span>
        </>
      ),
    },
    {
      id: 'growth',
      header: 'Growth',
      align: 'end',
      cell: ({ verdict }) => (
        <span className="flex min-h-6 items-center justify-end font-medium">
          {verdict.growth === null ? '—' : formats.growth(verdict.growth)}
        </span>
      ),
    },
  ]
}

type HeadroomTableProps = {
  rows: readonly HeadroomRow[]
  scales: readonly number[]
  palette: Palette
  formats: HeadroomFormats
  caption: string
}

export function HeadroomTable({ rows, scales, palette, formats, caption }: HeadroomTableProps) {
  return (
    <div className="[&_tbody_td]:align-top [&_tbody_th]:align-top">
      <DataTable
        caption={caption}
        columns={columnsOf(scales, palette, formats)}
        rows={rows}
        rowKey={(row) => row.verdict.technology}
        rowTechnology={(row) => row.verdict.technology}
      />
    </div>
  )
}
