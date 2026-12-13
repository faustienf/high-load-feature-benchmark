import { PresenceDot } from './MetricViews.tsx'
import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

export function SelectedView({ view, rootRef }: ViewProps<'selected'>) {
  return (
    <div
      ref={rootRef}
      className="flex h-[124px] flex-col gap-1.5 rounded-2xl border border-board-rule bg-board-panel p-3"
    >
      <h3 className="text-sm font-semibold">Selected</h3>
      {view === null ? (
        <p className="text-board-ink-dim">Nobody selected</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          <dt className="text-board-ink-dim">Name</dt>
          <dd className="truncate font-semibold">{view.name}</dd>
          <dt className="text-board-ink-dim">Presence</dt>
          <dd className="flex items-center gap-1.5 capitalize">
            <PresenceDot presence={view.presence} />
            {view.presence}
          </dd>
          <dt className="text-board-ink-dim">Score</dt>
          <dd className="tabular-nums">{formatCount(view.score)}</dd>
          <dt className="text-board-ink-dim">Following</dt>
          <dd>{view.isFollowed ? 'Yes' : 'No'}</dd>
        </dl>
      )}
    </div>
  )
}
