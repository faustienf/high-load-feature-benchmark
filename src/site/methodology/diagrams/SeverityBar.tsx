import type { ScaleUse } from '../../sections/heatmap/factorScales.ts'
import {
  barHeightLook,
  dotScaleLook,
  dotShareStyle,
  drawnLook,
  tickLook,
} from '../../ui/dotLooks.ts'
import { litDotsClip, severityBands } from './severityScale.ts'

type SeverityBarProps = { use: ScaleUse; markedShare?: number }

export function SeverityBar({ use, markedShare }: SeverityBarProps) {
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width ${dotScaleLook} ${barHeightLook} ${drawnLook}`}
    >
      {markedShare === undefined ? null : <span className="absolute inset-0 dot-field" />}
      <span
        className="absolute inset-0 dot-grid"
        style={{
          backgroundImage: severityBands(use),
          clipPath: markedShare === undefined ? undefined : litDotsClip(markedShare),
        }}
      />
      {markedShare === undefined ? null : (
        <span className={tickLook} style={dotShareStyle(markedShare)} />
      )}
    </span>
  )
}
