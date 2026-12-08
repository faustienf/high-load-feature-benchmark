import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'missing-hook',
  label: 'Missing hook fixture',
  packages: [],
  equalityTools: [],
  notes: 'Leaves the hook of the selected details out of defineBindings.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
