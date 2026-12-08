import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Segmented } from '../../ui/Segmented.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { secondsText } from '../facts/describe.ts'
import { deadlineAfterScheduleMs, endLoadWindowSeconds } from '../facts/harnessFacts.ts'
import { methodologyAnchors } from '../methodologySections.ts'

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

type MeasureLook = {
  label: string
  shortLabel: string
  linkText: string
  from: number
  to: number
  text: string
  anchor: string
}

const anchors = methodologyAnchors

const measures: Readonly<Record<Measure, MeasureLook>> = {
  eventTime: {
    label: 'Event time',
    shortLabel: 'Event',
    linkText: 'How event time is measured',
    from: 2,
    to: 7,
    text: 'From the dispatch until a message posted after its microtasks runs: everything the event set in motion.',
    anchor: anchors.eventTime,
  },
  uiLatency: {
    label: 'UI latency',
    shortLabel: 'Latency',
    linkText: 'How UI latency is measured',
    from: 0,
    to: 6,
    text: 'From the moment a badge event was due until the badge commits it: queue, store and React.',
    anchor: anchors.uiLatency,
  },
  load: {
    label: 'Load',
    shortLabel: 'Load',
    linkText: 'How load is measured',
    from: 2,
    to: 7,
    text: `The same windows, added up per second. Read over the last ${endLoadWindowSeconds} s.`,
    anchor: anchors.mainThreadLoad,
  },
  lostEvents: {
    label: 'Lost events',
    shortLabel: 'Lost',
    linkText: 'How lost events are counted',
    from: 1,
    to: 1,
    text: `Events still queued ${secondsText(deadlineAfterScheduleMs)} after the schedule ends.`,
    anchor: anchors.deliveredShare,
  },
  counts: {
    label: 'Counts',
    shortLabel: 'Counts',
    linkText: 'How renders and recomputes are counted',
    from: 4,
    to: 6,
    text: 'Recomputes and renders are counted here, not timed.',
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
      <Segmented
        label="Show what is measured"
        options={measureOrder.map((value) => ({ value, label: measures[value].shortLabel }))}
        value={measure}
        onChange={setMeasure}
        isFullWidth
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
              className={`col-start-2 [grid-row-start:var(--row)] flex items-baseline gap-2 rounded-md border px-2.5 py-1.5 md:col-start-auto md:[grid-row-start:1] md:block md:px-2 md:py-2 ${isLit ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}
              style={{ '--row': index + 1 } as CSSProperties}
            >
              <p className="text-sm font-semibold md:text-[0.8125rem]">
                <span className="mr-1 font-mono text-xs font-normal text-ink-muted">
                  {index + 1}
                </span>
                {stage.title}
                {isLit ? <span className="sr-only">, part of {look.label}</span> : null}
              </p>
              <p className="min-w-0 truncate text-xs text-ink-muted md:mt-0.5 md:text-[0.6875rem] md:leading-4 md:whitespace-normal">
                {stage.detail}
              </p>
            </div>
          )
        })}
        <span
          aria-hidden="true"
          className="col-start-1 [grid-row:var(--from)/var(--to)] w-1.5 justify-self-center rounded-full bg-accent md:[grid-column:var(--from)/var(--to)] md:[grid-row:2] md:h-1.5 md:w-auto md:self-center md:justify-self-stretch"
          style={spanStyle(look)}
        />
      </div>
      <p className="max-w-[68ch] text-sm leading-6">
        <span className="font-semibold">{look.label}.</span> {look.text}{' '}
        <TextLink href={`#${look.anchor}`}>{look.linkText}</TextLink>
      </p>
    </figure>
  )
}
