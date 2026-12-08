import type { ReactNode } from 'react'
import type { RootRef } from './viewProps.ts'

type LeaderboardViewProps = { rootRef: RootRef; isEmpty: boolean; children: ReactNode }

export function LeaderboardView({ rootRef, isEmpty, children }: LeaderboardViewProps) {
  return (
    <div
      ref={rootRef}
      className="flex h-[156px] flex-col gap-1 rounded-lg border border-line bg-surface p-2"
    >
      <h3 className="font-semibold">Leaderboard</h3>
      {isEmpty ? (
        <p className="text-ink-muted">Closed</p>
      ) : (
        <ol className="flex flex-col gap-0.5">{children}</ol>
      )}
    </div>
  )
}
