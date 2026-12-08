import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'shared-options',
  label: 'Shared options fixture',
  packages: ['@reduxjs/toolkit', 'react-redux'],
  equalityTools: [
    {
      api: 'createSelector',
      docs: 'https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx',
    },
    {
      api: 'weakMapMemoize resultEqualityCheck',
      docs: 'https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/weakMapMemoize.mdx',
    },
    {
      api: 'shallowEqual',
      docs: 'https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/hooks.md#equality-comparisons-and-updates',
    },
  ],
  notes:
    'Selects the visible ids with createSelector, handing every store the same module-level options object with shallowEqual as its resultEqualityCheck.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
