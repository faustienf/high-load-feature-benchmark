import type { CSSProperties } from 'react'
import { useState } from 'react'
import { formatValue } from '../../../analysis/formatValue.ts'
import type { Palette } from '../../palette/palette.ts'
import { technologyStyle } from '../../palette/palette.ts'
import { Marker } from '../../palette/Marker.tsx'
import { formatFixed } from '../../format/alignedFormat.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { fixedRatioText } from '../../format/numberText.ts'
import { Unbroken } from '../../sections/blocks/Unbroken.tsx'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { scenarioAtCpu } from '../data/passData.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { NoiseFacts, SpreadRow } from '../data/runSpread.ts'
import {
  noiseOf,
  ratioAxisOf,
  shareOnRatioAxis,
  spreadBarText,
  spreadFormatOf,
  spreadRowsAt,
  withLanes,
} from '../data/runSpread.ts'
import { Op } from '../prose.tsx'
import { percentOf } from './cssShare.ts'
import { runBoxColors } from './diagramLooks.ts'

const dotGapShare = 0.06

const laneStepRem = 1.125

const stripPaddingRem = 0.5

const dotRem = 1

const mostTickDigits = 2

function decimalsOf(value: number) {
  const fraction = value.toFixed(mostTickDigits).split('.')[1] ?? ''
  return fraction.replace(/0+$/, '').length
}

function tickFormat(ticks: readonly number[]) {
  const digits = Math.max(0, ...ticks.map(decimalsOf))
  return (tick: number) => formatFixed(tick, '×', digits)
}

function millisecondsText(value: number) {
  return formatValue(value, 'ms')
}

function rowSentence(row: SpreadRow, spreadText: RatioFormat) {
  const runs = row.runs
    .map((run) => `run ${run.order} ${millisecondsText(run.eventTimeMs)}`)
    .join(', ')
  return `${technologyStyle(row.technology).label}: ${runs}; median ${millisecondsText(row.medianMs)}; slowest ${spreadText(row.spread)} the fastest`
}

function stripHeight(laneCount: number) {
  return `${dotRem + (laneCount - 1) * laneStepRem + stripPaddingRem}rem`
}

function Strip({ row, toShare }: { row: SpreadRow; toShare: (ratio: number) => number }) {
  const highest = Math.max(...row.runs.map((run) => run.ratio))
  return (
    <div
      aria-hidden="true"
      className="relative [--line-top:calc(var(--strip-padding)/2+var(--dot)/2)]"
      style={
        {
          height: stripHeight(row.laneCount),
          '--strip-padding': `${stripPaddingRem}rem`,
          '--dot': `${dotRem}rem`,
        } as CSSProperties
      }
    >
      <span className="absolute inset-x-0 [top:var(--line-top)] border-t border-dashed border-line" />
      <span
        className="absolute [top:var(--line-top)] left-0 h-0.5 -translate-y-1/2 bg-ink-muted"
        style={{ width: percentOf(toShare(highest)) }}
      />
      {row.runs.map((run) => (
        <span
          key={run.order}
          className={`absolute [top:var(--lane-top)] grid size-4 -translate-x-1/2 place-items-center border text-[0.625rem] leading-none font-bold ${run.isDetails ? 'z-10' : ''} ${runBoxColors(run.isDetails)}`}
          style={
            {
              left: percentOf(toShare(run.ratio)),
              '--lane-top': `${stripPaddingRem / 2 + run.lane * laneStepRem}rem`,
            } as CSSProperties
          }
        >
          {run.order}
        </span>
      ))}
    </div>
  )
}

function NoiseLine({ noise, cpu }: { noise: NoiseFacts; cpu: number }) {
  const cellsText =
    noise.cells === noise.allCells
      ? `all ${noise.cells} cells`
      : `the ${noise.cells} cells where every run has an event time`
  const lowest = fixedRatioText(noise.lowestRatio)
  const worst = fixedRatioText(noise.worstRatio)
  return (
    <p className="max-w-[68ch] text-sm leading-6">
      Slowest run <Op>÷</Op> fastest at CPU ×{cpu}:{' '}
      <strong>{fixedRatioText(noise.medianRatio)}</strong> in the median cell,{' '}
      <ReadAs text={`from ${lowest} to ${worst}`}>
        <Unbroken>
          {lowest} <strong>{spreadBarText(noise)}</strong> {worst}
        </Unbroken>
      </ReadAs>{' '}
      across {cellsText}. The first run was the fastest in {noise.firstFastest} of {noise.cells}.
    </p>
  )
}

type RunSpreadProps = {
  scenarios: readonly ScenarioData[]
  palette: Palette
  technologies: readonly string[]
  cpuOptions: readonly number[]
}

export function RunSpread({ scenarios, palette, technologies, cpuOptions }: RunSpreadProps) {
  const [cpu, setCpu] = useState(cpuOptions[0] ?? 1)
  const data = scenarioAtCpu(scenarios, cpu)
  if (data === null) return null
  const scale = data.scales[0] ?? 1
  const plainRows = spreadRowsAt(data, technologies, scale)
  const axis = ratioAxisOf(Math.max(...plainRows.map((row) => row.spread), 1))
  const rows = withLanes(plainRows, axis, dotGapShare)
  const toShare = (ratio: number) => shareOnRatioAxis(axis, ratio)
  const formatTick = tickFormat(axis.ticks)
  const spreadText = spreadFormatOf(data, scale)
  const noise = noiseOf(data, technologies)
  return (
    <figure className="space-y-3">
      {cpuOptions.length > 1 ? (
        <Segmented
          label="CPU slowdown"
          prefix="CPU"
          options={cpuOptions.map((value) => ({ value, label: `×${value}` }))}
          value={cpu}
          onChange={setCpu}
        />
      ) : null}
      <ul
        aria-label={`Event time of each run at scale ${scale}, as a multiple of the library’s fastest run`}
        className="max-w-2xl space-y-1.5"
      >
        {rows.map((row) => (
          <li
            key={row.technology}
            data-tech={row.technology}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_4rem]"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 text-sm">
              <Marker slot={palette.of(row.technology)} className="size-3 shrink-0" />
              <span className="truncate">{palette.of(row.technology).label}</span>
              <span className="sr-only">. {rowSentence(row, spreadText)}</span>
            </span>
            <span aria-hidden="true" className="text-right text-sm font-bold sm:order-3">
              {spreadText(row.spread)}
            </span>
            <span className="col-span-2 px-3.5 sm:order-2 sm:col-span-1">
              <Strip row={row} toShare={toShare} />
            </span>
          </li>
        ))}
      </ul>
      <div
        aria-hidden="true"
        className="grid max-w-2xl gap-x-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_4rem]"
      >
        <div className="relative mx-3.5 h-4 text-[0.6875rem] leading-4 text-ink-muted sm:col-start-2">
          {axis.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: percentOf(toShare(tick)) }}
            >
              {formatTick(tick)}
            </span>
          ))}
        </div>
      </div>
      {noise === null ? null : <NoiseLine noise={noise} cpu={cpu} />}
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Event time of each counted run at scale {scale} as a multiple of the library’s fastest run,
        numbered in the order they ran; right: slowest ÷ fastest. Filled: the details run.
      </figcaption>
    </figure>
  )
}
