# Derived values: Reducer listener fixture

Packages: none. Docs: <https://react.dev/reference/react/useReducer>

The fixture recomputes all seven derived values in `dispatch` after every event and keeps a
result when its items equal the last one. Each hook keeps its selected value in `useReducer`,
subscribes to the store in an effect and dispatches to the reducer from the store listener; the
reducer keeps the last value when the new one is `Object.is` equal. React renders such an update at
default priority on a task of its own scheduler, so the views change after `dispatch` returns.

| Derived value     | Computed with            | Kept stable by       | Docs for the pinned version                                |
| ----------------- | ------------------------ | -------------------- | ---------------------------------------------------------- |
| `visibleIds`      | `derive.visibleIds`      | item-wise comparison | [useReducer](https://react.dev/reference/react/useReducer) |
| `visibleStats`    | `derive.visibleStats`    | item-wise comparison | [useReducer](https://react.dev/reference/react/useReducer) |
| `presenceCounts`  | `derive.presenceCounts`  | item-wise comparison | [useReducer](https://react.dev/reference/react/useReducer) |
| `totalScore`      | `derive.totalScore`      | a number             | [useReducer](https://react.dev/reference/react/useReducer) |
| `topIds`          | `derive.topIds`          | item-wise comparison | [useReducer](https://react.dev/reference/react/useReducer) |
| `followedOnline`  | `derive.followedOnline`  | a number             | [useReducer](https://react.dev/reference/react/useReducer) |
| `selectedDetails` | `derive.selectedDetails` | item-wise comparison | [useReducer](https://react.dev/reference/react/useReducer) |

## Exceptions

`no-input-memo`: every value is recomputed on every event, so each count is the number of events.
The fixture pins no counts: it runs the browser-free steps and the Chrome runs of
`e2e/fixture-runs.e2e.ts`, which check that every commit is credited to its event. The fixture is
heavy, so on a slow machine its lab and manual runs may be cut off at the deadline; those runs
then check the events delivered before the cut-off.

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
- Repeated binding calls: the reducer selects from a precomputed snapshot, so extra reads compute
  nothing.
- Unmount delays: none; the effect cleanup and `dispose` drop the listeners.
