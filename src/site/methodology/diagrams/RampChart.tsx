import { useId, useState } from 'react'
import { defaultScenario, millisecondsPerSecond, scales } from '../../../core/scenario.ts'
import { linearAxisRange } from '../../charts/axisRange.ts'
import { Readout } from '../../ui/Readout.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { filterText, secondsText, spanText } from '../facts/describe.ts'
import { countText } from '../../format/numberText.ts'
import { endLoadWindowSeconds, eventTimeWindowMs } from '../facts/harnessFacts.ts'
import type { EventGroup, SecondCounts } from '../facts/scheduleFacts.ts'
import { percentOf } from './cssShare.ts'
import { clampIndex } from '../../ui/clampIndex.ts'
import { useIndexScrub } from './indexScrub.ts'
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
  score: { label: 'Score', shortLabel: 'score', swatch: 'bg-accent' },
  board: { label: 'Other board', shortLabel: 'board', swatch: 'bg-ink' },
  app: { label: 'App', shortLabel: 'app', swatch: 'bg-ink-muted' },
}

const stackOrder: readonly EventGroup[] = ['score', 'board', 'app']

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

const loadWindowShare = (endLoadWindowSeconds * millisecondsPerSecond) / durationMs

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
  if (endMs > durationMs - endLoadWindowSeconds * millisecondsPerSecond) names.push('Load window')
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
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2.5 rounded-sm ${groupLooks[group].swatch}`}
    />
  )
}

function Legend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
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
      <p className="truncate">
        <span className="font-semibold">{spanText(startMs, endMs)}</span>
        <span className="text-ink-muted"> · </span>
        {countText(second.total)} events
      </p>
      <p className="flex flex-wrap gap-x-2">
        {eventGroups.map((group) => (
          <span key={group} className="inline-flex items-center gap-1 whitespace-nowrap">
            <Swatch group={group} />
            {countText(second[group])}
            <span className="text-ink-muted">{groupLooks[group].shortLabel}</span>
          </span>
        ))}
      </p>
      <p className="truncate text-ink-muted">
        {filter === undefined ? null : `Filter: ${filterText(filter)}`}
      </p>
      <p className="truncate text-ink-muted">{marks.length === 0 ? '–' : marks.join(' · ')}</p>
    </>
  )
}

function Bars({ seconds, selected }: { seconds: readonly SecondCounts[]; selected: number }) {
  const axis = rampAxisRange()
  return (
    <div
      className="relative grid h-full items-end gap-px"
      style={{ gridTemplateColumns: `repeat(${seconds.length}, minmax(0, 1fr))` }}
    >
      {seconds.map((second, index) => (
        <div
          key={second.second}
          className={`flex h-full flex-col justify-end gap-px rounded-t-[2px] ${index === selected ? 'bg-ink/10' : ''}`}
        >
          {stackOrder.map((group) => (
            <span
              key={group}
              className={`block w-full first:rounded-t-[2px] ${groupLooks[group].swatch}`}
              style={{ height: percentOf(second[group] / axis.max) }}
            />
          ))}
        </div>
      ))}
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
          className="absolute inset-x-0 border-t border-line"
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
        className="absolute inset-y-0 left-0 rounded-sm bg-surface-raised"
        style={{ width: percentOf(eventWindowShare) }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 right-0 rounded-sm bg-surface-raised"
        style={{ width: percentOf(loadWindowShare) }}
      />
    </>
  )
}

function WindowLabels() {
  return (
    <div aria-hidden="true" className="relative mb-1 h-4 text-[0.6875rem] leading-4 text-ink-muted">
      <span className="absolute left-0">Event time</span>
      <span className="absolute right-0">Load</span>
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
      <div className="flex overflow-hidden rounded-md border border-line text-[0.6875rem] leading-5 text-ink-muted">
        {phases.map((phase, index) => (
          <span
            key={phase.startMs}
            className="border-l border-line text-center first:border-l-0 even:bg-surface-raised"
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
          <span className="w-3 shrink-0 text-right font-medium text-ink">{index + 1}</span>
          <span className="w-14 shrink-0">{spanText(phase.startMs, phase.endMs)}</span>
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
      <div className="pl-9">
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
            className="relative h-full cursor-pointer touch-pan-y rounded-sm select-none"
            {...scrub}
          >
            <Bars seconds={seconds} selected={selected} />
          </div>
        </div>
        <TimeAxis />
        <PhaseStrip />
      </div>
      <Readout id={readoutId} lines={4} label="Selected second">
        {current === undefined ? null : <SecondReadout second={current} />}
      </Readout>
      <figcaption className="max-w-[68ch] space-y-2 text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        <p>
          Events per second, straight from the schedule. Drag across the bars or use the arrow keys.
          Shaded: the first {eventTimeWindowMs / millisecondsPerSecond} s (event time) and the last{' '}
          {endLoadWindowSeconds} s (main-thread load). Numbered strip: the filter phases.
        </p>
        <PhaseList />
      </figcaption>
    </figure>
  )
}
