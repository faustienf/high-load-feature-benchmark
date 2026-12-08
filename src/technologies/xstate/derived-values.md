# Derived values: XState

Packages: `xstate@5.33.4`, `@xstate/react@6.1.0`. Docs: <https://github.com/statelyai/docs/tree/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs>

The docs site shows only the latest release, and its source repository has no version tags, so the
links point at the docs repository commit of 2026-12-03, when `xstate@5.33.4` and
`@xstate/react@6.1.0` were the latest releases.

`machines.ts` builds a board machine and a feature machine with
[setup().createMachine](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/setup.mdx).
Each run creates one board actor and one actor per feature with `createActor`, their context taken
from the store input through
[input](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/input.mdx),
and `dispatch` sends every scenario event to the actor it belongs to, where a named
[assign](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/context.mdx)
action with params from the event replaces only the user, list or field the event touches.
Components read the actors with
[useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot).
Each derived value is computed by `derive.*` in the selector of the component that shows it; the
docs advise defining selectors outside the component, so `selectors.ts` creates the derived
selectors once per run from the store input. Every selector whose result is a list or an object
passes
[shallowEqual](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison)
from `@xstate/react` as its compare function, so an equal result keeps the previous reference.
XState exports no memoization of selector inputs.

| Derived value     | Computed with                                                                             | Kept stable by         | Docs for the pinned version                                                                                                                                                                                                                                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visibleIds`      | `derive.visibleIds` in the grid selector and again in the visible stats selector          | compare `shallowEqual` | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot), [shallowEqual](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison) |
| `visibleStats`    | `derive.visibleStats` over the users picked by those ids, in the stats selector           | compare `shallowEqual` | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot), [shallowEqual](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison) |
| `presenceCounts`  | `derive.presenceCounts` over the users                                                    | compare `shallowEqual` | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot), [shallowEqual](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison) |
| `totalScore`      | `derive.totalScore` over the users                                                        | a number               | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot)                                                                                                                                                   |
| `topIds`          | `derive.topIds` over the leaderboard flag and the users                                   | compare `shallowEqual` | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot), [shallowEqual](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison) |
| `followedOnline`  | `derive.followedOnline` over the followed users                                           | a number               | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot)                                                                                                                                                   |
| `selectedDetails` | `derive.selectedDetails` over the selected user and whether its id is in the followed ids | compare `shallowEqual` | [useSelector](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot), [shallowEqual](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison) |

Cards, leaderboard rows and the filter bar are not derived values: they pick their fields with
`useSelector` and `shallowEqual`, and the badge, the clock and the feature hooks select a single
value with the default `===` compare. Each side effect listens to its feature actor with
`actor.on`, and the `requestDone` transition of the feature machine emits the event it listens for
([event emitter](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/event-emitter.mdx));
`dispose` removes the listeners and stops every actor.

## Exceptions

`no-input-memo`: XState computes derived values in `useSelector` selectors, and neither `xstate`
nor `@xstate/react` exports a way to memoize them on their inputs; third-party or hand-written
memoization is not allowed, so every subscribed selector runs once per board snapshot and the
recomputes exceed the reference. The golden `xstate` row pins this profile; the happy-dom contract
checks only that every value is at least its reference, and the Chrome gate compares the counts
exactly.

## Expected recompute profile at 400 users, scale 1

Every board event runs one named `assign` action, so the board actor emits a new snapshot for each
of the 9,066 board events (8,248 score, 120 presence, 30 follow, 6 filter, 5 sort, 20 select, 7
leaderboard, 30 clock and 600 unread); app events go to the feature actors, which no derived
selector reads. `useSelector` runs a subscribed selector once for each new snapshot and reuses the
selection in the render and in the check after the commit, so each selector that calls `derive.*`
adds one run per board event:

- `visibleIds`: 2 × 9,066 board snapshots, in the grid and the stats selectors = 18,132 (reference
  8,384)
- `visibleStats`: 9,066 board snapshots = 9,066 (reference 3,741)
- `presenceCounts`: 9,066 board snapshots = 9,066 (reference 8,368)
- `totalScore`: 9,066 board snapshots = 9,066 (reference 8,368)
- `topIds`: 9,066 board snapshots = 9,066 (reference 4,230)
- `followedOnline`: 9,066 board snapshots = 9,066 (reference 857)
- `selectedDetails`: 9,066 board snapshots = 9,066 (reference 57)
- Total: 18,132 + 9,066 + 9,066 + 9,066 + 9,066 + 9,066 + 9,066 = 72,528 (reference 34,005)

## Checklist

- Memoization tool: none for inputs; `useSelector` with `shallowEqual` from `@xstate/react` as the
  compare function is the equality tool on every list and object result.
- Middle layer on lists: not available; XState has no memoized selectors to put between the users
  and `visibleStats` or `followedOnline`, so both rerun on every board snapshot. `actor.select`, in
  the type declarations of `xstate` but not in the docs, is none either: its `get()` runs the
  selector on every call, and `useSelector` cannot read it, since it has no `getSnapshot`.
- Duplicate subscribers: `visibleIds` runs in the grid selector and again in the visible stats
  selector; XState has no derived state that two selectors could share.
- Repeated binding calls: none; `useSelector` caches the selection per snapshot and selector
  (`useSyncExternalStoreWithSelector`), and the derived selectors are created once per run, so the
  render and the check after the commit reuse the selection.
- Unmount delays: none; `dispose` removes the side effect listeners and stops the actors.
