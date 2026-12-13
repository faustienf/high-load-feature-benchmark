import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import {
  buildUserCountSweep,
  isSweepComparable,
  userCountSweepScale,
} from '../../../analysis/userCountSweep.ts'
import type { PublishedPass } from '../../data/publishedData.ts'
import { retryUserCountScenarios, useUserCountScenarios } from '../../data/resultsData.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { userCountSweepCpu } from '../../data/scenarioChoice.ts'
import { listText } from '../../format/listText.ts'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Button } from '../../ui/Button.tsx'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import { NarrowUserCountCharts, WideUserCountCharts } from './UserCountCharts.tsx'
import {
  growthMetricsWithSlope,
  measuredUserCountMetrics,
  unmeasuredUserCountMetrics,
} from './userCountMetrics.ts'

const { id, title } = resultsSections.usersCount

const userCountText = new Intl.NumberFormat('en-US')

const sweepConditions = `scale ${userCountSweepScale}`

function userCountsText(userCounts: readonly number[]) {
  return listText(userCounts.map((userCount) => userCountText.format(userCount)))
}

function leadFor(sweep: UserCountSweep | null) {
  const board =
    sweep === null || !isSweepComparable(sweep)
      ? `The same board with fewer and more users, at ${sweepConditions}.`
      : `The same board with ${userCountsText(sweep.userCounts)} users, at ${sweepConditions}.`
  return (
    <>
      {board} Measured at CPU ×{userCountSweepCpu} only, so the CPU switch does not change this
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
      : `This pass measured the board at ${userCountsText(sweep.userCounts)} users only.`
  return (
    <EmptyState title="Not enough user counts to compare">
      {measured} Growth and these charts need runs at two user counts or more.
    </EmptyState>
  )
}

type SweepBodyProps = {
  sweep: UserCountSweep
  visibleTechnologies: readonly string[]
  palette: Palette
}

function SweepBody({ sweep, visibleTechnologies, palette }: SweepBodyProps) {
  const isWide = useMediaQuery('wide')
  const unmeasured = unmeasuredUserCountMetrics(sweep.rows)
  const chartProps = {
    userCounts: sweep.userCounts,
    rows: sweep.rows.filter((row) => visibleTechnologies.includes(row.technology)),
    passRows: sweep.rows,
    metrics: measuredUserCountMetrics(sweep.rows),
    growthMetrics: growthMetricsWithSlope(sweep.userCounts, sweep.rows),
    palette,
  }
  return (
    <div className="space-y-4">
      {isWide ? <WideUserCountCharts {...chartProps} /> : <NarrowUserCountCharts {...chartProps} />}
      {unmeasured.length === 0 ? null : (
        <p className="text-sm text-ink-muted">
          Not measured in this pass: {listText(unmeasured.map((metric) => metric.title))}.
        </p>
      )}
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
