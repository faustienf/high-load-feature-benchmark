export const markerShapes = [
  'circle',
  'rect',
  'triangle',
  'rectRot',
  'star',
  'crossRot',
  'rectRounded',
  'cross',
] as const

export type MarkerShape = (typeof markerShapes)[number]

export type Marker = {
  shape: MarkerShape
  isHollow: boolean
}

export type PaletteSlot = {
  color: string
  marker: Marker
}

function filled(shape: MarkerShape): Marker {
  return { shape, isHollow: false }
}

function hollow(shape: MarkerShape): Marker {
  return { shape, isHollow: true }
}

export const paletteSlots: readonly PaletteSlot[] = [
  { color: '#3987e5', marker: filled('circle') },
  { color: '#d95926', marker: filled('rect') },
  { color: '#199e70', marker: filled('triangle') },
  { color: '#c98500', marker: filled('rectRot') },
  { color: '#d55181', marker: filled('star') },
  { color: '#008300', marker: filled('crossRot') },
  { color: '#9085e9', marker: filled('rectRounded') },
  { color: '#e66767', marker: hollow('cross') },
  { color: '#0f94a8', marker: hollow('rectRot') },
  { color: '#8a6a4a', marker: hollow('rectRounded') },
]
