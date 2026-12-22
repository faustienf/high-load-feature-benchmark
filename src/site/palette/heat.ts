import type { CSSProperties } from 'react'
import { maxSeverity } from '../../analysis/severity.ts'
import { severityText } from '../format/severityText.ts'

export type HeatChipStyle = {
  backgroundColor: string
  color: string
}

const heatRowRem = 0.25

const heatGapRem = 0.0625

function clampSeverity(severity: number) {
  return Math.min(maxSeverity, Math.max(0, severity))
}

export function heatVar(stop: number) {
  return `var(--color-heat-${stop})`
}

export function heatMarkVar(stop: number) {
  return `var(--color-heat-mark-${stop})`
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

export function heatMarkFor(severity: number) {
  return heatMarkVar(printedStopOf(severity))
}

export const heatFieldStyle: CSSProperties = {
  backgroundImage:
    'radial-gradient(circle at 0.09375rem 0.15625rem, var(--color-heat-field) 0.046875rem, transparent 0.0625rem)',
  backgroundSize: `${heatRowRem}rem ${heatRowRem}rem`,
  backgroundPosition: 'left bottom',
}

function heatRowCountFor(severity: number, rowCount: number) {
  return 1 + Math.round((clampSeverity(severity) / maxSeverity) * (rowCount - 1))
}

export function heatBarStyle(severity: number, rowCount: number): CSSProperties {
  return {
    height: `${heatRowCountFor(severity, rowCount) * heatRowRem - heatGapRem / 2}rem`,
    backgroundColor: heatMarkFor(severity),
  }
}
