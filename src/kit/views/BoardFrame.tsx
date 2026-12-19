import type { ReactNode } from 'react'
import type { RootRef } from './viewProps.ts'

type BoardFrameProps = {
  rootRef: RootRef
  metrics: ReactNode
  tickers: ReactNode
  filters: ReactNode
  grid: ReactNode
  aside: ReactNode
  app: ReactNode
}

export const boardWidthPx = 980

export function BoardFrame({
  rootRef,
  metrics,
  tickers,
  filters,
  grid,
  aside,
  app,
}: BoardFrameProps) {
  return (
    <div
      ref={rootRef}
      data-board
      className="flex w-[980px] flex-col gap-2 rounded-2xl border border-board-rule bg-board-bg p-3 font-board text-xs text-board-ink [overflow-anchor:none]"
    >
      <header className="flex items-stretch gap-2">{metrics}</header>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">{filters}</div>
        <div className="flex shrink-0 items-center gap-2">{tickers}</div>
      </div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{grid}</div>
        <aside className="flex w-[248px] shrink-0 flex-col gap-2">{aside}</aside>
      </div>
      {app}
    </div>
  )
}
