import type { EventGroup, SecondCounts } from '../facts/scheduleFacts.ts'

export const dotRows = 40

export type DotSpan = { from: number; to: number }

export type DotColumn = Readonly<Record<EventGroup, DotSpan>>

function dotsOf(count: number, eventsPerDot: number) {
  return count === 0 ? 0 : Math.max(1, Math.round(count / eventsPerDot))
}

export function dotColumnOf(second: SecondCounts, eventsPerDot: number): DotColumn {
  const total = dotsOf(second.total, eventsPerDot)
  const feature = Math.min(total, dotsOf(second.feature, eventsPerDot))
  const board = Math.min(total, feature + dotsOf(second.board, eventsPerDot))
  return {
    feature: { from: 0, to: feature },
    board: { from: feature, to: board },
    score: { from: board, to: total },
  }
}

const dashOverrun = 0.01

function dotLine(x: number, { from, to }: DotSpan) {
  return `M${x} ${dotRows - from - 0.5}V${dotRows - to + 0.5 - dashOverrun}`
}

export function dotPath(spans: readonly (DotSpan | null)[], dotsPerSecond: number) {
  return spans
    .flatMap((span, second) =>
      span === null || span.to <= span.from
        ? []
        : Array.from({ length: dotsPerSecond }, (_, dot) =>
            dotLine(second * dotsPerSecond + dot + 0.5, span),
          ),
    )
    .join('')
}
