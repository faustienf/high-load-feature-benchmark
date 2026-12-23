import type { CSSProperties } from 'react'
import { sharePercentText } from './shares.ts'

export const dotScaleLook = '[--dot-pitch:0.3125rem] [--dot-size:0.25rem]'

export const drawnLook = 'forced-color-adjust-none'

export const keyColor = 'var(--color-accent)'

export const barHeightLook = 'h-[calc(2*var(--dot-pitch))]'

export const tickLook =
  'absolute -inset-y-(--dot-pitch) dot-column w-(--dot-size) bg-ink dot-grid forced-colors:bg-[CanvasText]'

export function dotShareStyle(share: number, endShare = share): CSSProperties {
  const variables: Record<string, string> = {
    '--dot-share': sharePercentText(share),
    '--dot-end': sharePercentText(endShare),
  }
  return variables
}
