# Derived values: Reference (plain React)

Packages: none. Docs: <https://react.dev/reference/react/useSyncExternalStore>

The baseline every library is compared with. `dispatch` builds the next immutable state and calls a
`derive` function only when one of that value's inputs differs from the last call; a result equal
to the last one keeps its reference. Components read the snapshot with `useSyncExternalStore`.

| Derived value     | Computed with                                                                           | Kept stable by       | Docs for the pinned version                                                    |
| ----------------- | --------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------ |
| `visibleIds`      | `derive.visibleIds` when users, filter or sort change, or followed ids under the filter | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `visibleStats`    | `derive.visibleStats` when the visible users change                                     | field comparison     | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `presenceCounts`  | `derive.presenceCounts` when users change                                               | field comparison     | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `totalScore`      | `derive.totalScore` when users change                                                   | a number             | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `topIds`          | `derive.topIds` when users change while the leaderboard is open, and on each toggle     | item-wise comparison | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `followedOnline`  | `derive.followedOnline` when the followed users change                                  | a number             | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |
| `selectedDetails` | `derive.selectedDetails` when the selected user or its follow flag change               | field comparison     | [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) |

## Exceptions

None.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. Each count is the number of events that change an input
of the value:

- `visibleIds`: 8,248 score + 120 presence + 6 filter + 5 sort + 5 follow events under the
  followed-only filter = 8,384
- `visibleStats`: 3,648 score + 77 presence events on visible users + 6 filter + 5 sort + 5 follow
  = 3,741
- `presenceCounts`: 8,248 score + 120 presence = 8,368
- `totalScore`: 8,248 score + 120 presence = 8,368
- `topIds`: 4,159 score + 64 presence events while the leaderboard is open + 7 leaderboard = 4,230
- `followedOnline`: 819 score + 8 presence events on followed users + 30 follow = 857
- `selectedDetails`: 20 select + 36 score + 1 presence event on the selected user = 57
- Total: 8,384 + 3,741 + 8,368 + 8,368 + 4,230 + 857 + 57 = 34,005

## Checklist

- Memoization tool: none; the store compares inputs itself, as the reference.
- Middle layer on lists: the visible and followed user lists are picked again only when their
  inputs change.
- Duplicate subscribers: none; every value is computed once in `dispatch`.
- Repeated binding calls: `useSyncExternalStore` reads a precomputed snapshot, so extra reads
  compute nothing.
- Unmount delays: none; `dispose` drops the listeners.
