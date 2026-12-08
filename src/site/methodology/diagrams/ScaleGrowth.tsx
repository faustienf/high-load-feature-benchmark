import { useState } from 'react'
import { getAppSize } from '../../../core/appLoad.ts'
import type { AppSize } from '../../../core/appLoad.ts'
import { maxScale, scales } from '../../../core/scenario.ts'
import { Segmented } from '../../ui/Segmented.tsx'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import { eventCountsAt } from '../facts/scheduleFacts.ts'
import { percentOf } from './cssShare.ts'

type SizeKey = keyof AppSize

const sizeRows: ReadonlyArray<{ key: SizeKey; label: string }> = [
  { key: 'features', label: 'Features' },
  { key: 'components', label: 'Hidden components' },
  { key: 'subscriptions', label: 'Subscriptions' },
  { key: 'sideEffects', label: 'Side effects' },
]

function AppSizeTiles({ scale }: { scale: number }) {
  const perScale = getAppSize(1)
  const size = getAppSize(scale)
  return (
    <dl className="grid max-w-2xl grid-cols-2 gap-1.5 sm:grid-cols-4">
      {sizeRows.map((row) => (
        <div key={row.key} className="rounded-lg border border-line px-3 py-1.5">
          <dt className="text-xs text-ink-muted">{row.label}</dt>
          <dd className="text-base leading-6 font-semibold tabular-nums">
            {countText(size[row.key])}
          </dd>
          <dd className="text-xs text-ink-muted tabular-nums">
            +{countText(perScale[row.key])} per scale
          </dd>
        </div>
      ))}
    </dl>
  )
}

function appEventsAddedAt(step: number) {
  return eventCountsAt(step).app - (step === 1 ? 0 : eventCountsAt(step - 1).app)
}

const appEventsPerScale = scales.map(appEventsAddedAt)

type EventSegmentProps = { isOn: boolean; share: number; step: number }

function EventSegment({ isOn, share, step }: EventSegmentProps) {
  return (
    <span
      className={`grid min-w-0 place-items-center overflow-hidden rounded-[3px] text-[0.6875rem] font-medium whitespace-nowrap tabular-nums motion-safe:transition-colors ${isOn ? 'bg-accent-soft text-accent ring-1 ring-accent/40 ring-inset' : 'border border-dashed border-line-strong text-ink-muted'}`}
      style={{ width: percentOf(share) }}
    >
      <span>
        <span className="hidden sm:inline">scale </span>
        {step}
      </span>
    </span>
  )
}

function EventsRow({ scale }: { scale: number }) {
  const largest = eventCountsAt(maxScale)
  const boardEvents = largest.score + largest.board
  return (
    <div className="max-w-2xl space-y-1">
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">Events per run</span>
        <span className="tabular-nums">
          <span className="font-semibold">{countText(eventCountsAt(scale).total)}</span>
          <span className="text-ink-muted"> at scale {scale}</span>
        </span>
      </p>
      <div aria-hidden="true" className="flex h-7 gap-0.5">
        <span
          className="grid min-w-0 place-items-center overflow-hidden rounded-[3px] bg-surface-raised text-[0.6875rem] font-medium whitespace-nowrap text-ink ring-1 ring-line-strong ring-inset"
          style={{ width: percentOf(boardEvents / largest.total) }}
        >
          board {countText(boardEvents)}
        </span>
        {appEventsPerScale.map((added, index) => (
          <EventSegment
            key={scales[index]}
            isOn={index < scale}
            share={added / largest.total}
            step={index + 1}
          />
        ))}
      </div>
    </div>
  )
}

export function ScaleGrowth() {
  const [scale, setScale] = useState(maxScale)
  return (
    <figure className="space-y-3">
      <Segmented
        label="App scale"
        prefix="Scale"
        options={scales.map((value) => ({ value, label: String(value) }))}
        value={scale}
        onChange={setScale}
      />
      <AppSizeTiles scale={scale} />
      <EventsRow scale={scale} />
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Each scale adds about the same block of app events again:{' '}
        {listText(appEventsPerScale.map((added) => `+${countText(added)}`))}. Board events stay
        fixed; only the app’s traffic grows.
      </figcaption>
    </figure>
  )
}
