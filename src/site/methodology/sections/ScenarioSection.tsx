import { requestDurationMs } from '../../../core/appLoad.ts'
import { topCount } from '../../../core/derive.ts'
import { filterCycle } from '../../../core/events.ts'
import { appSeed, boardSeed } from '../../../core/random.ts'
import { checkpointDelayMs } from '../../../core/schedule.ts'
import { defaultScenario, maxScale, scales, wholeSecondsOf } from '../../../core/scenario.ts'
import { appEventTypes, componentKinds, eventTypes } from '../../../core/types.ts'
import type { EventType } from '../../../core/types.ts'
import type { DataColumn } from '../../ui/DataTable.tsx'
import { DataTable } from '../../ui/DataTable.tsx'
import { PresenceBar } from '../diagrams/PresenceBar.tsx'
import { RampChart } from '../diagrams/RampChart.tsx'
import { listText } from '../../format/listText.ts'
import { perSecondText, secondsOf, secondsText } from '../facts/describe.ts'
import { countText } from '../../format/numberText.ts'
import { checkpointPauseMs } from '../facts/harnessFacts.ts'
import type { GroupCounts } from '../facts/scheduleFacts.ts'
import { checkpointTimesMs, eventCountsAt, paceOf, periodMsOf } from '../facts/scheduleFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { Bullets, KeyFact, KeyFacts, MethodSection, More, Prose, SubSection } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { Code } from '../../ui/Code.tsx'

const anchors = methodologyAnchors

const eventMeanings: Readonly<Record<EventType, string>> = {
  score: 'One online user, a small step up or down.',
  presence: 'One user: available, away or offline.',
  follow: 'Flips one user.',
  filter: `Next of ${filterCycle.length} filters.`,
  sort: 'By score or by name.',
  select: 'Another visible user.',
  leaderboard: `Opens or closes the top ${topCount}.`,
  clock: 'One second on.',
  unread: 'Badge +1: the UI latency probe.',
  featureCounter: 'One feature, a small step, never below 0.',
  requestStart: 'A feature that is not loading.',
  requestDone: 'Ready, data one higher.',
}

function paceText(type: EventType) {
  if (type === 'score') {
    return `${defaultScenario.startScoreRate}→${defaultScenario.endScoreRate}/s`
  }
  if (type === 'requestDone') return `+${requestDurationMs} ms`
  const { perSecond, growsWithScale } = paceOf(type)
  return growsWithScale ? `${perSecondText(perSecond)} × scale` : perSecondText(perSecond)
}

const featureTypes = new Set<EventType>(appEventTypes)

const boardTypes = eventTypes.filter((type) => !featureTypes.has(type))

function EventList({ label, types }: { label: string; types: readonly EventType[] }) {
  return (
    <div className="space-y-1">
      <p className="border-b border-line-strong pb-1 text-xs leading-5 font-bold text-ink-muted">
        {label}
      </p>
      <dl>
        {types.map((type) => (
          <div
            key={type}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-1.5 text-sm leading-6"
          >
            <dt>{type}</dt>
            <dd className="text-right font-bold">{paceText(type)}</dd>
            <dd className="col-span-2 text-[0.8125rem] leading-5 text-ink-muted">
              {eventMeanings[type]}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

type CountRow = { key: keyof GroupCounts; label: string }

const countRows: readonly CountRow[] = [
  { key: 'score', label: 'Board: score' },
  { key: 'board', label: 'Board: other' },
  { key: 'feature', label: 'Feature' },
  { key: 'total', label: 'Total' },
]

const countColumns: readonly DataColumn<CountRow>[] = [
  { id: 'kind', header: 'Events', cell: (row) => row.label },
  ...scales.map((scale): DataColumn<CountRow> => ({
    id: `scale-${scale}`,
    header: `Scale ${scale}`,
    align: 'end',
    cell: (row) => countText(eventCountsAt(scale)[row.key]),
  })),
]

const boardParts = [
  'presence counts',
  'total score',
  'followed online',
  'visible stats',
  'filter bar',
  'grid',
  'cards',
  `top ${topCount} leaderboard`,
  'leaderboard rows',
  'selected user',
  'badge',
  'clock',
]

export function ScenarioSection() {
  const { userCount, durationMs, startScoreRate, endScoreRate } = defaultScenario
  const firstScale = eventCountsAt(1)
  const checkpoints = checkpointTimesMs(defaultScenario)
  return (
    <MethodSection
      section={methodologySections.scenario}
      takeaway={`${countText(userCount)} users and ${eventTypes.length} kinds of events on a schedule fixed before the run. Only score events speed up, from ${startScoreRate} to ${endScoreRate} a second over ${wholeSecondsOf(durationMs)} s; everything else keeps a steady pace.`}
    >
      <SubSection id={anchors.users} title="Users">
        <Prose>
          <p>
            A user has a random name, a score and a presence; online means not offline, and offline
            scores 0.
          </p>
        </Prose>
        <PresenceBar userCount={userCount} />
        <Prose>
          <p>
            On screen:{' '}
            {boardParts.map((part, index) => (
              <span key={part}>
                {index === 0 ? null : ' · '}
                <span className="whitespace-nowrap">{part}</span>
              </span>
            ))}
            . With the board wrapper and the hidden app component, that makes{' '}
            <strong>{componentKinds.length}</strong> tracked component kinds.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.events} title="Events">
        <Prose>
          <p>
            Badge and score events add to the value instead of setting it, so a dropped or doubled
            event shows as a wrong number.
          </p>
        </Prose>
        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          <EventList label="Board" types={boardTypes} />
          <EventList label="Feature" types={appEventTypes} />
        </div>
        <More summary="How each event is drawn">
          <Bullets>
            <li>A score event picks a random online user; a step below 0 is turned around.</li>
            <li>
              Presence: available goes away or offline, the others come back. Offline sets the score
              to 0; coming back at 0 draws a new one.
            </li>
            <li>Select never picks the selected user.</li>
            <li>
              Events due at the same millisecond keep a fixed order by stream; events due at the
              very end still count.
            </li>
          </Bullets>
        </More>
      </SubSection>

      <SubSection id={anchors.ramp} title="The ramp">
        <RampChart />
        <Prose>
          <p>
            The <strong>{countText(firstScale.score + firstScale.board)}</strong> board events are
            the same at every scale. {firstScale.requestsInFlightAtEnd} requests at scale 1 and{' '}
            {eventCountsAt(maxScale).requestsInFlightAtEnd} at scale {maxScale} never finish.
          </p>
        </Prose>
        <More summary="Events per run, by scale">
          <DataTable
            caption="Events in one run, by app scale"
            columns={countColumns}
            rows={countRows}
            rowKey={(row) => row.key}
          />
        </More>
      </SubSection>

      <SubSection id={anchors.phases} title="Filter, sort and leaderboard">
        <KeyFacts label="View changes">
          <KeyFact term={`Every ${secondsText(periodMsOf('filter'))}`}>
            Next filter (the numbered strip): from every user down to a few dozen cards.
          </KeyFact>
          <KeyFact term={`Every ${secondsText(periodMsOf('sort'))}`}>By score or by name.</KeyFact>
          <KeyFact term={`Every ${secondsText(periodMsOf('leaderboard'))}`}>
            Leaderboard opens or closes.
          </KeyFact>
        </KeyFacts>
        <Prose>
          <p>
            A closed leaderboard needs no ranking, and a filter without “followed only” ignores
            follows. Tracking dependencies skips these calls; fixed inputs still make them, and a
            closed leaderboard returns an empty list. Both are allowed; see{' '}
            <TextLink href={`#${anchors.recomputes}`}>recomputes</TextLink>.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.seeds} title="Seeds">
        <Prose>
          <p>
            <Code>{boardSeed}</Code> seeds users and board events, <Code>{appSeed}</Code> features
            and their traffic, so the board is identical at every scale. The schedule and expected
            states are built before the run; nothing random happens while it is timed.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.checkpoints} title="Checkpoints">
        <Prose>
          <p>
            {secondsText(checkpointDelayMs)} after each filter or sort change the run pauses{' '}
            {checkpointPauseMs} ms, untimed, and compares every view with the expected one: at{' '}
            {listText(checkpoints.map(secondsOf))} s (the round marks under the ramp), plus a final
            check.
          </p>
        </Prose>
      </SubSection>
    </MethodSection>
  )
}
