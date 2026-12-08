import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'zustand',
  label: 'Zustand',
  packages: ['zustand'],
  homepage: 'https://github.com/pmndrs/zustand',
  equalityTools: [
    {
      api: 'useShallow',
      docs: 'https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md',
    },
  ],
  notes:
    'One vanilla store for the board and one per feature, read with useStore. Each derived value is computed in the selector of the component that shows it, and useShallow keeps array and object results stable. Zustand exports no input memoization, so every subscribed selector runs on every board update, and React runs a selector twice more when its result changes: once in the render and once in the check after the commit.',
  exceptions: ['no-input-memo'],
  paletteSlot: 4,
})
