# Technology contract

A technology is one folder, `src/technologies/<id>/`. The harness plays one seeded scenario of
events against its store, the kit renders the same board through its hooks, and the counts of
renders, recomputes and side effects are compared with the reference and pinned. This page is all a
port needs. The rules on how a library may be used are in [fairness.md](fairness.md); the agent
workflow is the `add-technology` skill in `.agents/skills/add-technology/SKILL.md`.

## The folder

| File                | Written by                   | Holds                                                                 |
| ------------------- | ---------------------------- | --------------------------------------------------------------------- |
| `meta.ts`           | `pnpm new-tech`, then you    | `export default defineTechnology({ ... })`                            |
| `store.ts`          | you                          | the `CreateStore` function                                            |
| `bindings.tsx`      | you                          | `export default defineBindings({ createStore, Provider?, ...hooks })` |
| `derived-values.md` | `pnpm new-tech`, then you    | how the seven derived values are computed, with the recompute profile |
| `counts.json`       | `pnpm verify:tech`           | the pinned Chrome counts; never edited by hand                        |
| other `.ts`, `.tsx` | you, when the port needs one | helpers; split the store and the bindings as the library suggests     |

Nothing else belongs in the folder: `pnpm verify:tech` refuses JavaScript, declaration and test
files and any other file with `E-META`, because its checks read only these.

The runner page finds every folder through `import.meta.glob` in `src/technologies/metas.ts` and
`src/technologies/catalog.ts`, and the smoke tests and the count gate list the folders with
`readdirSync` in `e2e/gatePlan.ts`, so a new folder is picked up by itself. The site shows a
technology once a published pass holds it, under the `label` and in the color of the `paletteSlot`
of its `meta.ts`, and lists its `equalityTools` and `notes` in Libraries as the current port's. The
site reads `meta.ts` alone, through `src/technologies/metas.ts`, never a store, the bindings or a
library package. A technology changes only its folder, `package.json` and the lockfile.

A file in the folder imports only `src/kit/tech.ts` (as `'../../kit/tech.ts'`), files of its own
folder, `react` and the packages listed in `meta.packages`. Nothing outside the folder imports those
packages. `src/importBoundaries.test.ts` checks the sources and `pnpm check:runner-page` checks the
built `/runner/` chunks and that the built site pages load nothing of a technology but `meta.ts`.

Step 6 (`E-CHUNK`) accepts in the technology chunks React, the packages of `meta.packages` and the
`dependencies` and `optionalDependencies` those packages declare, followed through every installed
version the lockfile resolves, by the name they are installed under; it prints the dependencies a
chunk bundles, and any other package fails it. Never list, pin or import such a dependency: the
folder does not import it, so `E-PACKAGES` would fail. A peer dependency is not accepted: the
technology provides it, so the folder imports and lists it like the core of a binding, and a peer
bundled without that (an optional peer such as `immer` behind a middleware) is a gap to report.

## meta.ts

| Field              | Required             | Rule                                                                                                                                                                                                                                                                                                                                         |
| ------------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`               | yes                  | the folder name and the permanent key of results: lowercase words of letters and digits joined by hyphens, at most 40 chars                                                                                                                                                                                                                  |
| `label`            | yes                  | the display name on the site                                                                                                                                                                                                                                                                                                                 |
| `packages`         | yes                  | every library package the folder imports, each pinned exactly in `package.json`; never `react`, `react-dom` or `scheduler`                                                                                                                                                                                                                   |
| `homepage`         | no                   | an https link to the library docs                                                                                                                                                                                                                                                                                                            |
| `equalityTools`    | yes                  | `{ api, docs }` for each memoization or equality API the port uses, linked to the docs of the pinned version; at least one when `packages` is not empty                                                                                                                                                                                      |
| `notes`            | no                   | one paragraph shown in Libraries on the site: how state is laid out and how derived values are computed; an API name in it, such as `useShallow` or `store.eq`, is one the sources use or the packages' types declare (step 1)                                                                                                               |
| `variantOf`        | variants             | the id this technology varies; `pnpm new-tech --from` writes it                                                                                                                                                                                                                                                                              |
| `exceptions`       | no                   | `no-input-memo` or `fixed-inputs`, `no-memo` and `library-timer`, see [Exceptions](#exceptions)                                                                                                                                                                                                                                              |
| `timerMovedValues` | with `library-timer` | the derived values the library timer moves, by name (`['selectedDetails']`); required with `library-timer`, refused without it, and exactly the values the owner approved for the id in `timerMovedApprovals` (`src/harness/goldenCounts.ts`); their recomputes are checked only to be at least the reference, see [Exceptions](#exceptions) |
| `paletteSlot`      | yes                  | written by `pnpm new-tech`: for an id of a published pass, the slot the site already shows it in, else the first free slot of `src/site/palette/slots.ts` (0 to 9); the site's color of the technology; leave it as it is                                                                                                                    |

## store.ts

```ts
export const createMyStore: CreateStore<MyHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
  deferred,
}) => ({ dispatch, handles, dispose })
```

The kit calls `createStore` once per mount, after the mount timer starts and before the first
render. Every store, atom, actor, client, cache and subscription is created inside it, so a second
mount starts clean.

| Input           | What it is                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------- |
| `state`         | the initial `State`, a fresh copy the store owns                                              |
| `sideEffects`   | `{ id, kind, featureId }[]`: work a real app hangs on the completion of a feature request     |
| `derive`        | the seven counted derived-value functions; every derived value is computed through them       |
| `runSideEffect` | call it once per side effect run                                                              |
| `deferred`      | `capture(callback)` wraps library work that runs later on the library's own schedule          |
| `handles`       | out: whatever the hooks need (the store, the atoms, the actors, `derive`); passed to Provider |
| `dispatch`      | out: applies one event synchronously and throws when it cannot                                |
| `dispose`       | out, optional: releases subscriptions, stops actors, clears clients on unmount                |

### State and events

`State` holds `users` (indexed by id: `users[id].id === id`), `followedIds`, `filter`
(`{ presence, minScore, isFollowedOnly }`), `sort` (`'score'` or `'name'`), `selectedId`,
`isLeaderboardOpen`, `clockSeconds`, `unread` and `features` (`{ id, counter, status, data }`,
indexed by id). At 400 users and scale 1 the scenario starts with 24 followed users, user 0
selected, the leaderboard open, filter `{ presence: 'all', minScore: 0, isFollowedOnly: false }`,
sort `'score'`, 150 features and 70 side effects; features and side effects grow with the scale.

| Event            | Payload               | Change                                                             | At 400 users, scale 1 |
| ---------------- | --------------------- | ------------------------------------------------------------------ | --------------------: |
| `score`          | `id, delta`           | `users[id].score += delta`                                         |                 8,248 |
| `presence`       | `id, presence, score` | `users[id]` takes the new presence and score                       |                   120 |
| `follow`         | `id, isFollowed`      | add `id` to `followedIds` or remove it; the order is never shown   |                    30 |
| `filter`         | `filter`              | replace `filter`                                                   |                     6 |
| `sort`           | `sort`                | replace `sort`                                                     |                     5 |
| `select`         | `id`                  | `selectedId = id`                                                  |                    20 |
| `leaderboard`    | `isOpen`              | `isLeaderboardOpen = isOpen`                                       |                     7 |
| `clock`          | `seconds`             | `clockSeconds = seconds`                                           |                    30 |
| `unread`         | `delta`               | `unread += delta`                                                  |                   600 |
| `featureCounter` | `id, delta`           | `features[id].counter += delta`                                    |                 2,250 |
| `requestStart`   | `id`                  | `features[id].status = 'loading'`                                  |                   150 |
| `requestDone`    | `id, data`            | `status = 'ready'`, `data = data`; then the feature's side effects |                   148 |

The first nine are the 9,066 board events; the last three are the 2,548 feature events, which grow
with the scale.

### Derived values

Counting starts after the mount, so computing each value once at mount is free. After that, every
call to a `derive` function is one recompute. The reference count of a value is the number of
delivered events that change one of its inputs, compared item by item (arrays by `Object.is` per
item, objects by their own values), as `src/core/touches.ts` defines:

| Value             | Call                                                          | Inputs                                                                    | Reference at 400 users, scale 1                                   |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `visibleIds`      | `derive.visibleIds(users, readFollowedIds, { filter, sort })` | `users`, `filter`, `sort`, and `followedIds` only while `isFollowedOnly`  | 8,248 score + 120 presence + 6 filter + 5 sort + 5 follow = 8,384 |
| `visibleStats`    | `derive.visibleStats(visibleUsers)`                           | the users that `visibleIds` picks, item by item                           | 3,648 score + 77 presence + 6 filter + 5 sort + 5 follow = 3,741  |
| `presenceCounts`  | `derive.presenceCounts(users)`                                | `users`                                                                   | 8,248 score + 120 presence = 8,368                                |
| `totalScore`      | `derive.totalScore(users)`                                    | `users`                                                                   | 8,248 score + 120 presence = 8,368                                |
| `topIds`          | `derive.topIds(isOpen, readUsers)`                            | the open flag, and `users` only while open; closing computes once to `[]` | 4,159 score + 64 presence + 7 leaderboard = 4,230                 |
| `followedOnline`  | `derive.followedOnline(followedUsers)`                        | the users that `followedIds` picks, item by item                          | 819 score + 8 presence + 30 follow = 857                          |
| `selectedDetails` | `derive.selectedDetails(users[selectedId], isFollowed)`       | the selected user and whether its id is in `followedIds`                  | 20 select + 36 score + 1 presence = 57                            |

The reference total is 34,005. `readFollowedIds` and `readUsers` are getters: the function calls
them only when the value depends on them, so a library that tracks dependencies as they are read
skips those inputs by itself. Without a recompute exception (`no-input-memo` or `fixed-inputs`)
every value must equal its reference count exactly.

### Side effects

Each side effect runs exactly once per `requestDone` of its feature, through `runSideEffect`, during
`dispatch` or in work captured with `deferred`. Its `kind` (`before`, `after`, `onSelectorChange`,
`onTransition`, `async`) names how a real app would trigger it: around the update, on a selector
change, on a state transition or from an async effect. Use the library's own subscription, listener,
middleware or effect mechanism; the contract checks the number of runs.

### Deferred work

A library that notifies subscribers later on its own schedule (batching by time) lets the store
hook its scheduler. Wrap each scheduled callback with `deferred.capture(callback)` at the moment it
is scheduled and let the library run the returned function: the harness then times that work and
attributes the commits made inside it. The store never schedules work itself: when the library
takes a whole scheduler instead of a hook around each callback, hand the captured callback to the
library's own default scheduler, so the timing stays the library's.

On `/runner/` the captured work runs on the library's own timer between deliveries: a drain run
queues the next delivery on a timer after the dispatch, behind any timer the library scheduled
during it, and a realtime run waits for the scheduled time of the next event, so a callback
scheduled with no delay runs before the next event in both. Step 4 does the same: after the mount
and after each event, the happy-dom contract runs inside `act()` every captured callback that has
not run yet, including the work it captures in turn and the work captured while `act()` flushes
React's updates at its end, pass after pass until nothing is pending, before it checks the views or
plays the next event; when the library's timer fires later, the callback does not run a second time.
Two things differ from Chrome: happy-dom runs a captured callback right away, without the delay the
library scheduled it with, and it drops the work still pending when the tree unmounts, which in
Chrome runs on the library's timer after the unmount. A library whose notifications reach React only
through captured callbacks therefore passes step 4 with its own scheduler; never make the scheduler
synchronous in the port, which removes the batching being measured. A library timer that is not
captured never runs in step 4, so views that wait for it fail `E-VIEWS`.

A library timer that the store cannot hook this way, such as the delay before an unused store drops
its subscriptions, runs on the wall clock: the recomputes it lets through depend on the pacing and
on the speed of the machine, so the drain count differs from the realtime count (`E-PACING`), and
two realtime runs on different machines can differ too. Never tune the timing around it: the
technology declares `library-timer` and lists the derived values the timer moves in
`timerMovedValues` (see [Exceptions](#exceptions)). Their recomputes are then checked only to be at
least the reference, and every other count stays exact at both pacings, as for any other
technology. Such a timer may move recomputes only; views that wait for a timer the store cannot
hook are a gap to report.

To work out the counts such a timer moves on a fast machine, map it onto the schedule as a realtime
run plays it: each event is delivered at its scheduled time, except that the runner pauses at every
checkpoint (one second after each `filter` and `sort` event) to check the views, and the schedule
does not advance during a pause. A pause lasts 300 ms plus the lateness of its timer plus the time
the view check takes (`resumeAfterPause` in `src/harness/runner/createRunner.ts`), so it is longer
on a slower machine. A timer that a pause falls inside therefore covers at least 300 ms less of the
schedule than its delay, and an event that lands within a few milliseconds of the timer crosses it
on a slower machine.

The harness credits a commit to an event from its `dispatch` until the runner's probe for that
event runs. The runner posts the probe as a message task from a microtask it queues when
`dispatch` returns, so the probe runs after every microtask queued during `dispatch` and after every
task those microtasks posted. React commits an update from `useSyncExternalStore` in such a
microtask. A binding that re-renders through `useState` or `useReducer` from a store listener
schedules a default-priority render, which React posts to a task of its own scheduler from such a
microtask, so that render and its commit are credited to the event too; nothing in the port has to
make it synchronous. A commit made while a captured callback runs, or in a microtask queued in it,
is credited to that callback; a default-priority render that a captured callback schedules runs
after it and is not. A commit that lands while the window of a later event is open is credited to
that event. Any other commit counts as unattributed and fails the run, such as one from a library
timer of a millisecond or more that the store does not capture: the runner page's count check, the
manual and top-level smoke runs (`E-SMOKE`) and `pnpm bench` accept none. On loaded Linux CI
runners a sound port has still left one to three commits of a run outside every window, so the
Chrome count gate of `pnpm verify:tech` and `pnpm e2e` (`e2e/count-gate.e2e.ts`) checks the counts
and accepts up to ten unattributed commits in a run; a store timer such as the `late-timer`
fixture's leaves more than one per event in a drain run. A timer without a delay can run before the
probe and be credited, so step 4 is what catches it (`E-VIEWS`). Step 4 cannot show unattributed
commits, because `act()` flushes React's work before each check. The `reducer-listener` and
`late-timer` fixtures in `test/fixtures/technologies` pin both sides in Chrome through
`e2e/fixture-runs.e2e.ts`.

## bindings.tsx

```ts
export default defineBindings({ createStore, Provider, wrapComponent, ...fifteenHooks })
```

| Hook                          | Returns                                                                | Shown by         |
| ----------------------------- | ---------------------------------------------------------------------- | ---------------- |
| `usePresenceCounts()`         | `presenceCounts`                                                       | `presenceCounts` |
| `useTotalScore()`             | `totalScore`                                                           | `totalScore`     |
| `useFollowedOnline()`         | `followedOnline`                                                       | `followedOnline` |
| `useVisibleStats()`           | `visibleStats`                                                         | `visibleStats`   |
| `useUnread()`                 | `unread`                                                               | `badge`          |
| `useClock()`                  | `clockSeconds`                                                         | `clock`          |
| `useFilterBar()`              | `{ filter, sort }`                                                     | `filterBar`      |
| `useVisibleIds()`             | `visibleIds`                                                           | `grid`           |
| `useCard(id)`                 | `{ name, score, presence, isFollowed, isSelected }` of user `id`       | `card`           |
| `useTopIds()`                 | `topIds`                                                               | `leaderboard`    |
| `useLeaderboardRow(id)`       | `{ name, score }` of user `id`                                         | `leaderboardRow` |
| `useSelected()`               | `selectedDetails`                                                      | `selected`       |
| `useFeatureBucket(featureId)` | `featureBucket(counter)` of the feature (`featureBucket` from the kit) | `appComponent`   |
| `useFeatureStatus(featureId)` | `status` of the feature                                                | `appComponent`   |
| `useFeatureData(featureId)`   | `data` of the feature                                                  | `appComponent`   |

- Read the store through the library's official React binding.
- A hook re-renders its component only when what it returns changes: the kit compares each view
  with the last one, and an equal view counts as a wasted render. Keep list and object results
  stable with the library's equality tools; a comparator slot of a library tool whose packages
  export no comparator gets `shallowEqual` from `src/kit/tech.ts` (see
  [fairness.md](fairness.md#memoization)).
- Subscribe each hook to exactly the state its component shows; the renders and mounts of every
  component kind must equal what the views require.
- `Provider` gets `{ handles, children }`. `createHandlesContext(name)` from the kit gives a
  `Provider` and a `useHandles()` hook; nest the library's own provider inside it when it has one.
  Without `Provider` the kit renders the children as they are.
- `wrapComponent` wraps every tracked component, for a library that needs a higher-order component
  such as an observer. The kit still applies `memo` around the card, row and app components.
- The kit calls the hooks through one installed hook slot, so they follow the rules of hooks and
  compile with the React Compiler like any component.

## What the kit owns

The kit renders the 14 tracked component kinds (`board`, `presenceCounts`, `totalScore`,
`followedOnline`, `visibleStats`, `filterBar`, `grid`, `card`, `leaderboard`, `leaderboardRow`,
`selected`, `badge`, `clock`, `appComponent`) and their views, applies `memo` to `card`,
`leaderboardRow` and `appComponent`, records every commit, opens the store in a fixed order (the
schedule, then the mount timer, then `createStore`) and nests every technology's Provider the same
way. It memoizes nothing around the hooks of a technology: where a derived value is computed is
part of the measured idiom.

These counts come from the views alone, so they are the same for every technology. At 400 users and
scale 1:

| Kind             | Renders | Mounts |
| ---------------- | ------: | -----: |
| `board`          |       0 |      0 |
| `presenceCounts` |     120 |      0 |
| `totalScore`     |   8,314 |      0 |
| `followedOnline` |      25 |      0 |
| `visibleStats`   |     702 |      0 |
| `filterBar`      |      11 |      0 |
| `grid`           |   1,653 |      0 |
| `card`           |   3,677 |    384 |
| `leaderboard`    |      57 |      0 |
| `leaderboardRow` |     134 |     32 |
| `selected`       |      57 |      0 |
| `badge`          |     600 |      0 |
| `clock`          |      30 |      0 |
| `appComponent`   |  14,504 |      0 |

In all: 29,884 renders, 416 mounts, 0 wasted renders and 64 side-effect runs.

## Exceptions

A technology declares at most one of the two recompute exceptions. Each says why the library's own
tools cannot keep every value at its reference count, and both follow the same rule: the happy-dom
contract and the count gate accept recomputes at or above the reference and never below it, Chrome
then compares them exactly with `counts.json` (and the golden row of the id), the runner page shows
`NOT PINNED` for a cell `counts.json` does not hold, and `derived-values.md` works out every
recompute above the reference.

- **`no-input-memo`**: the library's docs compute derived values in selectors without memoizing
  them on their inputs, so each subscribed selector runs on every store update (Zustand, XState).
- **`fixed-inputs`**: the library memoizes derived values on a fixed list of inputs, so an input the
  getter would not read (followed ids outside the followed-only filter, users while the leaderboard
  is closed) still triggers a call (Redux `createSelector`, Nano Stores `computed`).

Two more exceptions stand apart from them:

- **`no-memo`**: the library cannot run under the React Compiler, for example bindings that track
  reads through proxies. The files the compiler must skip carry the `"use no memo"` directive;
  without the exception the directive fails with `E-COMPILER`.
- **`library-timer`**: the library runs a timer the store cannot hook with `deferred.capture`, such
  as the one second a Nano Stores computed store keeps the subscriptions of its inputs after its
  last listener leaves (`STORE_UNMOUNT_DELAY`). The recomputes such a timer adds depend on the
  machine, so `meta.ts` lists the values it moves in `timerMovedValues`, which the exception
  requires and which is refused without it (`E-META`). For those values the golden row
  (`E-GOLDEN`), `counts.json` (`E-COUNTS`), the drain comparison (`E-PACING`), the happy-dom
  contract and the runner page compare only the reference count and require the recomputes to be at
  least the reference (`E-RECOMPUTES`), and they leave out the recompute total, which includes
  them. Renders, mounts, wasted renders, side effects, delivery, the views and every other value
  stay exact, and the technology is counted like every other: drained, plus one realtime run at
  400 users, scale 1. `derived-values.md` needs a `## Library timer` section that names the
  package, the timer by its export or source location, its delay and, as inline code, exactly the
  values of `timerMovedValues`. The exception covers only the values it lists: any other value
  above the reference needs a recompute exception. Listing or extending `timerMovedValues` needs
  the owner for any id, golden row or not: the owner adds the values to `timerMovedApprovals` in
  `src/harness/goldenCounts.ts`, which a technology pull request never touches, and step 1 fails
  with `E-META` when `timerMovedValues` differs from what that list approves for the id.

## counts.json

The first `pnpm verify:tech <id>` run whose steps all pass writes it, after step 8; later runs
compare exactly and stop at the first divergence with `E-COUNTS`. Each cell holds a drain count,
which the realtime count at 400 users, scale 1 must equal, except for the recomputes of a value in
`timerMovedValues` and the recompute total: they are stored as recorded and never compared, only the
reference count of that value is (the `nanostores` file still holds the realtime counts of a fast
machine for `selectedDetails` and the total). A deliberate change is explained in
`derived-values.md` and pinned with `pnpm verify:tech <id> --rewrite-counts`, which also pins a gate
cell that `counts.json` does not hold yet (`E-COUNTS` names it). Before anything is written, every
cell must hold the golden row of the id where that row has a counted run (`E-GOLDEN`), side effects
equal to the reference (`E-SIDE-EFFECTS`) and recomputes at least the reference, and equal to it
unless `meta.ts` declares `no-input-memo` or `fixed-inputs` or lists the value in `timerMovedValues`
(`E-RECOMPUTES`); in every cell the renders and mounts of each kind equal what the views require,
with no wasted render.

For a technology with a recompute exception and no golden row, nothing but its own note vouches for
the pinned recomputes: they are self-certified. The `PASS` line of `pnpm verify:tech` and the
runner page say so, declaring such an exception is an Ask first item in `AGENTS.md`, and a human
reviews the note and `counts.json` before the technology is merged.

| Field           | Value                                                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion` | `1`                                                                                                                                                                   |
| `technology`    | the id                                                                                                                                                                |
| `scenario`      | `{ durationMs: 30000, startScoreRate: 50, endScoreRate: 500, cpuSlowdown: 1 }`                                                                                        |
| `cells`         | `{ users, scale, counts }` for 100 users at scale 1, 400 users at scales 1–4, 1,600 users at scale 1                                                                  |
| `counts`        | `scheduled`, `delivered`, `deliveredBoardEvents`, `totals`, `renders` per kind, `recomputes` per value (`actual`, `reference`), `sideEffects` (`actual`, `reference`) |

`test/golden/counts.json` holds the counts of the original ports. When the id equals one of its
rows (except `tanstack-query`, see below), the counts must also equal that row in every cell the
row has (`E-GOLDEN`); for `reference`
these are the rows whose recomputes equal the reference (`reatom` and `jotai`). Every technology
still pins all six cells: a cell its row lacks (the `redux` row has no run at 400 users, scales 2
to 4) pins the port's own counts, held to the reference as for an id without a row. Renders, mounts and
side effects are the same in every row; only recomputes differ. The original Jotai and Nano Stores
ports passed third-party deep-equal comparators to `selectAtom` and `.eq`; a port passes the shared
`shallowEqual` of the kit there instead, and both rows hold. The `nanostores` row was counted at
realtime pacing on a fast machine, and its `selectedDetails` follows the library timer of Nano
Stores, so a Nano Stores port declares `library-timer` with `timerMovedValues: ['selectedDetails']`:
the row is compared with every count but that value, held to its reference, and the total. A
row that the rules still cannot reach stops the port at a gap with a truthful note; the row stays
as it is. At 400 users and scale 1:

| Row               | visibleIds | visibleStats | presenceCounts | totalScore | topIds | followedOnline | selectedDetails |  Total |
| ----------------- | ---------: | -----------: | -------------: | ---------: | -----: | -------------: | --------------: | -----: |
| `reatom`, `jotai` |      8,384 |        3,741 |          8,368 |      8,368 |  4,230 |            857 |              57 | 34,005 |
| `redux`           |      8,409 |        3,741 |          8,368 |      8,368 |  8,375 |            857 |              57 | 38,175 |
| `nanostores`      |      8,409 |        3,741 |          8,368 |      8,368 |  8,375 |            857 |              72 | 38,190 |
| `tanstack-query`  |     16,818 |        8,409 |          8,368 |      8,368 |  8,375 |          8,398 |           8,418 | 67,154 |
| `xstate`          |     18,132 |        9,066 |          9,066 |      9,066 |  9,066 |          9,066 |           9,066 | 72,528 |
| `zustand`         |     22,842 |       10,470 |          9,306 |     25,694 |  9,180 |          9,116 |           9,180 | 95,788 |

How the rows add up:

- `reatom`, `jotai`: the reference. Derivations read inputs through the getters only when needed,
  and an unchanged result stops further work.
- `redux`, `nanostores` (`fixed-inputs`): memoized selectors over a fixed input list.
  `visibleIds` also reruns on the 25 follow events outside the followed-only filter, `topIds` on
  the 8,368 user events whether the leaderboard is open or not, plus the 7 toggles. `nanostores`
  adds 15 `selectedDetails` runs at realtime pacing on a fast machine: the store of the previously
  selected user stays subscribed during the library's unmount delay (`library-timer`); a slower
  machine or a drain run gives another number.
- `tanstack-query`: fixed inputs as above, `visibleIds` computed by two observers (2 × 8,409), and
  `visibleStats`, `followedOnline` and `selectedDetails` rerun on every change of the data they
  combine (8,409, 8,368 + 30 follow, 8,368 + 30 follow + 20 select).
- `xstate` (`no-input-memo`): no input memoization; each subscribed selector runs once per board
  snapshot (9,066), and two hooks compute `visibleIds`.
- `zustand`: as `xstate`, plus React running a selector twice more each time its result changes;
  `src/technologies/zustand/derived-values.md` has the arithmetic.

The `tanstack-query` row measured a port that predates two memoization rules in
[fairness.md](fairness.md): a `select` per query, and `visibleIds` shared when the library can share
it. The row stays only as a record of that port (`recordOnlyRows` in `src/harness/goldenCounts.ts`):
a `tanstack-query` port follows the rules, is never compared with the row, and is gated like a new
id. The `xstate` row holds: XState selectors do not memoize on their inputs,
so two hooks computing `visibleIds` is the idiom, and an `xstate` port matches the row with
`no-input-memo`, as `zustand` does.

## derived-values.md

`pnpm new-tech` writes the template; `E-NOTE` fails until it is filled in. It holds:

- a `Packages:` line naming every package of `meta.packages` at its pin, as `` `name@version` ``,
  or `Packages: none.`;
- a table with one row per derived value: what computes it, what keeps the result stable and a docs
  link for the pinned version; a tool that a listed package re-exports from one of its own
  dependencies links the docs of that dependency at the version the lockfile resolves, and the
  note names that version;
- an `Exceptions` section that explains every exception in `meta.ts`, or says `None`;
- with `library-timer`, a `## Library timer` section that names the package, the timer as inline
  code (its export or source location), its delay (`1000 ms`, `1 s`) and, as inline code, exactly
  the derived values of `timerMovedValues` and no other;
- the section `## Expected recompute profile at 400 users, scale 1`: one line per value,
  ``- `name`: <arithmetic from the event counts above> = <count>``, and `- Total: … = <count>`;
- the checklist: memoization tool, middle layer on lists, duplicate subscribers, repeated binding
  calls, unmount delays.

A section whose heading names a gap (`## Gate gap`, `## Contract gap`) reports a port that the
contract or the gate stops; once the count gate passes and `counts.json` pins the counts, `E-NOTE`
rejects it, so the note never keeps a stale gap. No `[fill in]` marker may remain. Each profile line
is evaluated: inline code, links and parentheses without a digit are prose, and the numbers with
`x`, `×`, `+`, `-`, `−` and parentheses left of the last `=` must compute the count after it (a line
with several `=` computes it in every part), so every number there is an operand. A part with a
single number restates the count instead of working it out, and passes only when that number is the
reference of the value or the delivered events (9,066 board events, 11,614 in all). Every item of
the section is one line per derived value or the total, each at most once. `- Total:` must equal the
sum of the value lines. Each count must equal the recompute count `counts.json` pins at 400 users,
scale 1, except that the line of a value in `timerMovedValues` and the total are compared only with
the golden row of the id, when it has one, because their pins vary with the machine. Before the
counts are pinned, the lines are compared with the golden row of the id, else with the reference
when the technology declares no recompute exception, else only with their own arithmetic and sum.
Other technologies' `Packages:` lines are the record step 8 checks their pins against. The
reference, `reatom` and `zustand` notes are worked examples.

## pnpm verify:tech

`pnpm verify:tech <id | path> [--browser-free] [--rewrite-counts]` runs eight steps and stops at the
first failure with a stable code, the place, the problem, the expected and actual values of the
first divergence and the fix. It exits with 0 on PASS, 1 on a failure and 2 on a usage error.
`--browser-free` stops after step 5 and runs step 8; `pnpm verify:tech --codes` lists every code
with its fix, and `--codes --markdown` prints the table below. Step 1 also prints warnings that do
not fail the run but that a reviewer must check: a known third-party memoization or equality helper
in `meta.packages`, or more packages than a core and a React binding. The `PASS` line repeats the
number of warnings and says when the recomputes are self-certified. `pnpm verify` runs steps 1 and
2, the compiler check and the note check on every technology of `src/technologies/`
(`test/tooling/catalogStaticChecks.test.ts`), so a later edit or a stale note fails it too.

| Step | Checks                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | the folder holds only checked files, `meta.ts` against the schema and its `timerMovedValues` against the owner's `timerMovedApprovals`, every API name in `notes`, and the member of a dotted one, known to the sources, the type declarations of `meta.packages`, React or the platform, no `notImplemented()` left, packages pinned, installed and used; warnings for third-party helpers and extra packages                                     |
| 2    | imports; scheduling, code-evaluating and other forbidden APIs; globals outside the allowed ECMAScript built-ins; work, calls of folder functions and writes to state at module level; module-level object and array literals handed by name, not inline, to a function of `meta.packages` without `Object.freeze`; any use of the shared `shallowEqual` other than passing it into the comparator slot of a function imported from `meta.packages` |
| 3    | typecheck, oxlint and prettier on the folder; the React Compiler compiles every component and hook                                                                                                                                                                                                                                                                                                                                                 |
| 4    | the contract in happy-dom on two small scenarios, running the work captured with `deferred.capture` after each event: views, wasted renders, renders per kind, side effects, recomputes                                                                                                                                                                                                                                                            |
| 5    | mount, unmount and mount again with nothing carried over                                                                                                                                                                                                                                                                                                                                                                                           |
| 6    | the production build; the technology chunk loads exactly its packages and their run-time dependencies                                                                                                                                                                                                                                                                                                                                              |
| 7    | manual and top-level smoke runs, then the count gate in Chrome (drain cells and one realtime cell) against the golden, the reference profile and `counts.json`, which is written only after step 8 passes                                                                                                                                                                                                                                          |
| 8    | `derived-values.md`: arithmetic, pins and profile; `package.json`, `pnpm-workspace.yaml` and other technologies' pins unchanged; with git history, the files changed outside the folder                                                                                                                                                                                                                                                            |

Steps 2 and 8 read the source and the note, not the running program. A name assembled at run time
(from character codes, or strings joined at run time), a write through a function parameter and
arithmetic padded with `× 1` can pass them, so a reviewer reads every computed key, every write and
the note of a port; step 5 (`E-LEAK`) still fails any state that survives a remount and changes a
view.

## Error codes

Quoted from `scripts/tech/errorCodes.ts`; `test/tooling/agentDocs.test.ts` fails when this table
and the code differ. Regenerate it with `pnpm verify:tech --codes --markdown`, then run
`pnpm format`.

| Code                | Step | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Fix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `E-USAGE`           | 0    | The command names no technology folder, or a flag is unknown.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Run pnpm verify:tech \<id\> with an id from src/technologies, or a path to a folder with meta.ts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `E-META`            | 1    | meta.ts, store.ts or bindings.tsx is missing, the folder holds a file verify:tech does not check, or meta.ts does not load, breaks the schema, lists other timerMovedValues than the owner approved for the id, still holds a [fill in] prompt, names in notes an API, or a member of one, that no source of the folder uses and no package in meta.packages exports or declares, or, for a variant, has no notes or the notes of its source.                                                                                                                                                                                          | Keep only .ts and .tsx sources, derived-values.md and counts.json in the folder; export defineTechnology({ id, label, packages, equalityTools, paletteSlot }) by default, with id equal to the folder, https links, at least one equality tool when packages are listed, at most one of no-input-memo and fixed-inputs, timerMovedValues exactly when exceptions list library-timer, holding exactly the values the owner approved for the id in timerMovedApprovals of src/harness/goldenCounts.ts (listing or extending them needs the owner), and notes written for this technology, which a variant must have; in notes, name an API as the code calls it and the pinned version exports it, or describe it in words. |
| `E-NOT-IMPLEMENTED` | 1    | Pieces of the technology still throw notImplemented(); the message lists every one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Implement each listed function or hook and remove its notImplemented() call.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `E-PACKAGES`        | 1    | A package in meta.packages is not pinned exactly, not installed at its pin, shared with the app, or never imported.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Install with pnpm add -E \<package\>, list only the library packages the folder imports, and run pnpm install.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `E-IMPORTS`         | 2    | The folder imports something other than src/kit/tech.ts, its own files, react and its meta.packages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Import kit types and helpers from src/kit/tech.ts only, and list every library package in meta.packages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `E-FORBIDDEN-API`   | 2    | The code schedules its own work (timers, animation frames, idle callbacks, promises, then, catch and finally, dynamic imports and other microtasks, message events, channels, workers, the scheduler global), evaluates code from strings (eval, Function, a constructor reached by name, the string constructor or a computed key of a function), or uses weak references, finalizers or Atomics.                                                                                                                                                                                                                                     | Apply each event synchronously in dispatch; library work that must be deferred goes through the deferred input of the store.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `E-GLOBALS`         | 2    | The code reads a global that is not an allowed ECMAScript built-in (browser and runtime globals, Date, Intl, globalThis), reads Math.random or a member of a built-in through a computed key, destructuring or an alias, or declares an ambient global.                                                                                                                                                                                                                                                                                                                                                                                | Use only the store input (state, side effects, derive, runSideEffect, deferred) and plain built-ins such as Object, Array, Map, Set, Math.max and JSON; the harness owns the page, the clock and the seed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `E-MODULE-SCOPE`    | 2    | The module does work at import time, calls a function of the folder at module level, writes to module-level state (directly, through Object.assign, Reflect.set, defineProperty, a borrowed array method or a library store method such as setState, or through a local alias, a conditional or a function that returns it), or hands a module-level object or array literal by name (through a const, an import, a property, a parameter or a return value, directly or nested in an argument) to a function of meta.packages, or one made from it such as createSelector.withTypes(), without Object.freeze, so it outlives a mount. | Create stores, atoms and caches inside createStore; at module level keep only imports, functions, types, library definitions and constant definitions that nothing writes to, and write an options object or array inline in the library call or inside createStore, or wrap it and every literal inside it in Object.freeze.                                                                                                                                                                                                                                                                                                                                                                                             |
| `E-COMPARATOR`      | 2    | The code calls the shared comparator shallowEqual of src/kit/tech.ts, re-exports, aliases or keeps it, or passes it to a function that is not imported from a package in meta.packages, such as a function of the folder, a built-in or a function expression.                                                                                                                                                                                                                                                                                                                                                                         | Pass shallowEqual only into the comparator slot of a tool imported from the library's packages (an argument or an option of that tool, or an assignment such as store.eq = shallowEqual), and only when those packages export no comparator of their own; never call it or write a comparator.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `E-TYPECHECK`       | 3    | TypeScript reports an error in the folder.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Fix the reported error; the hook and store types come from src/kit/tech.ts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `E-LINT`            | 3    | oxlint reports a problem in the folder.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Fix the reported rule; the rules of hooks apply to every hook.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `E-FORMAT`          | 3    | A file in the folder is not formatted with prettier.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Run pnpm exec prettier --write on the folder.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `E-COMPILER`        | 3    | The React Compiler fails on a file, compiles no component or hook of it, or finds "use no memo" without the no-memo exception.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Follow the reported reason; a library that cannot run under the compiler declares exceptions: ['no-memo'] in meta.ts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `E-HOOKS`           | 4    | bindings.tsx does not export defineBindings(...) by default, or a hook is missing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Pass createStore and all fifteen hooks to defineBindings and export the result by default.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `E-RUNTIME`         | 4    | The store or a hook threw while the scenario played.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Fix the reported error; dispatch must apply every event type synchronously.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `E-VIEWS`           | 4    | A component showed a wrong value at a checkpoint or at the end.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Check the state update for the reported event and the hook behind the reported component; a library that notifies React on its own timer wraps each scheduled callback with deferred.capture, which the contract runs between events, and a library timer the store cannot hook may only move recomputes (exceptions: ['library-timer'] with the values it moves in timerMovedValues), so views that wait for one are a gap to report.                                                                                                                                                                                                                                                                                    |
| `E-WASTED`          | 4    | A component rendered again with a view equal to its last one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Keep hook results stable when their content does not change, with the equality tools of the library.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `E-CONTRACT-KINDS`  | 4    | A component kind committed a different number of renders or mounts than the views require.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Subscribe each hook to exactly the state its component shows, and never remount the tracked components from a Provider or wrapper.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `E-SIDE-EFFECTS`    | 4    | A side effect ran a different number of times than its feature completed requests, in happy-dom or in the Chrome count gate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Run each side effect of a feature exactly once per requestDone of that feature, through runSideEffect.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `E-RECOMPUTES`      | 4    | A derived value is never computed through derive, or recomputes off its reference count, in happy-dom or in the Chrome count gate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Compute every derived value with the derive function of the store input and memoize with the tools of the library; a library whose docs compute derived values without memoizing them on their inputs declares exceptions: ['no-input-memo'], one that memoizes on a fixed input list declares ['fixed-inputs'], and a value moved by a library timer the store cannot hook goes in timerMovedValues with exceptions: ['library-timer'] once the owner approves it in timerMovedApprovals of src/harness/goldenCounts.ts.                                                                                                                                                                                                 |
| `E-LEAK`            | 5    | After unmount, state, subscriptions or views survive into the next mount.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Keep every store, atom and cache inside createStore and release subscriptions in dispose.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `E-BUILD`           | 6    | The production build fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Fix the reported build error; pnpm build shows it in full.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `E-CHUNK`           | 6    | The technology chunk of the runner page loads a package that is neither in meta.packages nor a run-time dependency of one, misses a listed package, or bundles code that is not its own.                                                                                                                                                                                                                                                                                                                                                                                                                                               | Import the library only from the technology folder and list in meta.packages exactly the packages the folder imports; the dependencies and optional dependencies they install need no entry, while a peer dependency is listed and imported by the folder or reported as a gap.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `E-SMOKE`           | 7    | The manual or top-level smoke run in Chrome did not finish cleanly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Open /runner/?tech=\<id\> with pnpm dev and follow the console error or the failed run; a non-zero Unattributed commits row means commits that no event window or captured callback covers, usually from a library timer to route through deferred.capture.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `E-BROWSER`         | 7    | A count run in Chrome did not finish cleanly, or Chrome could not start.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Install Google Chrome, then open /runner/?tech=\<id\>&mode=count&pace=drain with pnpm dev and follow the failure.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `E-PACING`          | 7    | The drain count differs from the realtime count at 400 users, scale 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The library batches or defers work by time; route deferred notifications through the deferred input of the store, or, for a library timer the store cannot hook that moves only recomputes, declare exceptions: ['library-timer'], list the values it moves in timerMovedValues and name the timer in derived-values.md, so the gate compares those recomputes with the reference only.                                                                                                                                                                                                                                                                                                                                   |
| `E-GOLDEN`          | 7    | A count differs from test/golden/counts.json for a technology with a golden row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Rebuild the port so it matches the golden profile; the golden numbers never change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `E-COUNTS`          | 7    | A count differs from the pinned src/technologies/\<id\>/counts.json, that file pins no count for a gate cell, or it does not load.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Explain the change in derived-values.md, then pin the new counts, or the missing cells, with --rewrite-counts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `E-NOTE`            | 8    | derived-values.md is missing or has [fill in] markers, names other package versions than the pins, lacks a docs link for a value, an explanation of an exception or, with library-timer, a Library timer section naming exactly the values of timerMovedValues, or a profile line names no derived value, repeats or restates one, does not compute its count, does not end in the expected count, or the Total is not the sum of the value lines.                                                                                                                                                                                     | Fill in derived-values.md: the pinned packages, a table row with a docs link for each value, a ## Library timer section naming the package, the timer, its delay and, as inline code, exactly the derived values of timerMovedValues when meta.ts declares library-timer, and one line per value and a Total line whose numbers and x, ×, +, -, −, parentheses left of the last = work out the count after it from the event counts, the count counts.json pins.                                                                                                                                                                                                                                                          |
| `E-MANIFEST`        | 8    | package.json or pnpm-workspace.yaml changed beyond the packages of this technology, or a package of another technology moved off its pin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Revert every change to package.json and pnpm-workspace.yaml except the meta.packages of this technology; other technologies, react, react-dom, vite and the compiler stay as they are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
