# Derived values: Reatom

Packages: `@reatom/core@1001.3.0`, `@reatom/react@1001.0.1`. Docs: <https://v1001.reatom.dev/>

`derived.ts` has one factory per value, each a `computed` over the atoms it reads; a `computed`
runs again only when one of those atoms changes. A shared `computed` roster maps the user atoms to
the users array. `withMemo` keeps list and object results when they are shallowly equal.

| Derived value     | Computed with                                                                         | Kept stable by | Docs for the pinned version                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `visibleIds`      | `computed` over the roster, filter, sort; followed ids under the followed-only filter | `withMemo`     | [computed](https://v1001.reatom.dev/reference/core/#computed), [withMemo](https://v1001.reatom.dev/start/extensions/) |
| `visibleStats`    | `computed` over `visibleIds` and the atoms of the visible users                       | `withMemo`     | [computed](https://v1001.reatom.dev/reference/core/#computed), [withMemo](https://v1001.reatom.dev/start/extensions/) |
| `presenceCounts`  | `computed` over the roster                                                            | `withMemo`     | [computed](https://v1001.reatom.dev/reference/core/#computed), [withMemo](https://v1001.reatom.dev/start/extensions/) |
| `totalScore`      | `computed` over the roster                                                            | a number       | [computed](https://v1001.reatom.dev/reference/core/#computed)                                                         |
| `topIds`          | `computed` over the leaderboard flag; the roster only while it is open                | `withMemo`     | [computed](https://v1001.reatom.dev/reference/core/#computed), [withMemo](https://v1001.reatom.dev/start/extensions/) |
| `followedOnline`  | `computed` over followed ids and the atoms of the followed users                      | a number       | [computed](https://v1001.reatom.dev/reference/core/#computed)                                                         |
| `selectedDetails` | `computed` over the selected id, its user atom and a selection-followed flag          | `withMemo`     | [computed](https://v1001.reatom.dev/reference/core/#computed), [withMemo](https://v1001.reatom.dev/start/extensions/) |

Components read each atom with [useAtom](https://v1001.reatom.dev/reference/react/), and `dispatch`
writes one event inside [batch](https://v1001.reatom.dev/reference/core/#batch).

Each card reads one `computed` per user over its record, the followed ids and the selected id, so a
follow or select event reruns the card `computed` of every mounted card, and only the cards whose
result changes render. Cards are not derived values, so these runs add no recomputes, but they are
part of the measured event time of those two event types.

## Exceptions

None.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. A `computed` runs once per event that changes an atom it
read, so every value equals the reference:

- `visibleIds`: 8,248 score + 120 presence + 6 filter + 5 sort + 5 follow events under the
  followed-only filter = 8,384
- `visibleStats`: 3,648 score + 77 presence events on visible users + 6 filter + 5 sort + 5 follow
  events that change `visibleIds` = 3,741
- `presenceCounts`: 8,248 score + 120 presence = 8,368
- `totalScore`: 8,248 score + 120 presence = 8,368
- `topIds`: 4,159 score + 64 presence events while the leaderboard is open + 7 leaderboard = 4,230
- `followedOnline`: 819 score + 8 presence events on followed users + 30 follow = 857
- `selectedDetails`: 20 select + 36 score + 1 presence event on the selected user = 57
- Total: 8,384 + 3,741 + 8,368 + 8,368 + 4,230 + 857 + 57 = 34,005

## Checklist

- Memoization tool: `computed` for every value, `withMemo` for every list and object result.
- Middle layer on lists: `visibleIds` keeps its list through `withMemo`, and `visibleStats` and
  `followedOnline` read the picked user atoms, so a write to another user reaches neither.
- Duplicate subscribers: none; each value is one atom shared by its readers.
- Repeated binding calls: `useAtom` reads the atom's cached state, so a render recomputes nothing.
- Unmount delays: none; React drops the subscriptions on unmount and each run starts its own
  context.
