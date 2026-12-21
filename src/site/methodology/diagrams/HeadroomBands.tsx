import type { HeadroomBand } from '../../../analysis/headroom.ts'
import { bandForLoad, headroomLoadLimits } from '../../../analysis/headroom.ts'
import { bandRooms } from '../../data/headroomBands.ts'
import { heatChipAt, heatVar } from '../../palette/heat.ts'

const fullLoad = 100

const labeledBandWidth = 15

type BandRow = { band: HeadroomBand; name: string; from: number; to: number; rule: string }

const limits = headroomLoadLimits

const bandRows: readonly BandRow[] = [
  { band: 'large', name: 'Large', from: 0, to: limits.large, rule: `≤ ${limits.large}%` },
  {
    band: 'medium',
    name: 'Medium',
    from: limits.large,
    to: limits.medium,
    rule: `≤ ${limits.medium}%`,
  },
  {
    band: 'small',
    name: 'Small',
    from: limits.medium,
    to: limits.small,
    rule: `≤ ${limits.small}%`,
  },
  {
    band: 'minimal',
    name: 'Minimal',
    from: limits.small,
    to: limits.minimal,
    rule: `< ${limits.minimal}%`,
  },
  {
    band: 'saturated',
    name: 'Saturated',
    from: limits.minimal,
    to: fullLoad,
    rule: `≥ ${limits.minimal}%, or lost events, or every run timed out`,
  },
]

function share(value: number) {
  return `${(value / fullLoad) * 100}%`
}

function nameOf(band: HeadroomBand) {
  return bandRows.find((row) => row.band === band)?.name ?? band
}

type HeadroomBandsProps = { uncertain: { lowestLoad: number; highestLoad: number } }

export function HeadroomBands({ uncertain }: HeadroomBandsProps) {
  const boundaries = bandRows.slice(1).map((row) => row.from)
  const low = bandForLoad(uncertain.lowestLoad)
  const high = bandForLoad(uncertain.highestLoad)
  return (
    <figure className="max-w-2xl space-y-3">
      <div aria-hidden="true" className="space-y-1">
        <div className="relative h-7 text-[0.6875rem] leading-4">
          <span
            className="absolute bottom-0 h-3 border-x-2 border-t-2 border-ink"
            style={{
              left: share(uncertain.lowestLoad),
              width: share(uncertain.highestLoad - uncertain.lowestLoad),
            }}
          />
          <span
            className="absolute top-0 -translate-x-1/2 font-bold whitespace-nowrap"
            style={{ left: share((uncertain.lowestLoad + uncertain.highestLoad) / 2) }}
          >
            {uncertain.lowestLoad}–{uncertain.highestLoad}%: uncertain
          </span>
        </div>
        <div className="flex h-7 gap-0.5 overflow-hidden">
          {bandRows.map((row, stop) => (
            <span
              key={row.band}
              className="grid min-w-0 place-items-center overflow-hidden text-[0.6875rem] font-bold whitespace-nowrap"
              style={{ width: share(row.to - row.from), ...heatChipAt(stop) }}
            >
              {row.to - row.from >= labeledBandWidth ? (
                <span className="hidden sm:inline">{row.name}</span>
              ) : null}
            </span>
          ))}
        </div>
        <div className="relative h-4 text-[0.6875rem] leading-4 text-ink-muted">
          <span className="absolute left-0">0%</span>
          {boundaries.map((boundary) => (
            <span
              key={boundary}
              className="absolute -translate-x-1/2"
              style={{ left: share(boundary) }}
            >
              {boundary}
            </span>
          ))}
        </div>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 text-sm leading-6">
        {bandRows.map((row, stop) => (
          <div key={row.band} className="contents">
            <dt className="flex h-6 items-center gap-2 font-bold">
              <span
                aria-hidden="true"
                className="size-3 shrink-0"
                style={{ backgroundColor: heatVar(stop) }}
              />
              {row.name}
            </dt>
            <dd className="text-ink-muted">
              load {row.rule} · <span className="whitespace-nowrap">{bandRooms[row.band]}</span>
            </dd>
          </div>
        ))}
      </dl>
      <figcaption className="text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        End load, the main-thread load over the last seconds of the ramp; the headroom lines are the
        heatmap’s upper load anchors. Runs from {uncertain.lowestLoad}% to {uncertain.highestLoad}%
        span {nameOf(low)} and {nameOf(high)}: uncertain.
      </figcaption>
    </figure>
  )
}
