import { defaultRepeats, defaultScenario, maxScale, wholeSecondsOf } from '../../core/scenario.ts'
import { compactCount, subscriptionCount } from '../data/scaleText.ts'
import { ArrowRightIcon } from '../ui/icons.tsx'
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
      ? 'one implementation each'
      : `shown of ${passTechnologies.length} in the pass`
  return <Stat value={technologies.length} label="libraries" detail={detail} />
}

function LibraryList() {
  const shown = useShownPass()
  if (shown.status !== 'ready') return <p className="min-h-6" />
  if (shown.value.technologies.length === 0) {
    return (
      <p className="min-h-6 text-sm text-ink-muted">No libraries selected on the results page.</p>
    )
  }
  return (
    <ul aria-label="Libraries compared" className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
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
    <section aria-labelledby="methodology-title" className="space-y-4 sm:space-y-6">
      <div className="space-y-2 sm:space-y-3">
        <h1
          id="methodology-title"
          className="max-w-3xl text-2xl font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl"
        >
          How the benchmark works
        </h1>
        <p className="max-w-[60ch] text-base text-pretty sm:text-lg">
          Every library drives the same live board with the same scripted events, inside a large app
          that shares its store.{' '}
          <TextLink look="action" href={import.meta.env.BASE_URL} className="whitespace-nowrap">
            See the results
            <ArrowRightIcon />
          </TextLink>
        </p>
      </div>
      <dl aria-label="Key numbers" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        <Stat
          value={`${wholeSecondsOf(durationMs)} s`}
          label="ramp per run"
          detail={`${compactCount(eventCountsAt(1).total)}–${compactCount(eventCountsAt(maxScale).total)} events`}
        />
        <Stat
          value={`${startScoreRate}→${endScoreRate}`}
          label="score events a second"
          detail="speeding up in a line"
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
      <LibraryList />
    </section>
  )
}
