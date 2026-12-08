import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'nanostores',
  label: 'Nano Stores',
  packages: ['nanostores', '@nanostores/react'],
  homepage: 'https://github.com/nanostores/nanostores/tree/1.5.5',
  equalityTools: [
    {
      api: 'computed',
      docs: 'https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores',
    },
    {
      api: 'store.eq (the kit shallowEqual; Nano Stores exports no comparator)',
      docs: 'https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison',
    },
    {
      api: 'useStore keys',
      docs: 'https://github.com/nanostores/react/blob/2.0.1/README.md#keys',
    },
  ],
  notes:
    'A map store per user, an atom per board field and per feature field, and one computed store per derived value over a fixed list of input stores; a computed store reruns when one of its inputs changes by the eq of that input store. Every computed store with a list or object result gets the shallowEqual of the kit as its store.eq, because Nano Stores exports no comparator, so an equal result keeps its reference and stops the update there; two middle computed stores pick the visible and the followed users the same way. Cards read the user map and two per-user computed flags, leaderboard rows read the user map with the keys option of useStore, and the selected details are a computed store per user that useSelected picks by the selected id. A computed store keeps its inputs subscribed for one second after its last listener leaves, on a library timer no hook reaches, so the selected details of a user deselected less than a second ago still rerun, and how often depends on the machine.',
  exceptions: ['fixed-inputs', 'library-timer'],
  timerMovedValues: ['selectedDetails'],
  paletteSlot: 3,
})
