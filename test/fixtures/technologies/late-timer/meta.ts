import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'late-timer',
  label: 'Late timer fixture',
  packages: [],
  equalityTools: [],
  notes: 'Notifies subscribers from a timer that fires 1 ms after each event.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
