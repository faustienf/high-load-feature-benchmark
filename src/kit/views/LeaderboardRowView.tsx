import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

export function LeaderboardRowView({ view, rootRef }: ViewProps<'leaderboardRow'>) {
  return (
    <li>
      <div ref={rootRef} className="flex items-baseline gap-2 rounded px-1">
        <span className="w-4 text-ink-muted tabular-nums">{view.rank}</span>
        <span className="min-w-0 flex-1 truncate">{view.name}</span>
        <span className="font-semibold tabular-nums">{formatCount(view.score)}</span>
      </div>
    </li>
  )
}
