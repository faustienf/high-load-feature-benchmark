import { maxSeverity } from '../../analysis/severity.ts'

export type HeatChipStyle = {
  backgroundColor: string
  color: string
}

export const heatGradient =
  'linear-gradient(to right in oklab, var(--color-heat-0), var(--color-heat-1), var(--color-heat-2), var(--color-heat-3), var(--color-heat-4))'

function clampSeverity(severity: number) {
  return Math.min(maxSeverity, Math.max(0, severity))
}

export function heatVar(stop: number) {
  return `var(--color-heat-${stop})`
}

export function onHeatVar(stop: number) {
  return `var(--color-on-heat-${stop})`
}

export function heatStopOf(severity: number) {
  return Math.round(clampSeverity(severity))
}

export function heatFill(severity: number) {
  const clamped = clampSeverity(severity)
  const lower = Math.min(Math.floor(clamped), maxSeverity - 1)
  const upperPercent = Math.round((clamped - lower) * 1000) / 10
  return `color-mix(in oklab, ${heatVar(lower)}, ${heatVar(lower + 1)} ${upperPercent}%)`
}

export function heatChipAt(stop: number): HeatChipStyle {
  return { backgroundColor: heatVar(stop), color: onHeatVar(stop) }
}

export function heatChipFor(printedSeverity: string): HeatChipStyle {
  return heatChipAt(heatStopOf(Number(printedSeverity)))
}
