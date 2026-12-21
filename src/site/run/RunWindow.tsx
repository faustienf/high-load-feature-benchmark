import type { ReactNode } from 'react'
import type { Viewport } from '../../results/passTypes.ts'

const titleBarPx = 36
export const runWindowBorderPx = 1
export const runWindowChromePx = titleBarPx + 2 * runWindowBorderPx

type RunWindowProps = {
  address: string | null
  frame: Viewport
  children: ReactNode
}

export function RunWindow({ address, frame, children }: RunWindowProps) {
  return (
    <div className="w-fit max-w-full overflow-hidden border border-line-strong scheme-dark">
      <div className="flex h-9 min-w-0 items-center gap-3 bg-surface-raised px-3 text-xs text-ink contain-inline-size">
        <p title={address ?? undefined} className="min-w-0 flex-1 truncate">
          {address}
        </p>
        <span className="shrink-0 text-ink-muted">
          {frame.width} × {frame.height}
        </span>
      </div>
      <div className="bg-canvas scheme-light" style={{ width: frame.width, height: frame.height }}>
        {children}
      </div>
    </div>
  )
}
