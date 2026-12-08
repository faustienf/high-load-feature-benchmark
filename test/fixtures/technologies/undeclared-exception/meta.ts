import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'undeclared-exception',
  label: 'Undeclared exception fixture',
  packages: [],
  equalityTools: [],
  notes: 'Recomputes every value on every event without declaring no-input-memo.',
  paletteSlot: 9,
})
