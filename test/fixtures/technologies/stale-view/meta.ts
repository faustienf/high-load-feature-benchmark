import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'stale-view',
  label: 'Stale view fixture',
  packages: [],
  equalityTools: [],
  notes: 'Applies the score of a presence event but not the presence.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
