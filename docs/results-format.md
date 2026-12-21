# Results format

A pass is one immutable set of measurements: one machine, one commit, one browser. Each pass lives
in `results/passes/<id>/pass.json` (JSON, two-space indent); `pnpm results:build` turns the passes
into the files the site reads (`public/data`), and `pnpm results:check` validates them. The types
are in `src/results/passTypes.ts`, the checks in `src/results/passFormat.ts` and
`src/results/validatePass.ts`, shared by the scripts and the site. How passes are measured is in
[harness.md](harness.md).

## Schema versions

| `schemaVersion` | Pass                                                                          |
| --------------- | ----------------------------------------------------------------------------- |
| 1               | the migrated pass of the original harness (`legacy-poc`), environment as text |
| 2               | every pass measured in this repository, by `pnpm bench` or on the Run page    |

Schema 1 is the legacy pass only: the validator takes it only with `id` and `harness`
`legacy-poc`, and in `results/passes` only when the file's SHA-256 is the one recorded in
`scripts/results/checkPassFiles.ts` (`legacyPassSha256`): the legacy pass is frozen. Every other
pass is schema 2.

A measured pass also carries `versions`, three counters kept in `src/results/versions.ts`
(`currentVersions`). Bump one in the same change that alters what it covers:

| Version    | Covers                                                              |
| ---------- | ------------------------------------------------------------------- |
| `workload` | the schedule, the app load, the board's DOM and the runner page CSS |
| `harness`  | what a metric means: windows, pacing, deadline, the summary fields  |
| `analysis` | the formulas over a pass: statistics, verdicts, Score               |

A pass may carry an older version than the checkout; `results:check` rejects one newer than the
checkout knows.

## A measured pass

| Field                 | Content                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `schemaVersion`       | `2`                                                                                              |
| `id`                  | the folder name: `<date>-<short commit>`, or `draft-<date>-<time>`                               |
| `label`, `note`       | what the site shows                                                                              |
| `harness`             | `bench` (fresh context per run), `bench-iframe` (experiment) or `lab` (measured on the Run page) |
| `versions`            | `workload`, `harness`, `analysis`                                                                |
| `workloadFingerprint` | `sha256:` and 64 hex digits (see Workload fingerprint)                                           |
| `source`              | `commit` (40 or 64 hex digits, or `null` without a commit) and `isDraft`                         |
| `build`               | `mode` (`production`), `react` version, `reactCompiler`                                          |
| `environment`         | the allowlisted environment below                                                                |
| `libraries`           | per technology, its packages and their exact versions                                            |
| `scenarios`           | one entry per scenario (below)                                                                   |

Each scenario entry holds the `scenario` (`durationMs`, `startScoreRate`, `endScoreRate`,
`userCount`, `cpuSlowdown`), `savedAt`, and `resultsByScale`: scale (`"1"` to `"4"`) → technology id
→ `{ runs, failedRuns }`. A run holds the per-run metrics (event times, end load, mount time and
heap, derive time, delivered and scheduled events, latency p95, mismatches, `wasHidden`,
`measuredAt`), `details` (per-second samples and the full summary) or `null`, and in schema 2
`scenarioKey`: the key of the scenario the runner page reported in its `ready` message, such as
`users-400-cpu-1`. The validator checks it against the scenario the run is filed under, because the
scheduled event count alone does not tell the user counts or CPU slowdowns apart. `pnpm bench` and
the Run page keep details on one run per cell, the details run that `pickDetailsRun` picks, as the
legacy pass did, after the full pass is validated. A run with unattributed commits is counted as
failed, never stored.

## Environment

An allowlist: a key that is not listed here, or a listed key that is missing, is an error.

| Key                   | Type                   | Source in `pnpm bench`                               |
| --------------------- | ---------------------- | ---------------------------------------------------- |
| `browser`             | name and version       | Playwright, `Chrome 143.0.7499.40`                   |
| `flags`               | list of known flags    | the driver's own list (`src/results/environment.ts`) |
| `os`                  | name and version       | `sw_vers`, `/etc/os-release` or Node                 |
| `cpuModel`            | text or `null`         | Node `os.cpus()`                                     |
| `memoryGb`            | whole number or `null` | Node `os.totalmem()`                                 |
| `viewport`            | `{ width, height }`    | the probe page                                       |
| `devicePixelRatio`    | number                 | the probe page                                       |
| `crossOriginIsolated` | boolean                | the probe page                                       |
| `timerResolutionMs`   | number                 | smallest step between `performance.now()` readings   |
| `isGcExposed`         | boolean                | `gc` on the probe page                               |
| `isPreciseMemoryInfo` | boolean                | whether every `performance.memory` read is fresh     |
| `rafHz`               | number                 | median interval of 60 animation frames               |
| `cpuRatios`           | slowdown → ratio       | the CPU sentinel, for every slowdown above ×1        |

A pass measured on the Run page may leave `cpuModel` and `memoryGb` `null`; its `flags` and
`cpuRatios` are empty, because the Run page runs at CPU ×1 only.

## A Run page pass

The Run page (`/run/`, see [harness.md](harness.md#the-run-page)) writes the same schema 2 with
`harness: "lab"`, the value the format keeps for a pass measured on the Run page:

- `id` is `run-<date>-<time>` (`lab-<date>-<time>` in passes saved before the page moved to
  `/run/`, which load the same), `label` starts with `This device:` and names the browser and
  system.
- `source` and `workloadFingerprint` come from the build of the site: `scripts/buildFacts.ts`
  reads the commit, whether the tree was clean and the fingerprint when Vite loads its config, and
  injects them as `__STATE_BENCH_BUILD__`. A build from a dirty or commit-less tree, such as
  `pnpm dev` or a local `pnpm build`, makes every Run page pass a draft.
- `libraries` take the packages of each technology's `meta.ts` and the pinned versions of
  `package.json`, injected the same way.
- `environment.browser` and `os` come from the user-agent client hints, `viewport` is the frame,
  the rest from the environment probe of the Run page; `isGcExposed` and `isPreciseMemoryInfo`
  agree with the harness check of every run (both false without the bench flags).

The Run page validates with `validateRunPass`: it loads the pass, refuses anything but schema 2
with `harness: "lab"`, then runs the checks of `validatePass` with drafts allowed. An import of the
published legacy pass or of a `pnpm bench` pass is refused before the checks that build every
schedule, so the refusal is instant. A Run page pass lives in the visitor's browser and never goes
into `results/passes`, which takes `pnpm bench` passes only (see What results:check rejects).

## Workload fingerprint

`workloadFingerprint` is a SHA-256 over the path, size and content of every non-test source in
`src/core`, `src/harness`, `src/kit` and `src/runner` (the runner page: its status bar, board
scaler, session and progress store), of the runner page entry (`src/entries/runner.tsx`,
`runner/index.html`), the technology loader (`src/technologies/catalog.ts`), the theme boot script
that keeps measured pages light (`scripts/vite-theme-boot.ts`), the build config that shapes the
`/runner/` bundle (`vite.config.ts`, `scripts/react-compiler-options.ts`), and of
`src/styles/runner.css`, `src/styles/tokens.css` and `src/styles/meters.css`
(`scripts/workloadFingerprint.ts`). The compiled runner CSS takes its classes from `src/runner` and
`src/kit` (`@source`), which the fingerprint covers. `pnpm bench` takes it before the build and
again after the queue. When a pass carries the current `workload` version but another fingerprint,
the workload changed without a version bump, and `results:check` fails until
`currentVersions.workload` is bumped.

## Drafts

`source.isDraft` is true for a pass measured with `pnpm bench --allow-dirty`, and a pass without a
commit must be a draft. A draft is never accepted in a `results/passes` folder, even with
`--allow-draft`; outside one, `pnpm results:check --allow-draft <file>` accepts it. A folder counts
as `results/passes` by its real path, without regard to case. `pnpm results:build` validates every
pass it publishes with the same rules, so `pnpm dev` and `pnpm build` never publish a draft.

## What results:check rejects

```sh
pnpm results:check                          # every pass in results/passes (also part of pnpm verify)
pnpm results:check <file | folder> ...      # pass files, pass folders or passes folders
pnpm results:check --allow-draft <file>     # a draft outside results/passes
```

Every pass, of either schema:

- a value of the wrong type, a missing or unknown key, a scale outside 1 to 4, a technology without
  library versions, a repeated scenario, a date that is not ISO 8601 UTC;
- a scenario the runner page could not run (users, seconds, rates or slowdown out of range, a length
  in fractional seconds);
- a run whose scheduled events or app size belong to another scenario or scale;
- a schema 1 pass that is not the legacy pass;
- any string or key with an absolute home path (`/Users`, `/home`, `C:\Users`, `~/`), a network
  share (`\\host\share`), a host or domain name, an IPv4 or IPv6 address or a URL; a whole
  value that is a browser name and version, such as `Chrome 158.0.1.2`, is not read as an address.

The user and host names of a machine are checked by `pnpm bench` when it writes a pass (see
harness.md), not by `results:check`, which runs on other machines.

A measured pass also:

- an unknown `versions` entry, a malformed fingerprint or commit, a draft (see Drafts);
- a build that is not `production`;
- a run filed under another scenario than the one it played (`scenarioKey`);
- a run whose own environment (build mode, `gc`, precise memory) differs from the pass, or that
  ran with render highlighting;
- a Run page pass with a slowdown or flags; a bench pass that was not cross-origin isolated or
  misses a bench flag;
- a slowed scenario without its CPU ratio, a ratio outside ±25% of its slowdown, or a ratio for a
  slowdown no scenario uses.

In a `results/passes` folder, a measured pass must also be canonical:

- `harness: "bench"`: a Run page pass stays in its browser, a `bench-iframe` pass is an experiment;
- the default 1040x760 viewport;
- published scenarios only (`src/results/scenarioSet.ts`), each at its published scales.

On top of the shared validator, the script rejects a pass in a `results/passes` folder whose folder
name differs from its `id`, an edited legacy pass, two passes with one `id`, and a stale workload
fingerprint. A `results/passes` folder holds only `<id>/pass.json`: any other entry (a loose file,
a folder without `pass.json`, a file next to it, a pass nested deeper, a link) fails
`results:check` and `results:build`, and only names that start with a dot are left alone, at the
top and inside a pass folder (the `.staging-*` and `.rejected` folders of `pnpm bench`, `.DS_Store`;
all ignored by git; `strayEntryFixtures`). `test/fixtures/passes` holds a sound pass on the
published scenarios and one injected
defect per rule (`passDefects`, `publishedPlaceDefects`); `test/tooling/resultsCheck.test.ts`
checks that each is rejected with its own message, the published-place ones only in
`results/passes`.
