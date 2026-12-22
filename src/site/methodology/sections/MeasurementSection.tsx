import { trustedHeapReadings } from '../../../analysis/cellStats.ts'
import { blockSeconds, fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import { defaultScenario, maxCpuSlowdown, millisecondsPerSecond } from '../../../core/scenario.ts'
import { componentKinds, derivedNames } from '../../../core/types.ts'
import { PassFigure } from '../data/PassFigure.tsx'
import { fullSpeedCpu, slowestCpu } from '../data/passData.ts'
import { EventLife } from '../diagrams/EventLife.tsx'
import { LostEventsChart } from '../diagrams/LostEventsChart.tsx'
import { RecomputeBars } from '../diagrams/RecomputeBars.tsx'
import { RunTimeline } from '../diagrams/RunTimeline.tsx'
import { RunWindow } from '../diagrams/RunWindow.tsx'
import { buttonClassName } from '../../ui/buttonLooks.ts'
import { filterText, secondsText, spanText } from '../facts/describe.ts'
import { countText, percentText } from '../../format/numberText.ts'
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
import { FormulaLine } from '../FormulaLine.tsx'
import { MomentTime } from '../MomentTime.tsx'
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
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { Unbroken } from '../../sections/blocks/Unbroken.tsx'
import { FactorSymbol, FactorTerm } from '../../sections/heatmap/FactorSymbol.tsx'
import { Measured, ReadAs } from '../../ui/FormulaText.tsx'
import { Meter } from '../../ui/Meter.tsx'
import { Code } from '../../ui/Code.tsx'

const anchors = methodologyAnchors

type MetricLink = { label: string; anchor: string; factor?: CurrentFactor }

const metricLinks: readonly MetricLink[] = [
  { label: 'Event time', anchor: anchors.eventTime, factor: 'eventTime' },
  { label: 'Load', anchor: anchors.mainThreadLoad, factor: 'load' },
  { label: 'Lost events', anchor: anchors.deliveredShare, factor: 'lostEvents' },
  { label: 'UI latency', anchor: anchors.uiLatency, factor: 'uiLatency' },
  { label: 'Mount', anchor: anchors.mountTime, factor: 'mountTime' },
  { label: 'Heap', anchor: anchors.retainedHeap },
  { label: 'Derive', anchor: anchors.deriveTime },
  { label: 'Renders, recomputes', anchor: anchors.renderCounting },
  { label: 'Checks', anchor: anchors.correctness },
  { label: 'Count gate', anchor: anchors.countGate },
  { label: `CPU ×${emulatedCpuSlowdown}`, anchor: anchors.cpuSlowdown },
]

const exampleHeapReadingsMb = [17.6, 17.1, 11.2]

const megabytes = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

const blockMs = blockSeconds * millisecondsPerSecond

function MetricIndex() {
  return (
    <nav aria-label="Metrics in this section">
      <ul className="flex flex-wrap gap-2">
        {metricLinks.map((link) => (
          <li key={link.anchor}>
            <a href={`#${link.anchor}`} className={buttonClassName('outline', 'compact')}>
              {link.factor === undefined ? (
                link.label
              ) : (
                <FactorTerm factor={link.factor} name={link.label} />
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

const exampleDeliveredPercent = 90

function DeliveredShareExample() {
  const lostPercent = fullDeliveryPercent - exampleDeliveredPercent
  return (
    <FormulaLine>
      <Meter
        share={exampleDeliveredPercent / fullDeliveryPercent}
        fill="var(--color-ink)"
        track="var(--color-line)"
        className="h-2 w-20 forced-color-adjust-none"
      />
      <span>
        <span className="sr-only">For example, </span>
        {percentText(exampleDeliveredPercent)} delivered, {percentText(lostPercent)} lost
      </span>
    </FormulaLine>
  )
}

function WindowFromStart({ endMs }: { endMs: number }) {
  const isWholeRun = endMs === defaultScenario.durationMs
  return (
    <ReadAs text={isWholeRun ? 'Whole schedule:' : `First ${secondsText(endMs)} of the schedule:`}>
      <span className="mr-2 inline-flex items-center gap-1.5 text-xs text-ink-muted">
        <RunWindow endMs={endMs} />
        {spanText(0, endMs)}
      </span>
    </ReadAs>
  )
}

function BlockWindows({ aggregate }: { aggregate: string }) {
  return (
    <FormulaLine>
      <RunWindow cellMs={blockMs} />
      <span>
        Score: {blockSeconds}-s <TextLink href={`#${anchors.blocks}`}>block</TextLink> {aggregate}
      </span>
    </FormulaLine>
  )
}

function HeapRule() {
  const { minMb, percentOfLargest } = heapTolerance
  return (
    <ReadAs
      text={`the largest minus v is at most ${minMb} MB or ${percentOfLargest}% of the largest, whichever is larger`}
    >
      <Unbroken>
        <Var>largest</Var> <Op>−</Op>{' '}
        <Var>
          <Measured>v</Measured>
        </Var>
      </Unbroken>{' '}
      <Unbroken>
        <Op>≤</Op> max({minMb} MB, {percentText(percentOfLargest)} <Op>×</Op> <Var>largest</Var>)
      </Unbroken>
    </ReadAs>
  )
}

function HeapExample() {
  const kept = trustedHeapReadings(exampleHeapReadingsMb)
  const dropped = exampleHeapReadingsMb.filter((reading) => !kept.includes(reading))
  const largest = Math.max(...exampleHeapReadingsMb)
  const tolerance = Math.max(heapTolerance.minMb, (largest * heapTolerance.percentOfLargest) / 100)
  const keptText = kept.map(megabytes.format).join(', ')
  return dropped.map((reading) => {
    const largestText = megabytes.format(largest)
    const readingText = megabytes.format(reading)
    const gapText = megabytes.format(largest - reading)
    const toleranceText = `${megabytes.format(tolerance)} MB`
    return (
      <FormulaLine key={reading}>
        <span className="sr-only">
          {`For example, ${readingText} MB is ${gapText} MB below the largest, ${largestText} MB, more than ${toleranceText}: it is dropped, and the median comes from ${keptText}.`}
        </span>
        <span aria-hidden="true" className="flex flex-wrap gap-x-1.5">
          <Unbroken>
            {largestText} − {readingText} = {gapText}
          </Unbroken>
          <Unbroken>&gt; {toleranceText}</Unbroken>
          <Unbroken>→ drop {readingText},</Unbroken>
          <Unbroken>median({keptText})</Unbroken>
        </span>
      </FormulaLine>
    )
  })
}

export function MeasurementSection() {
  const { durationMs, warmupMs, userCount } = defaultScenario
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

      <SubSection id={anchors.eventTime} title="Event time" factor="eventTime">
        <Prose>
          <p>
            Like a socket message, each event gets its own task: the harness reads the clock,
            dispatches and, once the microtasks of the dispatch have run, posts a message to itself,
            which runs only after everything the dispatch set off, a render React queued included.
            Libraries that notify from a later timer wrap that work so it is timed too.
          </p>
        </Prose>
        <KeyFacts label="Averages of the windows">
          <KeyFact term={<FactorTerm factor="eventTime" />}>
            <WindowFromStart endMs={eventTimeWindowMs} /> Mean time per board event: everyone shown,
            no filter or sort change yet. Empty unless all were delivered.
          </KeyFact>
          <KeyFact term="Feature event time">
            <WindowFromStart endMs={eventTimeWindowMs} /> Mean time per feature event (a counter, a
            request); the board shows none.
          </KeyFact>
          <KeyFact term={<FactorTerm factor="filterSort" />}>
            <WindowFromStart endMs={durationMs} /> Mean time per filter or sort change; each
            rebuilds the grid.
          </KeyFact>
        </KeyFacts>
      </SubSection>

      <SubSection id={anchors.mainThreadLoad} title="Main-thread load" factor="load">
        <Formula label="For each second of the schedule, capped at 100%">
          <ReadAs text="Main-thread load is the sum of the event windows divided by the second,">
            <Var>
              <FactorSymbol factor="load" />
            </Var>{' '}
            <Op>=</Op> Σ <Var>event windows</Var>{' '}
            <Unbroken>
              <Op>÷</Op> <Var>second</Var>
            </Unbroken>
          </ReadAs>{' '}
          <Op>(checkpoint pauses left out)</Op>
          <BlockWindows aggregate="mean" />
          <FormulaLine>
            <RunWindow startMs={loadWindowStartMs} />
            <span>End load: {spanText(loadWindowStartMs, durationMs)} mean</span>
          </FormulaLine>
        </Formula>
        <Prose>
          <p>
            The results charts show the end load against the{' '}
            <TextLink href={`#${methodologySections.headroom.id}`}>headroom bands</TextLink>.
            {loadWindowFilter === undefined
              ? null
              : ` At ${spanText(loadWindowStartMs, durationMs)} the filter shows ${filterText(loadWindowFilter)}: fewer cards than during event time.`}
          </p>
        </Prose>
        <Callout tone="caveat" title="A lower bound">
          <p>Layout, paint and garbage collection outside the windows are not counted.</p>
        </Callout>
      </SubSection>

      <SubSection
        id={anchors.deliveredShare}
        title="Lost events and the deadline"
        factor="lostEvents"
      >
        <Formula>
          <Var>
            <FactorSymbol factor="lostEvents" />
          </Var>{' '}
          <Op>=</Op> {percentText(fullDeliveryPercent)} <Op>−</Op>{' '}
          <span className="whitespace-nowrap">
            median(<Var>delivered</Var> <Op>÷</Op> <Var>scheduled</Var>)
          </span>
          <DeliveredShareExample />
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
            placeholderClass="min-h-[39rem] min-[24rem]:min-h-[35.5rem] min-[30rem]:min-h-[33.5rem] min-[35rem]:min-h-[30.5rem] sm:min-h-[35.5rem] md:min-h-[34rem] xl:min-h-[32.5rem]"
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

      <SubSection id={anchors.uiLatency} title="UI latency" factor="uiLatency">
        <Formula label="When the badge commits N, against when the N-th unread event was due">
          <ReadAs text="UI latency is the time of the commit that shows N minus the time the N-th unread event was due">
            <Var>
              <FactorSymbol factor="uiLatency" />
            </Var>{' '}
            <Op>=</Op> <MomentTime moment="commit">(N)</MomentTime>{' '}
            <Unbroken>
              <Op>−</Op> <MomentTime moment="due">(N)</MomentTime>
            </Unbroken>
          </ReadAs>
          <BlockWindows aggregate="max" />
        </Formula>
        <Prose>
          <p>
            Each unread event adds 1 to the badge, <strong>{paceOf('unread').perSecond}</strong>{' '}
            times a second, so this is the delay a person sees, queue included.
          </p>
          <p>
            Each run reports the median, p{uiLatencyPercentile} and maximum. The Score reads the{' '}
            <TextLink href={`#${anchors.detailsRun}`}>details run</TextLink>; the results charts
            show UI latency p{uiLatencyPercentile}, median of the counted runs. Two events in one
            commit time only the newer, so latency can only look better.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.mountTime} title="Mount time" factor="mountTime">
        <Formula label="From the initial state ready to a probe posted after the first effects">
          <ReadAs text="Mount time is the time of the probe minus the time the state was ready">
            <Var>
              <FactorSymbol factor="mountTime" />
            </Var>{' '}
            <Op>=</Op> <MomentTime moment="probe" />{' '}
            <Unbroken>
              <Op>−</Op> <MomentTime moment="ready" />
            </Unbroken>
          </ReadAs>
        </Formula>
        <Prose>
          <p>
            It covers creating the store, rendering the board and the hidden app, and subscribing.
            Includes a paint if one happens; misses work deferred to a later task. One reading per
            run, then a {secondsText(warmupMs)} warm-up.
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
            too low.
          </p>
          <Formula
            label={
              <>
                So a cell keeps a reading <Measured>v</Measured> when
              </>
            }
          >
            <HeapRule />
            <HeapExample />
          </Formula>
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
          <span aria-hidden="true">
            <Var>×n</Var> <Op>=</Op> <Var>a</Var> <Op>÷</Op> <Var>b</Var>
          </span>
          <span className="sr-only">Change: recomputes divided by the reference count</span>
        </Formula>
        <div id={anchors.recomputes} className="space-y-3">
          <PassFigure
            pickCpus={fullSpeedCpu}
            placeholderClass="min-h-[65.25rem] min-[24rem]:min-h-[62.25rem] min-[30rem]:min-h-[53.5rem] min-[35rem]:min-h-[49rem] sm:min-h-[40.5rem]"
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
