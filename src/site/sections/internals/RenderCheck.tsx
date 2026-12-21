import type { Palette } from '../../palette/palette.ts'
import { CheckLine } from './CheckLine.tsx'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import { hasCleanRendersAcrossScales, rendersAcrossScalesText } from './renderAgreement.ts'

type RenderCheckProps = {
  shown: readonly ScaleColumns[]
  palette: Palette
}

export function RenderCheck({ shown, palette }: RenderCheckProps) {
  return (
    <CheckLine isOk={hasCleanRendersAcrossScales(shown)} label="Renders">
      {rendersAcrossScalesText(shown, (technology) => palette.of(technology).label)}
    </CheckLine>
  )
}
