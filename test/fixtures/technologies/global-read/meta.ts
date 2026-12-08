import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'global-read',
  label: 'Global read fixture',
  packages: [],
  equalityTools: [],
  notes: 'Skips events while the document is hidden.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
