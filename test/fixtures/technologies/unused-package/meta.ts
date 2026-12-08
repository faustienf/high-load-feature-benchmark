import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'unused-package',
  label: 'Unused package fixture',
  packages: ['zustand'],
  equalityTools: [
    {
      api: 'useShallow',
      docs: 'https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md',
    },
  ],
  notes: 'Lists a package that no file of the folder imports.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
