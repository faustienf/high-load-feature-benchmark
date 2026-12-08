# Derived values: Deferred notify fixture

Packages: `@tanstack/react-query@5.108.4`. Docs: <https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/variables/notifyManager.md>

The fixture recomputes all seven derived values in `dispatch` after every event and keeps a
result when its items equal the last one, so components read stable values through
`useSyncExternalStore`. Subscribers hear about an event only through the TanStack Query
`notifyManager`, whose `setTimeout(0)` scheduler the store hands each callback through
`deferred.capture`, so the views change only when that captured work runs.

| Derived value     | Computed with            | Kept stable by       | Docs for the pinned version                                                    |
| ----------------- | ------------------------ | -------------------- | ------------------------------------------------------------------------------ |
| `visibleIds`      | `derive.visibleIds`      | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `visibleStats`    | `derive.visibleStats`    | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `presenceCounts`  | `derive.presenceCounts`  | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `totalScore`      | `derive.totalScore`      | a number             | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `topIds`          | `derive.topIds`          | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `followedOnline`  | `derive.followedOnline`  | a number             | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `selectedDetails` | `derive.selectedDetails` | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |

## Exceptions

`no-input-memo`: every value is recomputed on every event, so each count is the number of events.
The fixture runs only the browser-free steps and pins no counts.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events and 2,548 app events, and `dispatch` computes every value
once per event:

- `visibleIds`: 9,066 board + 2,548 app events = 11,614
- `visibleStats`: 9,066 board + 2,548 app events = 11,614
- `presenceCounts`: 9,066 board + 2,548 app events = 11,614
- `totalScore`: 9,066 board + 2,548 app events = 11,614
- `topIds`: 9,066 board + 2,548 app events = 11,614
- `followedOnline`: 9,066 board + 2,548 app events = 11,614
- `selectedDetails`: 9,066 board + 2,548 app events = 11,614
- Total: 7 × 11,614 = 81,298

## Checklist

- Memoization tool: none; the fixture recomputes every value in `dispatch`.
- Middle layer on lists: none.
- Duplicate subscribers: none; every value is computed once per event.
- Repeated binding calls: `useSyncExternalStore` reads a precomputed snapshot, so extra reads
  compute nothing.
- Unmount delays: none; `dispose` drops the listeners and puts the default scheduler back.
