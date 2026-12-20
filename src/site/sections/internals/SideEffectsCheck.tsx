import type { Palette } from '../../palette/palette.ts'
import { CheckLine } from './CheckLine.tsx'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import { hasExactSideEffectsAcrossScales, sideEffectsAcrossScalesText } from './sideEffectRuns.ts'

type SideEffectsCheckProps = {
  shown: readonly ScaleColumns[]
  palette: Palette
}

export function SideEffectsCheck({ shown, palette }: SideEffectsCheckProps) {
  return (
    <CheckLine isOk={hasExactSideEffectsAcrossScales(shown)} label="Side effects">
      {sideEffectsAcrossScalesText(shown, (technology) => palette.of(technology).label)}
    </CheckLine>
  )
}
