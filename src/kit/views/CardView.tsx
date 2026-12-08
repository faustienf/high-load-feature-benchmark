import { PresenceDot } from './MetricViews.tsx'
import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

export function CardView({ view, rootRef }: ViewProps<'card'>) {
  const frame = view.isSelected ? 'border-accent bg-accent-soft' : 'border-line bg-surface-raised'
  return (
    <div ref={rootRef} className={`flex flex-col gap-0.5 rounded-md border px-2 py-1.5 ${frame}`}>
      <span className="truncate font-medium">{view.name}</span>
      <span className="flex items-center gap-1 tabular-nums">
        <PresenceDot presence={view.presence} />
        {formatCount(view.score)}
      </span>
      <span className={view.isFollowed ? 'text-accent' : 'invisible'}>Following</span>
    </div>
  )
}
