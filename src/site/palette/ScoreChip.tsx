import type { Score } from '../../analysis/scoreboard.ts'
import { formatScore } from '../../analysis/scoreboard.ts'
import { heatChipFor } from './heat.ts'

const chipSizes = {
  large: 'px-1.5 text-base',
  main: 'min-w-10 px-1.5 py-0.5 text-sm',
  item: 'min-w-9 px-1 text-sm',
  small: 'min-w-8 px-1 text-xs leading-5',
} as const

type ScoreChipProps = {
  score: Score | null
  size?: keyof typeof chipSizes
}

export function ScoreChip({ score, size = 'main' }: ScoreChipProps) {
  if (score === null) {
    return (
      <span
        className={`inline-grid place-items-center text-ink-muted ring-1 ring-line-strong ring-inset ${chipSizes[size]}`}
      >
        <span aria-hidden="true">–</span>
        <span className="sr-only">no Score</span>
      </span>
    )
  }
  const printed = formatScore(score)
  return (
    <span
      className={`inline-grid place-items-center font-bold ${chipSizes[size]}`}
      style={heatChipFor(printed)}
    >
      <span className="sr-only">Score </span>
      {printed}
    </span>
  )
}
