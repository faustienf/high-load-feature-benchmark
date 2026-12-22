import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import { FactorTerm } from '../../sections/heatmap/FactorSymbol.tsx'
import { Legend, LegendItem } from '../../sections/blocks/Legend.tsx'
import { buttonClassName } from '../../ui/buttonLooks.ts'
import { secondsText } from '../facts/describe.ts'
import { checkpointPauseMs, deadlineAfterScheduleMs } from '../facts/harnessFacts.ts'
import { checkpointTimesMs } from '../facts/scheduleFacts.ts'
import { methodologyAnchors } from '../methodologySections.ts'

type Measured = { label: string; anchor: string; factor?: CurrentFactor }

type TimelineStep = {
  title: string
  duration: string | null
  body: string
  measured: readonly Measured[]
}

const anchors = methodologyAnchors

const steps: readonly TimelineStep[] = [
  {
    title: 'Fresh page',
    duration: null,
    body: 'A new document; nothing carries over.',
    measured: [],
  },
  {
    title: 'Schedule',
    duration: null,
    body: 'Events and expected states, built or cached; untimed.',
    measured: [],
  },
  {
    title: 'Mount',
    duration: null,
    body: 'Store created; the board and the hidden app render and subscribe.',
    measured: [
      { label: 'Mount time', anchor: anchors.mountTime, factor: 'mountTime' },
      { label: 'Retained heap', anchor: anchors.retainedHeap },
    ],
  },
  {
    title: 'Warm-up',
    duration: secondsText(defaultScenario.warmupMs),
    body: 'No events yet.',
    measured: [],
  },
  {
    title: 'Stream',
    duration: `${secondsText(defaultScenario.durationMs)} of schedule`,
    body: `One event per task, with ${checkpointTimesMs(defaultScenario).length} untimed checkpoint pauses of ${checkpointPauseMs} ms.`,
    measured: [
      { label: 'Event time', anchor: anchors.eventTime, factor: 'eventTime' },
      { label: 'Main-thread load', anchor: anchors.mainThreadLoad, factor: 'load' },
      { label: 'UI latency', anchor: anchors.uiLatency, factor: 'uiLatency' },
      { label: 'Renders and recomputes', anchor: anchors.renderCounting },
    ],
  },
  {
    title: 'Catching up',
    duration: `up to ${secondsText(deadlineAfterScheduleMs)}`,
    body: 'For a library that fell behind; what waits at the deadline is lost.',
    measured: [{ label: 'Lost events', anchor: anchors.deliveredShare, factor: 'lostEvents' }],
  },
  {
    title: 'Finish',
    duration: null,
    body: 'Final checks; the run is saved.',
    measured: [{ label: 'Correctness checks', anchor: anchors.correctness }],
  },
]

function stepMarkLook(isMeasured: boolean) {
  return isMeasured ? 'bg-ink' : 'border-2 border-ink-muted'
}

function StepMark({ isMeasured }: { isMeasured: boolean }) {
  return <span className={`size-2.5 ${stepMarkLook(isMeasured)}`} />
}

function StepKey() {
  return (
    <Legend>
      <LegendItem mark={<StepMark isMeasured />}>
        <span className="sr-only">Filled square: </span>measured here
      </LegendItem>
      <LegendItem mark={<StepMark isMeasured={false} />}>
        <span className="sr-only">Hollow square: </span>nothing measured
      </LegendItem>
    </Legend>
  )
}

function StepList() {
  return (
    <ol aria-label="One run, step by step" className="max-w-[68ch]">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        return (
          <li key={step.title} className="relative pb-4 pl-6 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 left-0 size-2.5 ${stepMarkLook(step.measured.length > 0)}`}
            />
            {isLast ? null : (
              <span
                aria-hidden="true"
                className="absolute top-5 bottom-1 left-[0.28rem] w-px bg-line-strong"
              />
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="text-sm font-bold">{step.title}</p>
              {step.duration === null ? null : (
                <p className="text-xs text-ink-muted">{step.duration}</p>
              )}
            </div>
            <p className="text-sm leading-6">{step.body}</p>
            {step.measured.length === 0 ? null : (
              <ul aria-label="Measured here" className="mt-2 flex flex-wrap gap-2">
                {step.measured.map((measured) => (
                  <li key={measured.anchor}>
                    <a
                      href={`#${measured.anchor}`}
                      className={buttonClassName('outline', 'inline')}
                    >
                      {measured.factor === undefined ? (
                        measured.label
                      ) : (
                        <FactorTerm factor={measured.factor} name={measured.label} />
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function RunTimeline() {
  return (
    <div className="space-y-3">
      <StepKey />
      <StepList />
    </div>
  )
}
