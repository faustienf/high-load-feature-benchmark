import { defaultRepeats, defaultScenario, maxScale, wholeSecondsOf } from '../../core/scenario.ts'
import { compactCount, subscriptionCount } from '../data/scaleText.ts'
import { ArrowRightIcon } from '../ui/icons.tsx'
import { PageTitle } from '../ui/PageTitle.tsx'
import { Panel } from '../ui/Panel.tsx'
import { RateRamp } from '../ui/RateRamp.tsx'
import { TextLink } from '../ui/TextLink.tsx'
import { LibraryName } from '../palette/LibraryName.tsx'
import { useShownPass } from './data/passData.ts'
import { eventCountsAt } from './facts/scheduleFacts.ts'
import { Stat } from './prose.tsx'

function LibraryCount() {
  const shown = useShownPass()
  if (shown.status !== 'ready') {
    return <Stat value="…" label="libraries" detail="from the published pass" />
  }
  const { technologies, passTechnologies } = shown.value
  const detail =
    technologies.length === passTechnologies.length
      ? 'one port each'
      : `shown of ${passTechnologies.length} in the pass`
  return <Stat value={technologies.length} label="libraries" detail={detail} />
}

function LibraryList() {
  const shown = useShownPass()
  if (shown.status !== 'ready') return <p className="min-h-6" />
  if (shown.value.technologies.length === 0) {
    return (
      <p className="min-h-6 text-sm text-ink-muted">
        No libraries shown: the library filter on the results page hides every library.
      </p>
    )
  }
  return (
    <ul
      aria-label="Libraries compared"
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm leading-6"
    >
      {shown.value.technologies.map((technology) => (
        <li key={technology} data-tech={technology}>
          <LibraryName technology={technology} />
        </li>
      ))}
    </ul>
  )
}

export function MethodologyHero() {
  const { durationMs, startScoreRate, endScoreRate, userCount } = defaultScenario
  return (
    <section aria-labelledby="methodology-title" className="space-y-3 sm:space-y-4">
      <div className="space-y-1.5 sm:space-y-2">
        <PageTitle id="methodology-title">How the benchmark works</PageTitle>
        <p className="max-w-[68ch] text-[0.9375rem] leading-7 text-pretty text-ink-muted">
          Every library drives the same live board with the same scripted events, inside a large app
          that shares its store.{' '}
          <TextLink look="action" href={import.meta.env.BASE_URL} className="whitespace-nowrap">
            See the results
            <ArrowRightIcon />
          </TextLink>
        </p>
      </div>
      <Panel title="Key numbers" titleAs="hidden" size="caption" bodyClassName="p-3 sm:p-4">
        <dl
          aria-label="Key numbers"
          className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-3"
        >
          <Stat
            value={`${wholeSecondsOf(durationMs)} s`}
            label="ramp per run"
            detail={`${compactCount(eventCountsAt(1).total)}–${compactCount(eventCountsAt(maxScale).total)} events`}
          />
          <Stat
            value={<RateRamp startRate={startScoreRate} endRate={endScoreRate} />}
            label="score events"
            detail="per second"
          />
          <Stat
            value={compactCount(userCount)}
            label="users on the board"
            detail="the same in every run"
          />
          <Stat
            value={maxScale}
            label="app scales"
            detail={`${subscriptionCount(1)}–${subscriptionCount(maxScale)} subscriptions`}
          />
          <Stat value={defaultRepeats} label="runs per cell" detail="one library at one scale" />
          <LibraryCount />
        </dl>
        <div className="mt-3 border-t border-line pt-3 sm:mt-4">
          <LibraryList />
        </div>
      </Panel>
    </section>
  )
}
