---
name: add-technology
description: Add a React state manager, or a variant of one, to this benchmark. Use when asked to add, port or benchmark a library such as MobX, Valtio, Effector, Legend State, Preact Signals, Redux, Jotai, Nano Stores, XState or TanStack Query, or a new mode of a library already here. Scaffolds with pnpm new-tech, writes the store and bindings with the library's own memoization and equality tools, and runs pnpm verify:tech until it passes.
---

# Add a technology

You port one library to the contract in `docs/contract.md`. You never need the code the benchmark
came from: the contract, `test/golden/counts.json` and the ports in `src/technologies/` are enough.

## Hard rules

1. Fairness first (`docs/fairness.md`): the library's official React binding; its own equality and
   memoization tools wherever they apply, each linked in `meta.equalityTools`; nothing third-party
   or hand-written but the kit's `shallowEqual` in an empty comparator slot; no emulation.
2. Every derived value goes through `derive.*` from the store input, or it is not counted.
3. No timers, animation frames, promises or other microtasks, DOM writes, globals, clock or
   randomness, and no work or state at module level. Create everything inside `createStore`.
   A module-level literal a library call takes is frozen with its inner ones, or written inline.
4. A fast but unidiomatic port is a variant with its own id (`--from`), never a replacement.
5. Change only `src/technologies/<id>/**`, `package.json` and the lockfile. Never touch `src/core`,
   `src/harness`, `src/kit`, `test/golden`, `results` or another technology, never hand-edit
   `counts.json`, never loosen a check.
6. Pin packages exactly; `pnpm new-tech` runs `pnpm add -E`.

## Inputs

- **id**: the npm name in lowercase words joined by hyphens (`mobx`, `tanstack-query`). If
  `test/golden/counts.json` has a row with that id, the port must match it exactly; `pnpm new-tech`
  prints whether it has one and warns when the id overlaps a golden or published id. The
  `tanstack-query` row is only a record: a new port follows the rules and is gated like a new id.
- **packages**: the core package and the official React binding (`mobx,mobx-react-lite`).
- **docs**: an https link to the docs of the version that will be pinned. When the docs site shows
  only the latest release, link the docs folder (or README) of the repository at the pin's tag, or,
  for docs kept in a repository without version tags, a commit made while the pins were the latest.

Find all three yourself from the library's docs and npm. Ask the human only for what you cannot
find, or when the library offers two idiomatic React paths and the docs do not pick one.

## Steps

1. Read `docs/contract.md`, `docs/fairness.md`, `src/kit/tech.ts` and the closest port and its note.
2. `pnpm new-tech <id> --packages <a,b> --docs <url> --label <Name>`; add `--dry-run` first if
   unsure. It installs the packages and writes `meta.ts`, `store.ts`, `bindings.tsx` and
   `derived-values.md`, each piece a `notImplemented('<piece>')` stub. A variant instead copies a
   library port: `pnpm new-tech <id>-<variant> --from <id> --docs <url>`; change only what the
   variant is about, rewrite `meta.notes` in your own words (`E-META` while it holds the `[fill in]`
   prompt, is empty or repeats the source) and fill in the `## Variant` section of the copied note.
3. `pnpm verify:tech <id> --browser-free`: `E-NOT-IMPLEMENTED` lists every missing piece.
4. `store.ts`: the sources from `state`, all twelve event types in `dispatch`, the seven values with
   `derive.*` inside the library's memoized derivations, the side effects, the cleanup in `dispose`.
5. `bindings.tsx`: the fifteen hooks through the official binding, a `Provider` from
   `createHandlesContext`, `wrapComponent` only when the library needs a component wrapper.
6. `meta.ts`: `equalityTools` with docs links and a one-paragraph `notes` (the site shows both and
   `label`), `exceptions` only when needed. For an id without a golden row, ask the human before
   declaring `no-input-memo`, `fixed-inputs` or `library-timer`: nothing else checks those counts.
   Name APIs in `notes` as the code calls them and the pinned packages export them (`E-META`).
7. `derived-values.md`: replace every `[fill in]`; write the arithmetic per value from the event
   counts in the contract before the Chrome run. The numbers with `x`, `×`, `+`, `-`, `−` and
   parentheses left of the last `=` must compute the `= <count>` after it, and the Total adds up
   the lines, so keep other numbers out of those lines. One line per value; a lone number that
   restates the count passes only for the reference count or the 9,066 or 11,614 delivered events.
8. Repeat `pnpm verify:tech <id> --browser-free` (seconds) until steps 1-5 pass, then run
   `pnpm verify:tech <id>` (3 to 10 minutes, Chrome); its first green count run pins `counts.json`.
   A failure shows only the first divergence; even after an earlier step fails, `pnpm dev` (reload
   once after the install) and `/run/?tech=<id>&mode=count&pace=drain&users=400&scale=1` list every
   count of that gate cell (set `users`, `scale`); with `library-timer`, drop `pace=drain` for the
   default realtime pace, the one its pins hold. A profile line that differs (`E-NOTE`) misses a run
   or the port reruns more than intended: find which and fix that; never edit `counts.json`.
9. `pnpm verify`, then `pnpm e2e` (one at a time; both rebuild `dist/`).

## Concept mapping

| Library concept                                          | Contract piece                                          |
| -------------------------------------------------------- | ------------------------------------------------------- |
| atom, signal, observable, store, machine, actor, query   | a state source built from `state` in `createStore`      |
| action, set, send, setQueryData                          | `dispatch(event)`, one event, synchronous               |
| computed, selector, derived atom, select, combine        | a memoized derivation that calls `derive.*`             |
| effect, listen, subscribe, middleware, transition action | `runSideEffect(sideEffect)` once per `requestDone`      |
| async notify, notification scheduler                     | wrap each scheduled callback with `deferred.capture`    |
| comparator slot (`equalityFn`, `.eq`, `compare`)         | the library's comparator, else the kit's `shallowEqual` |
| observer, higher-order component                         | `wrapComponent`                                         |
| provider, context, scope, client                         | `Provider` from `createHandlesContext`                  |
| unsubscribe, stop, clear                                 | `dispose`                                               |

## Reference ports by family

- **Atoms and signals** with dependency tracking: `src/technologies/reatom/` (an atom per user,
  one `computed` per value, `withMemo`, `useAtom`). Expect the reference profile, 34,005, when the
  library's own tools keep every list and object result stable.
- **One store with selectors**: `src/technologies/zustand/` (a vanilla store, `derive.*` in the
  `useStore` selector, `useShallow`, `no-input-memo`). A store with memoized selectors over a fixed
  input list (Redux, Nano Stores) lands between the two and declares `fixed-inputs`.
- **No library**: `src/technologies/reference/` is the baseline profile, not a template.
- Actors: `src/technologies/xstate/`; query caches: `src/technologies/tanstack-query/`.
- **Fine-grained** (MobX, Valtio, Legend State, signals): a source is the whole user record. Keep
  each record in its documented immutable-reference form (MobX `observable.box` with `deep: false`
  or `observableRef`, Valtio `ref`, Legend State `opaqueObject`, a signal holding an immutable
  record) so its recomputes meet the reference, and say so in `meta.notes` and `derived-values.md`.

## Checklist

Answer each question in `derived-values.md`:

- **Memoization tool:** does the library export one? Use it for every value it applies to.
- **Middle layer on lists:** keep the users picked by `visibleIds` and by `followedIds` stable, so a
  write to an unrelated user does not rerun `visibleStats` or `followedOnline`.
- **Duplicate subscribers:** is a value computed by two subscribers? Share it when the library can.
- **Repeated binding calls:** does the binding call a selector again in render or after the commit,
  as `useSyncExternalStore` without a selector cache does? Count those calls in the arithmetic. A
  cache kept per selector function misses on each new function: create the selectors once per store.
- **Unmount delays:** does the library keep a store or subscription alive for a while after unmount?
  Those runs show up in the counts; on a library timer no hook reaches, declare `library-timer`.

## Error codes

`pnpm verify:tech --codes` prints the official table; `docs/contract.md` explains each step.

| Code                | Likely cause                                            | Fix                                                              |
| ------------------- | ------------------------------------------------------- | ---------------------------------------------------------------- |
| `E-USAGE`           | wrong id or flag                                        | `pnpm verify:tech <id>` with a folder in `src/technologies`      |
| `E-META`            | missing or unchecked file, bad field, stale notes API   | keep only `.ts`/`.tsx`, the note and counts; fix the field       |
| `E-NOT-IMPLEMENTED` | stubs left                                              | implement each listed piece                                      |
| `E-PACKAGES`        | a package unpinned, unused or shared with the app       | `pnpm add -E`; list only packages the folder imports             |
| `E-IMPORTS`         | a package outside `meta.packages`, or a repo path       | list the package, or import kit code from `src/kit/tech.ts` only |
| `E-FORBIDDEN-API`   | a timer, promise, `then`, `eval` or `constructor`       | apply events synchronously; library delays go through `deferred` |
| `E-GLOBALS`         | `window`, `Date`, `console`, `Math.random`, `Intl`      | use only the store input and plain built-ins                     |
| `E-MODULE-SCOPE`    | top-level cache, loop, own call, write, shared options  | move it into `createStore`, or `Object.freeze` the options       |
| `E-COMPARATOR`      | the kit's `shallowEqual` called, aliased or kept        | pass it only into a library comparator slot                      |
| `E-TYPECHECK`       | a type error                                            | the types come from `src/kit/tech.ts`                            |
| `E-LINT`            | a hook rule or lint rule                                | fix the reported rule                                            |
| `E-FORMAT`          | unformatted files                                       | `pnpm exec prettier --write src/technologies/<id>`               |
| `E-COMPILER`        | a hook the React Compiler rejects                       | follow the reason; a proxy binding declares `no-memo`            |
| `E-HOOKS`           | a hook missing from `defineBindings`                    | pass `createStore` and all fifteen hooks, export by default      |
| `E-RUNTIME`         | an event type not handled, a hook throws                | handle all twelve events; read the stack                         |
| `E-VIEWS`           | a wrong value after an event, or an uncaptured timer    | check that event's update and the hook; `deferred.capture`       |
| `E-WASTED`          | a new array or object with equal content                | the library's equality tool on that hook                         |
| `E-CONTRACT-KINDS`  | a subscription too wide or narrow, or a remount         | narrow or widen that hook's subscription; never remount children |
| `E-SIDE-EFFECTS`    | effects keyed on the wrong change, or run twice         | one run per side effect per `requestDone` of its feature         |
| `E-RECOMPUTES`      | a value bypasses `derive`, or reruns too often          | go through `derive.*`; add the middle layer; see below           |
| `E-LEAK`            | state cached outside `createStore`                      | create it inside; release subscriptions in `dispose`             |
| `E-BUILD`           | the production build fails                              | `pnpm build` shows the full error                                |
| `E-CHUNK`           | an unlisted package, or a listed one never loaded       | import it only here; list what the folder imports, no dependency |
| `E-SMOKE`           | a console error, or a commit outside every window       | `pnpm dev`, `/run/?tech=<id>`: console, `Unattributed commits`   |
| `E-BROWSER`         | a count run fails, or Chrome is missing                 | open `/run/?tech=<id>&mode=count&pace=drain` with `pnpm dev`     |
| `E-PACING`          | the library batches or defers by time                   | `deferred.capture`; a timer without a hook: `library-timer`      |
| `E-TIMER-DRIFT`     | two realtime runs of a `library-timer` cell differ      | find the other timing dependence; the gate pins repeats only     |
| `E-GOLDEN`          | the counts differ from the golden row of this id        | rebuild the idiom the row measures; goldens never change         |
| `E-COUNTS`          | the counts differ from `counts.json`                    | explain why in the note, then `--rewrite-counts`                 |
| `E-NOTE`            | `[fill in]` left, a stale pin, arithmetic off its count | complete the note; each line computes the pinned count           |
| `E-MANIFEST`        | manifest, workspace or another port's pin changed       | revert everything but this technology's `meta.packages`          |

## When the library cannot express something idiomatically

- `E-RECOMPUTES` above the reference: apply the checklist first; if the library's tools still cannot
  reach it, declare `no-input-memo` (docs compute in selectors without input memoization) or
  `fixed-inputs` (memoized on a fixed input list) and explain each extra run in the note.
- Write the closest idiom its docs show, explain it in `meta.notes` and in `derived-values.md`, and
  let the recomputes show the cost under an exception. Wasted renders, renders per kind, side
  effects and a golden row allow none: if no tool of the library keeps a result stable, it is a gap.
- Do not rebuild the missing feature by hand: no caches, no wrappers that reimplement memoization,
  no third-party helper, no comparator of your own. A comparator slot takes the one the packages
  export (see their type declarations), else `shallowEqual` from `src/kit/tech.ts`, never called.
- A library the React Compiler cannot run declares `no-memo` and marks its files `"use no memo"`.
- A library that renders outside React commits cannot be measured here: stop and tell the human.
- A library that notifies React on its own timer: route the scheduler through `deferred.capture`
  (step 4 runs captured work between events); never make it synchronous. A timer no hook reaches
  may only move counts: declare `library-timer` and name it in a `## Library timer` note section.
- If the contract, gate or rules block an idiomatic port, stop and describe the gap (values, library
  tool and docs, the closest port's counts, the cells counted on `/run/` in step 8); never edit the
  kit, harness, gate scripts or goldens, and keep the note truthful even if a check fails.

## Done when

- `pnpm verify:tech <id>` prints `PASS`, then `pnpm verify` and `pnpm e2e` are green; the human
  has seen every step 1 warning and, for self-certified recomputes, the note.
- The diff touches only `src/technologies/<id>/**`, `package.json` and the lockfile: step 8 lists
  every other changed file when the repository has git history; without history, check yourself.
- `meta.ts` links every equality tool, and `derived-values.md` explains every count.
- Commit only when the human asks; one technology per PR.
