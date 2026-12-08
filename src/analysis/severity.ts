import { itemAt } from '../core/itemAt.ts'

export const scoreFactors = [
  'eventTime',
  'load',
  'uiLatency',
  'mountTime',
  'filterSort',
  'recomputes',
  'lostEvents',
] as const

export type ScoreFactor = (typeof scoreFactors)[number]

export const maxSeverity = 4

export type SeverityAnchors = readonly [number, number, number, number, number]

export type FactorScale = {
  anchors: SeverityAnchors
  interpolation: 'logarithmic' | 'linear'
}

export function logarithmicScale(anchors: SeverityAnchors): FactorScale {
  return { anchors, interpolation: 'logarithmic' }
}

export function linearScale(anchors: SeverityAnchors): FactorScale {
  return { anchors, interpolation: 'linear' }
}

export function multipliedScale(scale: FactorScale, factor: number): FactorScale {
  if (factor === 1) return scale
  const [first, second, third, fourth, fifth] = scale.anchors
  return {
    ...scale,
    anchors: [first * factor, second * factor, third * factor, fourth * factor, fifth * factor],
  }
}

function positionOn(scale: FactorScale, value: number) {
  return scale.interpolation === 'logarithmic' ? Math.log(value) : value
}

export function severityOf(value: number, scale: FactorScale) {
  const position = positionOn(scale, value)
  const anchorPositions = scale.anchors.map((anchor) => positionOn(scale, anchor))
  const above = anchorPositions.findIndex((anchorPosition) => anchorPosition > position)
  if (above === -1) return maxSeverity
  if (above === 0) return 0
  const floor = itemAt(anchorPositions, above - 1)
  const ceiling = itemAt(anchorPositions, above)
  return above - 1 + (position - floor) / (ceiling - floor)
}
