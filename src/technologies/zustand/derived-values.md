# Derived values: Zustand

Packages: `zustand@5.1.0`. Docs: <https://github.com/pmndrs/zustand/tree/v5.1.0/docs>

One vanilla store holds the board and one more each feature. Each derived value is computed in the
`useStore` selector of the component that shows it, and `useShallow` keeps list and object results
stable. Zustand exports no memoization of selector inputs, so every subscribed selector runs on
every board update.

| Derived value     | Computed with                                                            | Kept stable by | Docs for the pinned version                                                                     |
| ----------------- | ------------------------------------------------------------------------ | -------------- | ----------------------------------------------------------------------------------------------- |
| `visibleIds`      | `derive.visibleIds` in the grid selector and again in the stats selector | `useShallow`   | [useShallow](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md) |
| `visibleStats`    | `derive.visibleStats` over the users picked by those ids                 | `useShallow`   | [useShallow](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md) |
| `presenceCounts`  | `derive.presenceCounts` over the users                                   | `useShallow`   | [useShallow](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md) |
| `totalScore`      | `derive.totalScore` over the users                                       | a number       | [useStore](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-store.md)     |
| `topIds`          | `derive.topIds` over the leaderboard flag and the users                  | `useShallow`   | [useShallow](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md) |
| `followedOnline`  | `derive.followedOnline` over the followed users                          | a number       | [useStore](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-store.md)     |
| `selectedDetails` | `derive.selectedDetails` over the selected user and its follow flag      | `useShallow`   | [useShallow](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md) |

## Exceptions

`no-input-memo`: the Zustand docs compute derived values in `useStore` selectors without memoizing
them on their inputs, and third-party or hand-written memoization is not allowed, so recomputes
exceed the reference. The happy-dom contract checks only that they are at least the reference;
`counts.json` pins the exact profile below, the golden `zustand` row confirms it, and the run page
and the Chrome gate compare it exactly.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events, and every subscribed selector runs once per event. React
calls a selector twice more each time its result changes (once in the render, once in the check
after the commit), so each line adds 2 × the renders of the component that shows the value:

- `visibleIds`: 2 × 9,066 + 2 × (1,653 grid + 702 stats renders) = 22,842 (reference 8,384)
- `visibleStats`: 9,066 + 2 × 702 = 10,470 (reference 3,741)
- `presenceCounts`: 9,066 + 2 × 120 = 9,306 (reference 8,368)
- `totalScore`: 9,066 + 2 × 8,314 = 25,694 (reference 8,368)
- `topIds`: 9,066 + 2 × 57 = 9,180 (reference 4,230)
- `followedOnline`: 9,066 + 2 × 25 = 9,116 (reference 857)
- `selectedDetails`: 9,066 + 2 × 57 = 9,180 (reference 57)
- Total: 22,842 + 10,470 + 9,306 + 25,694 + 9,180 + 9,116 + 9,180 = 95,788 (reference 34,005)

## Checklist

- Memoization tool: none for inputs; `useShallow` is the equality tool on every list and object
  result.
- Middle layer on lists: not available; there are no memoized selectors to put in between.
- Duplicate subscribers: `visibleIds` runs in the grid selector and again in the stats selector.
- Repeated binding calls: yes; `useStore` calls a selector again in render and after the commit
  whenever its result changes.
- Unmount delays: none; `dispose` removes the side effect subscriptions.
