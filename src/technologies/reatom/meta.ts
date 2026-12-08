import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'reatom',
  label: 'Reatom',
  packages: ['@reatom/core', '@reatom/react'],
  homepage: 'https://v1001.reatom.dev/',
  equalityTools: [
    { api: 'computed', docs: 'https://v1001.reatom.dev/reference/core/#computed' },
    { api: 'withMemo', docs: 'https://v1001.reatom.dev/start/extensions/' },
  ],
  notes:
    'An atom per user with memoized card and standing views, an atom per feature field, and one computed factory per derived value over the atoms it reads; withMemo keeps list and object results stable. Components read every atom through useAtom from @reatom/react.',
  paletteSlot: 0,
})
