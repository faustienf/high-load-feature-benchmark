import { defaultScenario } from '../../../core/scenario.ts'
import { secondsText } from '../facts/describe.ts'
import { checkpointPauseMs, deadlineAfterScheduleMs } from '../facts/harnessFacts.ts'
import { checkpointTimesMs } from '../facts/scheduleFacts.ts'
import { methodologyAnchors } from '../methodologySections.ts'

type Measured = { label: string; anchor: string }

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
    body: 'Store created; board and hidden components render and subscribe.',
    measured: [
      { label: 'Mount time', anchor: anchors.mountTime },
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
      { label: 'Event time', anchor: anchors.eventTime },
      { label: 'Main-thread load', anchor: anchors.mainThreadLoad },
      { label: 'UI latency', anchor: anchors.uiLatency },
      { label: 'Renders and recomputes', anchor: anchors.renderCounting },
    ],
  },
  {
    title: 'Catching up',
    duration: `up to ${secondsText(deadlineAfterScheduleMs)}`,
    body: 'For a library that fell behind; what waits at the deadline is lost.',
    measured: [{ label: 'Delivered share', anchor: anchors.deliveredShare }],
  },
  {
    title: 'Finish',
    duration: null,
    body: 'Final checks; the run is saved.',
    measured: [{ label: 'Correctness checks', anchor: anchors.correctness }],
  },
]

export function RunTimeline() {
  return (
    <ol aria-label="One run, step by step" className="max-w-[68ch]">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        return (
          <li key={step.title} className="relative pb-4 pl-6 last:pb-0">
            <span
              aria-hidden="true"
              className="absolute top-1.5 left-0 size-2.5 rounded-full border-2 border-accent bg-surface"
            />
            {isLast ? null : (
              <span
                aria-hidden="true"
                className="absolute top-4.5 bottom-0 left-[0.28rem] w-px bg-line-strong"
              />
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="text-sm font-semibold">{step.title}</p>
              {step.duration === null ? null : (
                <p className="text-xs text-ink-muted">{step.duration}</p>
              )}
            </div>
            <p className="text-sm leading-6">{step.body}</p>
            {step.measured.length === 0 ? null : (
              <ul aria-label="Measured here" className="mt-1.5 flex flex-wrap gap-1.5">
                {step.measured.map((measured) => (
                  <li key={measured.anchor}>
                    <a
                      href={`#${measured.anchor}`}
                      className="inline-flex min-h-6 items-center rounded-full border border-line bg-surface-raised px-2 text-xs font-medium hover:border-accent hover:text-accent"
                    >
                      {measured.label}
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
