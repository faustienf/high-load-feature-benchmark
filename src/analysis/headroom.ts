export type HeadroomBand = 'large' | 'medium' | 'small' | 'minimal' | 'saturated'

export const headroomLoadLimits = { large: 33, medium: 50, small: 80, minimal: 95 } as const

const inclusiveCeilings: ReadonlyArray<readonly [HeadroomBand, number]> = [
  ['large', headroomLoadLimits.large],
  ['medium', headroomLoadLimits.medium],
  ['small', headroomLoadLimits.small],
]

export function bandForLoad(loadPercent: number): HeadroomBand {
  const fitting = inclusiveCeilings.find(([, ceiling]) => loadPercent <= ceiling)
  if (fitting !== undefined) return fitting[0]
  return loadPercent < headroomLoadLimits.minimal ? 'minimal' : 'saturated'
}

export function headroomBand(
  loadPercent: number | null,
  deliveredPercent: number,
): HeadroomBand | null {
  if (deliveredPercent < 100) return 'saturated'
  return loadPercent === null ? null : bandForLoad(loadPercent)
}
