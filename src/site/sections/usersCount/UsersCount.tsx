import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import {
  buildUserCountSweep,
  isSweepComparable,
  userCountSweepScale,
} from '../../../analysis/userCountSweep.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import type { PublishedPass } from '../../data/publishedData.ts'
import { retryUserCountScenarios, useUserCountScenarios } from '../../data/resultsData.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { userCountSweepCpu } from '../../data/scenarioChoice.ts'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Button } from '../../ui/Button.tsx'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { noteLook } from '../internals/internalsLooks.ts'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { EventTimeByUsers } from './EventTimeByUsers.tsx'
import { LoadByUsers } from './LoadByUsers.tsx'
import { MemoryPerUser } from './MemoryPerUser.tsx'
import { noFinishedRunNotes, noRunsNotes, shownRowsOf } from './userCountGrid.ts'
import { namedUserCountsText, usersText } from './userCountText.ts'

const { id, title } = resultsSections.usersCount

const sweepConditions = `app scale ${userCountSweepScale} and CPU ×${userCountSweepCpu}`

function leadFor(sweep: UserCountSweep | null) {
  const board =
    sweep === null || !isSweepComparable(sweep)
      ? 'fewer and more users'
      : namedUserCountsText(sweep.userCounts, sweep.userCounts)
  return (
    <>
      The same board with {board}, at {sweepConditions} only, so the CPU switch does not change this
      section. Events, ramp and app load stay the same; only{' '}
      <MethodLink to="users">the user list</MethodLink> and the rows on screen grow.
    </>
  )
}

function sweepOf(scenarios: readonly ScenarioData[], technologies: readonly string[]) {
  return buildUserCountSweep(
    scenarios.map((scenario) => ({
      userCount: scenario.scenario.userCount,
      results: scenario.results,
    })),
    technologies,
  )
}

function LoadingBody() {
  return (
    <p
      role="status"
      className="grid min-h-400 place-items-center text-sm text-ink-muted lg:min-h-340"
    >
      Loading the user-count results…
    </p>
  )
}

function ErrorBody({ message, published }: { message: string; published: PublishedPass }) {
  return (
    <div
      role="alert"
      className="grid min-h-400 grid-cols-[minmax(0,1fr)] content-center justify-items-start gap-3 lg:min-h-340"
    >
      <p className="font-bold text-bad">The user-count results did not load</p>
      <p className="text-sm break-words text-ink-muted">{message}</p>
      <Button onClick={() => retryUserCountScenarios(published)}>Try again</Button>
    </div>
  )
}

function NotComparable({ sweep }: { sweep: UserCountSweep }) {
  const measured =
    sweep.userCounts.length === 0
      ? `This pass has no runs at ${sweepConditions} yet.`
      : `This pass measured the board at ${namedUserCountsText(sweep.userCounts, sweep.userCounts)} only.`
  return (
    <EmptyState title="Not enough user counts to compare">
      {measured} The tables need runs at two user counts or more.
    </EmptyState>
  )
}

function keyMetricsUserCountOf(sweep: UserCountSweep) {
  return sweep.userCounts.includes(defaultScenario.userCount) ? defaultScenario.userCount : null
}

type SweepBodyProps = {
  sweep: UserCountSweep
  visibleTechnologies: readonly string[]
  palette: Palette
}

function SweepBody({ sweep, visibleTechnologies, palette }: SweepBodyProps) {
  if (shownRowsOf(sweep, visibleTechnologies).length === 0) {
    return (
      <EmptyState title="No user-count runs for the libraries shown">
        The libraries shown have no runs at {sweepConditions}.
      </EmptyState>
    )
  }
  const nameOf = (technology: string) => palette.of(technology).label
  const notes = [
    ...noRunsNotes(sweep, visibleTechnologies, nameOf),
    ...noFinishedRunNotes(sweep, visibleTechnologies, nameOf),
  ]
  const keyMetricsUserCount = keyMetricsUserCountOf(sweep)
  return (
    <div className="space-y-3">
      {keyMetricsUserCount === null ? null : (
        <p className="max-w-prose text-xs leading-5 text-ink-muted">
          At {usersText(keyMetricsUserCount)} these are the runs {resultsSections.keyMetrics.title}{' '}
          shows at app scale {userCountSweepScale}, CPU ×{userCountSweepCpu}; the Score reads no
          other user count.
        </p>
      )}
      {notes.length === 0 ? null : (
        <div className={noteLook}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <LoadByUsers
        sweep={sweep}
        visibleTechnologies={visibleTechnologies}
        palette={palette}
        showsScoreSentence={keyMetricsUserCount !== null}
      />
      <EventTimeByUsers
        sweep={sweep}
        visibleTechnologies={visibleTechnologies}
        palette={palette}
        keyMetricsUserCount={keyMetricsUserCount}
      />
      <MemoryPerUser sweep={sweep} visibleTechnologies={visibleTechnologies} palette={palette} />
    </div>
  )
}

export function UsersCount({ data, published, visibleTechnologies, palette }: SectionProps) {
  const scenarios = useUserCountScenarios(published)
  const sweep = scenarios.status === 'ready' ? sweepOf(scenarios.value, data.technologies) : null

  function renderBody() {
    if (scenarios.status === 'error') {
      return <ErrorBody message={scenarios.message} published={published} />
    }
    if (sweep === null) return <LoadingBody />
    if (!isSweepComparable(sweep)) return <NotComparable sweep={sweep} />
    return <SweepBody sweep={sweep} visibleTechnologies={visibleTechnologies} palette={palette} />
  }

  return (
    <ResultsSection id={id} title={title} lead={leadFor(sweep)}>
      {renderBody()}
    </ResultsSection>
  )
}
