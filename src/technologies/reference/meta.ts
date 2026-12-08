import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'reference',
  label: 'Reference (plain React)',
  packages: [],
  equalityTools: [],
  notes:
    'The baseline: an immutable store with useSyncExternalStore and no state library. Each derived value is recomputed only when one of its inputs changes.',
  paletteSlot: 7,
})
