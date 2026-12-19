import { maxSeverity } from '../../../analysis/severity.ts'
import { itemAt } from '../../../core/itemAt.ts'
import { heatVar } from '../../palette/heat.ts'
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

export function trackGradient(use: ScaleUse) {
  const domain = domainOf(use)
  const stops = use.scale.anchors.map(
    (anchor, stop) => `${heatVar(stop)} ${shareOf(domain, anchor) * 100}%`,
  )
  return `linear-gradient(to right in oklab, ${heatVar(0)} 0%, ${stops.join(', ')}, ${heatVar(maxSeverity)} 100%)`
}

const meterPitch = 'var(--meter-pitch, 0.5rem)'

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
