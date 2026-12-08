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
      className="flex w-[980px] flex-col gap-2 rounded-xl border border-line bg-canvas p-3 text-xs text-ink [overflow-anchor:none]"
    >
      <header className="flex items-stretch gap-2">
        <div className="flex flex-1 items-stretch gap-2">{metrics}</div>
        <div className="flex items-stretch gap-2">{tickers}</div>
      </header>
      {filters}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{grid}</div>
        <aside className="flex w-[248px] shrink-0 flex-col gap-2">{aside}</aside>
      </div>
      {app}
    </div>
  )
}
