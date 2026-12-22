import { maxSeverity } from '../../../analysis/severity.ts'
import { itemAt } from '../../../core/itemAt.ts'
import { heatMarkVar } from '../../palette/heat.ts'
import type { ScaleUse } from '../../sections/heatmap/factorScales.ts'

export const sliderSteps = 1000

const fullPercent = 100

const lowestPercent = 1

const belowFirstAnchor = 4

const pastLastAnchor = 2

export type Domain = { low: number; high: number; isLogarithmic: boolean }

export function domainOf({ scale, unit }: ScaleUse): Domain {
  const { anchors, interpolation } = scale
  if (interpolation === 'linear') return { low: 0, high: fullPercent, isLogarithmic: false }
  const low = unit === '×' ? 1 : anchors[0] / belowFirstAnchor
  return { low, high: itemAt(anchors, anchors.length - 1) * pastLastAnchor, isLogarithmic: true }
}

export function bestDomainOf(domain: Domain): Domain {
  return { ...domain, low: Math.max(domain.low, lowestPercent) }
}

export function toAxis(domain: Domain, value: number) {
  return domain.isLogarithmic ? Math.log(value) : value
}

export function fromAxis(domain: Domain, position: number) {
  return domain.isLogarithmic ? Math.exp(position) : position
}

export function valueAtStep(domain: Domain, step: number) {
  const low = toAxis(domain, domain.low)
  const high = toAxis(domain, domain.high)
  return fromAxis(domain, low + ((high - low) * step) / sliderSteps)
}

export function shareOf(domain: Domain, value: number) {
  const low = toAxis(domain, domain.low)
  const high = toAxis(domain, domain.high)
  return Math.min(Math.max((toAxis(domain, value) - low) / (high - low), 0), 1)
}

export function stepOf(domain: Domain, value: number) {
  return Math.round(shareOf(domain, value) * sliderSteps)
}

const meterPitch = 'var(--meter-pitch, 0.5rem)'

function onCellEdge(share: number) {
  return `round(nearest, ${share * 100}%, ${meterPitch})`
}

export function severityBands(use: ScaleUse) {
  const domain = domainOf(use)
  const anchorShares = use.scale.anchors.map((anchor) => shareOf(domain, anchor))
  const edges = anchorShares
    .slice(1)
    .map((share, index) => onCellEdge((itemAt(anchorShares, index) + share) / 2))
  const bands = Array.from({ length: maxSeverity + 1 }, (_, stop) => {
    const start = stop === 0 ? '0%' : itemAt(edges, stop - 1)
    const end = stop === maxSeverity ? '100%' : itemAt(edges, stop)
    return `${heatMarkVar(stop)} ${start} ${end}`
  })
  return `linear-gradient(to right, ${bands.join(', ')})`
}

export function litCellsClip(share: number) {
  return `inset(0 calc(100% - round(nearest, ${share * 100}%, ${meterPitch})) 0 0)`
}

export const keyboardStep = 20

export const largeKeyboardStep = 100

const increasingKeys = new Set(['ArrowRight', 'ArrowUp'])

const decreasingKeys = new Set(['ArrowLeft', 'ArrowDown'])

function clampStep(step: number) {
  return Math.min(Math.max(step, 0), sliderSteps)
}

function snappedStep(step: number, direction: number, anchorSteps: readonly number[]) {
  const ordered = anchorSteps.toSorted((left, right) => left - right)
  const next =
    direction > 0
      ? ordered.find((anchor) => anchor > step)
      : ordered.findLast((anchor) => anchor < step)
  return next ?? (direction > 0 ? sliderSteps : 0)
}

export function steppedByKey(
  step: number,
  key: string,
  isSnapping: boolean,
  anchorSteps: readonly number[],
): number | null {
  const direction = increasingKeys.has(key) ? 1 : decreasingKeys.has(key) ? -1 : 0
  if (direction === 0) return null
  if (!isSnapping) return clampStep(step + direction * keyboardStep)
  if (anchorSteps.length === 0) return clampStep(step + direction * largeKeyboardStep)
  return snappedStep(step, direction, anchorSteps)
}
