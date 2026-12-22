import type { ScoreCell } from '../../../analysis/scoreboard.ts'
import { TimedOutIcon } from '../../ui/icons.tsx'
import { lostText } from '../../format/numberText.ts'
import { lostShareOf } from './lostShare.ts'

export function CellIssueBadge({ cell }: { cell: ScoreCell | null }) {
  if (cell?.state === 'timedOut') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-heat-ink-4">
        <TimedOutIcon />
        timed out
      </span>
    )
  }
  const lost = lostShareOf(cell)
  if (lost === null) return null
  return (
    <span className="text-xs font-bold whitespace-nowrap text-heat-ink-4">
      {lostText(lost)} lost<span className="sr-only"> of the events</span>
    </span>
  )
}
