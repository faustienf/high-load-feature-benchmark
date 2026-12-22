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
import { dotColumnOf, dotRows } from './rampDots.ts'
import { RampDots } from './RampDots.tsx'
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
  score: { label: 'Board: score', shortLabel: 'score', swatch: 'size-2 border-4 border-ink' },
  board: { label: 'Board: other', shortLabel: 'other', swatch: 'size-2 border-2 border-ink-muted' },
  feature: { label: 'Feature', shortLabel: 'feature', swatch: 'size-1 border-2 border-ink-muted' },
}

const phases = filterPhasesOf(defaultScenario)

const checkpoints = checkpointTimesMs(defaultScenario)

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
  return (
    <span aria-hidden="true" className={`inline-block rounded-full ${groupLooks[group].swatch}`} />
  )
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
        <span
          aria-hidden="true"
          className="inline-flex h-4 flex-col items-center before:w-px before:grow before:border-l before:border-dotted before:border-ink-muted after:size-1.5 after:rounded-full after:border-3 after:border-ink"
        />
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

const dotVariants = [
  { dotsPerSecond: 2, className: 'block @min-[26rem]:hidden' },
  { dotsPerSecond: 3, className: 'hidden @min-[26rem]:block @min-[44rem]:hidden' },
  { dotsPerSecond: 4, className: 'hidden @min-[44rem]:block' },
] as const

const checkpointShares = checkpoints.map((atMs) => atMs / durationMs)

function Dots({ seconds, selected }: { seconds: readonly SecondCounts[]; selected: number }) {
  const eventsPerDot = rampAxisRange().max / dotRows
  const columns = seconds.map((second) => dotColumnOf(second, eventsPerDot))
  return dotVariants.map(({ dotsPerSecond, className }) => (
    <RampDots
      key={dotsPerSecond}
      columns={columns}
      selected={clampIndex(selected, seconds.length)}
      checkpointShares={checkpointShares}
      dotsPerSecond={dotsPerSecond}
      className={className}
    />
  ))
}

function YAxis() {
  const axis = rampAxisRange()
  return (
    <>
      {axis.ticks
        .filter((tick) => tick > 0)
        .map((tick) => (
          <span
            key={tick}
            aria-hidden="true"
            className="absolute inset-x-0 translate-y-1/2 border-t border-dashed border-line-strong"
            style={{ bottom: percentOf(tick / axis.max) }}
          >
            <span className="absolute left-full ml-2 -translate-y-1/2 text-xs leading-none text-ink-muted forced-color-adjust-auto">
              {countText(tick)}
            </span>
          </span>
        ))}
    </>
  )
}

const windowFrameLook = 'absolute -top-[0.5px] bottom-0 border-t border-ink-muted'

function windowFrameWidth(share: number) {
  return `calc(${percentOf(share)} + 0.5px)`
}

function WindowFrames() {
  return (
    <>
      <span
        aria-hidden="true"
        className={`${windowFrameLook} left-0 border-r`}
        style={{ width: windowFrameWidth(eventWindowShare) }}
      />
      <span
        aria-hidden="true"
        className={`${windowFrameLook} right-0 border-l`}
        style={{ width: windowFrameWidth(loadWindowShare) }}
      />
    </>
  )
}

function WindowLabels() {
  return (
    <div
      aria-hidden="true"
      className="mb-1 flex justify-between text-xs leading-4 whitespace-nowrap text-ink"
    >
      <p>
        <FactorSymbol factor="eventTime" />
        <br />
        {eventWindowText}
      </p>
      <p className="text-right">
        <span className="uppercase">End load</span>
        <br />
        {loadWindowText}
      </p>
    </div>
  )
}

const timeTicks = Array.from(
  { length: Math.floor(durationMs / eventTimeWindowMs) + 1 },
  (_, index) => index * eventTimeWindowMs,
)

function edgeShift(share: number) {
  if (share <= 0) return ''
  return share >= 1 ? '-translate-x-full' : '-translate-x-1/2'
}

function TimeLine() {
  return (
    <div aria-hidden="true" className="relative mt-1 h-1.5 border-t border-line-strong">
      {timeTicks.map((atMs) => (
        <span
          key={atMs}
          className={`absolute top-0 h-1.5 w-px bg-line-strong ${edgeShift(atMs / durationMs)}`}
          style={{ left: percentOf(atMs / durationMs) }}
        />
      ))}
    </div>
  )
}

function Markers({ count, selected }: { count: number; selected: number }) {
  return (
    <div aria-hidden="true" className="relative h-4">
      {checkpoints.map((atMs) => (
        <span
          key={atMs}
          className="absolute top-1/2 size-1.5 -translate-1/2 rounded-full border-3 border-ink sm:size-2 sm:border-4"
          style={{ left: percentOf(atMs / durationMs) }}
        />
      ))}
      <span
        className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-7 border-accent"
        style={{ left: percentOf((selected + 0.5) / count) }}
      />
    </div>
  )
}

function SelectedTime({ count, selected }: { count: number; selected: number }) {
  const text = spanText(selected * millisecondsPerSecond, (selected + 1) * millisecondsPerSecond)
  const leftmost = `${text.length / 2}ch - 0.5rem`
  return (
    <div aria-hidden="true" className="relative mt-1 h-4 text-xs leading-4 text-accent">
      <span
        className="absolute -translate-x-1/2 whitespace-nowrap"
        style={{ left: `max(${leftmost}, ${percentOf((selected + 0.5) / count)})` }}
      >
        {text}
      </span>
    </div>
  )
}

function TimeLabels() {
  return (
    <div aria-hidden="true" className="relative h-4 text-xs leading-4 text-ink-muted">
      {timeTicks.map((atMs, index) => (
        <span
          key={atMs}
          className={`absolute whitespace-nowrap ${edgeShift(atMs / durationMs)}`}
          style={{ left: percentOf(atMs / durationMs) }}
        >
          {atMs / millisecondsPerSecond}
          {index === timeTicks.length - 1 ? <span className="max-sm:hidden"> s</span> : null}
        </span>
      ))}
    </div>
  )
}

function PhaseStrip({ current }: { current: number }) {
  return (
    <div aria-hidden="true" className="mt-1 flex text-xs leading-5 text-ink-muted">
      {phases.map((phase, index) => (
        <span
          key={phase.startMs}
          className={`border-l border-line-strong text-center last:border-r ${index === current ? 'font-bold text-accent' : ''}`}
          style={{ width: percentOf((phase.endMs - phase.startMs) / durationMs) }}
        >
          {index + 1}
        </span>
      ))}
    </div>
  )
}

function PhaseList({ current }: { current: number }) {
  return (
    <ol className="grid gap-x-4 gap-y-0.5 text-xs leading-5 text-ink-muted sm:grid-cols-2 sm:text-[0.8125rem]">
      {phases.map((phase, index) => (
        <li key={phase.startMs} className="flex gap-2">
          <span
            className={`w-3 shrink-0 text-right font-bold ${index === current ? 'text-accent' : 'text-ink'}`}
          >
            {index + 1}
          </span>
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

  const currentPhase = phases.findIndex(
    ({ startMs, endMs }) =>
      selected * millisecondsPerSecond >= startMs && selected * millisecondsPerSecond < endMs,
  )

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
      <div className="pr-11">
        <WindowLabels />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Second of the run"
          aria-valuemin={1}
          aria-valuemax={seconds.length}
          aria-valuenow={selected + 1}
          aria-valuetext={current === undefined ? undefined : shortSummary(current)}
          aria-describedby={readoutId}
          className="relative cursor-ew-resize touch-pan-y select-none"
          {...scrub}
        >
          <div className="@container relative bg-canvas forced-color-adjust-none">
            <YAxis />
            <Dots seconds={seconds} selected={selected} />
            <WindowFrames />
          </div>
          <TimeLine />
          <Markers count={seconds.length} selected={selected} />
        </div>
        <SelectedTime count={seconds.length} selected={selected} />
        <TimeLabels />
        <PhaseStrip current={currentPhase} />
      </div>
      <Readout id={readoutId} lines={4} label="Selected second">
        {current === undefined ? null : <SecondReadout second={current} />}
      </Readout>
      <figcaption className="max-w-[68ch] space-y-2 text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        <p>
          Events per second, straight from the schedule. Drag across the chart or use the arrow
          keys.
          <span className="sr-only">
            {' '}
            Outlined: {eventWindowText}, the event-time window, and {loadWindowText}, the end-load
            window. The filter phases:
          </span>
        </p>
        <PhaseList current={currentPhase} />
      </figcaption>
    </figure>
  )
}
