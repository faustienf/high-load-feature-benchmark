import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import { scaleScoreOf } from '../../../analysis/scaleScore.ts'
import type { ScaleScore } from '../../../analysis/scaleScore.ts'
import type { ScoreBlock, ScoreCell, ScoreRow } from '../../../analysis/scoreboard.ts'
import { formatScore } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { passNameOf } from '../../data/legacyPass.ts'
import { severityText } from '../../format/severityText.ts'
import { heatBarStyle, heatChipAt, heatChipFor, heatFieldStyle } from '../../palette/heat.ts'
import { ScoreChip } from '../../palette/ScoreChip.tsx'
import { Legend, LegendItem } from '../../sections/blocks/Legend.tsx'
import { Unbroken } from '../../sections/blocks/Unbroken.tsx'
import { decidesBlock } from '../../sections/heatmap/blockReadout.ts'
import { FactorSymbol, FactorTerm } from '../../sections/heatmap/FactorSymbol.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { TitleRule } from '../../ui/TitleRule.tsx'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { LibraryPicker } from '../../ui/LibraryPicker.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import type { ShownScenarios } from '../data/passData.ts'
import { scenarioAtCpu } from '../data/passData.ts'
import { blockLength, tellingCellOf } from '../data/walkthrough.ts'
import { secondsText } from '../facts/describe.ts'
import { Op, Var } from '../prose.tsx'

const walkedFactors = shownFactors.filter((factor) => scoringRules.defaultFactors.includes(factor))

const sampleDecidingStop = 2

function BlockFormula() {
  const [onlyFactor] = walkedFactors
  const symbols =
    walkedFactors.length === 1 && onlyFactor !== undefined ? (
      <FactorSymbol factor={onlyFactor} />
    ) : (
      <>
        max(
        {walkedFactors.map((factor, index) => (
          <Fragment key={factor}>
            {index === 0 ? null : ', '}
            <FactorSymbol factor={factor} />
          </Fragment>
        ))}
        )
      </>
    )
  return (
    <>
      <span aria-hidden="true">
        <Var>block</Var> <Op>=</Op> {symbols}
      </span>
      <span className="sr-only">
        Every factor is judged per block; the worst one sets the block
      </span>
    </>
  )
}

function ScoreFormula() {
  return (
    <>
      <span aria-hidden="true">
        <Var>Score</Var> <Op>=</Op> Σ(block <Op>×</Op> seconds) <Op>÷</Op>&nbsp;Σ&nbsp;seconds
      </span>
      <span className="sr-only">All blocks of every scale give the Score, weighted by seconds</span>
    </>
  )
}

function DecidingKey() {
  return (
    <Legend>
      <LegendItem
        mark={
          <span
            className="block h-4 w-5 ring-2 inset-ring-1 ring-ink inset-ring-canvas forced-color-adjust-none"
            style={heatChipAt(sampleDecidingStop)}
          />
        }
      >
        <span aria-hidden="true">sets the block</span>
        <span className="sr-only">Outlined: a factor that sets the block</span>
      </LegendItem>
    </Legend>
  )
}

function hasDecidingFactor(cell: ScoreCell) {
  return cell.blocks.some((block) =>
    walkedFactors.some((factor) => decidesBlock(block.readings[factor]?.severity ?? null, block)),
  )
}

type WeightedTerm = { printed: string; seconds: number }

function secondsCountText(seconds: number) {
  return secondsText(seconds * millisecondsPerSecond)
}

type WeightedMeanLineProps = { name: string; terms: readonly WeightedTerm[]; result: ReactNode }

function WeightedMeanLine({ name, terms, result }: WeightedMeanLineProps) {
  const lengths = new Set(terms.map((term) => term.seconds))
  const [onlyLength] = lengths
  const totalSeconds = terms.reduce((sum, term) => sum + term.seconds, 0)
  return (
    <p className="text-[0.8125rem] leading-6 break-words sm:text-sm">
      <Var>{name}</Var> <Op>=</Op> ({terms.map((term) => term.printed).join(' + ')})
      {lengths.size === 1 && onlyLength !== undefined ? (
        <>
          {' '}
          <Op>×</Op> {secondsCountText(onlyLength)}{' '}
          <Unbroken>
            <Op>÷</Op> {secondsCountText(totalSeconds)}
          </Unbroken>
        </>
      ) : (
        <Op> weighted by seconds</Op>
      )}{' '}
      <Unbroken>
        <Op>=</Op> {result}
      </Unbroken>
    </p>
  )
}

function HeatValue({ severity, isStrong }: { severity: number | null; isStrong: boolean }) {
  if (severity === null) {
    return (
      <span className="grid h-full place-items-center hatched text-ink-muted ring-1 ring-line-strong ring-inset">
        –
      </span>
    )
  }
  const printed = severityText(severity)
  return (
    <span
      className={`grid h-full place-items-center ${isStrong ? 'relative z-1 font-bold ring-2 inset-ring-1 ring-ink inset-ring-canvas min-[25rem]:inset-ring-2' : ''}`}
      style={heatChipFor(printed)}
    >
      {printed}
    </span>
  )
}

const blockBarRowCount = 6

function BlockBar({ severity }: { severity: number | null }) {
  return (
    <span
      aria-hidden="true"
      className="mx-auto mb-0.5 block dot-width bg-canvas forced-color-adjust-none"
    >
      <span className="relative block h-6 dot-grid" style={heatFieldStyle}>
        {severity === null ? null : (
          <span
            className="absolute inset-x-0 bottom-0"
            style={heatBarStyle(severity, blockBarRowCount)}
          />
        )}
      </span>
    </span>
  )
}

function BlockGrid({ cell }: { cell: ScoreCell }) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-[0.625rem] min-[25rem]:text-[0.6875rem] sm:text-xs">
      <caption className="sr-only">
        Severity of each factor in every block, the factor that sets the block outlined, and the
        block’s severity
      </caption>
      <colgroup>
        <col className="w-12 min-[25rem]:w-14 sm:w-32" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="text-left font-normal text-ink-muted">
            Seconds
          </th>
          {cell.blocks.map((block) => (
            <th key={block.startSecond} scope="col" className="font-normal text-ink-muted">
              <span className="sr-only">From {block.startSecond} to </span>
              {block.endSecond}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {walkedFactors.map((factor) => (
          <FactorRow key={factor} factor={factor} blocks={cell.blocks} />
        ))}
        <tr>
          <th
            scope="row"
            className="pt-1 pr-1 text-left align-bottom text-[0.6875rem] font-bold sm:text-xs"
          >
            <span className="flex h-8 items-center sm:h-9">Block</span>
          </th>
          {cell.blocks.map((block) => (
            <td key={block.startSecond} className="p-0 pt-1">
              <BlockBar severity={block.severity} />
              <span className="block h-8 sm:h-9">
                <HeatValue severity={block.severity} isStrong={false} />
              </span>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  )
}

function FactorRow({ factor, blocks }: { factor: CurrentFactor; blocks: readonly ScoreBlock[] }) {
  return (
    <tr>
      <th
        scope="row"
        className="pr-1 text-left text-[0.6875rem] leading-tight font-normal sm:text-xs"
      >
        <FactorTerm factor={factor} nameClassName="max-sm:sr-only" />
      </th>
      {blocks.map((block) => {
        const severity = block.readings[factor]?.severity ?? null
        const isDeciding = decidesBlock(severity, block)
        return (
          <td key={block.startSecond} className="h-7 p-0 sm:h-8">
            <HeatValue severity={severity} isStrong={isDeciding} />
            {isDeciding ? <span className="sr-only">, sets the block</span> : null}
          </td>
        )
      })}
    </tr>
  )
}

function blockTermsOf(cell: ScoreCell): WeightedTerm[] {
  return cell.blocks.flatMap((block) =>
    block.severity === null
      ? []
      : [{ printed: severityText(block.severity), seconds: blockLength(block) }],
  )
}

function ScaleScoreLine({ cell, scale }: { cell: ScoreCell; scale: number }) {
  const score = scaleScoreOf(cell)
  if (score === null) return null
  return (
    <WeightedMeanLine
      name={`scale ${scale}`}
      terms={blockTermsOf(cell)}
      result={<span className="font-bold">{formatScore(score)}</span>}
    />
  )
}

function scaleTermsOf(row: ScoreRow): WeightedTerm[] {
  return row.cells
    .map((cell) => (cell === null ? null : scaleScoreOf(cell)))
    .filter((score): score is ScaleScore => score !== null)
    .map((score) => ({ printed: formatScore(score), seconds: score.scoredSeconds }))
}

function OverallScoreLine({ row }: { row: ScoreRow }) {
  if (row.score === null) return null
  return (
    <WeightedMeanLine
      name="Score"
      terms={scaleTermsOf(row)}
      result={<ScoreChip size="item" score={row.score} />}
    />
  )
}

function ScaleScoreItem({
  cell,
  label,
  isPicked,
}: {
  cell: ScoreCell | null
  label: string
  isPicked: boolean
}) {
  return (
    <li
      className={`flex min-w-0 flex-col items-center gap-0.5 px-2 py-1 text-xs ${isPicked ? 'ring-2 ring-ink' : 'ring-1 ring-line-strong'}`}
    >
      <span className={isPicked ? 'font-bold' : 'text-ink-muted'}>{label}</span>
      <ScoreChip size="item" score={cell === null ? null : scaleScoreOf(cell)} />
    </li>
  )
}

function OverallLine({
  row,
  scales,
  scale,
}: {
  row: ScoreRow
  scales: readonly number[]
  scale: number
}) {
  return (
    <ol aria-label="Score of each scale" className="flex flex-wrap gap-1.5">
      {scales.map((value, index) => (
        <ScaleScoreItem
          key={value}
          label={`Scale ${value}`}
          cell={row.cells[index] ?? null}
          isPicked={value === scale}
        />
      ))}
    </ol>
  )
}

function Step({
  number,
  title,
  children,
}: {
  number: number
  title: ReactNode
  children: ReactNode
}) {
  return (
    <li className="space-y-2">
      <div className="flex items-start gap-2 text-sm leading-6">
        <span aria-hidden="true" className={`shrink-0 font-bold text-ink-muted`}>
          {number}
        </span>
        <p className="min-w-0 font-bold">{title}</p>
        <TitleRule className="hidden sm:block" />
      </div>
      <div className="min-w-0 space-y-2">{children}</div>
    </li>
  )
}

export function ScoreWalkthrough({ shown }: { shown: ShownScenarios }) {
  const { technologies, cpuOptions } = shown
  const [start] = useState(() => tellingCellOf(shown.scenarios, technologies))
  const [picked, setTechnology] = useState(start?.technology ?? technologies[0] ?? '')
  const technology = technologies.includes(picked) ? picked : (technologies[0] ?? '')
  const [cpu, setCpu] = useState(start?.cpu ?? cpuOptions[0] ?? 1)
  const [pickedScale, setScale] = useState(start?.scale ?? 1)
  const data = scenarioAtCpu(shown.scenarios, cpu)
  if (data === null) return null
  const { scales, rows } = data.scoreboard
  const scale = scales.includes(pickedScale) ? pickedScale : (scales[0] ?? 1)
  const row = rows.find((candidate) => candidate.technology === technology) ?? null
  const cell = row?.cells[scales.indexOf(scale)] ?? null
  return (
    <figure className="space-y-4">
      <div className="space-y-2">
        <LibraryPicker
          label="Library"
          technologies={technologies}
          value={technology}
          onChange={setTechnology}
        />
        <div className="flex flex-wrap gap-2">
          <Segmented
            label="App scale"
            prefix="Scale"
            options={scales.map((value) => ({ value, label: String(value) }))}
            value={scale}
            onChange={setScale}
          />
          {cpuOptions.length > 1 ? (
            <Segmented
              label="CPU slowdown"
              prefix="CPU"
              options={cpuOptions.map((value) => ({ value, label: `×${value}` }))}
              value={cpu}
              onChange={setCpu}
            />
          ) : null}
        </div>
      </div>
      {row === null || cell === null ? (
        <p className="text-sm text-ink-muted">No cell for this library and scale.</p>
      ) : (
        <ol className="space-y-5">
          <Step number={1} title={<BlockFormula />}>
            <BlockGrid cell={cell} />
            {hasDecidingFactor(cell) ? <DecidingKey /> : null}
            {cell.state === 'timedOut' ? (
              <p className="text-sm">Every run timed out, so each block counts as the worst.</p>
            ) : null}
          </Step>
          <Step number={2} title="Blocks average into the scale, weighted by seconds">
            <ScaleScoreLine cell={cell} scale={scale} />
          </Step>
          <Step number={3} title={<ScoreFormula />}>
            <OverallLine row={row} scales={scales} scale={scale} />
            <OverallScoreLine row={row} />
          </Step>
        </ol>
      )}
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        {row === null ? null : (
          <>
            <LibraryName technology={technology} /> in {passNameOf(shown.pass.header)} at CPU ×{cpu}
            , with the default factors. The same numbers as {resultsSections.glance.title} on the
            results page.
          </>
        )}
      </figcaption>
    </figure>
  )
}
