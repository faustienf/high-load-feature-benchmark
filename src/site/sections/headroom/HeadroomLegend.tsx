import { TimedOutIcon } from '../../ui/icons.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { BandChip, SingleRunMark, UncertainMark } from './BandChip.tsx'
import { bandTexts, headroomBands } from './headroomBands.ts'

export type LegendMarks = {
  hasLostEvents: boolean
  hasUncertainBand: boolean
  hasSingleRun: boolean
  hasTimedOut: boolean
}

export function HeadroomLegend({
  hasLostEvents,
  hasUncertainBand,
  hasSingleRun,
  hasTimedOut,
}: LegendMarks) {
  const hasMarks = hasLostEvents || hasUncertainBand || hasSingleRun || hasTimedOut
  return (
    <div className="space-y-2 text-xs text-ink-muted">
      <ul
        aria-label="Bands by load"
        className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:flex sm:flex-wrap sm:items-center"
      >
        {headroomBands.map((band) => (
          <li key={band} className="inline-flex items-center gap-1.5">
            <BandChip band={band} text="short" />
            <span>{bandTexts[band].room}</span>
          </li>
        ))}
      </ul>
      {hasMarks ? (
        <ul aria-label="Marks" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {hasLostEvents ? (
            <li className="inline-flex items-center gap-1.5">
              <span className="font-semibold text-ink">
                %<span className="hidden sm:inline"> lost</span>
              </span>
              events not delivered by the deadline
            </li>
          ) : null}
          {hasUncertainBand ? (
            <li className="inline-flex items-center gap-1.5">
              <UncertainMark />
              runs span two bands
            </li>
          ) : null}
          {hasSingleRun ? (
            <li className="inline-flex items-center gap-1.5">
              <SingleRunMark />
              only one run has the load
            </li>
          ) : null}
          {hasTimedOut ? (
            <li className="inline-flex items-center gap-1.5">
              <TimedOutIcon className="size-3 text-ink" />
              every run timed out
            </li>
          ) : null}
        </ul>
      ) : null}
      <p>
        <MethodLink to="headroom">How the bands are set</MethodLink>
      </p>
    </div>
  )
}
