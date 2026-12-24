import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { scaleScoreOf } from '../../../analysis/scaleScore.ts'
import type { ScoreCell, ScoreRow } from '../../../analysis/scoreboard.ts'
import { formatScore, scaleCoverageNote } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { subscriptionsShortText } from '../../data/scaleText.ts'
import { scoreboardFor } from '../../data/scenarioData.ts'
import { heatChipFor } from '../../palette/heat.ts'
import { HeatScaleKey } from '../../palette/HeatScaleKey.tsx'
import { Marker } from '../../palette/Marker.tsx'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { useScoreFactors } from '../../state/pageState.ts'
import { isDefaultSelection } from '../../state/scoreFactors.ts'
import { Button } from '../../ui/Button.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { TimedOutIcon } from '../../ui/icons.tsx'
import type { GridPosition } from '../../ui/rovingGrid.ts'
import { firstFocusable, isGridKey, stepInGrid } from '../../ui/rovingGrid.ts'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { factorCountText } from '../heatmap/factorText.ts'
import { WorstFactorFormula } from '../heatmap/WorstFactorFormula.tsx'
import { countText, lostText } from '../../format/numberText.ts'
import { lostShareOf } from '../heatmap/lostShare.ts'
import { heatmapSectionId, showColorBy, showInHeatmap } from '../heatmap/heatmapRequest.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { ScoreChip } from '../../palette/ScoreChip.tsx'
import { MethodLink } from '../MethodLink.tsx'

function cellSummary(cell: ScoreCell) {
  const score = scaleScoreOf(cell)
  const parts = [score === null ? 'no Score' : `Score ${formatScore(score)}`]
  const lost = lostShareOf(cell)
  if (lost !== null) parts.push(`${lostText(lost)} lost`)
  if (cell.state === 'timedOut') parts.push('every run timed out')
  if (cell.state === 'hidden') parts.push('every run was hidden')
  return parts.join(', ')
}

function EmptyCell({ text }: { text: string }) {
  return (
    <span className="grid h-9 place-items-center hatched text-ink-muted ring-1 ring-line-strong ring-inset">
      <span aria-hidden="true">–</span>
      <span className="sr-only">{text}</span>
    </span>
  )
}

type CellAddress = {
  technology: string
  scale: number
}

type ScoreCellButtonProps = {
  domId: string
  style: TechnologyStyle
  cell: ScoreCell | null
  scale: number
  isTabStop: boolean
  onFocus: () => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}

function ScoreCellButton({
  domId,
  style,
  cell,
  scale,
  isTabStop,
  onFocus,
  onKeyDown,
}: ScoreCellButtonProps) {
  if (cell === null) return <EmptyCell text="no run" />
  const score = scaleScoreOf(cell)
  const lost = lostShareOf(cell)
  const label = `${style.label}, scale ${scale}: ${cellSummary(cell)}. Show in the heatmap`
  const printed = score === null ? null : formatScore(score)
  const look =
    score === null
      ? 'hatched text-ink-muted ring-1 ring-line-strong ring-inset'
      : 'hover:ring-2 hover:ring-ink hover:ring-offset-1 hover:ring-offset-canvas'
  return (
    <button
      id={domId}
      type="button"
      tabIndex={isTabStop ? 0 : -1}
      aria-label={label}
      onClick={() => showInHeatmap(style.technology, scale)}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      className={`flex h-9 w-full cursor-pointer flex-col items-center justify-center gap-0.5 leading-none ${look}`}
      style={printed === null ? undefined : heatChipFor(printed)}
    >
      <span aria-hidden="true" className="text-sm/none font-bold">
        {printed ?? '–'}
      </span>{' '}
      {cell.state === 'timedOut' ? <TimedOutIcon className="size-2.5" /> : null}
      {lost === null ? null : (
        <span aria-hidden="true" className="text-[0.6875rem] whitespace-nowrap">
          {lostText(lost)}
          <span className="hidden sm:inline"> lost</span>
        </span>
      )}
    </button>
  )
}

type ScoreFormulaProps = {
  factors: readonly CurrentFactor[]
  isDefault: boolean
}

function ScoreFormula({ factors, isDefault }: ScoreFormulaProps) {
  return (
    <>
      <span className="block">
        <MethodLink to="score">Score</MethodLink>
        <span aria-hidden="true">&nbsp;= Σ(block × seconds) ÷&nbsp;Σ&nbsp;seconds</span>
        <span className="sr-only"> is the mean of its blocks weighted by their seconds, and </span>
      </span>
      <span className="block">
        <WorstFactorFormula factors={factors} fit="every" />
        {isDefault ? null : (
          <>
            <span aria-hidden="true"> · </span>
            <span className="sr-only">: </span>
            {factorCountText(factors.length)}, not the default
          </>
        )}
      </span>
    </>
  )
}

function followColorByLink(event: MouseEvent<HTMLAnchorElement>) {
  if (showColorBy()) event.preventDefault()
}

type CountedFactorsProps = {
  factors: readonly CurrentFactor[]
  onRestore: () => void
}

function CountedFactors({ factors, onRestore }: CountedFactorsProps) {
  const textRef = useRef<HTMLParagraphElement>(null)
  const isDefault = isDefaultSelection(factors)

  function restore() {
    onRestore()
    textRef.current?.focus()
  }

  return (
    <div className="space-y-2">
      <p ref={textRef} tabIndex={-1} className="rounded-xs">
        <ScoreFormula factors={factors} isDefault={isDefault} />
      </p>
      <p>
        Pick factors with{' '}
        <TextLink href={`#${heatmapSectionId}`} onClick={followColorByLink}>
          Color by in the heatmap
        </TextLink>
        .
      </p>
      {isDefault ? null : (
        <Button size="compact" onClick={restore} className="-ml-[3px]">
          Reset to default
        </Button>
      )}
    </div>
  )
}

type GlanceKeyProps = CountedFactorsProps & {
  showsLost: boolean
  showsTimedOut: boolean
}

function GlanceKey({ showsLost, showsTimedOut, factors, onRestore }: GlanceKeyProps) {
  return (
    <Panel
      title="Key"
      titleAs="text"
      size="caption"
      bodyClassName="space-y-2 p-3 text-xs leading-5 text-ink-muted"
    >
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <HeatScaleKey />
        {showsLost ? (
          <span>
            <span className="font-bold text-ink">
              %<span className="hidden sm:inline"> lost</span>
            </span>
            <span className="sm:hidden"> lost</span>{' '}
            <MethodLink to="delivered-share">
              <span aria-hidden="true">
                <span className="whitespace-nowrap">100% −</span>{' '}
                <span className="whitespace-nowrap">median(delivered ÷ scheduled)</span>
              </span>
              <span className="sr-only">
                events not delivered by the deadline: 100% minus the median delivered share
              </span>
            </MethodLink>
          </span>
        ) : null}
        {showsTimedOut ? (
          <span className="inline-flex items-center gap-1">
            <TimedOutIcon className="size-2.5 text-ink" /> every run timed out
          </span>
        ) : null}
      </p>
      <CountedFactors factors={factors} onRestore={onRestore} />
    </Panel>
  )
}

function OverallCell({ row }: { row: ScoreRow }) {
  const note = row.score === null ? null : scaleCoverageNote(row.score)
  return (
    <span className="flex min-h-9 flex-col items-start justify-center">
      <ScoreChip score={row.score} />
      {note === null ? null : (
        <span className="text-[0.6875rem] leading-tight text-ink-muted">{note}</span>
      )}
    </span>
  )
}

function PhoneOverall({ row }: { row: ScoreRow }) {
  const note = row.score === null ? null : scaleCoverageNote(row.score)
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 pl-4.5 sm:hidden">
      <ScoreChip size="small" score={row.score} />
      {note === null ? null : (
        <span className="text-[0.6875rem] leading-tight font-normal text-ink-muted">{note}</span>
      )}
    </span>
  )
}

function ScaleColumnHeader({ scale }: { scale: number }) {
  return (
    <th
      scope="col"
      className="border-b border-line-strong px-0.5 pb-1 text-center align-bottom text-[0.6875rem] leading-4 font-normal whitespace-nowrap sm:text-xs"
    >
      <span className="block text-ink-muted sm:inline">Scale </span>
      <span className="font-bold">{scale}</span>
      <span className="hidden text-[0.6875rem] text-ink-muted sm:block">
        {subscriptionsShortText(scale)}
      </span>
    </th>
  )
}

function GlanceHead({ scales }: { scales: readonly number[] }) {
  const scaleHeaders = scales.map((scale) => <ScaleColumnHeader key={scale} scale={scale} />)
  return (
    <thead>
      <tr>
        <th
          scope="col"
          className="w-[36%] border-b border-line-strong px-1 pb-1 text-left align-bottom text-xs leading-4 font-normal text-ink-muted sm:w-44"
        >
          Library<span className="sm:hidden"> · Score</span>
        </th>
        <th
          scope="col"
          className="hidden w-20 border-b border-line-strong px-1 pb-1 text-left align-bottom text-xs leading-4 font-normal text-ink-muted sm:table-cell"
        >
          Score
        </th>
        {scaleHeaders}
      </tr>
    </thead>
  )
}

const glance = resultsSections.glance

function cellDomId(idPrefix: string, { technology, scale }: CellAddress) {
  return `${idPrefix}-${technology}-${scale}`
}

export function AtAGlance({ data, visibleTechnologies, palette, cpu }: SectionProps) {
  const idPrefix = useId()
  const [focused, setFocused] = useState<CellAddress | null>(null)
  const [factors, factorSelection] = useScoreFactors()
  const board = scoreboardFor(data, factors)
  const rows = board.rows.filter((row) => visibleTechnologies.includes(row.technology))
  const lead = 'Tap a cell to see why.'

  if (rows.length === 0) {
    return (
      <ResultsSection id={glance.id} title={glance.title} lead={lead}>
        <EmptyState title="No Score for the libraries shown">
          None of the libraries shown has runs in this scenario.
        </EmptyState>
      </ResultsSection>
    )
  }

  const size = { rows: rows.length, columns: board.scales.length }
  const cellAt = ({ row, column }: GridPosition) => rows[row]?.cells[column] ?? null
  const isFocusable = (position: GridPosition) => cellAt(position) !== null
  const addressAt = ({ row, column }: GridPosition): CellAddress | null => {
    const technology = rows[row]?.technology
    const scale = board.scales[column]
    return technology === undefined || scale === undefined ? null : { technology, scale }
  }
  const focusedPosition =
    focused === null
      ? null
      : {
          row: rows.findIndex((row) => row.technology === focused.technology),
          column: board.scales.indexOf(focused.scale),
        }
  const tabStop =
    focusedPosition !== null && isFocusable(focusedPosition)
      ? focusedPosition
      : firstFocusable(size, isFocusable)
  const visibleCells = rows.flatMap((row) => row.cells)
  const showsLost = visibleCells.some((cell) => lostShareOf(cell) !== null)
  const showsTimedOut = visibleCells.some((cell) => cell?.state === 'timedOut')

  function stepFrom(event: KeyboardEvent<HTMLButtonElement>, from: GridPosition) {
    if (!isGridKey(event.key)) return
    event.preventDefault()
    const next = addressAt(stepInGrid(from, event.key, size, isFocusable))
    if (next !== null) document.getElementById(cellDomId(idPrefix, next))?.focus()
  }

  return (
    <ResultsSection id={glance.id} title={glance.title} lead={lead}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,44rem)_minmax(0,1fr)] lg:items-start lg:gap-8">
        <table className="-mx-1 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-1">
          <caption className="sr-only">
            Score by library and app scale, {countText(data.scenario.userCount)} users, CPU ×{cpu}.
            Use the arrow keys to move between cells.
          </caption>
          <GlanceHead scales={board.scales} />
          <tbody>
            {rows.map((row, rowIndex) => {
              const style = palette.of(row.technology)
              return (
                <tr key={row.technology} data-tech={row.technology}>
                  <th scope="row" className="px-1 pb-2 text-left font-normal sm:pb-0">
                    <span className="flex items-center gap-1.5 text-sm leading-tight">
                      <Marker slot={style} className="size-3 shrink-0" />
                      <span className="min-w-0 break-words">{style.label}</span>
                    </span>
                    <PhoneOverall row={row} />
                  </th>
                  <td className="hidden px-1 sm:table-cell">
                    <OverallCell row={row} />
                  </td>
                  {board.scales.map((scale, column) => {
                    const position = { row: rowIndex, column }
                    const address = { technology: row.technology, scale }
                    return (
                      <td key={scale} className="p-0 pb-2 sm:pb-0">
                        <ScoreCellButton
                          domId={cellDomId(idPrefix, address)}
                          style={style}
                          cell={row.cells[column] ?? null}
                          scale={scale}
                          isTabStop={tabStop?.row === rowIndex && tabStop.column === column}
                          onFocus={() => setFocused(address)}
                          onKeyDown={(event) => stepFrom(event, position)}
                        />
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
        <GlanceKey
          showsLost={showsLost}
          showsTimedOut={showsTimedOut}
          factors={factors}
          onRestore={factorSelection.restoreDefault}
        />
      </div>
    </ResultsSection>
  )
}
