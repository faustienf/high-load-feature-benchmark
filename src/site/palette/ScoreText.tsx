import type { ReactNode } from 'react'
import type { Score } from '../../analysis/scoreboard.ts'
import { formatScore } from '../../analysis/scoreboard.ts'
import { heatInkFor } from './heat.ts'

function Bracketed({ children }: { children: ReactNode }) {
  return (
    <>
      <span aria-hidden="true">[</span>
      {children}
      <span aria-hidden="true">]</span>
    </>
  )
}

type ScoreTextProps = {
  score: Score | null
  className?: string
}

export function ScoreText({ score, className = '' }: ScoreTextProps) {
  if (score === null) {
    return (
      <span className={`whitespace-nowrap text-ink-muted ${className}`}>
        <Bracketed>
          <span aria-hidden="true">–</span>
        </Bracketed>
        <span className="sr-only">no Score</span>
      </span>
    )
  }
  const printed = formatScore(score)
  return (
    <span className={`font-bold whitespace-nowrap ${className}`} style={heatInkFor(printed)}>
      <span className="sr-only">Score </span>
      <Bracketed>{printed}</Bracketed>
    </span>
  )
}
