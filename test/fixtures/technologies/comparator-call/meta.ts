import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'comparator-call',
  label: 'Comparator call fixture',
  packages: [],
  equalityTools: [],
  notes: 'Keeps equal results by calling the shared comparator of the kit itself.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
