import type { ReactNode } from 'react'
import type { Presence } from '../../core/types.ts'
import { formatCount } from './viewProps.ts'
import type { RootRef, ViewProps } from './viewProps.ts'

const presenceDotClass: Readonly<Record<Presence, string>> = {
  available: 'bg-ok',
  away: 'bg-warn',
  offline: 'bg-line-strong',
}

export function PresenceDot({ presence }: { presence: Presence }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-2 shrink-0 rounded-full ${presenceDotClass[presence]}`}
    />
  )
}

function MetricTile({
  rootRef,
  label,
  children,
}: {
  rootRef: RootRef
  label: string
  children: ReactNode
}) {
  return (
    <div ref={rootRef} className="flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5">
      <span className="text-ink-muted">{label}</span>
      <span className="font-semibold tabular-nums">{children}</span>
    </div>
  )
}

export function PresenceCountsView({ view, rootRef }: ViewProps<'presenceCounts'>) {
  return (
    <div ref={rootRef} className="flex items-center gap-3 rounded-lg bg-surface px-2.5 py-1.5">
      <span className="flex items-center gap-1 tabular-nums">
        <PresenceDot presence="available" />
        {formatCount(view.available)} available
      </span>
      <span className="flex items-center gap-1 tabular-nums">
        <PresenceDot presence="away" />
        {formatCount(view.away)} away
      </span>
      <span className="flex items-center gap-1 tabular-nums">
        <PresenceDot presence="offline" />
        {formatCount(view.offline)} offline
      </span>
    </div>
  )
}

export function TotalScoreView({ view, rootRef }: ViewProps<'totalScore'>) {
  return (
    <MetricTile rootRef={rootRef} label="Total score">
      {formatCount(view.value)}
    </MetricTile>
  )
}

export function FollowedOnlineView({ view, rootRef }: ViewProps<'followedOnline'>) {
  return (
    <MetricTile rootRef={rootRef} label="Following online">
      {formatCount(view.value)}
    </MetricTile>
  )
}

export function VisibleStatsView({ view, rootRef }: ViewProps<'visibleStats'>) {
  return (
    <MetricTile rootRef={rootRef} label="Shown">
      {formatCount(view.count)} · avg {formatCount(view.averageScore)}
    </MetricTile>
  )
}

export function BadgeView({ view, rootRef }: ViewProps<'badge'>) {
  return (
    <div
      ref={rootRef}
      className="flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-1.5"
    >
      <span className="text-ink-muted">Unread</span>
      <span className="rounded-full bg-accent px-1.5 font-semibold text-surface tabular-nums">
        {formatCount(view.unread)}
      </span>
    </div>
  )
}

function clockText(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function ClockView({ view, rootRef }: ViewProps<'clock'>) {
  return (
    <MetricTile rootRef={rootRef} label="Clock">
      {clockText(view.seconds)}
    </MetricTile>
  )
}
