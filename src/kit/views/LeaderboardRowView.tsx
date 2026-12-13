import { formatCount } from './viewProps.ts'
import type { ViewProps } from './viewProps.ts'

export function LeaderboardRowView({ view, rootRef }: ViewProps<'leaderboardRow'>) {
  return (
    <li>
      <div ref={rootRef} className="-mx-1 flex items-center gap-2 rounded-lg px-1 py-px">
        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-board-brand-soft text-[0.625rem] font-semibold text-board-brand tabular-nums">
          {view.rank}
        </span>
        <span className="min-w-0 flex-1 truncate">{view.name}</span>
        <span className="font-semibold tabular-nums">{formatCount(view.score)}</span>
      </div>
    </li>
  )
}
