import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'unlisted-package',
  label: 'Unlisted package fixture',
  packages: [],
  equalityTools: [],
  notes: 'Compares results with a package that its meta does not list.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
