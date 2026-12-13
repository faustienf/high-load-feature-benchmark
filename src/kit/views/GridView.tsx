import type { ReactNode } from 'react'
import type { RootRef } from './viewProps.ts'

export function GridView({ rootRef, children }: { rootRef: RootRef; children: ReactNode }) {
  return (
    <div
      ref={rootRef}
      className="h-[520px] overflow-y-auto rounded-2xl border border-board-rule bg-board-panel p-2"
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] content-start gap-1.5">
        {children}
      </div>
    </div>
  )
}
