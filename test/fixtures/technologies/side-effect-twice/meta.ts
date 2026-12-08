import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'side-effect-twice',
  label: 'Side effect twice fixture',
  packages: [],
  equalityTools: [],
  notes: 'Runs every side effect twice per requestDone.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
