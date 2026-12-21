export const verifySteps = [
  'command line',
  'meta and packages',
  'imports and forbidden APIs',
  'typecheck, lint and compiler',
  'contract in happy-dom',
  'mount, unmount, mount',
  'production build',
  'count gate in Chrome',
  'note and package.json',
] as const

export type ErrorCodeEntry = {
  readonly code: string
  readonly step: number
  readonly meaning: string
  readonly fix: string
}

export const errorCodes = [
  {
    code: 'E-USAGE',
    step: 0,
    meaning: 'The command names no technology folder, or a flag is unknown.',
    fix: 'Run pnpm verify:tech <id> with an id from src/technologies, or a path to a folder with meta.ts.',
  },
  {
    code: 'E-META',
    step: 1,
    meaning:
      'meta.ts, store.ts or bindings.tsx is missing, the folder holds a file verify:tech does not check, or meta.ts does not load, breaks the schema, lists other timerMovedValues than the owner approved for the id, still holds a [fill in] prompt, names in notes an API, or a member of one, that no source of the folder uses and no package in meta.packages exports or declares, or, for a variant, has no notes or the notes of its source.',
    fix: 'Keep only .ts and .tsx sources, derived-values.md and counts.json in the folder; export defineTechnology({ id, label, packages, equalityTools, paletteSlot }) by default, with id equal to the folder, https links, at least one equality tool when packages are listed, at most one of no-input-memo and fixed-inputs, timerMovedValues exactly when exceptions list library-timer, holding exactly the values the owner approved for the id in timerMovedApprovals of src/harness/goldenCounts.ts (listing or extending them needs the owner), and notes written for this technology, which a variant must have; in notes, name an API as the code calls it and the pinned version exports it, or describe it in words.',
  },
  {
    code: 'E-NOT-IMPLEMENTED',
    step: 1,
    meaning: 'Pieces of the technology still throw notImplemented(); the message lists every one.',
    fix: 'Implement each listed function or hook and remove its notImplemented() call.',
  },
  {
    code: 'E-PACKAGES',
    step: 1,
    meaning:
      'A package in meta.packages is not pinned exactly, not installed at its pin, shared with the app, or never imported.',
    fix: 'Install with pnpm add -E <package>, list only the library packages the folder imports, and run pnpm install.',
  },
  {
    code: 'E-IMPORTS',
    step: 2,
    meaning:
      'The folder imports something other than src/kit/tech.ts, its own files, react and its meta.packages.',
    fix: 'Import kit types and helpers from src/kit/tech.ts only, and list every library package in meta.packages.',
  },
  {
    code: 'E-FORBIDDEN-API',
    step: 2,
    meaning:
      'The code schedules its own work (timers, animation frames, idle callbacks, promises, then, catch and finally, dynamic imports and other microtasks, message events, channels, workers, the scheduler global), evaluates code from strings (eval, Function, a constructor reached by name, the string constructor or a computed key of a function), or uses weak references, finalizers or Atomics.',
    fix: 'Apply each event synchronously in dispatch; library work that must be deferred goes through the deferred input of the store.',
  },
  {
    code: 'E-GLOBALS',
    step: 2,
    meaning:
      'The code reads a global that is not an allowed ECMAScript built-in (browser and runtime globals, Date, Intl, globalThis), reads Math.random or a member of a built-in through a computed key, destructuring or an alias, or declares an ambient global.',
    fix: 'Use only the store input (state, side effects, derive, runSideEffect, deferred) and plain built-ins such as Object, Array, Map, Set, Math.max and JSON; the harness owns the page, the clock and the seed.',
  },
  {
    code: 'E-MODULE-SCOPE',
    step: 2,
    meaning:
      'The module does work at import time, calls a function of the folder at module level, writes to module-level state (directly, through Object.assign, Reflect.set, defineProperty, a borrowed array method or a library store method such as setState, or through a local alias, a conditional or a function that returns it), or hands a module-level object or array literal by name (through a const, an import, a property, a parameter or a return value, directly or nested in an argument) to a function of meta.packages, or one made from it such as createSelector.withTypes(), without Object.freeze, so it outlives a mount.',
    fix: 'Create stores, atoms and caches inside createStore; at module level keep only imports, functions, types, library definitions and constant definitions that nothing writes to, and write an options object or array inline in the library call or inside createStore, or wrap it and every literal inside it in Object.freeze.',
  },
  {
    code: 'E-COMPARATOR',
    step: 2,
    meaning:
      'The code calls the shared comparator shallowEqual of src/kit/tech.ts, re-exports, aliases or keeps it, or passes it to a function that is not imported from a package in meta.packages, such as a function of the folder, a built-in or a function expression.',
    fix: "Pass shallowEqual only into the comparator slot of a tool imported from the library's packages (an argument or an option of that tool, or an assignment such as store.eq = shallowEqual), and only when those packages export no comparator of their own; never call it or write a comparator.",
  },
  {
    code: 'E-TYPECHECK',
    step: 3,
    meaning: 'TypeScript reports an error in the folder.',
    fix: 'Fix the reported error; the hook and store types come from src/kit/tech.ts.',
  },
  {
    code: 'E-LINT',
    step: 3,
    meaning: 'oxlint reports a problem in the folder.',
    fix: 'Fix the reported rule; the rules of hooks apply to every hook.',
  },
  {
    code: 'E-FORMAT',
    step: 3,
    meaning: 'A file in the folder is not formatted with prettier.',
    fix: 'Run pnpm exec prettier --write on the folder.',
  },
  {
    code: 'E-COMPILER',
    step: 3,
    meaning:
      'The React Compiler fails on a file, compiles no component or hook of it, or finds "use no memo" without the no-memo exception.',
    fix: "Follow the reported reason; a library that cannot run under the compiler declares exceptions: ['no-memo'] in meta.ts.",
  },
  {
    code: 'E-HOOKS',
    step: 4,
    meaning: 'bindings.tsx does not export defineBindings(...) by default, or a hook is missing.',
    fix: 'Pass createStore and all fifteen hooks to defineBindings and export the result by default.',
  },
  {
    code: 'E-RUNTIME',
    step: 4,
    meaning: 'The store or a hook threw while the scenario played.',
    fix: 'Fix the reported error; dispatch must apply every event type synchronously.',
  },
  {
    code: 'E-VIEWS',
    step: 4,
    meaning: 'A component showed a wrong value at a checkpoint or at the end.',
    fix: "Check the state update for the reported event and the hook behind the reported component; a library that notifies React on its own timer wraps each scheduled callback with deferred.capture, which the contract runs between events, and a library timer the store cannot hook may only move recomputes (exceptions: ['library-timer'] with the values it moves in timerMovedValues), so views that wait for one are a gap to report.",
  },
  {
    code: 'E-WASTED',
    step: 4,
    meaning: 'A component rendered again with a view equal to its last one.',
    fix: 'Keep hook results stable when their content does not change, with the equality tools of the library.',
  },
  {
    code: 'E-CONTRACT-KINDS',
    step: 4,
    meaning:
      'A component kind committed a different number of renders or mounts than the views require.',
    fix: 'Subscribe each hook to exactly the state its component shows, and never remount the tracked components from a Provider or wrapper.',
  },
  {
    code: 'E-SIDE-EFFECTS',
    step: 4,
    meaning:
      'A side effect ran a different number of times than its feature completed requests, in happy-dom or in the Chrome count gate.',
    fix: 'Run each side effect of a feature exactly once per requestDone of that feature, through runSideEffect.',
  },
  {
    code: 'E-RECOMPUTES',
    step: 4,
    meaning:
      'A derived value is never computed through derive, or recomputes off its reference count, in happy-dom or in the Chrome count gate.',
    fix: "Compute every derived value with the derive function of the store input and memoize with the tools of the library; a library whose docs compute derived values without memoizing them on their inputs declares exceptions: ['no-input-memo'], one that memoizes on a fixed input list declares ['fixed-inputs'], and a value moved by a library timer the store cannot hook goes in timerMovedValues with exceptions: ['library-timer'] once the owner approves it in timerMovedApprovals of src/harness/goldenCounts.ts.",
  },
  {
    code: 'E-LEAK',
    step: 5,
    meaning: 'After unmount, state, subscriptions or views survive into the next mount.',
    fix: 'Keep every store, atom and cache inside createStore and release subscriptions in dispose.',
  },
  {
    code: 'E-BUILD',
    step: 6,
    meaning: 'The production build fails.',
    fix: 'Fix the reported build error; pnpm build shows it in full.',
  },
  {
    code: 'E-CHUNK',
    step: 6,
    meaning:
      'The technology chunk of the runner page loads a package that is neither in meta.packages nor a run-time dependency of one, misses a listed package, or bundles code that is not its own.',
    fix: 'Import the library only from the technology folder and list in meta.packages exactly the packages the folder imports; the dependencies and optional dependencies they install need no entry, while a peer dependency is listed and imported by the folder or reported as a gap.',
  },
  {
    code: 'E-SMOKE',
    step: 7,
    meaning: 'The manual or top-level smoke run in Chrome did not finish cleanly.',
    fix: 'Open /runner/?tech=<id> with pnpm dev and follow the console error or the failed run; a non-zero Unattributed commits row means commits that no event window or captured callback covers, usually from a library timer to route through deferred.capture.',
  },
  {
    code: 'E-BROWSER',
    step: 7,
    meaning: 'A count run in Chrome did not finish cleanly, or Chrome could not start.',
    fix: 'Install Google Chrome, then open /runner/?tech=<id>&mode=count&pace=drain with pnpm dev and follow the failure.',
  },
  {
    code: 'E-PACING',
    step: 7,
    meaning: 'The drain count differs from the realtime count at 400 users, scale 1.',
    fix: "The library batches or defers work by time; route deferred notifications through the deferred input of the store, or, for a library timer the store cannot hook that moves only recomputes, declare exceptions: ['library-timer'], list the values it moves in timerMovedValues and name the timer in derived-values.md, so the gate compares those recomputes with the reference only.",
  },
  {
    code: 'E-GOLDEN',
    step: 7,
    meaning: 'A count differs from test/golden/counts.json for a technology with a golden row.',
    fix: 'Rebuild the port so it matches the golden profile; the golden numbers never change.',
  },
  {
    code: 'E-COUNTS',
    step: 7,
    meaning:
      'A count differs from the pinned src/technologies/<id>/counts.json, that file pins no count for a gate cell, or it does not load.',
    fix: 'Explain the change in derived-values.md, then pin the new counts, or the missing cells, with --rewrite-counts.',
  },
  {
    code: 'E-NOTE',
    step: 8,
    meaning:
      'derived-values.md is missing or has [fill in] markers, names other package versions than the pins, lacks a docs link for a value, an explanation of an exception or, with library-timer, a Library timer section naming exactly the values of timerMovedValues, or a profile line names no derived value, repeats or restates one, does not compute its count, does not end in the expected count, or the Total is not the sum of the value lines.',
    fix: 'Fill in derived-values.md: the pinned packages, a table row with a docs link for each value, a ## Library timer section naming the package, the timer, its delay and, as inline code, exactly the derived values of timerMovedValues when meta.ts declares library-timer, and one line per value and a Total line whose numbers and x, ×, +, -, −, parentheses left of the last = work out the count after it from the event counts, the count counts.json pins.',
  },
  {
    code: 'E-MANIFEST',
    step: 8,
    meaning:
      'package.json or pnpm-workspace.yaml changed beyond the packages of this technology, or a package of another technology moved off its pin.',
    fix: 'Revert every change to package.json and pnpm-workspace.yaml except the meta.packages of this technology; other technologies, react, react-dom, vite and the compiler stay as they are.',
  },
] as const satisfies readonly ErrorCodeEntry[]

export type ErrorCode = (typeof errorCodes)[number]['code']

export function errorCodeEntry(code: ErrorCode): ErrorCodeEntry {
  const entry = errorCodes.find((each) => each.code === code)
  if (entry === undefined) throw new Error(`unknown error code ${code}`)
  return entry
}

function markdownCell(text: string) {
  return text.replaceAll(/[<>|]/g, (character) => `\\${character}`)
}

export function errorCodeTable(): string {
  const rows = errorCodes.map(
    ({ code, step, meaning, fix }) =>
      `| \`${code}\` | ${step} | ${markdownCell(meaning)} | ${markdownCell(fix)} |`,
  )
  return ['| Code | Step | Meaning | Fix |', '| --- | --- | --- | --- |', ...rows].join('\n')
}

export function errorCodeList(): string {
  return errorCodes
    .map(({ code, step, meaning, fix }) => `${code} (step ${step})\n  ${meaning}\n  fix: ${fix}`)
    .join('\n\n')
}

export type Failure = {
  code: ErrorCode
  where: string
  message: string
  expected?: string
  actual?: string
  details?: readonly string[]
}
