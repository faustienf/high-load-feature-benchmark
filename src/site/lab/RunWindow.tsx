import type { ReactNode, Ref } from 'react'
import type { Viewport } from '../../results/passTypes.ts'

export const runWindowBorderPx = 1
export const runWindowChromePx = 36 + 2 * runWindowBorderPx

type RunWindowProps = {
  ref?: Ref<HTMLDivElement>
  address: string | null
  frame: Viewport
  children: ReactNode
}

function WindowDots() {
  return (
    <div aria-hidden="true" className="flex shrink-0 gap-1.5">
      <span className="size-2.5 rounded-full bg-line-strong" />
      <span className="size-2.5 rounded-full bg-line-strong" />
      <span className="size-2.5 rounded-full bg-line-strong" />
    </div>
  )
}

export function RunWindow({ ref, address, frame, children }: RunWindowProps) {
  return (
    <div
      ref={ref}
      className="w-fit max-w-full scroll-mb-4 overflow-hidden rounded-lg border border-line-strong bg-surface shadow-[0_12px_32px_-16px_var(--color-scrim)]"
    >
      <div className="flex h-9 items-center gap-3 border-b border-line bg-surface-raised px-3">
        <WindowDots />
        <p
          title={address ?? undefined}
          className="mx-auto h-6 w-full max-w-xl min-w-0 truncate rounded-md bg-surface px-3 font-mono text-xs leading-6 text-ink-muted"
        >
          {address}
        </p>
        <div aria-hidden="true" className="w-[42px] shrink-0" />
      </div>
      <div className="bg-canvas" style={{ width: frame.width, height: frame.height }}>
        {children}
      </div>
    </div>
  )
}
