# Fairness

The benchmark compares idioms: each library is written the way its own documentation recommends,
on the same board, with the same derived values and the same component tree. A port that is fast
because it sidesteps the library measures the port, not the library. These rules decide whether a
port is accepted; the [contract](contract.md) says what a port must implement.

## Rules

1. **The official React binding.** Components read state through the hooks or bindings the library
   ships for React. No custom bridge and no hand-rolled `useSyncExternalStore` wrapper when the
   library has its own hook, unless its docs recommend exactly that.
2. **Equality tools from the library's docs.** Keep list and object results stable with the tool
   the docs recommend for that case, and list it in `meta.equalityTools` with a link to the docs of
   the pinned version.
3. **The same derived values and layout.** Every port computes the same seven values with the same
   `derive.*` functions from the store input, over the same sources, with the same dependency shape
   and the same middle layers where the library memoizes on inputs.

   A source is the whole user record. A library that tracks single fields (MobX, Valtio, Legend
   State, signals) keeps each user record in its documented immutable-reference form, such as a
   MobX `observable.box` with `deep: false` or an `observableRef` annotation, a Valtio `ref`, a
   Legend State `opaqueObject` or a signal holding an immutable record, so its recomputes meet the
   reference, and says so in `meta.notes` and `derived-values.md`.

4. **No shortcuts.** No timers, animation frames, idle callbacks, promises and other microtasks,
   message events, channels or workers, no code built from strings and no reflection that reaches a
   `constructor` or a `then`; no DOM writes; no globals beyond plain ECMAScript built-ins (no
   `window`, `document`, `performance`, `location`, clock or randomness); no work or state at module
   level; no special-casing of event types, no skipped or coalesced events, no reading the schedule
   or the reference results. `pnpm verify:tech` reads the source for these; a reviewer reads what it
   cannot see, such as a name assembled at run time or a write through a parameter.
5. **No emulation.** A feature the library lacks is not rebuilt by hand. Dynamic dependency
   tracking, structural sharing and built-in batching are what is being measured.
6. **Defaults stay on.** Devtools, loggers, persistence, undo and network sync stay off for every
   technology alike; everything else keeps the library's production defaults unless its docs
   recommend otherwise.
7. **Exact versions.** Packages are pinned with `pnpm add -E`; the version in `package.json` is the
   version measured and the one the docs links point to.
8. **Idiomatic first.** A faster but less idiomatic port is a separate technology, never a
   replacement: `pnpm new-tech <id>-<variant> --from <id> --docs <url>` copies a library port (never
   `reference`), writes `variantOf` and gives the variant its own results key.

## Memoization

- Memoize derived values only with tools exported by the library's own packages. Examples:
  `createSelector` and `resultEqualityCheck` from `@reduxjs/toolkit`; `computed` and `withMemo` in
  Reatom; derived atoms and `selectAtom` in Jotai; `computed` and `.eq` in Nano Stores; `select` and
  `combine` with structural sharing in TanStack Query; `useSelector` with `compare` in XState.
- Use those tools wherever they apply, including the middle layer on lists: the users picked by
  `visibleIds` and by `followedIds` stay stable when an unrelated user changes, so `visibleStats`
  and `followedOnline` do not rerun.
- Nothing third-party (reselect next to Zustand, proxy-memoize, a deep-equal package) and nothing
  hand-written (caches, last-arguments closures, maps keyed by inputs, `useMemo` or `useRef` around
  a derived value). The Reference port (`reference`) is the only one that compares inputs by hand:
  it is the reference without a library.
- A tool that takes a comparator (an equality function the caller passes, such as the equality
  function of `selectAtom` or the `.eq` of a Nano Stores store) gets the comparator the library's
  own packages export when they export one: `shallowEqual` from react-redux, `useShallow` from
  Zustand, structural sharing (`replaceEqualDeep`) in TanStack Query. Look for it in the type
  declarations of the listed packages; one that a docs example imports from another package does
  not count. When they export none, a simple equal comparator is allowed: the port passes
  `shallowEqual` from `src/kit/tech.ts`, the one shared comparator of the repository (`Object.is`
  per item of two arrays or per own key of two objects, as `shallowEqual` from react-redux compares
  them, and the same equality the harness counts wasted renders with). It goes only into the
  comparator slot of a tool the library's packages export: an argument or an option of a function
  imported from a package in `meta.packages` (or a member of such an import), or an assignment
  such as `store.eq = shallowEqual`. A port never writes a comparator of its own and never calls
  `shallowEqual` itself: `pnpm verify:tech` fails the common misuses with `E-COMPARATOR` (a call, a
  pass to any function not imported from those packages such as a function of the folder, a
  built-in or a function expression, an alias or a re-export). The check reads the code statically
  and a determined detour can still get past it, so a reviewer checks that `shallowEqual` reaches
  only library comparator slots and that no function of the folder compares values for a slot.
- Zustand: `useStore` with `useShallow`, the main path of the v5 docs; not `useStoreWithEqualityFn`
  from `zustand/traditional`.
- TanStack Query: a `select` per query, so each observer notifies only when its own slice changes;
  `visibleIds` is not computed in two observers when the library can share it.
- A library whose own tools cannot reach the reference count declares one recompute exception:
  `no-input-memo` when its docs compute derived values in selectors without memoizing them on their
  inputs (Zustand, XState), `fixed-inputs` when it memoizes them on a fixed list of inputs, so an
  input the getter would not read still triggers a call (Redux, Nano Stores). Both may exceed the
  reference and never go below it; the counts are pinned as measured, and `derived-values.md`
  explains every recompute above the reference. For an id without a golden row those pins are
  self-certified, so the human approves the exception first and reviews the note.
- A library that runs a timer the store cannot hook with `deferred.capture` (Nano Stores keeps an
  unused computed store subscribed for one second on its own `setTimeout`, `STORE_UNMOUNT_DELAY`)
  declares `library-timer` and lists the derived values the timer moves in `timerMovedValues`.
  Their recomputes depend on the pacing and on the speed of the machine, so they are checked only
  to be at least the reference; every other count stays exact, drained and at realtime, and
  `derived-values.md` names the timer (package, export or source location, delay) and exactly the
  values it moves. Listing or extending `timerMovedValues` needs the owner for any id, golden row or
  not: the owner adds the values to `timerMovedApprovals` in `src/harness/goldenCounts.ts`, and
  `E-META` refuses any other.
- `pnpm verify:tech` warns in step 1 when `meta.packages` holds a known third-party memoization or
  equality helper (reselect, proxy-memoize, memoize-one, fast-deep-equal, lodash and similar) or
  more packages than a core and a React binding. A warning does not fail the run; a reviewer must
  check each one against these rules before accepting the port.

## Derived values note

Every port ships `derived-values.md`: what computes each of the seven values, what keeps it stable,
the docs links for the pinned version and the expected recompute profile at 400 users, scale 1,
worked out from the event counts. `pnpm verify:tech` checks that profile: the arithmetic of every
line must compute its count, the total must add up the lines, and every count must equal the one
Chrome pins in `counts.json`, which in turn must match the golden row of the id or, without a
recompute exception, the reference. The note answers the checklist: is there a memoization tool and
is it used everywhere, is there a middle layer on lists, does any value have duplicate subscribers,
does the binding call a selector again in render or after the commit, does the library keep
anything alive after unmount.

## What this benchmark cannot measure

Libraries that update the DOM outside React commits: the harness counts and times React commits.
