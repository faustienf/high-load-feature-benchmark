import { PresenceDot } from './MetricViews.tsx'
import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

export function SelectedView({ view, rootRef }: ViewProps<'selected'>) {
  return (
    <div
      ref={rootRef}
      className="flex h-[124px] flex-col gap-1 rounded-lg border border-line bg-surface p-2"
    >
      <h3 className="font-semibold">Selected</h3>
      {view === null ? (
        <p className="text-ink-muted">Nobody selected</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          <dt className="text-ink-muted">Name</dt>
          <dd className="truncate font-medium">{view.name}</dd>
          <dt className="text-ink-muted">Presence</dt>
          <dd className="flex items-center gap-1">
            <PresenceDot presence={view.presence} />
            {view.presence}
          </dd>
          <dt className="text-ink-muted">Score</dt>
          <dd className="tabular-nums">{formatCount(view.score)}</dd>
          <dt className="text-ink-muted">Following</dt>
          <dd>{view.isFollowed ? 'yes' : 'no'}</dd>
        </dl>
      )}
    </div>
  )
}
