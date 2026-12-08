import { maxSeverity } from '../../analysis/severity.ts'
import { heatGradient } from './heat.ts'

export function HeatScaleKey() {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>0 fine</span>
      <span
        aria-hidden="true"
        className="h-2.5 w-16 rounded-full ring-1 ring-line ring-inset"
        style={{ backgroundImage: heatGradient }}
      />
      <span>{maxSeverity} worst</span>
    </span>
  )
}
