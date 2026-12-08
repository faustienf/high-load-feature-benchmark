# Contributing

Most pull requests are about one technology: a new library, a variant of one, or an upgrade of its
pinned packages. One technology per pull request. A change to the contract (`src/kit/tech.ts`),
the counting, the scenario or the harness moves every result: open an issue first.

## Adding a technology

A port implements [the contract](docs/contract.md) under [the fairness rules](docs/fairness.md).
The [add-technology skill](.agents/skills/add-technology/SKILL.md) is the full workflow; an AI agent
in this repository loads it when told `Add <library> to the benchmark.` By hand:

```sh
pnpm new-tech <id> --packages <core>,<react-binding> --docs <https url> --label <Name>
pnpm verify:tech <id> --browser-free   # seconds; repeat while filling in the stubs
pnpm verify:tech <id>                  # all eight steps, the Chrome count gate included
```

`pnpm verify:tech --codes` lists every error code and its fix.

## What the pull request shows

- **The output of `pnpm verify:tech <id>`**, the full run without `--browser-free`, from step 1 to
  the `PASS` line. Answer every step 1 warning (a third-party helper, more packages than a core and
  a React binding) against the Memoization section of the fairness rules.
- **The equality tools**: a link to the docs of each tool the port uses, at the pinned version (a
  tag or a commit, never `latest` or `main`), the same links as `meta.equalityTools`. A tool that a
  package re-exports from a dependency, such as Reselect in Redux Toolkit, links that dependency
  at the version the lockfile resolves.
- **Every change to a `counts.json`**: a new technology adds its own, written by its first green
  run. Any diff in an existing one is explained count by count in `derived-values.md` and in the
  pull request, and written with `pnpm verify:tech <id> --rewrite-counts`, never by hand.
- **The exceptions**: an id without a row in `test/golden/counts.json` that declares
  `no-input-memo` or `fixed-inputs` has self-certified counts. Agree on the exception in an issue or
  the pull request before relying on it. Any change to `timerMovedValues` or `library-timer`
  needs the owner for any id, golden row or not: the owner updates `timerMovedApprovals`
  in `src/harness/goldenCounts.ts`, which a technology pull request never touches, and `E-META`
  refuses any other value.

## How it is reviewed

A green `pnpm verify:tech` is where the review starts. The reviewer reads:

- the fairness rules against the code: the official React binding, the library's own tools wherever
  they apply, the kit's `shallowEqual` only in a comparator slot of a library function, no cache,
  comparator or feature rebuilt by hand, and no faster but unidiomatic port in place of the
  idiomatic one (that is a variant, `pnpm new-tech <id>-<variant> --from <id> --docs <https url>`);
- what the checks cannot see ([contract](docs/contract.md#pnpm-verifytech)): a name assembled at
  run time, a write through a function parameter, note arithmetic padded with `× 1`;
- `meta.notes` and `derived-values.md`: true to the code, every count worked out from the event
  counts, every exception explained;
- the diff, which touches only `src/technologies/<id>/**`, `package.json` and `pnpm-lock.yaml`.

## Upgrading a library

One library per pull request, so every count change has one cause:

1. Pick a release at least 7 days old; pnpm refuses younger ones (`minimumReleaseAge` in
   `pnpm-workspace.yaml`, which stays as it is).
2. `pnpm add -E <package>@<version>` for the packages in that technology's `meta.packages` only.
   React, React DOM, Vite and the React Compiler move every technology: open an issue first.
3. Move the docs links to the new tag: `homepage` and `equalityTools` in `meta.ts`, the `Packages:`
   line and the links in `derived-values.md`. Read the changelog against `meta.notes` and the note:
   an API named in `meta.notes` that the release no longer exports fails `E-META`, and a changed
   behavior needs new text.
4. `pnpm verify:tech <id>`: `PASS` with `counts.json` unchanged, or `E-COUNTS` at the first changed
   count. Find the change in the library that moved it, explain it in `derived-values.md`, then
   run `pnpm verify:tech <id> --rewrite-counts`. An id with a golden row still matches it
   (`E-GOLDEN`): a release that moves a golden count is a gap to report, and the row stays.
5. The pull request names the old and the new version, links the changelog and shows the
   `pnpm verify:tech` output.

## What a technology pull request never touches

Rule 5 of the skill: change only `src/technologies/<id>/**`, `package.json` and the lockfile.
Never touch `src/core`, `src/harness`, `src/kit`, `test/golden`, `results` or another technology,
never edit a `counts.json` or a golden file by hand, and never loosen a check. Measured passes are
not part of a pull request: they are taken on one machine with `pnpm bench` from a clean commit.

CI fails a pull request that changes a technology folder together with another technology folder
or any path other than `package.json` and `pnpm-lock.yaml`. A change that has to span technologies,
such as one to the contract, starts as an issue; a maintainer labels its pull request
`cross-cutting`, and a re-run of the check then lets it through.

## Running the checks locally

Node 24 (`.nvmrc`), pnpm from `packageManager` in `package.json`, and Google Chrome: the count gate
and Playwright drive the system Chrome.

```sh
pnpm install
pnpm verify                         # browser-free: hygiene, lint, format, compiler, build, tests
pnpm e2e                            # production build, the count gate in Chrome, then the site, as CI
pnpm e2e:site                       # the site pages only, after a change under src/site
```

- Run one `pnpm e2e` or `pnpm verify:tech` at a time: both rebuild `dist/`, which their preview
  serves.
- `pnpm e2e` runs for about 10 minutes. On macOS, `caffeinate -i pnpm e2e` keeps the machine
  awake meanwhile; it is optional.
- English everywhere, and no comments except tool directives; [AGENTS.md](AGENTS.md) has the rest
  of the rules.
