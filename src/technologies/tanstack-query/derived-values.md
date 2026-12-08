# Derived values: TanStack Query

Packages: `@tanstack/react-query@5.108.4`. Docs: <https://github.com/TanStack/query/tree/@tanstack/react-query@5.108.4/docs/framework/react>

`createStore` makes one `QueryClient` per mount and seeds its cache with `setQueryData`: one query
holds the board (users, followed ids, filter, sort, selected id, leaderboard flag), and the clock,
the unread count and each feature have a query of their own. Every query uses `skipToken` as its
query function, so nothing is ever fetched, and `dispatch` writes each event with one
`setQueryData` updater that replaces only the user, list or field the event touches. Components read
the cache through `useQuery` and `useQueries` under `QueryClientProvider`.

Each derived value is a `useQueries` call over one query: a `select` picks the slice the value needs
from the board, and `combine` calls the `derive` function on that slice. TanStack Query reruns a
`select` only when the query data or the function changes, and a `combine` only when a query result
or the function changes; structural sharing (on by default) keeps a selected slice and a combined
result as the previous reference while their content is equal, and tracked properties notify an
observer only when the `data` it reads changes. So the `select` is the middle layer: the `combine`
reruns only when its slice changes. The select and combine functions are created once per store in
`queries.ts`; the card, leaderboard row and feature selects depend on an id and are kept stable by
the React Compiler. `notifyManager`, `QueryObserver`, `skipToken` and structural sharing are
re-exported from `@tanstack/query-core`, which the lockfile resolves to 5.108.4, the same tag as
the links below.

| Derived value     | Computed with                                                                                       | Kept stable by                                            | Docs for the pinned version                                                                                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `visibleIds`      | `derive.visibleIds` in the grid `combine` over the slice of users, followed ids, filter and sort    | structural sharing of the `combine` result                | [useQueries](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/functions/useQueries.md), [structural sharing](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#structural-sharing) |
| `visibleStats`    | `derive.visibleStats` in a `combine` over a `select` that calls `derive.visibleIds` and picks users | structural sharing of the visible users and of the result | [select](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#select), [useQueries](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/functions/useQueries.md)                         |
| `presenceCounts`  | `derive.presenceCounts` in a `combine` over the users slice                                         | structural sharing of the users slice and of the result   | [select](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#select), [useQueries](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/functions/useQueries.md)                         |
| `totalScore`      | `derive.totalScore` in a `combine` over the users slice                                             | a number                                                  | [useQueries](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/functions/useQueries.md)                                                                                                                                                                    |
| `topIds`          | `derive.topIds` in a `combine` over the slice of the leaderboard flag and the users                 | structural sharing of the `combine` result                | [useQueries](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/functions/useQueries.md), [structural sharing](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#structural-sharing) |
| `followedOnline`  | `derive.followedOnline` in a `combine` over a `select` that picks the followed users                | a number; the followed users by structural sharing        | [select](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#select), [useQueries](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/functions/useQueries.md)                         |
| `selectedDetails` | `derive.selectedDetails` in a `combine` over the selected user and whether its id is followed       | structural sharing of the slice and of the result         | [select](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#select), [tracked properties](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/guides/render-optimizations.md#tracked-properties) |

Cards, leaderboard rows, the filter bar and the feature hooks are not derived values: each is a
`useQuery` with a `select` that picks its fields, kept stable by structural sharing. Each side
effect is one
[QueryObserver](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/classes/QueryObserver.md)
on its feature query with a `select` of the feature data and `notifyOnChangeProps: ['data']`, so
its listener runs once per `requestDone`, during `dispatch`; `dispose` unsubscribes them, clears
the cache with
[QueryClient.clear](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/classes/QueryClient.md)
and restores the default scheduler. React hears about a change on the
[notifyManager](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/variables/notifyManager.md)
schedule, by default `setTimeout(callback, 0)`, which batches every notification of one event into
one React update; `createStore` sets a scheduler that hands `deferred.capture(callback)` to the
library's own `defaultScheduler`, so the timing and the batching stay the library's, the harness
attributes the commits, and the happy-dom contract runs the captured callbacks between events.

## Exceptions

`fixed-inputs`: a `select` reruns whenever its query data changes and a `combine` whenever its
selected slice changes, and both inputs are fixed when the hook is written, so an input the getter
would not read still triggers a call. Two values pay for it:

- `visibleIds` is computed by two observers, and TanStack Query has no way to share one: `select`
  and `combine` results live in the `QueryObserver` and `QueriesObserver` of the hook that created
  them, and every hook creates its own. The grid `combine` reads the users, followed ids, filter
  and sort, so it also reruns on the 25 follow events outside the followed-only filter. The stats
  need the visible users as a middle list, and only a `select` can produce a list from a computed
  value, so the stats `select` calls `derive.visibleIds` on every write to the board query: every
  score, presence, follow, filter, sort, select and leaderboard event. The selected id and the
  leaderboard flag stay in the board query because `selectedDetails`, `topIds` and the cards read
  them next to the users in one `select`; a `combine` over two queries would rerun on changes that
  touch only metadata (see the checklist).
- `topIds` reads the users slice whether the leaderboard is open or not, so it also reruns on the
  4,089 score and 56 presence events while the leaderboard is closed. The result then compares
  equal to the last one and keeps its reference, so nothing renders.

Every other value equals its reference count, in every gate cell. This id has no golden row (the `tanstack-query` row
only records the legacy port), so these counts are self-certified: only a human review of this note
and of the measured counts checks them.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. A `combine` runs once per event that changes its slice,
the stats `select` once per write to the board query; the clock, the unread badge and the app
events write other queries:

- `visibleIds`: (8,248 score + 120 presence + 30 follow + 6 filter + 5 sort) in the grid combine +
  (8,248 score + 120 presence + 30 follow + 6 filter + 5 sort + 20 select + 7 leaderboard) in the
  stats select = 16,845 (reference 8,384)
- `visibleStats`: 3,648 score + 77 presence events on visible users + 6 filter + 5 sort + 5 follow
  events that change the visible users = 3,741
- `presenceCounts`: 8,248 score + 120 presence = 8,368
- `totalScore`: 8,248 score + 120 presence = 8,368
- `topIds`: 8,248 score + 120 presence + 7 leaderboard = 8,375 (reference 4,230)
- `followedOnline`: 819 score + 8 presence events on followed users + 30 follow = 857
- `selectedDetails`: 20 select + 36 score + 1 presence event on the selected user = 57
- Total: 16,845 + 3,741 + 8,368 + 8,368 + 8,375 + 857 + 57 = 46,611 (reference 34,005)

## Checklist

- Memoization tool: yes; `select` and `combine`, each memoized on its input and function, with
  structural sharing on every slice and result and tracked properties on every observer. Every
  derived value is a `combine` over one `select`ed board slice.
- Middle layer on lists: yes; the `followedOnline` and `visibleStats` selects pick the followed and
  the visible users, and structural sharing keeps the previous array while every picked user is
  the same object, so a write to another user reruns neither `combine`.
- Duplicate subscribers: `visibleIds` runs in the grid `combine` and again in the stats `select`;
  observers do not share results, see Exceptions.
- Repeated binding calls: none counted. Each render calls `getOptimisticResult`, which reuses the
  memoized `select` and `combine`, and the effects that pass the options again after the commit
  reuse them too. Each derived value reads one query on purpose: in `useQueries` over two queries,
  a write that keeps one query's selected slice equal still changes its result metadata such as
  `dataUpdatedAt`, so the next render's `getOptimisticResult` takes the newer results and reruns
  `combine` with an equal view.
- Unmount delays: none that reach a count. A query left without observers is garbage collected
  after `gcTime`; `dispose` clears the cache first, and `QueryClientProvider` unmounts the client.
