import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'timer',
  label: 'Timer fixture',
  packages: [],
  equalityTools: [],
  notes: 'Notifies subscribers from a timer.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
