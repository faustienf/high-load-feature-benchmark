import { PresenceDot } from './MetricViews.tsx'
import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

export function CardView({ view, rootRef }: ViewProps<'card'>) {
  const fill = view.isSelected
    ? 'border-board-brand bg-board-brand-soft'
    : 'border-transparent bg-board-card'
  const name = view.isSelected
    ? 'truncate font-semibold text-board-brand'
    : 'truncate font-semibold'
  const following = view.isFollowed ? 'font-medium text-board-brand' : 'invisible'
  return (
    <div ref={rootRef} className={`flex flex-col gap-0.5 rounded-xl border px-2 py-1.5 ${fill}`}>
      <span className={name}>{view.name}</span>
      <span className="flex items-center gap-1.5 tabular-nums">
        <PresenceDot presence={view.presence} />
        {formatCount(view.score)}
      </span>
      <span className={following}>Following</span>
    </div>
  )
}
