import type { ReactNode } from 'react'
import { edgeAttributes, useScrollEdges } from './useScrollEdges.ts'

type ScrollLaneProps = {
  className?: string
  focusLabel?: string
  children: ReactNode
}

export function ScrollLane({ className, focusLabel, children }: ScrollLaneProps) {
  const { ref, edges } = useScrollEdges<HTMLDivElement>()
  const isScrollable = edges.hasBefore || edges.hasAfter
  const isFocusable = focusLabel !== undefined && isScrollable
  return (
    <div
      ref={ref}
      data-scroll-lane
      {...edgeAttributes(edges)}
      role={isFocusable ? 'region' : undefined}
      aria-label={isFocusable ? focusLabel : undefined}
      tabIndex={isFocusable ? 0 : undefined}
      className={`relative min-w-0 scrollbar-none overflow-x-auto overscroll-x-contain fade-edges-x focus-visible:-outline-offset-2 data-after:[--fade-end:1.75rem] data-before:[--fade-start:1.75rem] ${className ?? ''}`}
    >
      {children}
    </div>
  )
}
