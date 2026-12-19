import type { CSSProperties } from 'react'
import { maxSeverity } from '../../analysis/severity.ts'
import { severityText } from '../format/severityText.ts'

export type HeatChipStyle = {
  backgroundColor: string
  color: string
}

export const heatGradient =
  'linear-gradient(to right in oklab, var(--color-heat-0), var(--color-heat-1), var(--color-heat-2), var(--color-heat-3), var(--color-heat-4))'

const heatRowRem = 0.25

const heatRowCell = '0.1875rem'

const heatRowPitch = `${heatRowRem}rem`

function clampSeverity(severity: number) {
  return Math.min(maxSeverity, Math.max(0, severity))
}

export function heatVar(stop: number) {
  return `var(--color-heat-${stop})`
}

function heatInkVar(stop: number) {
  return `var(--color-heat-ink-${stop})`
}

function onHeatVar(stop: number) {
  return `var(--color-on-heat-${stop})`
}

export function heatStopOf(severity: number) {
  return Math.round(clampSeverity(severity))
}

function printedStopOf(severity: number) {
  return heatStopOf(Number(severityText(severity)))
}

export function heatChipAt(stop: number): HeatChipStyle {
  return { backgroundColor: heatVar(stop), color: onHeatVar(stop) }
}

export function heatChipFor(printedSeverity: string): HeatChipStyle {
  return heatChipAt(heatStopOf(Number(printedSeverity)))
}

export function heatInkFor(printedSeverity: string): CSSProperties {
  return { color: heatInkVar(heatStopOf(Number(printedSeverity))) }
}

function heatRows(color: string) {
  return `repeating-linear-gradient(to top, ${color} 0 ${heatRowCell}, transparent ${heatRowCell} ${heatRowPitch})`
}

export const heatTrackStyle: CSSProperties = {
  backgroundImage: heatRows('var(--color-line)'),
}

function heatRowCountFor(severity: number, rowCount: number) {
  return 1 + Math.round((clampSeverity(severity) / maxSeverity) * (rowCount - 1))
}

function rowsBarStyle(color: string, rows: number): CSSProperties {
  return { height: `${rows * heatRowRem}rem`, backgroundImage: heatRows(color) }
}

export function heatBarStyle(severity: number, rowCount: number): CSSProperties {
  return rowsBarStyle(heatVar(printedStopOf(severity)), heatRowCountFor(severity, rowCount))
}
