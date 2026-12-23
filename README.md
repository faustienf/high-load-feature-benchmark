# High-Load Feature Benchmark

How React state managers cope with a live board inside a large app. Every library gets the same
board, the same component tree and the same scripted stream of events, and the app around the
board shares its store. The benchmark counts renders, recomputes and side effects, checks every
view and times every event. The site shows the Score and its six factors, memory and recomputes
per library.

Results, the methodology and the Run page, which runs the benchmark in your own browser:
**[faustienf.github.io/high-load-feature-benchmark](https://faustienf.github.io/high-load-feature-benchmark/)**

## What is measured

- **Scenario**: 400 users (also 100 and 1,600) and 12 kinds of events on a seeded schedule fixed
  before the run: nine kinds of board events and three kinds of feature events. The score events
  speed up from 50 to 500 a second over 30 s; filter and sort changes and the other events keep a
  steady pace.
- **App load**: features, hidden subscribers and side effects on the board's store, at app
  scales 1 to 4. The board is the same at every scale, so a cost that climbs with the scale is
  paid for subscribers elsewhere.
- **Timings**: mount time, the time of each event (in its own task, from the dispatch until
  everything it set off, its React commit included), UI latency, main-thread load, lost events
  (events not delivered by the deadline) and retained heap, at CPU ×1 and ×4 (emulated).
- **Counts**: renders per component kind, recomputes per derived value and side-effect runs. Every
  run compares the views with the expected ones at checkpoints, and `pnpm bench` times no library
  whose count gate fails.
- **Score**: each 3-second block of a run takes the worst severity, 0 to 4, of six factors (mount
  time, filter & sort, event time, UI latency, main-thread load, lost events); the Score is the
  mean over the blocks, and lower is better.
- **Not measured**: React itself, bundle size, API comfort, devtools, ecosystem.

Every port follows [the contract](docs/contract.md) and [the fairness rules](docs/fairness.md): the
library's official React binding and its own memoization and equality tools, nothing else.
[docs/harness.md](docs/harness.md) covers isolation, pacing and `pnpm bench`.

## Libraries

| Library                 | Packages                                          | Equality tools                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Exceptions                      |
| ----------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Jotai                   | `jotai@3.1.0`                                     | [`atom` (derived atoms)](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx), [`selectAtom`](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/utilities/select.mdx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | none                            |
| Nano Stores             | `nanostores@1.5.5`, `@nanostores/react@2.0.1`     | [`computed`](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#computed-stores), [`store.eq`](https://github.com/nanostores/nanostores/blob/1.5.5/README.md#value-comparison), [`useStore` keys](https://github.com/nanostores/react/blob/2.0.1/README.md#keys)                                                                                                                                                                                                                                                                                                                                                                                      | `fixed-inputs`, `library-timer` |
| Reatom                  | `@reatom/core@1001.3.0`, `@reatom/react@1001.0.1` | [`computed`](https://v1001.reatom.dev/reference/core/#computed), [`withMemo`](https://v1001.reatom.dev/start/extensions/)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | none                            |
| Redux Toolkit           | `@reduxjs/toolkit@2.16.0`, `react-redux@9.3.1`    | [`createSelector`](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/createSelector.mdx), [`weakMapMemoize` `resultEqualityCheck`](https://github.com/reduxjs/reselect/blob/v5.3.0/website/docs/api/weakMapMemoize.mdx), [`shallowEqual`](https://github.com/reduxjs/react-redux/blob/v9.3.1/docs/api/hooks.md#equality-comparisons-and-updates)                                                                                                                                                                                                                                                                                                  | `fixed-inputs`                  |
| TanStack Query          | `@tanstack/react-query@5.108.7`                   | [`select`](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.7/docs/framework/react/guides/render-optimizations.md#select), [`structuralSharing`](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.7/docs/framework/react/guides/render-optimizations.md#structural-sharing), [`useQueries` `combine`](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.7/docs/framework/react/reference/functions/useQueries.md), [tracked properties, `notifyOnChangeProps`](https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.7/docs/framework/react/guides/render-optimizations.md#tracked-properties) | `fixed-inputs`                  |
| XState                  | `xstate@5.33.4`, `@xstate/react@6.1.0`            | [`useSelector` `compare`](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot), [`shallowEqual`](https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison)                                                                                                                                                                                                                                                                                                                    | `no-input-memo`                 |
| Zustand                 | `zustand@5.1.0`                                   | [`useShallow`](https://github.com/pmndrs/zustand/blob/v5.1.0/docs/reference/hooks/use-shallow.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `no-input-memo`                 |
| Reference (plain React) | none: `useSyncExternalStore`                      | inputs compared by hand; the reference every count is held to                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | none                            |

All of them run on React 19.3 in a production build with the React Compiler. Jotai and Nano
Stores export no comparator, so the kit's `shallowEqual` fills their comparator slots. A recompute
exception lets the counts exceed the reference: `no-input-memo` (selectors without input
memoization) or `fixed-inputs` (memoized on a fixed input list); with `library-timer`, the values
a library timer moves are held to the reference only ([contract](docs/contract.md#exceptions)).

No numbers here. The published data is a legacy pass of earlier ports of these libraries, measured
with the original proof-of-concept harness; a canonical pass of the ports in this repository comes
later. The site shows the results and says which pass they come from.

## Run it

```sh
pnpm install   # Node 24 (.nvmrc), pnpm from packageManager, Google Chrome for the measured runs
pnpm dev       # the site at http://localhost:5173; /runner/?tech=reatom plays one run
pnpm bench     # a measured pass in Chrome into results/passes: every library, scenario, 3 repeats
```

`pnpm bench --help` narrows a pass to some libraries, scenarios and repeats. The Run page (`/run/`)
measures only in a production build (`pnpm build && pnpm preview`); under `pnpm dev` it plays the
runs with render highlighting and saves nothing.

## Add your library

Tell an AI agent in this repository `Add <library> to the benchmark.` and it follows the
[add-technology skill](.agents/skills/add-technology/SKILL.md). By hand:

```sh
pnpm new-tech <id> --packages <core>,<react-binding> --docs <https url> --label <Name>
pnpm verify:tech <id>   # after filling in store.ts, bindings.tsx, meta.ts and derived-values.md
```

Then open a pull request; [CONTRIBUTING.md](CONTRIBUTING.md) says what it shows. For any other
work with an AI agent, start from [AGENTS.md](AGENTS.md).
