import { maxSeverity } from '../../../analysis/severity.ts'

export const heatStops = Array.from({ length: maxSeverity + 1 }, (_, stop) => stop)
