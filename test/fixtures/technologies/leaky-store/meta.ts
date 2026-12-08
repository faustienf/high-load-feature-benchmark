import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'leaky-store',
  label: 'Leaky store fixture',
  packages: [],
  equalityTools: [],
  notes: 'Hands the same store to every mount of a schedule.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
