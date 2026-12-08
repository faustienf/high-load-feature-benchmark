import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'jotai',
  label: 'Jotai',
  packages: ['jotai'],
  homepage: 'https://github.com/pmndrs/jotai/tree/v3.1.0/docs',
  equalityTools: [
    {
      api: 'atom (derived atoms)',
      docs: 'https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx',
    },
    {
      api: 'selectAtom',
      docs: 'https://github.com/pmndrs/jotai/blob/v3.1.0/docs/utilities/select.mdx',
    },
  ],
  notes:
    'One store from createStore, a primitive atom per user, per board field and per feature field, and one derived atom per derived value that reads its inputs through get only when it needs them; a derived atom runs again only when an atom it read changes, and an unchanged result stops the update there. The visible and top id lists, which a derived atom builds anew on every run, are wrapped in selectAtom from jotai/utils with an identity selector and, because Jotai exports no comparator, the shallowEqual of the kit as its equality function, so an equal list keeps its reference. Object results are split into derived atoms per field and cards read one derived atom per field, so components get numbers, strings and booleans that Object.is compares. Components read atoms with useAtomValue under the Provider, dispatch writes each event through one write-only action atom, and store.sub on the data atom of a feature runs its side effects.',
  paletteSlot: 2,
})
