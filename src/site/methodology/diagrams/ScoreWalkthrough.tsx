import { useState } from 'react'
import type { ReactNode } from 'react'
import { scaleScoreOf } from '../../../analysis/scaleScore.ts'
import type { ScoreBlock, ScoreCell, ScoreRow } from '../../../analysis/scoreboard.ts'
import { formatScore } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { passNameOf } from '../../data/legacyPass.ts'
import { severityText } from '../../format/severityText.ts'
import { heatChipFor } from '../../palette/heat.ts'
import { ScoreChip } from '../../palette/ScoreChip.tsx'
import { factorChipLabels } from '../../sections/heatmap/factorDetails.ts'
import { factorLabels } from '../../sections/heatmap/factorText.ts'
import { Segmented } from '../../ui/Segmented.tsx'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { LibraryPicker } from '../data/LibraryPicker.tsx'
import type { ShownScenarios } from '../data/passData.ts'
import { scenarioAtCpu } from '../data/passData.ts'
import { blockLength, tellingCellOf } from '../data/walkthrough.ts'
import { Op, Var } from '../prose.tsx'

const shownFactors = scoringRules.factors.filter((factor) =>
  scoringRules.defaultFactors.includes(factor),
)

function HeatValue({ severity, isStrong }: { severity: number | null; isStrong: boolean }) {
  if (severity === null) {
    return <span className="grid h-full place-items-center rounded-[3px] hatched">–</span>
  }
  const printed = severityText(severity)
  return (
    <span
      className={`grid h-full place-items-center rounded-[3px] ${isStrong ? 'relative z-1 font-semibold ring-2 inset-ring-2 ring-ink inset-ring-surface' : ''}`}
      style={heatChipFor(printed)}
    >
      {printed}
    </span>
  )
}

function BlockGrid({ cell }: { cell: ScoreCell }) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-[0.6875rem] tracking-tight sm:text-xs sm:tracking-normal">
      <caption className="sr-only">
        Severity of each factor in every block, the deciding factor outlined, and the block’s
        severity
      </caption>
      <colgroup>
        <col className="w-14 sm:w-32" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="text-left font-medium text-ink-muted">
            Seconds
          </th>
          {cell.blocks.map((block) => (
            <th key={block.startSecond} scope="col" className="font-medium text-ink-muted">
              <span className="sr-only">From {block.startSecond} to </span>
              {block.endSecond}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {shownFactors.map((factor) => (
          <FactorRow key={factor} factor={factor} blocks={cell.blocks} />
        ))}
        <tr>
          <th scope="row" className="pt-1 pr-1 text-left text-xs font-semibold">
            Block
          </th>
          {cell.blocks.map((block) => (
            <td key={block.startSecond} className="h-8 p-0 pt-1 sm:h-9">
              <HeatValue severity={block.severity} isStrong={false} />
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
      <th scope="row" className="pr-1 text-left text-xs leading-tight font-medium">
        <span className="sm:hidden">{factorChipLabels[factor]}</span>
        <span className="hidden sm:inline">{factorLabels[factor]}</span>
      </th>
      {blocks.map((block) => (
        <td key={block.startSecond} className="h-7 p-0 sm:h-8">
          <HeatValue
            severity={block.readings[factor]?.severity ?? null}
            isStrong={block.decidingFactor === factor}
          />
          {block.decidingFactor === factor ? <span className="sr-only">, decides</span> : null}
        </td>
      ))}
    </tr>
  )
}

function ScaleScoreLine({ cell, scale }: { cell: ScoreCell; scale: number }) {
  const score = scaleScoreOf(cell)
  if (score === null) return null
  const blocks = cell.blocks.filter((block) => block.severity !== null)
  const lengths = new Set(blocks.map(blockLength))
  const [onlyLength] = lengths
  const terms = blocks.map((block) => severityText(block.severity ?? 0)).join(' + ')
  return (
    <p className="font-mono text-[0.8125rem] leading-6 break-words sm:text-sm">
      <Var>scale {scale}</Var> <Op>=</Op> ({terms})
      {lengths.size === 1 && onlyLength !== undefined ? (
        <>
          {' '}
          <Op>×</Op> {onlyLength} s <Op>÷</Op> {score.scoredSeconds} s
        </>
      ) : (
        <Op> weighted by seconds</Op>
      )}{' '}
      <Op>=</Op> <span className="font-semibold">{formatScore(score)}</span>
    </p>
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
      className={`flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-xs ${isPicked ? 'ring-2 ring-ink' : 'ring-1 ring-line'}`}
    >
      <span className="text-ink-muted">{label}</span>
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
    <div className="flex flex-wrap items-center gap-2">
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
      <span aria-hidden="true" className="text-ink-muted">
        →
      </span>
      <p className="flex items-center gap-1.5 text-sm">
        <span aria-hidden="true" className="font-semibold">
          Score
        </span>
        <ScoreChip size="large" score={row.score} />
      </p>
    </div>
  )
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 gap-y-2">
      <span
        aria-hidden="true"
        className="grid size-6 place-items-center rounded-full bg-ink text-xs font-semibold text-surface"
      >
        {number}
      </span>
      <p className="self-center text-sm font-semibold">{title}</p>
      <div className="col-span-2 min-w-0 space-y-2 sm:col-span-1 sm:col-start-2">{children}</div>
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
          <Step
            number={1}
            title="Every factor is judged per block; the worst one (outlined) colors it"
          >
            <BlockGrid cell={cell} />
            {cell.state === 'timedOut' ? (
              <p className="text-sm">Every run timed out, so each block counts as the worst.</p>
            ) : null}
          </Step>
          <Step number={2} title="Blocks average into the scale, weighted by seconds">
            <ScaleScoreLine cell={cell} scale={scale} />
          </Step>
          <Step number={3} title="All blocks of every scale give the Score">
            <OverallLine row={row} scales={scales} scale={scale} />
          </Step>
        </ol>
      )}
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        {row === null ? null : (
          <>
            <LibraryName technology={technology} /> in {passNameOf(shown.pass.header)} at CPU ×{cpu}
            , with the default factors. The same numbers as At a glance on the results page.
          </>
        )}
      </figcaption>
    </figure>
  )
}
