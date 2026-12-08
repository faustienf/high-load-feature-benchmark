import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'redux',
  label: 'Redux Toolkit',
  packages: ['@reduxjs/toolkit', 'react-redux'],
  homepage: 'https://github.com/reduxjs/redux-toolkit/tree/v2.16.0/docs',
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
    'One store from configureStore with a board slice and a features slice from createSlice, and one event action per scenario event. Each derived value is a createSelector selector over a fixed list of input selectors, created once per store and shared by every component that reads it through useSelector; selectors that return lists or objects pass shallowEqual from react-redux as resultEqualityCheck, and two middle selectors pick the visible and the followed users so a write to another user stops there. Cards and leaderboard rows read their fields with useSelector and shallowEqual, and a listener middleware entry per side effect runs it on the requestDone action of its feature. Because the inputs are fixed, the visible ids rerun on follow events outside the followed-only filter and the top ids on user events while the leaderboard is closed.',
  exceptions: ['fixed-inputs'],
  paletteSlot: 1,
})
