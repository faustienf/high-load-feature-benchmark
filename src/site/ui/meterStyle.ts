import type { CSSProperties } from 'react'

export type MeterLook = {
  share: number
  fill?: string
  track?: string
  showsAnyValue?: boolean
  referenceShare?: number
}

export const valueFill = 'var(--color-accent)'

const meterPitch = 'var(--meter-pitch, 0.5rem)'

function clampShare(share: number) {
  return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0
}

export function shareOfLargest(value: number, largest: number) {
  return largest > 0 ? value / largest : 0
}

export function sharePercentText(share: number) {
  return `${Math.round(clampShare(share) * 10000) / 100}%`
}

function offReferenceText(percent: string, share: number, referenceShare: number) {
  const reference = sharePercentText(referenceShare)
  return share > referenceShare
    ? `max(${percent}, ${reference} + ${meterPitch})`
    : `max(0%, min(${percent}, ${reference} - ${meterPitch}))`
}

function meterValueText(share: number, showsAnyValue: boolean, referenceShare?: number) {
  const percent = sharePercentText(share)
  if (referenceShare !== undefined && clampShare(share) !== clampShare(referenceShare)) {
    return offReferenceText(percent, clampShare(share), clampShare(referenceShare))
  }
  return showsAnyValue && clampShare(share) > 0 ? `max(${meterPitch}, ${percent})` : percent
}

export function meterStyle({
  share,
  fill,
  track,
  showsAnyValue = false,
  referenceShare,
}: MeterLook): CSSProperties {
  const variables: Record<string, string> = {
    '--meter-value': meterValueText(share, showsAnyValue, referenceShare),
  }
  if (fill !== undefined) variables['--meter-fill'] = fill
  if (track !== undefined) variables['--meter-track'] = track
  return variables
}

export function meterTickStyle(share: number): CSSProperties {
  const variables: Record<string, string> = { '--meter-tick': sharePercentText(share) }
  return variables
}
