# Harness and the bench driver

The harness runs one technology through one scenario on the runner page (`/runner/`) and reports
what it measured. `pnpm bench` drives many such runs in the system Chrome and writes a pass; the
format of a pass is in [results-format.md](results-format.md), what a technology must implement in
[contract.md](contract.md). This page covers how runs are isolated, paced and driven, and the
experiments that are designed but not run yet.

## Isolation

- **One run, one page.** A canonical run is the top-level page `/runner/?mode=top`, opened in a
  fresh Playwright `BrowserContext`: a new renderer and a new heap, no iframe, nothing left over
  from the previous run. The context closes when the run ends.
- **Cross-origin isolated.** `pnpm bench` serves the production build with
  `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, so
  `crossOriginIsolated` is true and `performance.now()` has its finest resolution. A host without
  these headers (GitHub Pages) gives the visitor's Run page a coarser timer; the pass records both
  (`crossOriginIsolated`, `timerResolutionMs`).
- **The Run page.** `/run/` runs its queue in an iframe on `/runner/?mode=embed` and does not
  touch its own DOM while a run is going: samples go to a ref and the progress updates between runs
  (see The Run page). Its runs share one page and one heap, which is what experiment H3 below
  measures.
- **The board.** The board has its own fixed palette, identical in every theme and mode, and
  measured modes (`top`, `embed`, `count`) keep the page around it light; a viewport narrower than
  the board scales it with `transform` instead of a new layout.

## Protocol

The runner page posts every message with the envelope
`{ source: 'state-bench', protocol: 1, runId, technology, mode, type }`
(`src/harness/protocol.ts`):

| `type`   | when                              | payload                                                                 |
| -------- | --------------------------------- | ----------------------------------------------------------------------- |
| `ready`  | the scene mounted                 | `scenario`, `app` (app size), `mount`                                   |
| `sample` | once per second of the schedule   | `sample`: load, time per event, UI latency, wait, queued events, counts |
| `done`   | the run ended                     | `status` (`done` or `failed`), `summary`                                |
| `error`  | the run could not start or render | `code`, `message`                                                       |

Messages go to `window.parent` (the Run page) and to `window.__stateBenchSink` when a driver
installed it. `pnpm bench` installs it with Playwright's `exposeBinding`, so a run ends when its
`done` or `error` message arrives: no polling of the page, no animation-frame loop in the driver.
The page also mirrors its state in `data-bench-state` on `<html>` for people and screenshots.

## Pacing

- **Warm-up**: 1 s of frames after the mount, before the schedule starts.
- **Delivery**: the seeded schedule is played in real time; each event is one task on a
  `MessageChannel` (pump), and a probe task after it closes the event's window, so the time of an
  event includes its React commit. Events wait in a queue when they take longer than their spacing.
- **Checkpoints**: pauses at fixed times of the schedule (9 in the default scenario), where the
  views are checked against the expected ones; a pause lasts 300 ms plus the lateness of its timer
  plus the check, and the schedule resumes where it stopped.
- **Deadline**: the schedule length plus 5 s; events not delivered by then are lost and counted as
  such.
- **Samples**: one per second; the summary comes at the end with counts, event times, mount time,
  heap and latency.
- **Drain**: `mode=count&pace=drain` delivers as fast as the browser commits, without a deadline,
  for the count gate only; drained runs are never timed.

## pnpm bench

```sh
pnpm bench                                   # the canonical pass: every technology, every published scenario, 3 repeats
pnpm bench --tech reatom --scenario users-400-cpu-1 --repeats 1 --allow-dirty --out <scratch dir>
pnpm bench --help                            # every option
```

What one call does:

1. **Tree check.** Reads the commit SHA, whether the tree is dirty and the workload fingerprint
   (see results-format.md), all before the build. It refuses a dirty or commit-less tree unless
   `--allow-dirty`, which makes the pass a draft (see Drafts); a folder outside a git checkout
   counts as commit-less and dirty. Into `results/passes` (compared by real path and without case,
   so `Results/passes` or a link to it counts) it writes only canonical passes: no draft, no
   experiment (`--frame iframe`, `--viewport`) and no custom scenario, each refused before
   anything runs. An `--out` inside `results/passes`, such as a subfolder of it, is refused
   too: that folder holds only `<id>/pass.json`.
2. **Production build** with the repository's Vite config into `node_modules/.cache/state-bench/dist`,
   so `dist/` and a running `pnpm e2e` stay untouched.
3. **Preview** of that build on `127.0.0.1` with COOP and COEP.
4. **Chrome**: the system Chrome through Playwright (`channel: 'chrome'`), headless unless
   `--headed`, with the flags below as separate arguments.
5. **Preflight count gate** for every chosen technology: the gate cell (400 users, scale 1) in
   `mode=count`, drained. A technology whose count check does not pass stops the bench before any
   run.
6. **Environment** read from the machine and from a probe page (see Environment).
7. **CPU sentinel** for every slowdown above ×1 in the plan (see CPU slowdown).
8. **Queue**: scenario by scenario, repeat by repeat; within a repeat the cells (scale × technology)
   run in order on odd repeats and in reverse order on even repeats, so drift over a session does
   not always favor the same technology. Every run gets a fresh context (one shared `/run/` page
   with `--frame iframe`), the CPU rate, then the runner page. The run's `ready` message says which
   scenario and scale the runner page played; the run is stored with that scenario's key
   (`scenarioKey`), and a run that played another scenario than its ticket fails. A run that ends
   with `error`, times out, crashes, fails the sentinel or reports commits outside any delivered
   event (unattributed commits) counts in the cell's `failedRuns`; the others are stored as runs.
9. **Pass**: the whole pass is validated (`validatePass`, with the `results/passes` rules when it
   goes there), then the per-second details stay only on the details run of each cell (the median
   board event time, `pickDetailsRun`) and the trimmed pass is validated again. The user
   and host names of the machine must not appear as whole words in its free text (label, note,
   browser, system, CPU model, mismatches); a name that is a word of the browser, system or CPU
   model, such as a user named `ubuntu`, is not private and is skipped. This check runs only here,
   on the machine that measured: `results:check` runs elsewhere.
10. **Source re-check**: the tree state and the workload fingerprint are read again; when a commit,
    an edit or a stash happened during the queue, the bench does not write the pass and keeps it
    in `<out>/.rejected/` with the reason.
11. **Write**: the pass goes to `<out>/.staging-<id>/pass.json`, is read back and validated, then
    the folder is renamed to `<out>/<id>`; an existing folder is never overwritten. A pass that
    does not validate is kept in `<out>/.rejected/<id>.json` with the reason. Folders whose name
    starts with a dot are never read as passes.
12. **Publish step**: when `--out` is `results/passes` (the default), `pnpm results:check` and
    `pnpm results:build` run next.

| Option                                       | Meaning                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| `--tech <ids>`                               | technologies, comma separated, or `all` (default)                           |
| `--scenario <keys>`                          | published scenarios (`src/results/scenarioSet.ts`), or `all` (default)      |
| `--users`, `--seconds`, `--rate`, `--scales` | a custom scenario instead of the published ones                             |
| `--cpu <list>`                               | CPU slowdowns: filters the published scenarios, or one custom scenario each |
| `--repeats <n>`                              | runs per cell, 1 to 10 (default 3)                                          |
| `--out <dir>`                                | passes folder (default `results/passes`)                                    |
| `--allow-dirty`                              | measure a dirty or commit-less tree; the pass is a draft                    |
| `--frame iframe`                             | experiment: one `/run/` page hosts every run in an iframe                   |
| `--viewport <WxH>`                           | experiment: another viewport (default 1040x760)                             |
| `--headed`                                   | show the browser window                                                     |
| `--label <text>`                             | the pass label (default: browser and CPU)                                   |

Chrome flags, each a separate argument and recorded in the pass:

| Flag                                       | Why                                                      |
| ------------------------------------------ | -------------------------------------------------------- |
| `--js-flags=--expose-gc`                   | the harness collects garbage around the mount heap probe |
| `--enable-precise-memory-info`             | `performance.memory` exact on every read, for the heap   |
| `--disable-background-timer-throttling`    | timers keep their pace if the window loses focus         |
| `--disable-renderer-backgrounding`         | the renderer keeps its priority in the background        |
| `--disable-backgrounding-occluded-windows` | a covered window is not treated as hidden                |

`--headless` is recorded too when the browser runs headless.

## CPU slowdown

A ×4 scenario runs under `Emulation.setCPUThrottlingRate` of the DevTools protocol, set on the new
page before it navigates. The emulation slows the renderer's main thread only, so the bench checks
that it took:

- **Sentinel loop**: a fixed integer hash loop (`scripts/bench/sentinel.ts`), calibrated at ×1 to
  take at least 40 ms, then read 5 times after one warm-up call; the ratio is the median at the
  slowdown over the median at ×1.
- **Preflight**: before the queue, on a fresh page, for every slowdown in the plan; a ratio outside
  ±25% of the requested slowdown stops the bench.
- **After every slowed run**, in the run's own page once `done` arrived; a ratio outside the
  tolerance turns that run into a failed run.
- The pass records `environment.cpuRatios`: per slowdown, the median of the preflight ratio and
  the ratios of the accepted runs. `results:check` rejects a slowed scenario without its ratio and a
  ratio outside the tolerance.

## Environment

The environment is an allowlist (`results-format.md` lists every key); anything else is an error.
The browser name and version come from Playwright, the flags from the driver's own list, the OS,
CPU model and memory from Node (`scripts/bench/machine.ts`), and a probe page on the preview origin
reads the viewport, device pixel ratio, `crossOriginIsolated`, the timer resolution (smallest step
between `performance.now()` readings), the frame rate (median interval of 60 animation frames),
whether `gc` is exposed and whether `performance.memory` is precise. Host names, paths and user
names are never collected, and `results:check` rejects any string that looks like one.

`performance.memory` is precise only with `--enable-precise-memory-info`. Without the flag, Chrome
gives a page whose process is locked to its site exact sizes but refreshes them at most every
50 ms, and any other page sizes rounded into buckets that refresh every 20 minutes; either way two
readings close together can be the same stale value, which breaks a heap difference across a
short mount. Both checks therefore ask whether the reading moves on every read:

- the environment probe reads, allocates a ballast and reads again in one task;
- the harness (`src/harness/mount.ts`) reads three times after the mount, 1 ms apart by timer,
  allocating a small ballast after each read, and reports precise memory when all three differ.
  Reads that refresh at most every 50 ms change at most once in such a span, and bucketed ones never. When a busy thread
  spreads the three reads over 40 ms or more, it tries again 100 ms later, until the warm-up ends.
  A frame-based window would not do: frames come at the rate the browser picks, so three reads a
  frame apart can span more than one 50 ms refresh.

## The Run page

`/run/` (the Run tab, `src/site/run`) runs a queue in the visitor's own browser and keeps the
result as the "This device" dataset. It measures only in a production build. A development build
plays the same queue for a look: each frame opens the runner page in manual mode with
`autostart=1&highlight=1`, so renders flash, and the queue builds no pass and saves nothing.

- **Choice**: libraries (the library filter of the whole site, so the same choice shows on `/` and
  `/methodology/`), one of the published scenarios at CPU ×1 (`src/results/scenarioSet.ts`), and
  1 to 5 runs per cell. The queue order is `runQueueOf` (`src/results/runQueue.ts`), the same as
  `pnpm bench`: cells in order on odd repeats, reversed on even ones. CPU ×4 is not offered: the
  slowdown needs `Emulation.setCPUThrottlingRate` of the DevTools protocol, which a page cannot
  reach.
- **Before the queue**: the Run page reads the browser and the system from the user-agent client
  hints (`navigator.userAgentData`, the user-agent string as a fallback, whose reduced version such
  as `158.0.0.0` is kept as `Chrome 158`), runs the environment probe
  (`src/harness/environmentProbe.ts`, the same one the bench runs) in its own page and fixes the
  frame size: the width of the queue panel, at most 1040 px, by the window height less the status
  row, at most 760 px and at least 480 px, so the frame fits the window under the status line and
  Stop. The pass records that size as its viewport. The frame is placed and sized before the first
  run, so inserting it later does not move anything else on the page.
- **A run**: one iframe on `/runner/?mode=embed&runId=…`, inserted by the commit that moves the
  progress line, and removed by the next one. The Run page listens to `message` events from its
  own origin with the run's id; `ready` records the scenario the runner page played, `sample`
  messages go to a ref, `done` turns the summary and samples into a run (`toMeasuredRun`). `error`,
  a missing `done` (the bench timeout, `runTimeoutMsOf`), another scenario than the ticket's and
  unattributed commits count a failed run and stop the queue with the run's message. React state
  changes only between runs, so the page does not touch its DOM from the frame's insertion to the
  `done` message; `e2e/site/run.e2e.ts` counts the mutations with a `MutationObserver` and expects
  none.
- **gc and precise memory** come from the environment probe of the Run page. A visitor's Chrome
  runs without the bench flags, so both are false, and the harness check of every run agrees (see
  Environment); the validator wants the pass and its runs to agree.
- **Saving**: the full pass is validated by `validateRunPass` (a pass measured on the Run page
  only, then the checks of the shared `validatePass` with drafts allowed), then the details stay on
  the details run of each cell (`keepDetailsOfPickedRun`), the trimmed pass is validated again and
  stored in IndexedDB (database `state-bench`, store `datasets`, key `this-device`). A new queue
  replaces the stored one; a stopped or failed queue saves the runs that finished. When the
  browser blocks site storage or refuses the write, the dataset stays in the tab instead
  (`window.name`, which survives the move to the results page, ends with the tab and is read
  before the stored one), the older stored dataset is deleted when the browser allows the delete,
  so a new tab does not open it (if the browser refuses the delete too, a new tab still opens the
  older dataset), and the Run page says so before Start, after the queue and next to the dataset,
  with the JSON offered for export.
- **Export and import**: the dataset downloads as `<id>.json`; an imported file must be a pass
  measured on the Run page (schema 2, `harness: "lab"`) that passes the same validator, and
  replaces the stored dataset. The published legacy pass and `pnpm bench` passes are refused with
  their own message. Nothing is uploaded and the dataset is never merged with the published passes.
- **On `/`** the switch Published | This device (`?data=device`) shows the stored dataset instead
  of the published pass, through the same analysis; without one it says how to get one, and a
  stored dataset that no longer validates links to the Run page to remove or replace it. The switch
  sits in the sticky toolbar from 48rem up and above the hero, with its labels, on narrower
  screens; the page around it stays mounted when the dataset changes, so keyboard focus stays on
  the switch.
- **Phones and touch screens** (narrower than 48rem or a coarse pointer) get the page to read,
  import and export, and one line on why runs are not offered.

## Drafts

A draft is a pass measured with `--allow-dirty`: the tree may have had uncommitted changes or no
commit, so the SHA (when there is one) does not describe what ran. `source.isDraft` is true and the
note says so. A draft is for smoke runs and experiments: `pnpm bench` refuses to write
one into `results/passes`, and `pnpm results:check` rejects one found in any `results/passes`
folder, even with `--allow-draft`; outside such a folder `--allow-draft` accepts it.

## Smoke check

`pnpm bench:smoke` checks the driver end to end without measuring anything worth keeping. It is not
part of `pnpm verify` or `pnpm e2e`, because it builds and launches Chrome with the bench flags.

```sh
pnpm bench:smoke                      # in a new temporary folder, deleted at the end
pnpm bench:smoke --work-dir <dir> --keep
```

1. `pnpm bench` on the smallest scenario (`reference`, 1 user, 1 second, scale 1, one repeat) at
   ×1 and ×4 with `--allow-dirty`: the count gate, the environment probe, the ×4 sentinel, one run
   at each slowdown.
2. `pnpm results:check --allow-draft` on the draft: accepted.
3. A copy of `results/passes` with the draft added: rejected, because a draft is never published.
4. Everything it wrote is deleted (`--keep` keeps it).

Timings of a smoke run mean nothing and are never quoted.

## Experiments (designed, not run)

These run together with the canonical pass, on the maintainer's command, and their results are
reported here then. Each is a hypothesis to measure, not an expected outcome. All of them write to
a scratch `--out`, never to `results/passes`.

### Noise floor

- **Question**: how far apart are two passes of the same cells on the same machine, within one
  session and across sessions? Differences smaller than that are not reported as differences.
- **Run**: `pnpm bench --tech reference,reatom --scenario users-400-cpu-1 --repeats 10 --out <dir>`
  in two sessions with the machine idle and cooled down in between, then the same at
  `users-400-cpu-4`.
- **Read**: per cell and metric, the spread of the runs within a pass (`spreadOf`: median, min,
  max) and the ratio of the two pass medians.
- **Missing**: a report script that reads two or more passes and prints these spreads, and the place
  on the site that shows the noise floor.

### Fresh context vs iframe (H3)

- **H3**: a fresh `BrowserContext` per run removes the negative heap readings of the mount that a
  page shared by several runs produces.
- **Run**: the same cells with `--frame top` (the default) and with `--frame iframe` (one `/run/`
  page hosts the queue, each run in a new iframe on `/runner/?mode=embed`, as the Run page runs
  them), 3 repeats each, alternating which mode goes first, in one session.
- **Read**: the share of non-positive and untrusted heap readings (`trustedHeapReadings`) per mode,
  and the event, load and mount times of the two modes against the noise floor. H3 holds when the
  top-level runs have no negative readings and the iframe runs do.
- **Missing**: the comparison report. The bench side is in place; the Run page stays idle while it
  hosts the frame, which `e2e/site/run.e2e.ts` proves with a `MutationObserver`.

### Board theme and scale (H4)

- **H4**: the board theme and its `transform: scale` do not move the timings beyond the noise floor.
- **Run, scale**: `--viewport 390x844` (the board is scaled down) against the default viewport, the
  same cells, 3 repeats each.
- **Run, theme**: the board dark against light, the same cells.
- **Missing**: the theme half. The board palette is fixed and measured modes force the light page
  (`src/runner`, the theme boot script), so a dark board needs a dark board palette, a runner-page
  parameter honored in measured modes and a bench option to pass it; that changes the runner page
  and needs the full end-to-end run. The scale half needs only the comparison report.

### Results

Not run yet.
