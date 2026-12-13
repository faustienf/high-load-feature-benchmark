import { maxSeverity } from '../../analysis/severity.ts'
import { heatChipAt } from './heat.ts'

const heatStops = Array.from({ length: maxSeverity + 1 }, (_, stop) => stop)

export function HeatScaleKey() {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>fine</span>
      <span className="inline-flex gap-0.5">
        {heatStops.map((stop) => (
          <span
            key={stop}
            className="grid size-5 place-items-center text-[0.6875rem] leading-none font-bold"
            style={heatChipAt(stop)}
          >
            {stop}
          </span>
        ))}
      </span>
      <span>worst</span>
    </span>
  )
}
