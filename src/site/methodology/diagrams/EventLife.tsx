import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { blockSeconds } from '../../../analysis/scoreboard.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import { FactorSymbol } from '../../sections/heatmap/FactorSymbol.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { ViewSwitch } from '../../ui/ViewSwitch.tsx'
import { secondsText } from '../facts/describe.ts'
import { deadlineAfterScheduleMs, endLoadWindowSeconds } from '../facts/harnessFacts.ts'
import { methodologyAnchors } from '../methodologySections.ts'
import { Op } from '../prose.tsx'

type Stage = { title: string; detail: string }

const stages: readonly Stage[] = [
  { title: 'Due', detail: 'the schedule’s time' },
  { title: 'Queued', detail: 'waits for the thread' },
  { title: 'Dispatch', detail: 'clock read, event in' },
  { title: 'Store', detail: 'update, subscriber checks' },
  { title: 'Derived', detail: 'values recompute' },
  { title: 'Render', detail: 'React renders' },
  { title: 'Commit', detail: 'DOM updated, counted' },
  { title: 'Probe', detail: 'posted message runs' },
]

type Measure = 'eventTime' | 'uiLatency' | 'load' | 'lostEvents' | 'counts'

type StageSpan = { from: number; to: number }

type MeasureLook = StageSpan & {
  label: string
  shortLabel: string
  linkText: string
  formula: (span: StageSpan) => ReactNode
  spokenFormula: (span: StageSpan) => string
  text: string
  anchor: string
}

const anchors = methodologyAnchors

const stageSubscripts = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈'] as const

function stageNumber(index: number) {
  return index + 1
}

function StageTime({ index }: { index: number }) {
  return (
    <span className="whitespace-nowrap">
      <span className="italic">t</span>
      {stageSubscripts[index]}
    </span>
  )
}

function StageDifference({ from, to }: StageSpan) {
  return (
    <span className="whitespace-nowrap">
      <StageTime index={to} /> <Op>−</Op> <StageTime index={from} />
    </span>
  )
}

function stageRangeSpoken({ from, to }: StageSpan) {
  return `from ${stages[from]?.title ?? ''} to ${stages[to]?.title ?? ''}`
}

const measures: Readonly<Record<Measure, MeasureLook>> = {
  eventTime: {
    label: 'Event time',
    shortLabel: 'Event',
    linkText: 'How event time is measured',
    from: 2,
    to: 7,
    formula: (span) => (
      <>
        <FactorSymbol factor="eventTime" /> <Op>=</Op> <StageDifference {...span} />
      </>
    ),
    spokenFormula: (span) => `Event time, ${stageRangeSpoken(span)}`,
    text: 'everything the event set in motion.',
    anchor: anchors.eventTime,
  },
  uiLatency: {
    label: 'UI latency',
    shortLabel: 'Latency',
    linkText: 'How UI latency is measured',
    from: 0,
    to: 6,
    formula: (span) => (
      <>
        <FactorSymbol factor="uiLatency" /> <Op>=</Op> <StageDifference {...span} />
      </>
    ),
    spokenFormula: (span) => `UI latency, ${stageRangeSpoken(span)}`,
    text: 'queue, store and React.',
    anchor: anchors.uiLatency,
  },
  load: {
    label: 'Main-thread load',
    shortLabel: 'Load',
    linkText: 'How main-thread load is measured',
    from: 2,
    to: 7,
    formula: (span) => (
      <>
        <FactorSymbol factor="load" /> <Op>=</Op> Σ(
        <StageDifference {...span} />) <Op>÷</Op>{' '}
        <span className="whitespace-nowrap">{secondsText(millisecondsPerSecond)}</span>
      </>
    ),
    spokenFormula: (span) =>
      `Main-thread load, the time ${stageRangeSpoken(span)} added up per second`,
    text: `the Score takes the mean of each ${blockSeconds}-s block; the results charts read the last ${endLoadWindowSeconds} s.`,
    anchor: anchors.mainThreadLoad,
  },
  lostEvents: {
    label: 'Lost events',
    shortLabel: 'Lost',
    linkText: 'How lost events are counted',
    from: 1,
    to: 1,
    formula: () => <FactorSymbol factor="lostEvents" />,
    spokenFormula: () => 'Lost events',
    text: `still queued at the deadline, ${secondsText(deadlineAfterScheduleMs)} after the schedule ends. The longest time any event spent queued is the run’s Longest wait.`,
    anchor: anchors.deliveredShare,
  },
  counts: {
    label: 'Counts',
    shortLabel: 'Counts',
    linkText: 'How renders and recomputes are counted',
    from: 4,
    to: 6,
    formula: ({ from, to }) => (
      <span className="whitespace-nowrap">
        Counts at {stageNumber(from)}–{stageNumber(to)}
      </span>
    ),
    spokenFormula: (span) => `Counts, ${stageRangeSpoken(span)}`,
    text: 'recomputes and renders, not timed.',
    anchor: anchors.renderCounting,
  },
}

const measureOrder: readonly Measure[] = ['eventTime', 'uiLatency', 'load', 'lostEvents', 'counts']

function isInside(index: number, look: MeasureLook) {
  return index >= look.from && index <= look.to
}

function spanStyle(look: MeasureLook) {
  return { '--from': look.from + 1, '--to': look.to + 2 } as CSSProperties
}

export function EventLife() {
  const [measure, setMeasure] = useState<Measure>('eventTime')
  const look = measures[measure]
  return (
    <figure className="space-y-3">
      <ViewSwitch
        label="Show what is measured"
        options={measureOrder.map((value) => ({ value, label: measures[value].shortLabel }))}
        value={measure}
        onChange={setMeasure}
      />
      <div
        role="list"
        aria-label="Life of one event"
        className="grid grid-cols-[0.75rem_minmax(0,1fr)] grid-rows-8 gap-x-2 gap-y-1 md:grid-cols-8 md:grid-rows-[auto_0.75rem] md:gap-x-1 md:gap-y-2"
      >
        {stages.map((stage, index) => {
          const isLit = isInside(index, look)
          return (
            <div
              key={stage.title}
              role="listitem"
              className={`col-start-2 [grid-row-start:var(--row)] flex items-baseline gap-2 rounded-xs border px-2.5 py-1 md:col-start-auto md:[grid-row-start:1] md:block md:px-1.5 md:py-1.5 ${isLit ? 'border-accent' : 'border-line'}`}
              style={{ '--row': index + 1 } as CSSProperties}
            >
              <p
                className={`shrink-0 text-sm md:text-xs xl:text-[0.8125rem] ${isLit ? 'font-bold' : 'text-ink-muted'}`}
              >
                <span className="mr-1 text-xs font-bold text-ink-muted md:mr-0.5">
                  {stageNumber(index)}
                </span>
                {stage.title}
                {isLit ? <span className="sr-only">, part of {look.label}</span> : null}
              </p>
              <p className="min-w-0 truncate text-xs text-ink-muted md:mt-0.5 md:text-[0.6875rem] md:leading-4 md:break-words md:whitespace-normal">
                {stage.detail}
              </p>
            </div>
          )
        })}
        <span
          aria-hidden="true"
          className="col-start-1 [grid-row:var(--from)/var(--to)] w-1 justify-self-center bg-accent md:[grid-column:var(--from)/var(--to)] md:[grid-row:2] md:h-1 md:w-auto md:self-center md:justify-self-stretch"
          style={spanStyle(look)}
        />
      </div>
      <p className="max-w-[68ch] text-sm leading-6">
        <span aria-hidden="true" className="font-bold">
          {look.formula(look)}:
        </span>
        <span className="sr-only">{look.spokenFormula(look)}:</span> {look.text}{' '}
        <TextLink href={`#${look.anchor}`}>{look.linkText}</TextLink>
      </p>
    </figure>
  )
}
