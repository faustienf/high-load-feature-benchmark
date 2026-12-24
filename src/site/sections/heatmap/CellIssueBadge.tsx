import type { ScoreCell } from '../../../analysis/scoreboard.ts'
import { severityText } from '../../format/severityText.ts'
import { heatInkFor } from '../../palette/heat.ts'
import { TimedOutIcon } from '../../ui/icons.tsx'
import { lostText } from '../../format/numberText.ts'
import { factorSeverityOf } from './heatmapLook.ts'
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
  if (cell === null || lost === null) return null
  const severity = factorSeverityOf(cell.blocks, 'lostEvents')
  return (
    <span
      className="text-xs font-bold whitespace-nowrap"
      style={severity === null ? undefined : heatInkFor(severityText(severity))}
    >
      {lostText(lost)} lost<span className="sr-only"> of the events</span>
    </span>
  )
}
