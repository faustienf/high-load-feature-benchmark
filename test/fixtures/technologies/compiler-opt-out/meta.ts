import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'compiler-opt-out',
  label: 'Compiler opt-out fixture',
  packages: [],
  equalityTools: [],
  notes: 'Opts the bindings out of the React Compiler without the no-memo exception.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
