# Derived values: Redux Toolkit

Packages: `@reduxjs/toolkit@2.16.0`, `react-redux@9.3.1`. Docs: <https://github.com/reduxjs/redux-toolkit/tree/v2.16.0/docs>

`configureStore` makes one store per mount from a `board` slice and a `features` slice, both built
with `createSlice`; `dispatch` turns each scenario event into one slice action, and the Immer
reducers replace only the user, list or feature the event touches. `selectors.ts` creates one
`createSelector` selector per derived value inside `createStore`, so every component that shows a
value reads the same selector instance with `useSelector`. `createSelector` from
`@reduxjs/toolkit` is the Reselect one; `@reduxjs/toolkit@2.16.0` depends on `reselect@^5.1.0`,
which the lockfile resolves to 5.3.0, so the Reselect links point at that tag. Its default
memoizer, `weakMapMemoize`, reruns a result function only when one of its input selectors returns
a new reference, and every selector whose result is a list or an object passes `shallowEqual` from
`react-redux` as `resultEqualityCheck`, so an equal result keeps the previous reference.

| Derived value     | Computed with                                                                            | Kept stable by                        | Docs for the pinned version                                                                                                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visibleIds`      | `createSelector` over users, followed ids, filter and sort, calling `derive.visibleIds`  | `resultEqualityCheck: shallowEqual`   | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [weakMapMemoize](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/weakMapMemoize.mdx)                 |
| `visibleStats`    | `createSelector` over a middle `createSelector` that picks the users of `visibleIds`     | `resultEqualityCheck: shallowEqual`   | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [shallowEqual](https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/hooks.md#equality-comparisons-and-updates) |
| `presenceCounts`  | `createSelector` over users                                                              | `resultEqualityCheck: shallowEqual`   | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [weakMapMemoize](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/weakMapMemoize.mdx)                 |
| `totalScore`      | `createSelector` over users                                                              | a number                              | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx)                                                                                                                        |
| `topIds`          | `createSelector` over the leaderboard flag and users, calling `derive.topIds`            | `resultEqualityCheck: shallowEqual`   | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [weakMapMemoize](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/weakMapMemoize.mdx)                 |
| `followedOnline`  | `createSelector` over a middle `createSelector` that picks the users of the followed ids | a number; the middle list by the same | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [shallowEqual](https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/hooks.md#equality-comparisons-and-updates) |
| `selectedDetails` | `createSelector` over the selected user and whether its id is in the followed ids        | `resultEqualityCheck: shallowEqual`   | [createSelector](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [useSelector](https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/hooks.md#useselector)                       |

Components read every value with
[useSelector](https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/hooks.md#useselector)
under the react-redux
[Provider](https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/Provider.md), whose default
`===` comparison is enough because the selectors return stable references. Cards and leaderboard
rows are not derived values: they pick their fields with `useSelector` and `shallowEqual`, and the
filter bar reads the filter and the sort with one `useSelector` each. The store comes from
[configureStore](https://github.com/reduxjs/redux-toolkit/blob/v2.16.0/docs/api/configureStore.mdx)
with `devTools: false` and the default middleware and enhancers, and the slices from
[createSlice](https://github.com/reduxjs/redux-toolkit/blob/v2.16.0/docs/api/createSlice.mdx). Each
side effect is one
[listener middleware](https://github.com/reduxjs/redux-toolkit/blob/v2.16.0/docs/api/createListenerMiddleware.mdx)
entry whose predicate matches the `requestDone` action of its feature; `dispose` clears them.

## Exceptions

`fixed-inputs`: a `createSelector` result function reruns whenever one of its input selectors
returns a new reference, and the input list is fixed when the selector is created. `visibleIds`
lists the followed ids as an input, because `derive.visibleIds` reads them under the followed-only
filter, so it also reruns on the 25 follow events outside that filter; `topIds` lists the users,
so it also reruns on the 4,089 score and 56 presence events while the leaderboard is closed. Both
results then compare equal to the last ones and keep their references, so nothing renders and
nothing downstream reruns. The golden `redux` row pins this profile; the happy-dom contract checks
that every value is at least its reference, and the Chrome gate compares the counts exactly.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. A result function runs once per event that gives one of
its input selectors a new reference; app events, the clock and the unread badge change no input of
a derived value:

- `visibleIds`: 8,248 score + 120 presence + 6 filter + 5 sort + 30 follow = 8,409 (reference
  8,384)
- `visibleStats`: 3,648 score + 77 presence events on visible users + 6 filter + 5 sort + 5 follow
  events that change `visibleIds` = 3,741
- `presenceCounts`: 8,248 score + 120 presence = 8,368
- `totalScore`: 8,248 score + 120 presence = 8,368
- `topIds`: 8,248 score + 120 presence + 7 leaderboard = 8,375 (reference 4,230)
- `followedOnline`: 819 score + 8 presence events on followed users + 30 follow = 857
- `selectedDetails`: 20 select + 36 score + 1 presence event on the selected user = 57
- Total: 8,409 + 3,741 + 8,368 + 8,368 + 8,375 + 857 + 57 = 38,175 (reference 34,005)

## Checklist

- Memoization tool: `createSelector` for every derived value and for both middle lists, with
  `shallowEqual` from `react-redux` as `resultEqualityCheck` on every list and object result.
- Middle layer on lists: `visibleStats` and `followedOnline` read middle selectors that pick the
  visible and the followed users and keep their previous array while every picked user is the
  same object, so a write to another user reruns neither.
- Duplicate subscribers: the grid and the visible-users middle selector both read `visibleIds`,
  but through the same selector instance; its arguments cache returns the result of the first call
  for the same state, so `visibleIds` runs once per event.
- Repeated binding calls: none; `useSelector` caches the selection per store state and selector,
  so the render and the check after the commit reuse it. In development builds only, the first
  call of each `useSelector` runs the selector a second time at mount, which the arguments cache
  answers without a recompute.
- Unmount delays: none; `useSelector` unsubscribes from the Provider on unmount, each mount makes
  its own store, and `dispose` clears the listener entries.
