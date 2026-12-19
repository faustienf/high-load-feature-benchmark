import type { Palette } from '../../palette/palette.ts'
import type { ScaleColumns } from './internalsData.ts'
import { conditionsAcrossScales } from './runConditions.ts'

type RunConditionsProps = {
  shown: readonly ScaleColumns[]
  scales: readonly number[]
  palette: Palette
}

export function RunConditions({ shown, scales, palette }: RunConditionsProps) {
  const sentences = conditionsAcrossScales(
    shown,
    (technology) => palette.of(technology).label,
    scales,
  )
  return <p className="max-w-prose text-xs leading-5 text-ink-muted">{sentences.join(' ')}</p>
}
