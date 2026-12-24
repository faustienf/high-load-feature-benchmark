import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { scaleScoreOf } from '../../../analysis/scaleScore.ts'
import type { ScoreRow, Scoreboard } from '../../../analysis/scoreboard.ts'
import { blockSeconds, scaleCoverageNote } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { scoreboardFor } from '../../data/scenarioData.ts'
import { subscriptionsText } from '../../data/scaleText.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { useScoreFactors } from '../../state/pageState.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import type { SectionProps } from '../sectionProps.ts'
import { BlockReadoutView } from './BlockReadoutView.tsx'
import { BlockStrip } from './BlockStrip.tsx'
import {
  blockDomId,
  factorPipsOf,
  legendNeedsOf,
  scaleScoreSampleOf,
  scoreSampleOf,
} from './heatmapLook.ts'
import type { BlockReadout, ReadoutContext } from './blockReadout.ts'
import { readBlock, readoutLineCount } from './blockReadout.ts'
import { ColorBy } from './ColorBy.tsx'
import { factorSelectionScope, selectionText } from './factorText.ts'
import { FormulaDetails } from './FormulaDetails.tsx'
import { HeatLegend } from './HeatLegend.tsx'
import type { BlockAddress } from './heatmapRequest.ts'
import { heatmapSectionId, requestBlock, useHeatmapRequest } from './heatmapRequest.ts'
import type { HeatmapShape } from './heatmapSelection.ts'
import { isStepKey, resolveAddress, scalesWithRows, stepAddress } from './heatmapSelection.ts'
import { CellIssueBadge } from './CellIssueBadge.tsx'
import { FactorPips } from './FactorPips.tsx'
import { ScoreChip } from '../../palette/ScoreChip.tsx'
import { ScoreText } from '../../palette/ScoreText.tsx'
import { MethodLink } from '../MethodLink.tsx'

function cellAtScale(board: Scoreboard, row: ScoreRow, scale: number) {
  return row.cells[board.scales.indexOf(scale)] ?? null
}

type GridProps = {
  board: Scoreboard
  factors: readonly CurrentFactor[]
  rows: readonly ScoreRow[]
  scales: readonly number[]
  palette: Palette
  selected: BlockAddress
  idPrefix: string
  readAt: (address: BlockAddress) => BlockReadout
  onPick: (address: BlockAddress) => void
  onDragChange: (isDragging: boolean) => void
  onStepKey: (event: KeyboardEvent<HTMLButtonElement>, from: BlockAddress) => void
}

function SecondsRuler({ seconds }: { seconds: number }) {
  return (
    <div aria-hidden="true" className="flex justify-between text-[0.6875rem] text-ink-muted">
      <span>0 s</span>
      <span>{Math.round(seconds / 2)} s</span>
      <span>{seconds} s</span>
    </div>
  )
}

function stripOf(props: GridProps, row: ScoreRow, scale: number) {
  const { board, palette, selected, idPrefix, readAt } = props
  const label = palette.of(row.technology).label
  return (
    <BlockStrip
      idPrefix={idPrefix}
      technology={row.technology}
      scale={scale}
      stripLabel={`${label}, scale ${scale}`}
      cell={cellAtScale(board, row, scale)}
      blockCount={board.blockCount}
      selected={selected}
      labelOf={(blockIndex) => readAt({ technology: row.technology, scale, blockIndex }).ariaLabel}
      onPick={props.onPick}
      onDragChange={props.onDragChange}
      onStepKey={props.onStepKey}
    />
  )
}

function PhoneRows(props: GridProps) {
  const { board, rows, palette, selected } = props
  const scale = selected.scale
  return (
    <div className="space-y-2">
      <SecondsRuler seconds={board.scheduleSeconds} />
      <ul className="space-y-3">
        {rows.map((row) => {
          const style = palette.of(row.technology)
          const cell = cellAtScale(board, row, scale)
          const pips = factorPipsOf(cell, props.factors)
          return (
            <li key={row.technology} data-heatmap-row data-tech={row.technology}>
              <div className="mb-1 flex min-h-7 items-center gap-1.5">
                <Marker slot={style} className="size-3 shrink-0" />
                <span className="min-w-0 truncate text-sm">{style.label}</span>
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  <CellIssueBadge cell={cell} />
                  <ScoreText
                    score={cell === null ? null : scaleScoreOf(cell)}
                    className="text-sm"
                  />
                </span>
              </div>
              {stripOf(props, row, scale)}
              {pips.length === 0 ? null : (
                <div className="mt-1 flex">
                  <FactorPips pips={pips} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function WideTable(props: GridProps) {
  const { board, rows, scales, palette } = props
  return (
    <table className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-1.5 text-sm">
      <caption className="sr-only">
        Score and {blockSeconds}-second blocks by library and app scale
      </caption>
      <thead>
        <tr>
          <th
            scope="col"
            className="w-40 pr-3 text-left align-bottom text-xs font-normal text-ink-muted"
          >
            Library
          </th>
          <th
            scope="col"
            className="w-20 pr-3 text-left align-bottom text-xs font-normal text-ink-muted"
          >
            Score
          </th>
          {scales.map((scale) => (
            <th key={scale} scope="col" className="px-2 text-left align-bottom font-normal">
              <span className="block text-xs font-bold">Scale {scale}</span>
              <span className="mb-1 block text-xs text-ink-muted">{subscriptionsText(scale)}</span>
              <SecondsRuler seconds={board.scheduleSeconds} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const style = palette.of(row.technology)
          const note = row.score === null ? null : scaleCoverageNote(row.score)
          return (
            <tr key={row.technology} data-heatmap-row data-tech={row.technology}>
              <th scope="row" className="pr-3 text-left align-top font-normal">
                <span className="flex min-h-8 items-center gap-1.5">
                  <Marker slot={style} className="size-3 shrink-0" />
                  <span className="min-w-0 truncate">{style.label}</span>
                </span>
              </th>
              <td className="pr-3 align-top">
                <span className="flex min-h-8 flex-col justify-center">
                  <span>
                    <ScoreChip score={row.score} />
                  </span>
                  {note === null ? null : <span className="text-xs text-ink-muted">{note}</span>}
                </span>
              </td>
              {scales.map((scale) => {
                const cell = cellAtScale(board, row, scale)
                return (
                  <td key={scale} className="px-2 align-top">
                    {stripOf(props, row, scale)}
                    <span className="mt-1 flex min-h-5 flex-wrap items-center gap-x-2">
                      <span className="flex items-center gap-2">
                        <ScoreText
                          score={cell === null ? null : scaleScoreOf(cell)}
                          className="text-sm leading-5"
                        />
                        <FactorPips pips={factorPipsOf(cell, props.factors)} />
                      </span>
                      <span className="ml-auto">
                        <CellIssueBadge cell={cell} />
                      </span>
                    </span>
                  </td>
                )
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function isBlockTarget(target: EventTarget | null) {
  return target instanceof HTMLButtonElement && target.hasAttribute('aria-pressed')
}

export function ScoreHeatmap({ data, visibleTechnologies, palette }: SectionProps) {
  const idPrefix = useId()
  const [factors, factorSelection] = useScoreFactors()
  const [isDragging, setIsDragging] = useState(false)
  const [isBlockFocused, setIsBlockFocused] = useState(false)
  const isWide = useMediaQuery('wide')
  const request = useHeatmapRequest()
  const board = scoreboardFor(data, factors)
  const rows = board.rows.filter((row) => visibleTechnologies.includes(row.technology))
  const filledScales = scalesWithRows(rows, board.scales)
  const fallbackScale = filledScales.at(-1)
  const technologies = rows.map((row) => row.technology)
  const shape: HeatmapShape = { technologies, scales: filledScales, blockCount: board.blockCount }
  const selected =
    fallbackScale === undefined ? null : resolveAddress(request, shape, fallbackScale)
  const lead = (
    <>
      <MethodLink to="blocks">{blockSeconds}-second blocks</MethodLink> of the details run of each
      library and scale.
    </>
  )

  if (selected === null) {
    return (
      <ResultsSection id={heatmapSectionId} title={resultsSections.heatmap.title} lead={lead}>
        <EmptyState title="No blocks for the libraries shown">
          None of the libraries shown has runs in this scenario.
        </EmptyState>
      </ResultsSection>
    )
  }

  const shownScales = isWide ? board.scales : [selected.scale]
  const context: ReadoutContext = {
    enabledFactors: factors,
    cpuSlowdown: data.scenario.cpuSlowdown,
    labelOf: (technology) => palette.of(technology).label,
    isShown: (technology) => visibleTechnologies.includes(technology),
  }
  const rowByTechnology = new Map(rows.map((row) => [row.technology, row]))
  const readAt = (address: BlockAddress) => {
    const row = rowByTechnology.get(address.technology)
    const cell = row === undefined ? null : cellAtScale(board, row, address.scale)
    return readBlock({ ...address, cell }, context)
  }
  const readout = readAt(selected)
  const lineCount = readoutLineCount(
    rows.flatMap((row) =>
      shownScales.map((scale) => readAt({ technology: row.technology, scale, blockIndex: 0 })),
    ),
  )
  const stepShape: HeatmapShape = {
    technologies,
    scales: shownScales,
    blockCount: board.blockCount,
  }

  function stepFrom(event: KeyboardEvent<HTMLButtonElement>, from: BlockAddress) {
    if (!isStepKey(event.key)) return
    event.preventDefault()
    const next = stepAddress(from, event.key, stepShape)
    requestBlock(next)
    document.getElementById(blockDomId(idPrefix, next))?.focus()
  }

  const gridProps: GridProps = {
    board,
    factors,
    rows,
    scales: shownScales,
    palette,
    selected,
    idPrefix,
    readAt,
    onPick: requestBlock,
    onDragChange: setIsDragging,
    onStepKey: stepFrom,
  }

  return (
    <ResultsSection id={heatmapSectionId} title={resultsSections.heatmap.title} lead={lead}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          {isWide ? null : (
            <Segmented
              label="App scale"
              prefix="Scale"
              options={board.scales.map((scale) => ({
                value: scale,
                label: String(scale),
                isDisabled: !filledScales.includes(scale),
              }))}
              value={selected.scale}
              onChange={(scale) => requestBlock({ ...selected, scale })}
            />
          )}
          <ColorBy factors={factors} onToggle={factorSelection.toggle} />
        </div>
        <HeatLegend
          factors={factors}
          scoreSample={
            isWide
              ? scoreSampleOf(rows)
              : scaleScoreSampleOf(rows, board.scales.indexOf(selected.scale))
          }
          {...legendNeedsOf(
            rows.flatMap((row) => shownScales.map((scale) => cellAtScale(board, row, scale))),
            board.blockCount,
            factors,
          )}
        />
        <div
          onFocus={(event) => setIsBlockFocused(isBlockTarget(event.target))}
          onBlur={(event) => {
            if (!isBlockTarget(event.relatedTarget)) setIsBlockFocused(false)
          }}
        >
          {isWide ? <WideTable {...gridProps} /> : <PhoneRows {...gridProps} />}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <div className="space-y-2" data-heatmap-readout>
            <BlockReadoutView
              readout={readout}
              lineCount={lineCount}
              isLive={!isDragging && !isBlockFocused}
            />
            <p className="text-xs text-ink-muted">
              Colored and scored by {selectionText(factors)}. {factorSelectionScope} Tap or drag
              along a strip, or use the arrow keys, to read a block.
            </p>
          </div>
          <FormulaDetails
            readout={readout}
            factors={factors}
            cpuSlowdown={data.scenario.cpuSlowdown}
          />
        </div>
      </div>
    </ResultsSection>
  )
}
