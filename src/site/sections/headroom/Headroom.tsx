import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { buildScaleVerdicts } from '../../../analysis/scaleVerdicts.ts'
import type { HeadroomCell } from '../../../analysis/scaleVerdicts.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import type { GridPosition } from '../../ui/rovingGrid.ts'
import { firstFocusable, isGridKey, stepInGrid } from '../../ui/rovingGrid.ts'
import { Section } from '../../ui/Section.tsx'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import { HowToRead } from '../HowToRead.tsx'
import type { SectionProps } from '../sectionProps.ts'
import type { HeadroomFormats, HeadroomRow } from './headroomDetails.ts'
import {
  cellDomId,
  headroomFormats,
  headroomRows,
  isFallingBehind,
  readoutLineCount,
  readoutRows,
} from './headroomDetails.ts'
import { bandTexts, roomMultiple } from './headroomBands.ts'
import { HeadroomGrid } from './HeadroomGrid.tsx'
import { HeadroomLegend } from './HeadroomLegend.tsx'
import type { LegendMarks } from './HeadroomLegend.tsx'
import { HeadroomReadout, MismatchList } from './HeadroomReadout.tsx'
import { HeadroomTable } from './HeadroomTable.tsx'

const { id, title } = resultsSections.headroom

const lead =
  'How busy the main thread is over the last seconds of the ramp, when the stream is densest, and how much room that leaves before the board falls behind.'

type CellAddress = {
  technology: string
  scale: number
}

const { large, medium, small, minimal } = headroomLoadLimits

const largeRoom = roomMultiple(large)

function HeadroomHowToRead() {
  return (
    <HowToRead method="main-thread-load">
      <p>
        Load is the share of each second the main thread spent on events over the last{' '}
        {endLoadWindowSeconds} s of the ramp. The band says how much more work would fit: at most{' '}
        {large}% leaves {bandTexts.large.room} the work, at most {medium}% leaves{' '}
        {bandTexts.medium.room}, at most {small}% leaves {bandTexts.small.room}, and under {minimal}
        % almost none. A cell is saturated from {minimal}%, when some events never arrived (it then
        prints the share lost), or when every run timed out. Room for {largeRoom}× does not prove
        the library would cope with a device {largeRoom}× slower; that was not measured.
      </p>
      <p>
        The band follows the median run. A ≈ mark means the runs fall into two bands, and 1 run
        means only one run recorded its load. A p95 latency with ≥ comes from a run that lost
        events, so the real delay is longer. Event time reads the first seconds of the ramp; growth
        divides the last measured scale by the first, so below ×1 means it got faster. Rows keep a
        fixed order and are not ranked.
      </p>
    </HowToRead>
  )
}

function legendMarksOf(rows: readonly HeadroomRow[]): LegendMarks {
  const cells = rows.flatMap(({ points }) =>
    points.flatMap((point): HeadroomCell[] => (point === null ? [] : [point.cell])),
  )
  return {
    hasLostEvents: cells.some(isFallingBehind),
    hasUncertainBand: cells.some((cell) => cell.isBandUncertain),
    hasSingleRun: cells.some((cell) => cell.endLoadRunCount === 1),
    hasTimedOut: cells.some((cell) => cell.isTimedOut),
  }
}

type PhoneHeadroomProps = {
  rows: readonly HeadroomRow[]
  scales: readonly number[]
  palette: Palette
  formats: HeadroomFormats
  caption: string
}

function defaultPosition(
  size: { rows: number; columns: number },
  isFocusable: (position: GridPosition) => boolean,
) {
  const first = firstFocusable(size, isFocusable)
  return first === null ? null : stepInGrid(first, 'End', size, isFocusable)
}

function isCellTarget(target: EventTarget | null) {
  return target instanceof HTMLButtonElement && target.hasAttribute('data-headroom-column')
}

function PhoneHeadroom({ rows, scales, palette, formats, caption }: PhoneHeadroomProps) {
  const idPrefix = useId()
  const [chosen, setChosen] = useState<CellAddress | null>(null)
  const [isScrubbing, setIsScrubbing] = useState(false)
  const [isCellFocused, setIsCellFocused] = useState(false)
  const size = { rows: rows.length, columns: scales.length }
  const pointAt = ({ row, column }: GridPosition) => rows[row]?.points[column] ?? null
  const isFocusable = (position: GridPosition) => pointAt(position) !== null
  const chosenPosition =
    chosen === null
      ? null
      : {
          row: rows.findIndex((row) => row.verdict.technology === chosen.technology),
          column: scales.indexOf(chosen.scale),
        }
  const selected =
    chosenPosition !== null && isFocusable(chosenPosition)
      ? chosenPosition
      : defaultPosition(size, isFocusable)
  const point = selected === null ? null : pointAt(selected)
  const lineCount = readoutLineCount(
    rows.flatMap((row) =>
      row.points.flatMap((each) => (each === null ? [] : [readoutRows(each, formats)])),
    ),
  )

  function select(position: GridPosition) {
    const technology = rows[position.row]?.verdict.technology
    const scale = scales[position.column]
    if (technology !== undefined && scale !== undefined) setChosen({ technology, scale })
  }

  function stepFrom(event: KeyboardEvent<HTMLButtonElement>, from: GridPosition) {
    if (!isGridKey(event.key)) return
    event.preventDefault()
    const next = stepInGrid(from, event.key, size, isFocusable)
    select(next)
    document.getElementById(cellDomId(idPrefix, next))?.focus()
  }

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:items-start md:gap-6">
      <div
        onFocus={(event) => setIsCellFocused(isCellTarget(event.target))}
        onBlur={(event) => {
          if (!isCellTarget(event.relatedTarget)) setIsCellFocused(false)
        }}
      >
        <HeadroomGrid
          rows={rows}
          scales={scales}
          palette={palette}
          caption={caption}
          tabStop={selected}
          selected={selected}
          formats={formats}
          idPrefix={idPrefix}
          onSelect={select}
          onScrubbingChange={setIsScrubbing}
          onStepKey={stepFrom}
        />
      </div>
      <div className="space-y-2">
        <HeadroomReadout
          point={point}
          style={point === null ? null : palette.of(point.verdict.technology)}
          formats={formats}
          lineCount={lineCount}
          isLive={!isScrubbing && !isCellFocused}
        />
        <p className="text-xs text-ink-muted">
          Tap a cell, drag along a row, or use the arrow keys to read it.
        </p>
        {point === null || point.mismatch === null ? null : (
          <MismatchList
            mismatch={point.mismatch}
            summary={`UI mismatches, ${palette.of(point.verdict.technology).label} at scale ${point.cell.scale}`}
          />
        )}
      </div>
    </div>
  )
}

export function Headroom({ data, visibleTechnologies, palette, cpu, cpuControl }: SectionProps) {
  const isWide = useMediaQuery('wide')
  const passVerdicts = buildScaleVerdicts(data.results, data.technologies)
  const verdicts = passVerdicts.filter((verdict) =>
    visibleTechnologies.includes(verdict.technology),
  )
  const rows = headroomRows(verdicts, data.scales, data.results)
  const formats = headroomFormats(passVerdicts, buildStatsByScale(data.results, data.technologies))
  const caption = `Headroom band by library and app scale, ${data.scenario.userCount} users, CPU ×${cpu}`

  if (rows.length === 0) {
    return (
      <Section id={id} title={title} lead={lead} actions={cpuControl}>
        <EmptyState title="No headroom for the libraries shown">
          None of the selected libraries has runs in this scenario.
        </EmptyState>
      </Section>
    )
  }

  return (
    <Section id={id} title={title} lead={lead} actions={cpuControl}>
      <div className="space-y-4">
        <HeadroomLegend {...legendMarksOf(rows)} />
        {isWide ? (
          <HeadroomTable
            rows={rows}
            scales={data.scales}
            palette={palette}
            formats={formats}
            caption={caption}
          />
        ) : (
          <PhoneHeadroom
            rows={rows}
            scales={data.scales}
            palette={palette}
            formats={formats}
            caption={`${caption}. Use the arrow keys to move between cells.`}
          />
        )}
        <HeadroomHowToRead />
      </div>
    </Section>
  )
}
