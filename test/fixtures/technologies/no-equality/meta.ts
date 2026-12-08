import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'no-equality',
  label: 'No equality fixture',
  packages: [],
  equalityTools: [],
  notes: 'Hands out a new visible id list after every event.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
