# Derived values: Nano Stores

Packages: `nanostores@1.5.5`, `@nanostores/react@2.0.1`. Docs: <https://github.com/nanostores/nanostores/tree/1.5.5>

`createStore` makes every store per mount: a
[map](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#maps) store per user, an
[atom](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#atoms) per board field and
per feature field. `derived.ts` has one
[computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores) store
per derived value. A computed store lists its input stores when it is created and reruns when one
of them changes by that input's `eq`. A shared computed roster maps the user stores to the users
array, so it changes on every score and presence event. Every computed store whose result is a list
or an object has `store.eq = shallowEqual`
([value comparison](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison)):
on `set` it keeps the old value and calls no listener when the new one has the same items or the
same own values. Neither `nanostores@1.5.5` nor `@nanostores/react@2.0.1` exports a comparator
(`eq` defaults to `Object.is`, and the docs example imports a third-party one), so the comparator is
the shared `shallowEqual` of `src/kit/tech.ts`, assigned to the store and never called by the port.

| Derived value     | Computed with                                                                    | Kept stable by                                                        | Docs for the pinned version                                                                                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visibleIds`      | `computed` over the roster, followed ids, filter and sort                        | `store.eq = shallowEqual`                                             | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [value comparison](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison) |
| `visibleStats`    | `computed` over a middle `computed` that picks the users of `visibleIds`         | `store.eq = shallowEqual` on the middle list and on the result object | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [value comparison](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison) |
| `presenceCounts`  | `computed` over the roster                                                       | `store.eq = shallowEqual`                                             | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [value comparison](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison) |
| `totalScore`      | `computed` over the roster                                                       | a number, compared with `Object.is`                                   | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores)                                                                                                     |
| `topIds`          | `computed` over the leaderboard flag and the roster                              | `store.eq = shallowEqual`                                             | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [value comparison](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison) |
| `followedOnline`  | `computed` over a middle `computed` that picks the users of the followed ids     | `store.eq = shallowEqual` on the middle list; the result is a number  | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [value comparison](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison) |
| `selectedDetails` | a `computed` per user over its map and its followed flag, picked by `selectedId` | `store.eq = shallowEqual`                                             | [computed](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [lazy stores](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#lazy-stores)           |

Components read every store with
[useStore](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#react--preact) from
`@nanostores/react`. Cards read the user map and two computed flags per user (followed, selected),
so a follow or select event reruns only the flags of mounted cards; leaderboard rows read the user
map with the [keys](https://github.com/nanostores/react/blob/2.0.1/README.md#keys) option, so a
presence change that keeps the score does not render them. The filter bar reads the filter and
sort atoms. A presence event writes two keys of the user map inside
[batch](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#batching), so its listeners
run once. Each side effect is a `listen` on the data atom of its feature; `dispose` removes them.

## Exceptions

`fixed-inputs`: a computed store reruns whenever one of the stores it was created with changes,
whether or not the run reads it. `visibleIds` lists the followed ids, so it also reruns on the 25
follow events outside the followed-only filter, and `topIds` lists the roster, so it also reruns on
the 4,089 score and 56 presence events while the leaderboard is closed. Both results then equal the
last ones by `shallowEqual`, so the stores keep their arrays, call no listener, and nothing renders
or reruns downstream. The golden `nanostores` row pins this profile.

`library-timer`: the unmount delay below runs on a library timer that `deferred.capture` cannot
reach, so the recomputes of `selectedDetails` depend on the machine. `meta.ts` lists that value in
`timerMovedValues`, and the gate checks only that its recomputes are at least the reference; every
other count is exact, drained and at realtime alike.

## Library timer

`nanostores@1.5.5` keeps a computed store mounted for `STORE_UNMOUNT_DELAY` (1000 ms) after its last
listener leaves: `onMount` in
[lifecycle/index.js](https://github.com/nanostores/nanostores/blob/1.5.5/lifecycle/index.js#L117)
replaces the store's `off` with a `setTimeout` of that delay, and only when it fires does the store
drop the subscriptions of its inputs ([lazy stores](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#lazy-stores)).
The port never sees that timer: it is created inside the library when `useStore` unsubscribes.

It moves `selectedDetails` only. When `selectedId` changes, `useSelected` unsubscribes from the
store of the previous user, which stays subscribed to that user's map and followed flag for one
second of wall-clock time and reruns on every event that changes that map or flag in that second,
with no component reading it. `useStore` also calls `get()` once on a store before it subscribes,
which mounts and releases it and starts the same timer; a user deselected less than one second after
being selected is therefore dropped one second after the selection. No other store loses its last
listener while it would still rerun: the roster and the values that the board always shows stay
subscribed, and the per-user flags of a card that unmounts call no `derive` function.

The one second is wall-clock time, so the part of the schedule it covers depends on the pacing and
on the machine. A drain run delivers events as fast as the browser commits, so many more of them
fall inside the second, and their number varies from run to run. At realtime each event is
delivered at its scheduled time, except that the runner pauses at every checkpoint (one second after
each filter or sort event) for 300 ms plus the lateness of its timer plus the time the view check
takes, and the schedule does not advance during a pause. With pauses of exactly 300 ms, 16 score
events of a previously selected user fall within one second of schedule time after its deselection
at 400 users, scale 1; the checkpoint at 26 s pauses inside the window that opens at 25.5 s and
moves one of them past the timer, so 15 of them rerun the store. The same arithmetic gives the
golden row in every cell: 15 extra runs at 400 users at every scale, 62 at 100 users and 4 at
1,600 users.

Those are the counts of a fast machine. The checkpoint at 11 s pauses inside the window that opens
at 10.5 s, and one event of that window lands only 18.7 ms before the timer when the pause takes
exactly 300 ms; at 100 users one event lands 2.6 ms of schedule time after the timer and
another 8.1 ms before it, with no checkpoint between. A view check, a delivery or a commit that
takes a few milliseconds longer moves such an event across the edge: a slower machine gives 71 at
400 users where a fast one gives the golden 72. `selectedDetails` therefore varies with the machine
at either pacing, so the count gate, the golden comparison and the run page check only that its
recomputes are at least the reference, and leave out the recompute total, which includes them.
`counts.json` keeps the realtime counts of a fast machine, and the profile below works out the
golden 72.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. A computed store runs once per event that changes one of
its input stores by that input's `eq`; app events, the clock and the unread badge change no input of
a derived value:

- `visibleIds`: 8,248 score + 120 presence + 6 filter + 5 sort + 30 follow = 8,409 (reference
  8,384)
- `visibleStats`: 3,648 score + 77 presence events on visible users + 6 filter + 5 sort + 5 follow
  events that change `visibleIds` = 3,741
- `presenceCounts`: 8,248 score + 120 presence = 8,368
- `totalScore`: 8,248 score + 120 presence = 8,368
- `topIds`: 8,248 score + 120 presence + 7 leaderboard = 8,375 (reference 4,230)
- `followedOnline`: 819 score + 8 presence events on followed users + 30 follow = 857
- `selectedDetails`: 20 select + 36 score + 1 presence event on the selected user + 15 score
  events on the previously selected user during the unmount delay (at realtime on a fast machine)
  = 72 (reference 57)
- Total: 8,409 + 3,741 + 8,368 + 8,368 + 8,375 + 857 + 72 = 38,190 (reference 34,005)

## Checklist

- Memoization tool: `computed` for every value and both middle lists, with `shallowEqual` as the
  `eq` of every list and object result; the kit's comparator stands in for the one the packages do
  not export.
- Middle layer on lists: `visibleStats` and `followedOnline` read middle computed stores that pick
  the visible and the followed users and keep their previous array while every picked user is the
  same object, so a write to another user calls none of their listeners and reruns neither value.
- Duplicate subscribers: none; each value is one computed store shared by its readers, and the grid
  and the visible-users middle store both listen to the same `visibleIds` store.
- Repeated binding calls: `useStore` calls `get()` in every render, which reruns a computed store
  only when an input changed by its `eq` since the last run, so a render adds no runs.
- Unmount delays: yes; a computed store stays subscribed to its inputs for one second after its
  last listener leaves (`STORE_UNMOUNT_DELAY`), which adds `selectedDetails` runs of the previously
  selected users, 15 at realtime on a fast machine (see Library timer).
