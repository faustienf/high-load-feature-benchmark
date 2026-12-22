import type { Palette } from '../../palette/palette.ts'
import { keyLineLook } from './blockLooks.ts'
import type { ScaleColumns } from './scaleDetails.ts'
import { ScaleStepFormula } from './ScaleStepFormula.tsx'
import { conditionsAcrossScales } from './runConditions.ts'

type RunConditionsProps = {
  shown: readonly ScaleColumns[]
  scales: readonly number[]
  palette: Palette
}

export function RunConditions({ shown, scales, palette }: RunConditionsProps) {
  const { sentences, hasScaleStep, notes } = conditionsAcrossScales(
    shown,
    (technology) => palette.of(technology).label,
    scales,
  )
  return (
    <p className={`max-w-prose ${keyLineLook}`}>
      {sentences.join(' ')}
      {hasScaleStep ? (
        <>
          {' '}
          <ScaleStepFormula />.
        </>
      ) : null}
      {notes.length === 0 ? null : ` ${notes.join(' ')}`}
    </p>
  )
}
