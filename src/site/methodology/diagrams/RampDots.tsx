import { useId } from 'react'
import type { EventGroup } from '../facts/scheduleFacts.ts'
import type { DotColumn } from './rampDots.ts'
import { dotPath, dotRows } from './rampDots.ts'

const dotStroke = {
  fill: 'none',
  strokeDasharray: '0 1',
  strokeLinecap: 'round',
} as const

const guideStroke = {
  fill: 'none',
  strokeDasharray: '0 1',
  strokeLinecap: 'round',
  strokeWidth: 0.24,
} as const

const dotSizes = {
  score: 0.78,
  board: 0.78,
  feature: 0.42,
} as const satisfies Readonly<Record<EventGroup, number>>

const boardHoleSize = 0.38

const gridDotSize = 0.24

const guideRowsBelow = 6

const guidesDownToMarkers = 'overflow-visible [clip-path:inset(0_0_-1.125rem)]'

type GroupDotsProps = {
  columns: readonly (DotColumn | null)[]
  dotsPerSecond: number
  isSelected?: boolean
  scoreStroke?: string
}

function GroupDots({ columns, dotsPerSecond, isSelected = false, scoreStroke }: GroupDotsProps) {
  const pathOf = (group: EventGroup) =>
    dotPath(
      columns.map((column) => column?.[group] ?? null),
      dotsPerSecond,
    )
  const board = pathOf('board')
  return (
    <>
      <path
        {...dotStroke}
        d={pathOf('feature')}
        strokeWidth={dotSizes.feature}
        className={isSelected ? 'stroke-accent' : 'stroke-ink-muted'}
      />
      <path
        {...dotStroke}
        d={board}
        strokeWidth={dotSizes.board}
        className={isSelected ? 'stroke-accent' : 'stroke-ink-muted'}
      />
      <path {...dotStroke} d={board} strokeWidth={boardHoleSize} className="stroke-canvas" />
      <path
        {...dotStroke}
        d={pathOf('score')}
        strokeWidth={dotSizes.score}
        stroke={scoreStroke}
        className={isSelected ? 'stroke-accent' : undefined}
      />
    </>
  )
}

type RampDotsProps = {
  columns: readonly DotColumn[]
  selected: number
  checkpointShares: readonly number[]
  dotsPerSecond: number
  className?: string
}

export function RampDots({
  columns,
  selected,
  checkpointShares,
  dotsPerSecond,
  className = '',
}: RampDotsProps) {
  const fadeId = useId()
  const width = columns.length * dotsPerSecond
  const selectedX = (selected + 0.5) * dotsPerSecond
  const selectedTop = dotRows - (columns[selected]?.score.to ?? 0)
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${dotRows}`}
      className={`relative h-auto w-full forced-color-adjust-none ${guidesDownToMarkers} ${className}`}
    >
      <defs>
        <linearGradient
          id={fadeId}
          gradientUnits="userSpaceOnUse"
          x1={0}
          x2={0}
          y1={dotRows}
          y2={0}
        >
          <stop offset="10%" className="[stop-color:var(--color-part-3)]" />
          <stop offset="70%" className="[stop-color:var(--color-ink)]" />
        </linearGradient>
      </defs>
      <path
        {...dotStroke}
        d={dotPath(
          columns.map((column) => ({ from: column.score.to, to: dotRows })),
          dotsPerSecond,
        )}
        strokeWidth={gridDotSize}
        className="stroke-line-strong/75"
      />
      <path
        {...guideStroke}
        d={checkpointShares
          .map((share) => `M${share * width} ${dotRows + guideRowsBelow}V0.5`)
          .join('')}
        className="stroke-ink-muted/60"
      />
      <path
        {...guideStroke}
        d={`M${selectedX} ${dotRows + guideRowsBelow - 0.5}V${dotRows}M${selectedX} ${selectedTop - 0.5}V0`}
        className="stroke-accent"
      />
      <GroupDots
        columns={columns.map((column, index) => (index === selected ? null : column))}
        dotsPerSecond={dotsPerSecond}
        scoreStroke={`url(#${fadeId})`}
      />
      <GroupDots
        columns={columns.map((column, index) => (index === selected ? column : null))}
        dotsPerSecond={dotsPerSecond}
        isSelected
      />
    </svg>
  )
}
