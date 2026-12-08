import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'stale-api-notes',
  label: 'Stale API notes fixture',
  packages: ['zustand'],
  equalityTools: [
    {
      api: 'shallow',
      docs: 'https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/apis/shallow.md',
    },
  ],
  notes:
    'Keeps equal results with comparer.shallow, a name zustand does not export, while the store calls shallow from zustand/shallow.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
