import type { ReactNode } from 'react'
import type { RootRef } from './viewProps.ts'

type LeaderboardViewProps = { rootRef: RootRef; isEmpty: boolean; children: ReactNode }

export function LeaderboardView({ rootRef, isEmpty, children }: LeaderboardViewProps) {
  return (
    <div
      ref={rootRef}
      className="flex h-[156px] flex-col gap-1.5 rounded-2xl border border-board-rule bg-board-panel p-3"
    >
      <h3 className="text-sm font-semibold">Leaderboard</h3>
      {isEmpty ? (
        <p className="text-board-ink-dim">Closed</p>
      ) : (
        <ol className="flex flex-col gap-0.5">{children}</ol>
      )}
    </div>
  )
}
