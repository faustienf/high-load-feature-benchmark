import { useState } from 'react'
import { getAppSize } from '../../../core/appLoad.ts'
import type { AppSize } from '../../../core/appLoad.ts'
import { maxScale, scales } from '../../../core/scenario.ts'
import { Meter } from '../../ui/Meter.tsx'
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

function AppSizeReadout({ scale }: { scale: number }) {
  const perScale = getAppSize(1)
  const size = getAppSize(scale)
  return (
    <dl className="grid max-w-md grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 text-sm leading-6 min-[25rem]:grid-cols-[minmax(0,1fr)_auto_auto]">
      {sizeRows.map((row) => (
        <div
          key={row.key}
          className="col-span-2 grid grid-cols-subgrid items-baseline min-[25rem]:col-span-3"
        >
          <dt className="text-ink-muted">{row.label}</dt>
          <dd className="text-right font-bold">{countText(size[row.key])}</dd>
          <dd className="col-span-2 -mt-1 text-right text-xs leading-5 text-ink-muted min-[25rem]:col-span-1 min-[25rem]:mt-0">
            +{countText(perScale[row.key])} per scale
          </dd>
        </div>
      ))}
    </dl>
  )
}

function featureEventsAddedAt(step: number) {
  return eventCountsAt(step).feature - (step === 1 ? 0 : eventCountsAt(step - 1).feature)
}

const featureEventsPerScale = scales.map(featureEventsAddedAt)

type EventSegmentProps = { isOn: boolean; share: number; step: number }

function EventSegment({ isOn, share, step }: EventSegmentProps) {
  return (
    <span className="flex min-w-0 flex-col gap-1" style={{ width: percentOf(share) }}>
      <Meter
        share={isOn ? 1 : 0}
        fill="var(--color-ink)"
        track="var(--color-line-strong)"
        className="h-3 w-full"
      />
      <span className={`truncate text-center ${isOn ? 'font-bold text-ink' : 'text-ink-muted'}`}>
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
    <div className="max-w-2xl space-y-1.5">
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-muted">Events per run</span>
        <span>
          <span className="font-bold">{countText(eventCountsAt(scale).total)}</span>
          <span className="text-ink-muted"> at scale {scale}</span>
        </span>
      </p>
      <div aria-hidden="true" className="flex gap-1 text-[0.6875rem] leading-4">
        <span
          className="flex min-w-0 flex-col gap-1"
          style={{ width: percentOf(boardEvents / largest.total) }}
        >
          <Meter share={1} fill="var(--color-ink-muted)" className="h-3 w-full" />
          <span className="truncate text-center text-ink">board {countText(boardEvents)}</span>
        </span>
        {featureEventsPerScale.map((added, index) => (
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
      <AppSizeReadout scale={scale} />
      <EventsRow scale={scale} />
      <figcaption className="max-w-[68ch] text-xs leading-5 text-ink-muted sm:text-sm sm:leading-6">
        Each scale adds about the same block of feature events again:{' '}
        {listText(featureEventsPerScale.map((added) => `+${countText(added)}`))}. Board events stay
        fixed; only the features’ traffic grows.
      </figcaption>
    </figure>
  )
}
