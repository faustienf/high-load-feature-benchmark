import { trustedHeapReadings } from '../../../analysis/cellStats.ts'
import { blockSeconds } from '../../../analysis/scoreboard.ts'
import { defaultScenario, maxCpuSlowdown, millisecondsPerSecond } from '../../../core/scenario.ts'
import { componentKinds, derivedNames } from '../../../core/types.ts'
import { PassFigure } from '../data/PassFigure.tsx'
import { fullSpeedCpu, slowestCpu } from '../data/passData.ts'
import { EventLife } from '../diagrams/EventLife.tsx'
import { LostEventsChart } from '../diagrams/LostEventsChart.tsx'
import { RecomputeBars } from '../diagrams/RecomputeBars.tsx'
import { RunTimeline } from '../diagrams/RunTimeline.tsx'
import { buttonClassName } from '../../ui/buttonLooks.ts'
import { listText } from '../../format/listText.ts'
import { filterText, secondsText } from '../facts/describe.ts'
import { countText } from '../../format/numberText.ts'
import {
  countGateScale,
  deadlineAfterScheduleMs,
  emulatedCpuSlowdown,
  endLoadWindowSeconds,
  eventTimeWindowMs,
  heapTolerance,
  uiLatencyPercentile,
} from '../facts/harnessFacts.ts'
import { filterAtMs, filterPhasesOf, paceOf } from '../facts/scheduleFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import {
  Callout,
  Formula,
  KeyFact,
  KeyFacts,
  MethodSection,
  More,
  Op,
  Prose,
  SubSection,
  Var,
} from '../prose.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { TextLink } from '../../ui/TextLink.tsx'
import { Code } from '../../ui/Code.tsx'

const anchors = methodologyAnchors

const metricLinks = [
  { label: 'Event time', anchor: anchors.eventTime },
  { label: 'Load', anchor: anchors.mainThreadLoad },
  { label: 'Lost events', anchor: anchors.deliveredShare },
  { label: 'UI latency', anchor: anchors.uiLatency },
  { label: 'Mount', anchor: anchors.mountTime },
  { label: 'Heap', anchor: anchors.retainedHeap },
  { label: 'Derive', anchor: anchors.deriveTime },
  { label: 'Renders, recomputes', anchor: anchors.renderCounting },
  { label: 'Checks', anchor: anchors.correctness },
  { label: 'Count gate', anchor: anchors.countGate },
  { label: `CPU ×${emulatedCpuSlowdown}`, anchor: anchors.cpuSlowdown },
] as const

const exampleHeapReadingsMb = [17.6, 17.1, 11.2]

const megabytes = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

function MetricIndex() {
  return (
    <nav aria-label="Metrics in this section">
      <ul className="flex flex-wrap gap-2">
        {metricLinks.map((link) => (
          <li key={link.anchor}>
            <a href={`#${link.anchor}`} className={buttonClassName('outline', 'compact')}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function HeapExample() {
  const kept = trustedHeapReadings(exampleHeapReadingsMb)
  const dropped = exampleHeapReadingsMb.filter((reading) => !kept.includes(reading))
  const largest = Math.max(...exampleHeapReadingsMb)
  const tolerance = Math.max(heapTolerance.minMb, (largest * heapTolerance.percentOfLargest) / 100)
  return (
    <p>
      Example: of {listText(exampleHeapReadingsMb.map(megabytes.format))} MB the largest is{' '}
      {megabytes.format(largest)} MB and the allowed gap {megabytes.format(tolerance)} MB, so{' '}
      {listText(dropped.map(megabytes.format))} MB is dropped and the median comes from the other{' '}
      {kept.length}.
    </p>
  )
}

export function MeasurementSection() {
  const { durationMs, warmupMs, userCount } = defaultScenario
  const eventWindow = secondsText(eventTimeWindowMs)
  const loadWindowStartMs = durationMs - endLoadWindowSeconds * millisecondsPerSecond
  const loadWindowFilter = filterAtMs(filterPhasesOf(defaultScenario), loadWindowStartMs)?.filter
  return (
    <MethodSection
      section={methodologySections.measurement}
      takeaway="Each event runs in its own task and is timed from the dispatch until everything it caused has finished. Renders and recomputes are counted, not timed, and every view is checked."
    >
      <MetricIndex />

      <SubSection id={anchors.runTimeline} title="One run">
        <RunTimeline />
      </SubSection>

      <SubSection id={anchors.eventLife} title="Life of one event">
        <EventLife />
      </SubSection>

      <SubSection id={anchors.eventTime} title="Event time">
        <Prose>
          <p>
            Like a socket message, each event gets its own task: the harness reads the clock,
            dispatches and, once the microtasks of the dispatch have run, posts a message to itself,
            which runs only after everything the dispatch set off, a render React queued included.
            Libraries that notify from a later timer wrap that work so it is timed too.
          </p>
        </Prose>
        <KeyFacts label="Averages of the windows">
          <KeyFact term="Event time">
            Mean time per board event in the first {eventWindow}: everyone shown, no filter or sort
            change yet. Empty unless all were delivered.
          </KeyFact>
          <KeyFact term="Feature event time">
            Mean time per feature event (a counter, a request) in the same {eventWindow}; the board
            shows none.
          </KeyFact>
          <KeyFact term="Filter & sort">
            Mean time per filter or sort change over the whole run; each rebuilds the grid.
          </KeyFact>
        </KeyFacts>
      </SubSection>

      <SubSection id={anchors.mainThreadLoad} title="Main-thread load">
        <Formula label="For each second of the schedule, capped at 100%">
          <Var>load</Var> <Op>=</Op> Σ <Var>event windows</Var> <Op>÷</Op> <Var>second</Var>{' '}
          <Op>(checkpoint pauses left out)</Op>
        </Formula>
        <Prose>
          <p>
            The Score’s Main-thread load is the mean of each {blockSeconds}-s{' '}
            <TextLink href={`#${anchors.blocks}`}>block</TextLink>; the results charts show the end
            load, the mean of the last <strong>{endLoadWindowSeconds} s</strong>, against the{' '}
            <TextLink href={`#${methodologySections.headroom.id}`}>headroom bands</TextLink>.
            {loadWindowFilter === undefined
              ? null
              : ` The filter then shows ${filterText(loadWindowFilter)}: fewer cards than during event time.`}
          </p>
        </Prose>
        <Callout tone="caveat" title="A lower bound">
          <p>Layout, paint and garbage collection outside the windows are not counted.</p>
        </Callout>
      </SubSection>

      <SubSection id={anchors.deliveredShare} title="Lost events and the deadline">
        <Formula label="Delivered share; the Score counts the rest as lost events">
          <Var>delivered</Var> <Op>÷</Op> <Var>scheduled</Var>
        </Formula>
        <Prose>
          <p>
            A library that cannot keep up queues events. The run waits up to{' '}
            <strong>{secondsText(deadlineAfterScheduleMs)}</strong> after the schedule for it to
            catch up. 100% means it kept up, even if late for a while; below that, event time and UI
            latency mostly measure the queue, and lost events are what tell libraries apart.
          </p>
        </Prose>
        <div id={anchors.lostEvents}>
          <PassFigure
            pickCpus={slowestCpu}
            placeholderClass="min-h-[39rem] min-[24rem]:min-h-[37.5rem] min-[30rem]:min-h-[33.5rem] min-[35rem]:min-h-[30.5rem] sm:min-h-[35.5rem] md:min-h-[34rem] xl:min-h-[32.5rem]"
          >
            {(shown) => {
              const data = shown.scenarios[0]
              return data === undefined ? null : (
                <LostEventsChart
                  data={data}
                  palette={shown.palette}
                  technologies={shown.technologies}
                />
              )
            }}
          </PassFigure>
        </div>
      </SubSection>

      <SubSection id={anchors.uiLatency} title="UI latency">
        <Prose>
          <p>
            Each unread event adds 1 to the badge, <strong>{paceOf('unread').perSecond}</strong>{' '}
            times a second. When the badge commits N, the harness subtracts the time the N-th was
            due: the delay a person sees, queue included.
          </p>
          <p>
            Each run reports the median, p{uiLatencyPercentile} and maximum. The Score’s UI latency
            is the slowest response in each <TextLink href={`#${anchors.blocks}`}>block</TextLink>{' '}
            of the <TextLink href={`#${anchors.detailsRun}`}>details run</TextLink>; the results
            charts show UI latency p{uiLatencyPercentile}, median of the counted runs. Two events in
            one commit time only the newer, so latency can only look better.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.mountTime} title="Mount time">
        <Prose>
          <p>
            From the initial state being ready to a message posted after the first effects: mounting
            the app, that is creating the store, rendering the board and the hidden app,
            subscribing. Includes a paint if one happens; misses work deferred to a later task. One
            reading per run, then a {secondsText(warmupMs)} warm-up.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.retainedHeap} title="Retained heap">
        <Prose>
          <p>
            Heap after a forced garbage collection at the end of the mount window, minus the same at
            its start. Needs Chrome with garbage collection and precise memory exposed.
          </p>
        </Prose>
        <More summary="Why some heap readings are dropped">
          <p>
            A shared heap can free memory during another run’s window, which only makes a reading
            too low, so a reading over {heapTolerance.minMb} MB or {heapTolerance.percentOfLargest}%
            (whichever is larger) below the cell’s largest is dropped.
          </p>
          <HeapExample />
        </More>
      </SubSection>

      <SubSection id={anchors.deriveTime} title="Derive time">
        <Prose>
          <p>
            Wall time of all derived-value calls. Each takes microseconds, below the timer’s
            resolution, so treat it as an estimate.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.renderCounting} title="Renders and recomputes">
        <Prose>
          <p>
            Every tracked component ({componentKinds.length} kinds) records each commit: first a
            mount, then renders; a render with an unchanged view is wasted. Memoized cards, rows and
            hidden components keep list re-renders off the library’s bill.
          </p>
          <p>
            Calls to the {derivedNames.length} derived values (
            {derivedNames.map((name, index) => (
              <span key={name}>
                {index === 0 ? null : ', '}
                <Code>{name}</Code>
              </span>
            ))}
            ) are counted: these are the <strong>recomputes</strong>. The{' '}
            <strong>reference count</strong> is what an ideal port with dynamic dependencies and
            equality checks would make: one call per event that changed an input the value actually
            reads.
          </p>
        </Prose>
        <Formula label="Per derived value and for all of them">
          <Var>change</Var> <Op>=</Op> <Var>recomputes</Var> <Op>÷</Op> <Var>reference</Var>
        </Formula>
        <div id={anchors.recomputes} className="space-y-3">
          <PassFigure
            pickCpus={fullSpeedCpu}
            placeholderClass="min-h-[64rem] min-[24rem]:min-h-[61rem] min-[30rem]:min-h-[52rem] min-[35rem]:min-h-[48rem] sm:min-h-[40.5rem] md:min-h-[39rem]"
          >
            {(shown) => {
              const data = shown.scenarios[0]
              return data === undefined ? null : (
                <RecomputeBars
                  data={data}
                  palette={shown.palette}
                  technologies={shown.technologies}
                />
              )
            }}
          </PassFigure>
          <Prose>
            <p>
              Only tools the library itself exports are used: <Code>createSelector</Code> and{' '}
              <Code>resultEqualityCheck</Code> in Redux Toolkit, <Code>computed</Code> and{' '}
              <Code>withMemo</Code> in Reatom, derived atoms and <Code>selectAtom</Code> in Jotai,{' '}
              <Code>computed</Code> and <Code>.eq</Code> in Nano Stores, <Code>select</Code> and{' '}
              <Code>combine</Code> with structural sharing in TanStack Query,{' '}
              <Code>useShallow</Code> in Zustand, <Code>useSelector</Code> with <Code>compare</Code>{' '}
              in XState. A comparator passed to them is the library’s own, or, where its packages
              export none, the benchmark’s one shallow comparator, <Code>shallowEqual</Code>; only
              the legacy pass gave <Code>selectAtom</Code> and <Code>.eq</Code> a generic deep-equal
              function. Third-party or hand-written memoization is not used. Zustand’s{' '}
              <Code>useShallow</Code> and XState’s <Code>compare</Code> keep the output reference
              but do not skip the computation, so their selectors run on every store change.
            </p>
            <p>
              The legacy TanStack Query port does not use <Code>select</Code> per query where it
              applies and computes <Code>visibleIds</Code> in two observers, so its count is an
              upper bound.
            </p>
          </Prose>
          <Callout title="A diagnostic, not part of the Score">
            <p>
              Counts explain why a library is slow, but extra recomputes cost time only when
              expensive, and that time already shows in event time and main-thread load. Scoring
              them as well would charge the same work twice and reward one style of memoization over
              speed, so the Score leaves them out; the{' '}
              <TextLink href={`${import.meta.env.BASE_URL}#${resultsSections.recomputes.id}`}>
                {resultsSections.recomputes.title}
              </TextLink>{' '}
              section of the results page shows them with notes.
            </p>
          </Callout>
        </div>
      </SubSection>

      <SubSection id={anchors.correctness} title="Correctness checks">
        <Prose>
          <p>
            At every checkpoint and at the end, every view, hidden ones included, is compared with
            the expected one. The end check also counts side-effect runs, flags a derived value that
            never recomputed despite changed inputs, and records dispatches that threw. Runs cut off
            early are checked against where they should be. Mismatches are saved with the run.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.countGate} title="Count gate">
        <Prose>
          <p>
            Before timed runs count, a library runs the full scenario ({countText(userCount)} users,
            scale {countGateScale}, production build) with no deadline, one event at a time. Commits
            per kind, mounts, side-effect runs and recomputes must match that library’s recorded
            counts, with no wasted render and no commit outside a measured window, which catches
            unannounced deferred rendering.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.cpuSlowdown} title={`CPU ×${emulatedCpuSlowdown}`}>
        <Prose>
          <p>
            DevTools emulation slows the CPU. The page cannot detect it, so the slowdown is a label,
            up to ×{maxCpuSlowdown}. Once libraries fall behind,{' '}
            <TextLink href={`#${anchors.deliveredShare}`}>lost events</TextLink> are the number to
            read.
          </p>
        </Prose>
      </SubSection>
    </MethodSection>
  )
}
