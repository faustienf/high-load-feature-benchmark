import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'sound',
  label: 'Sound fixture',
  packages: [],
  equalityTools: [],
  notes:
    'A small immutable store that recomputes every derived value on every event and keeps equal results; the broken fixtures each change one thing in it.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
