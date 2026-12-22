import { useId, useState } from 'react'
import { defaultScenario, millisecondsPerSecond, scales } from '../../../core/scenario.ts'
import { linearAxisRange } from '../../charts/axisRange.ts'
import { FactorSymbol } from '../../sections/heatmap/FactorSymbol.tsx'
import { Readout } from '../../ui/Readout.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { filterText, secondsText, spanText } from '../facts/describe.ts'
import { countText } from '../../format/numberText.ts'
import { endLoadWindowSeconds, eventTimeWindowMs } from '../facts/harnessFacts.ts'
import type { EventGroup, SecondCounts } from '../facts/scheduleFacts.ts'
import { percentOf } from './cssShare.ts'
import { clampIndex } from '../../ui/clampIndex.ts'
import { useIndexScrub } from './indexScrub.ts'
import { blockRowsMask } from './diagramLooks.ts'
import {
  checkpointTimesMs,
  eventGroups,
  eventsPerSecondAt,
  filterAtMs,
  filterPhasesOf,
} from '../facts/scheduleFacts.ts'

const groupLooks: Readonly<
  Record<EventGroup, { label: string; shortLabel: string; swatch: string }>
> = {
  score: { label: 'Board: score', shortLabel: 'score', swatch: 'bg-accent' },
  board: { label: 'Board: other', shortLabel: 'other', swatch: 'bg-ink' },
  feature: { label: 'Feature', shortLabel: 'feature', swatch: 'bg-ink-muted' },
}

const stackOrder: readonly EventGroup[] = ['score', 'board', 'feature']

const phases = filterPhasesOf(defaultScenario)

const checkpoints = checkpointTimesMs(defaultScenario)

const closeCheckpointsMs = 2 * millisecondsPerSecond

function laneAfter(lanes: readonly number[], index: number) {
  const atMs = checkpoints[index] ?? 0
  const previousMs = checkpoints[index - 1]
  const isClose = previousMs !== undefined && atMs - previousMs < closeCheckpointsMs
  return isClose && lanes[index - 1] === 0 ? 1 : 0
}

const checkpointLanes = checkpoints.reduce<number[]>(
  (lanes, _, index) => [...lanes, laneAfter(lanes, index)],
  [],
)

const durationMs = defaultScenario.durationMs

const eventWindowShare = eventTimeWindowMs / durationMs

const loadWindowMs = endLoadWindowSeconds * millisecondsPerSecond

const loadWindowShare = loadWindowMs / durationMs

const eventWindowText = spanText(0, eventTimeWindowMs)

const loadWindowText = spanText(durationMs - loadWindowMs, durationMs)

let rampAxis: ReturnType<typeof linearAxisRange> | null = null

function rampAxisRange() {
  rampAxis ??= linearAxisRange(
    scales.flatMap((scale) => eventsPerSecondAt(scale).map((second) => second.total)),
    1,
  )
  return rampAxis
}

function secondSpan(second: SecondCounts) {
  const startMs = second.second * millisecondsPerSecond
  return { startMs, endMs: startMs + millisecondsPerSecond }
}

function windowsOf(second: SecondCounts) {
  const { startMs, endMs } = secondSpan(second)
  const names: string[] = []
  if (startMs < eventTimeWindowMs) names.push('Event-time window')
  if (endMs > durationMs - loadWindowMs) {
    names.push('End-load window')
  }
  return names
}

function checkpointsIn(second: SecondCounts) {
  const { startMs, endMs } = secondSpan(second)
  return checkpoints.filter((atMs) => atMs > startMs && atMs <= endMs)
}

function shortSummary(second: SecondCounts) {
  const { startMs, endMs } = secondSpan(second)
  return `${spanText(startMs, endMs)}, ${countText(second.total)} events`
}

function Swatch({ group }: { group: EventGroup }) {
  return <span aria-hidden="true" className={`inline-block size-2.5 ${groupLooks[group].swatch}`} />
}

function Legend() {
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-ink-muted"
    >
      {eventGroups.map((group) => (
        <li key={group} className="inline-flex items-center gap-1.5">
          <Swatch group={group} />
          {groupLooks[group].label}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="inline-block size-2 rotate-45 bg-ink" />
        Checkpoint
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="inline-grid h-4 place-items-center border border-line-strong px-1 text-[0.6875rem] leading-none"
        >
          1
        </span>
        Filter phase
      </li>
    </ul>
  )
}

function SecondReadout({ second }: { second: SecondCounts }) {
  const { startMs, endMs } = secondSpan(second)
  const filter = filterAtMs(phases, startMs)?.filter
  const windows = windowsOf(second)
  const landing = checkpointsIn(second)
  const marks = [...windows, ...landing.map((atMs) => `Checkpoint at ${secondsText(atMs)}`)]
  return (
    <>
      <p className="flex justify-between gap-3">
        <span className="truncate font-bold">{spanText(startMs, endMs)}</span>
        <span className="shrink-0">
          <span className="font-bold">{countText(second.total)}</span>
          <span className="text-ink-muted"> events</span>
        </span>
      </p>
      <p className="flex flex-wrap gap-x-3">
        {eventGroups.map((group) => (
          <span key={group} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Swatch group={group} />
            <span className="text-ink-muted">{groupLooks[group].shortLabel}</span>
            {countText(second[group])}
          </span>
        ))}
      </p>
      <p className="truncate">
        {filter === undefined ? null : (
          <>
            <span className="text-ink-muted">Filter </span>
            {filterText(filter)}
          </>
        )}
      </p>
      <p className="truncate text-ink-muted">{marks.length === 0 ? '–' : marks.join(' · ')}</p>
    </>
  )
}

function secondColumns(count: number) {
  return `repeat(${count}, minmax(0, 1fr))`
}

function Bars({ seconds, selected }: { seconds: readonly SecondCounts[]; selected: number }) {
  const axis = rampAxisRange()
  return (
    <div
      className="relative grid h-full items-end gap-px"
      style={{ gridTemplateColumns: secondColumns(seconds.length), maskImage: blockRowsMask }}
    >
      {seconds.map((second, index) => (
        <div
          key={second.second}
          className={`flex h-full flex-col justify-end ${index === selected ? 'bg-select' : ''}`}
        >
          {stackOrder.map((group) => (
            <span
              key={group}
              className={`block w-full ${groupLooks[group].swatch}`}
              style={{ height: percentOf(second[group] / axis.max) }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function SelectedSecondMark({ count, selected }: { count: number; selected: number }) {
  return (
    <div
      aria-hidden="true"
      className="mt-0.5 grid h-1 gap-px"
      style={{ gridTemplateColumns: secondColumns(count) }}
    >
      <span className="bg-ink" style={{ gridColumnStart: clampIndex(selected, count) + 1 }} />
    </div>
  )
}

function YAxis() {
  const axis = rampAxisRange()
  return (
    <>
      {axis.ticks.map((tick) => (
        <span
          key={tick}
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed border-line"
          style={{ bottom: percentOf(tick / axis.max) }}
        >
          <span className="absolute right-full mr-1.5 -translate-y-1/2 text-[0.6875rem] leading-none text-ink-muted">
            {countText(tick)}
          </span>
        </span>
      ))}
    </>
  )
}

function WindowBands() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-surface-raised"
        style={{ width: percentOf(eventWindowShare) }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 right-0 bg-surface-raised"
        style={{ width: percentOf(loadWindowShare) }}
      />
    </>
  )
}

function WindowLabels() {
  return (
    <div aria-hidden="true" className="relative mb-1 h-4 text-[0.6875rem] leading-4 text-ink-muted">
      <span className="absolute left-0 whitespace-nowrap">
        {eventWindowText} <FactorSymbol factor="eventTime" />
      </span>
      <span className="absolute right-0 whitespace-nowrap">{loadWindowText} end load</span>
    </div>
  )
}

const timeTicks = Array.from(
  { length: Math.floor(durationMs / eventTimeWindowMs) + 1 },
  (_, index) => index * eventTimeWindowMs,
)

function TimeAxis() {
  return (
    <div aria-hidden="true" className="relative h-4 text-[0.6875rem] leading-4 text-ink-muted">
      {timeTicks.map((atMs, index) => {
        const isFirst = index === 0
        const isLast = index === timeTicks.length - 1
        const shift = isFirst ? '' : isLast ? '-translate-x-full' : '-translate-x-1/2'
        return (
          <span
            key={atMs}
            className={`absolute whitespace-nowrap ${shift}`}
            style={{ left: percentOf(atMs / durationMs) }}
          >
            {isLast ? `${atMs / millisecondsPerSecond} s` : atMs / millisecondsPerSecond}
          </span>
        )
      })}
    </div>
  )
}

function PhaseStrip() {
  return (
    <div aria-hidden="true" className="relative">
      <div className="relative h-[1.125rem] sm:h-3">
        {checkpoints.map((atMs, index) => (
          <span
            key={atMs}
            className={`absolute size-2 -translate-x-1/2 rotate-45 bg-ink ${checkpointLanes[index] === 1 ? 'top-2.5 sm:top-0.5' : 'top-0.5'}`}
            style={{ left: percentOf(atMs / durationMs) }}
          />
        ))}
      </div>
      <div className="flex overflow-hidden border border-line-strong text-[0.6875rem] leading-5 text-ink-muted">
        {phases.map((phase, index) => (
          <span
            key={phase.startMs}
            className="border-l border-line-strong text-center first:border-l-0 even:bg-surface-raised"
            style={{ width: percentOf((phase.endMs - phase.startMs) / durationMs) }}
          >
            {index + 1}
          </span>
        ))}
      </div>
    </div>
  )
}

function PhaseList() {
  return (
    <ol className="grid gap-x-4 gap-y-0.5 text-xs leading-5 text-ink-muted sm:grid-cols-2 sm:text-[0.8125rem]">
      {phases.map((phase, index) => (
        <li key={phase.startMs} className="flex gap-2">
          <span className="w-3 shrink-0 text-right font-bold text-ink">{index + 1}</span>
          <span className="w-16 shrink-0">{spanText(phase.startMs, phase.endMs)}</span>
          <span className="min-w-0">{filterText(phase.filter)}</span>
        </li>
      ))}
    </ol>
  )
}

export function RampChart() {
  const [scale, setScale] = useState(1)
  const seconds = eventsPerSecondAt(scale)
  const [selected, setSelected] = useState(seconds.length - 1)
  const readoutId = useId()
  const current = seconds[clampIndex(selected, seconds.length)]

  const scrub = useIndexScrub(seconds.length, selected, setSelected)

  return (
    <figure className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Segmented
          label="App scale"
          prefix="Scale"
          options={scales.map((value) => ({ value, label: String(value) }))}
          value={scale}
          onChange={setScale}
        />
        <Legend />
      </div>
      <div className="pl-11">
        <WindowLabels />
        <div className="relative h-36 sm:h-44">
          <WindowBands />
          <YAxis />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Second of the run"
            aria-valuemin={1}
            aria-valuemax={seconds.length}
            aria-valuenow={selected + 1}
            aria-valuetext={current === undefined ? undefined : shortSummary(current)}
            aria-describedby={readoutId}
            className="relative h-full cursor-pointer touch-pan-y select-none"
            {...scrub}
          >
            <Bars seconds={seconds} selected={selected} />
          </div>
        </div>
        <SelectedSecondMark count={seconds.length} selected={selected} />
        <TimeAxis />
        <PhaseStrip />
      </div>
      <Readout id={readoutId} lines={4} label="Selected second">
        {current === undefined ? null : <SecondReadout second={current} />}
      </Readout>
      <figcaption className="max-w-[68ch] space-y-2 text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        <p>
          Events per second, straight from the schedule. Drag across the bars or use the arrow keys.
          <span className="sr-only">
            {' '}
            Shaded: {eventWindowText}, the event-time window, and {loadWindowText}, the end-load
            window. The filter phases:
          </span>
        </p>
        <PhaseList />
      </figcaption>
    </figure>
  )
}
