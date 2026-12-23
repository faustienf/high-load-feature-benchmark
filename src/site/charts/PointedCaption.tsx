import { Marker } from '../palette/Marker.tsx'
import type { DotGrid, GroupLayout } from './dotLayout.ts'
import { columnStart, pitchPx } from './dotLayout.ts'
import { DotSample } from './DotSample.tsx'
import type { SampleColumn } from './DotSample.tsx'
import type { PointedReading } from './pointedReading.ts'

const medianMark = [{ filled: 1 }] as const
const highestMark = [{ filled: 0, rings: 1 }] as const

function MarkedValue({ mark, text }: { mark: readonly SampleColumn[]; text: string }) {
  return (
    <span className="flex shrink-0 items-center gap-1 font-bold text-ink tabular-nums">
      <DotSample rows={1} columns={mark} />
      {text}
    </span>
  )
}

type PointedCaptionProps = {
  grid: DotGrid
  layout: GroupLayout
  reading: PointedReading
  gutter: string
}

export function PointedCaption({ grid, layout, reading, gutter }: PointedCaptionProps) {
  const { style, scale, median, highest } = reading
  const guideLeft = (columnStart(reading, layout) + layout.dotsPerPoint / 2) * grid.pitch
  return (
    <div
      aria-hidden="true"
      data-pointed-caption=""
      className="pointer-events-none absolute bottom-full left-0 mb-1 flex leading-4 whitespace-nowrap"
      style={{ right: `calc(-1 * (${gutter}))` }}
    >
      <span className="min-w-0" style={{ width: Math.max(guideLeft - pitchPx / 2, 0) }} />
      <span className="flex max-w-full shrink-0 items-center gap-2">
        <span className="flex min-w-0 items-center gap-1 text-[0.6875rem] text-ink-muted">
          <Marker slot={style} className="size-2 shrink-0" />
          <span className="truncate">{style.label}</span>
          <span className="shrink-0">· {scale}</span>
        </span>
        {median === null ? (
          <span className="text-ink-muted">no reading</span>
        ) : (
          <MarkedValue mark={medianMark} text={median} />
        )}
        {highest === null ? null : <MarkedValue mark={highestMark} text={highest} />}
      </span>
    </div>
  )
}
