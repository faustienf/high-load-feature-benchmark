# AGENTS.md

A benchmark of React state managers: the same live board, driven by the same scripted events, is
built with each library next to a large app that shares the store; the Score and its six factors,
memory and recomputes are compared. The site shows them; its Run page measures in the browser.

Status: `reference`, `reatom`, `zustand`, `redux`, `xstate`, `nanostores`, `tanstack-query` and
`jotai` pass the count gate; `pnpm bench` and the Run page are built, nothing measured (docs/harness.md).

## Commands

```sh
pnpm install           # Node 24 (.nvmrc), pnpm from packageManager
pnpm dev               # site at http://localhost:5173
pnpm build             # typecheck + production build into dist/
pnpm verify            # browser-free: hygiene, tokens, skills, lint, format, compiler, results, build, runner graph, tests
pnpm e2e               # build + Playwright in Chrome: count gate, then site, as CI runs it (~10 min)
pnpm results:check     # validate results/passes, or the pass files given (docs/results-format.md)
pnpm bench --help      # measure a pass: Playwright + CDP on the system Chrome (docs/harness.md)
pnpm bench:smoke       # smallest bench run into a temp folder, checked, then deleted; not in verify
pnpm new-tech <id> --packages a,b --docs <https url> [--label <name>] [--from <id>] [--dry-run]
pnpm verify:tech <id>  # the 8 checks of one technology, Chrome count gate included (3-10 min)
pnpm verify:tech <id> --browser-free   # steps 1-5 and 8 only, a few seconds
pnpm verify:tech --codes               # every error code and its fix (scripts/tech/errorCodes.ts)
pnpm exec vitest run src/importBoundaries.test.ts   # import layers only
pnpm format            # prettier with the Tailwind class sorter
pnpm skills:sync       # copy .agents/skills into .claude/skills (pnpm skills:check finds drift)
```

## Repository map

```
index.html, methodology/, run/, runner/   one HTML entry per page, no router
src/entries/        page entry points
src/site/           the site: shell, theme, pages (results, methodology, run), results sections, charts, data, ui
src/runner/         the runner page (/runner/?tech=<id>&mode=top|embed|count|manual); imports nothing from src/site
src/core/           seeded schedule, events, state, derived values, app load, expected views and commits
src/harness/        runner, measure (render, recompute and side-effect counts), validator, protocol
src/kit/            tech.ts (the only module a technology imports), the scene with 14 tracked kinds, board views
src/technologies/   metas.ts (every meta.ts, all the site reads), catalog.ts and one folder per
                    technology: meta.ts, store.ts, bindings.tsx, derived-values.md, counts.json
src/results/        the pass format, its loader and validator (results:check, Run page import), scenario set
src/analysis/       statistics, verdicts and Score over a pass
src/styles/         Tailwind entry points and design tokens (tokens.css)
results/passes/     measured passes, one folder per pass
test/golden/        expected outputs of the original proof of concept
e2e/                Playwright specs (*.e2e.ts) on vite preview (playwright.config.ts); site/: the pages
scripts/            tooling run with node (type stripping); tech/ backs new-tech and verify:tech, bench/ pnpm bench
test/fixtures/      sound and broken technologies (one error code each), the new-tech stub, passes/ (a sound
                    pass, injected defects) and runner-page/, which e2e/fixture-runs.e2e.ts builds for Chrome
test/tooling/       vitest suites for scripts/tech, pnpm bench, results:check and the agent docs
docs/               contract.md (technology contract, error codes), fairness.md, design-system.md,
                    harness.md (isolation, protocol, pnpm bench, experiments), results-format.md
.agents/skills/     agent skills (add-technology); .claude/skills is a generated copy
```

## Reference ports

`src/technologies/` holds every technology; a new port starts from one of these worked examples:

| id          | packages                           | derived values                                              |
| ----------- | ---------------------------------- | ----------------------------------------------------------- |
| `reference` | none: React `useSyncExternalStore` | recomputed only when an input changes; the reference        |
| `reatom`    | `@reatom/core`, `@reatom/react`    | `computed` atoms, `withMemo` keeps lists and objects stable |
| `zustand`   | `zustand`                          | in `useStore` selectors, `useShallow`; `no-input-memo`      |

Run one with `pnpm dev` and open `http://localhost:5173/runner/?tech=reatom`: manual mode waits for
Start, plays the scenario with render flashes and ends with the summary and the count check.
Parameters: `tech` (required), `mode=manual|top|embed|count`, `pace=realtime|drain` (drain only
with `mode=count`), `users` (1-6400), `scale` (1-4), `seconds` (1-300), `rate` (1-5000), `cpu`
(1-20), `runId`, `highlight=0|1`, `autostart=0|1`. `mode=count&pace=drain&users=400&scale=1`
replays the gate cell as fast as the browser commits and checks every count (`Count check: PASS`).

## Adding a technology

Follow the `add-technology` skill (`.agents/skills/add-technology/SKILL.md`); the contract is
`docs/contract.md` and the rules are `docs/fairness.md`. Three commands:

```sh
pnpm new-tech <id> --packages <core>,<react-binding> --docs <https url>   # scaffold, pnpm add -E
pnpm verify:tech <id> --browser-free   # repeat while filling store.ts, bindings.tsx, derived-values.md
pnpm verify:tech <id>                  # Chrome count gate; the first green run writes counts.json
```

- Derived values go through the `derive` functions handed to the store, so recomputes are counted.
  Memoize only with tools exported by the library's own packages, wherever they apply; a comparator
  slot they leave empty takes `shallowEqual` from `src/kit/tech.ts`, which a port never calls.
- The catalog, the runner page, the site, the smoke tests and the count gate find the folder by
  themselves; the site takes `label`, `paletteSlot`, `equalityTools` and `notes` from `meta.ts`. A
  technology changes only its folder, `package.json` and the lockfile.
- An id with a row in `test/golden/counts.json` matches it where the row counted (`E-GOLDEN`); the
  `tanstack-query` row is only a record. A library whose docs compute derived values without input
  memoization declares `no-input-memo`; one that memoizes on a fixed input list, `fixed-inputs`.
  Both may exceed the reference, never go below it, and `derived-values.md` works out every count.
  A library timer no hook reaches declares `library-timer`; `timerMovedValues` lists what it moves.
- A reviewer reads every step 1 warning of `pnpm verify:tech` (third-party helpers, extra packages).

## Boundaries

Always:

- Run `pnpm verify` before finishing; after a change under `src/harness`, `src/kit`, `src/runner` or
  `src/technologies`, also `pnpm e2e`; under `src/site`, `pnpm e2e:site`.
  Run one e2e or `pnpm verify:tech` at a time: both rebuild `dist/`, which their preview serves.
- Edit skills in `.agents/skills/`, then run `pnpm skills:sync`.
- Keep the error code table in `docs/contract.md` equal to `pnpm verify:tech --codes`.

Ask first:

- Adding a dependency outside a technology, or changing the version of react, vite or the compiler.
- Changing the contract (`src/kit/tech.ts`), the counting or the scenario.
- Declaring `no-input-memo` or `fixed-inputs` without a golden row: its counts are self-certified.
- Any change to `timerMovedValues` or `library-timer`, for any id, golden row or not: the owner
  updates `timerMovedApprovals` in `src/harness/goldenCounts.ts`, or `E-META` fails.
- Running a measured pass or publishing results.

Never:

- Touch `src/core`, `src/harness`, `src/kit`, `test/golden`, `results` or another port in a tech PR.
- Edit a golden file or `counts.json` by hand, or loosen a comparison (`timerMovedValues` aside).
- Put `<StrictMode>` on the runner page: it doubles renders and breaks the counts.
- Commit results from dev builds, from `pnpm dev` or a draft (`pnpm bench --allow-dirty`).
- Commit `.cursorrules`, `.rules` or `.github/copilot-instructions.md`: agents then skip this file.

## Rules

- English everywhere: code, UI, docs, commit messages.
- Names state the intent; no comments except tool directives (`@ts-expect-error`, `"use no memo"`).
- Styling: Tailwind on `src/styles/tokens.css` tokens, no `dark:`; see `docs/design-system.md`.
- Mobile first: every page works at 360 px wide in both themes.
- `src/runner` never imports `src/site`, chart code or anything not needed by a measured run.
- Import layers: `core` ← `harness` ← `kit` ← `technologies/<id>`; a technology imports only
  `src/kit/tech.ts`, its own folder, `react` and the packages in its `meta.packages`, and nothing
  outside that technology imports those packages. `src/importBoundaries.test.ts` enforces the
  layers on the sources and `pnpm check:runner-page` on the built `/runner/` graph and site pages.
- Kit components call technology hooks via the installed slot (`activeHooks`), never from context:
  the React Compiler rejects dynamic hooks, and `pnpm check:compiler` fails on any compile error.
- `src/core`, `src/results` and `src/analysis` are plain TypeScript: no React or DOM, relative
  imports with the `.ts` extension, so scripts can run them with node.
- Numbers must match `test/golden` bit for bit (`Math.log` severities to 12 decimals: Node on
  macOS and Linux differ in the last bit), except the owner-approved `timerMovedValues` recomputes
  and their total, held only to the reference floor; moving a golden number changes the benchmark.
- Pin dependencies exactly (`pnpm add -E`); `minimumReleaseAge` keeps packages under 7 days out.
- Write code here; do not copy files from other repositories.

## Git

- Commit and push only when the human asks; one technology per PR. Never use `--no-verify`,
  never change the git identity, signing or hooks configuration.
- No issue tracker keys or employer names in branches, commits, code or data.
