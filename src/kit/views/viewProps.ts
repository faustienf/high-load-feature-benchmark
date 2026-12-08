import type { RefObject } from 'react'
import type { Views } from '../../core/types.ts'

export type RootRef = RefObject<HTMLDivElement | null>

export type ViewProps<Kind extends keyof Views> = {
  view: Views[Kind]
  rootRef: RootRef
}

const countFormat = new Intl.NumberFormat('en-US')

export function formatCount(value: number) {
  return countFormat.format(value)
}
