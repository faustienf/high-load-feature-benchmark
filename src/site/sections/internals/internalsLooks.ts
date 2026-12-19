import type { CSSProperties } from 'react'
import { sharePercentText } from '../../ui/meterStyle.ts'

export const keyLineLook = 'text-xs leading-5 text-ink-muted'

export const noteLook = 'max-w-prose space-y-1 text-xs leading-5 text-ink-muted'

export const missingLook = 'text-ink-muted'

export const barLook = 'h-2 w-full forced-color-adjust-none'

const clampedMarkLeftLook = 'left-[clamp(0.25rem,var(--mark-position),calc(100%_-_0.25rem))]'

export const stripMarkLook = `absolute top-1/2 ${clampedMarkLeftLook} size-2 -translate-x-1/2 -translate-y-1/2 forced-color-adjust-none`

export const filledMarkLook = 'ring-1 ring-surface'

export const hollowMarkLook = 'border-2 bg-surface'

export function positionStyle(share: number): CSSProperties {
  return { left: sharePercentText(share) }
}

export type MarkPaint = { isHollow: boolean; color: string }

export function markPositionStyle(share: number, { isHollow, color }: MarkPaint): CSSProperties {
  const variables: Record<string, string> = {
    '--mark-position': sharePercentText(share),
    [isHollow ? 'borderColor' : 'backgroundColor']: color,
  }
  return variables
}
