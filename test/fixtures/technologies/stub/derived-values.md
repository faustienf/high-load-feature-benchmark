# Derived values: Stub

Packages: `zustand@5.1.0`. Docs: <https://github.com/pmndrs/zustand/tree/v5.1.0/docs>

How each of the seven derived values is computed, what keeps it stable and how often it is
recomputed at 400 users, scale 1. pnpm verify:tech checks the pinned versions above, a docs link in
each row of the table, every exception in meta.ts, that the arithmetic of each profile line
computes the count after its last `=`, the count that counts.json pins, and that the Total adds up
the lines.

| Derived value     | Computed with | Kept stable by | Docs for the pinned version |
| ----------------- | ------------- | -------------- | --------------------------- |
| `visibleIds`      | [fill in]     | [fill in]      | [fill in]                   |
| `visibleStats`    | [fill in]     | [fill in]      | [fill in]                   |
| `presenceCounts`  | [fill in]     | [fill in]      | [fill in]                   |
| `totalScore`      | [fill in]     | [fill in]      | [fill in]                   |
| `topIds`          | [fill in]     | [fill in]      | [fill in]                   |
| `followedOnline`  | [fill in]     | [fill in]      | [fill in]                   |
| `selectedDetails` | [fill in]     | [fill in]      | [fill in]                   |

## Exceptions

[fill in] None, or each exception listed in meta.ts and why the library needs it; library-timer also needs timerMovedValues in meta.ts and a `## Library timer` section that names them.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. The reference recomputes each value only when one
of its inputs changes:

| Derived value     | Reference |
| ----------------- | --------- |
| `visibleIds`      | 8,384     |
| `visibleStats`    | 3,741     |
| `presenceCounts`  | 8,368     |
| `totalScore`      | 8,368     |
| `topIds`          | 4,230     |
| `followedOnline`  | 857       |
| `selectedDetails` | 57        |
| Total             | 34,005    |

The arithmetic for this library: one line per value and a total, each ending in `= <count>` and
worked out from the event counts. Every number left of the last `=` is an operand of x, ×, +, -, −
and parentheses; inline code, links and parentheses without digits are prose:

- `visibleIds`: [fill in]
- `visibleStats`: [fill in]
- `presenceCounts`: [fill in]
- `totalScore`: [fill in]
- `topIds`: [fill in]
- `followedOnline`: [fill in]
- `selectedDetails`: [fill in]
- Total: [fill in]

## Checklist

- Memoization tool: does the library export one, and is it used for every value it applies to? [fill in]
- Middle layer on lists: are the visible and followed user lists kept stable, so a write to an unrelated user recomputes nothing downstream? [fill in]
- Duplicate subscribers: is any value computed by two subscribers? [fill in]
- Repeated binding calls: does the binding call a selector again in render or after the commit, like useSyncExternalStore without a selector cache? [fill in]
- Unmount delays: does the library keep subscriptions or caches alive after unmount? [fill in]
