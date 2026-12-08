import { millisecondsPerSecond } from '../../../core/scenario.ts'
import type { Filter } from '../../../core/types.ts'
import { countText } from '../../format/numberText.ts'

const secondsFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function secondsOf(milliseconds: number) {
  return secondsFormat.format(milliseconds / millisecondsPerSecond)
}

const unitSpace = '\u00a0'

export function secondsText(milliseconds: number) {
  return `${secondsOf(milliseconds)}${unitSpace}s`
}

export function spanText(startMs: number, endMs: number) {
  return `${secondsOf(startMs)}–${secondsText(endMs)}`
}

export function filterText({ presence, minScore, isFollowedOnly }: Filter) {
  const parts: string[] = []
  if (presence !== 'all') parts.push(presence)
  if (minScore > 0) parts.push(`score ≥ ${countText(minScore)}`)
  if (isFollowedOnly) parts.push('followed only')
  return parts.length === 0 ? 'everyone' : parts.join(', ')
}

export function perSecondText(perSecond: number) {
  if (perSecond >= 1) return `${secondsFormat.format(perSecond)}/s`
  return `every ${secondsText(millisecondsPerSecond / perSecond)}`
}
