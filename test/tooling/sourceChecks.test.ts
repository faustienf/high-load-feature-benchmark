import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  checkComparatorUse,
  checkForbiddenApis,
  checkGlobals,
  checkImports,
  checkModuleLiteralArguments,
  checkModuleScope,
  findNotImplemented,
  importedPackages,
  importsOf,
  parseSource,
} from '../../scripts/tech/sourceChecks.ts'
import {
  catalogIds,
  technologiesDir,
  unexpectedFilesOf,
} from '../../scripts/tech/technologyFolder.ts'

const folder = { id: 'library', dir: join(technologiesDir, 'library'), isCatalog: true }

function filesOf(source: string, name = 'store.ts') {
  return [parseSource(join(folder.dir, name), name, source)]
}

describe('module scope', () => {
  it('allows imports, functions, types and constant definitions', () => {
    const source = `
      import { createHandlesContext, defineBindings } from '../../kit/tech.ts'
      type Handles = { value: number }
      const { Provider, useHandles } = createHandlesContext<Handles>('Handles')
      const empty: readonly number[] = []
      export function useValue() { return useHandles().value + empty.length }
      export default defineBindings({ Provider, makeList: () => [1, 2].map((each) => each) })
    `
    expect(checkModuleScope(filesOf(source))).toBeNull()
  })

  it.each([
    ['let counter = 0', 'keeps mutable state in a module-level let'],
    ['const cache = new Map()', 'creates new Map()'],
    ['const ids = [1, 2].map((id) => id)', 'iterates with .map()'],
    ['const value = (() => 1)()', 'runs a function right away'],
    ['for (const id of [1]) console.info(id)', 'runs a ForOfStatement at module level'],
    ['start()', 'runs a ExpressionStatement at module level'],
    ['export const ready = await load()', 'awaits'],
  ])('flags %s', (source, problem) => {
    expect(checkModuleScope(filesOf(source))).toMatchObject({
      code: 'E-MODULE-SCOPE',
      actual: problem,
    })
  })

  it.each([
    ['const kept = { runs: [] as number[] }\nexport const run = () => kept.runs.push(1)', 'kept'],
    ['const kept = makeCache()\nexport function run(id: number) { kept.set(id, id) }', 'kept'],
    ['const kept = { count: 0 }\nexport const run = () => { kept.count += 1 }', 'kept'],
    ['const kept = { count: 0 }\nexport const run = () => { kept.count++ }', 'kept'],
    ['const kept = { last: 1 }\nexport const run = () => { delete kept.last }', 'kept'],
  ])('flags a write to module state in %s', (source, name) => {
    expect(checkModuleScope(filesOf(source))).toMatchObject({
      code: 'E-MODULE-SCOPE',
      actual: `writes to the module-level ${name}`,
    })
  })

  it.each([
    ['const kept = { last: 0 }\nexport const run = () => Object.assign(kept, { last: 1 })', 'kept'],
    ["const kept = { last: 0 }\nexport const run = () => Reflect.set(kept, 'last', 1)", 'kept'],
    [
      "const kept = {}\nexport const run = () => Object.defineProperty(kept, 'last', { value: 1 })",
      'kept',
    ],
    [
      'const kept = { last: 0 }\nexport function run() { const alias = kept; alias.last = 1 }',
      'kept through alias',
    ],
    [
      'const kept = { ids: [] as number[] }\nexport function run() { const { ids } = kept; ids.push(1) }',
      'kept through ids',
    ],
    [
      'const kept = [{ n: 0 }]\nexport function run() { for (const row of kept) row.n += 1 }',
      'kept through row',
    ],
    [
      'const kept = {}\nexport function run(on: boolean) { const target = on ? kept : {}; Object.assign(target, { n: 1 }) }',
      'kept through target',
    ],
    [
      'const kept: number[] = []\nexport function run(on: boolean) { const target = (on && kept) || []; target.push(1) }',
      'kept through target',
    ],
    [
      'const kept = { n: 0 }\nconst read = () => kept\nexport function run() { read().n += 1 }',
      'kept',
    ],
    [
      'const kept = { n: 0 }\nfunction read() { return kept }\nexport function run() { const box = read(); box.n = 1 }',
      'kept through box',
    ],
    [
      'const kept: number[] = []\nexport const run = () => Array.prototype.push.call(kept, 1)',
      'kept',
    ],
    ['const kept: number[] = []\nexport const run = () => kept.push?.(1)', 'kept'],
    [
      'const kept: number[] = []\nexport const run = () => Reflect.apply(Array.prototype.push, kept, [1])',
      'kept',
    ],
    [
      "import { createStore } from 'library-core'\nconst kept = createStore(() => ({ n: 0 }))\nexport const run = () => kept.setState({ n: 1 })",
      'kept',
    ],
    [
      "import { createActor } from 'library-core'\nconst kept = createActor({})\nexport const run = () => kept.send({ type: 'select' })",
      'kept',
    ],
  ])('flags a write to module state through a call or an alias in %s', (source, name) => {
    expect(checkModuleScope(filesOf(source))).toMatchObject({
      code: 'E-MODULE-SCOPE',
      actual: `writes to the module-level ${name}`,
    })
  })

  it.each([
    ['function storeCache() { return {} }\nconst cache = storeCache()', 'storeCache'],
    ['const storeCache = () => ({})\nexport const cache = storeCache()', 'storeCache'],
    ['const helpers = { make() { return {} } }\nconst made = helpers.make()', 'helpers.make'],
    [
      'export default defineBindings({ useCard: hookFor() })\nfunction hookFor() { return () => 1 }',
      'hookFor',
    ],
  ])('flags a module-level call to a function of the folder in %s', (source, name) => {
    expect(checkModuleScope(filesOf(source))).toMatchObject({
      code: 'E-MODULE-SCOPE',
      actual: `calls ${name}(), a function of the folder,`,
    })
  })

  it('follows named and namespace imports of the folder to the function they call', () => {
    const helper = filesOf(
      'export function storeCache() { return {} }\nexport const limit = 3',
      'cache.ts',
    )
    const named = filesOf("import { storeCache } from './cache.ts'\nconst cache = storeCache()")
    const namespace = filesOf(
      "import * as cache from './cache.ts'\nconst made = cache.storeCache()",
    )
    const constant = filesOf(
      "import { limit } from './cache.ts'\nconst doubled = Math.max(limit, 1)",
    )
    expect(checkModuleScope([...helper, ...named])).toMatchObject({
      actual: 'calls storeCache(), a function of the folder,',
    })
    expect(checkModuleScope([...helper, ...namespace])).toMatchObject({
      actual: 'calls cache.storeCache(), a function of the folder,',
    })
    expect(checkModuleScope([...helper, ...constant])).toBeNull()
  })

  it('allows module-level definitions whose state lives in a store created per run', () => {
    const source = `
      import { atom, createMachine, createSlice } from 'library-core'
      import { createHandlesContext } from '../../kit/tech.ts'
      const countAtom = atom(0)
      const doubledAtom = atom((get: (value: unknown) => number) => get(countAtom) * 2)
      const slice = createSlice({ name: 'board', initialState: { count: 0 }, reducers: {} })
      export const { reducer } = slice
      const baseMachine = createMachine({ id: 'board' })
      export const machine = baseMachine.provide({})
      export const { Provider, useHandles } = createHandlesContext('Handles')
      export const atoms = { countAtom, doubledAtom }
    `
    expect(checkModuleScope(filesOf(source))).toBeNull()
  })

  it('allows writes to state created inside a function', () => {
    const source = `
      import { createStore as createLibraryStore } from 'library-core'
      const initial = { count: 0 }
      const fresh = () => ({ ...initial })
      export function createStore(kept: Map<number, number>, isEmpty: boolean) {
        const runs: number[] = []
        const copy = isEmpty ? fresh() : { ...initial }
        const store = createLibraryStore(() => copy)
        runs.push(1)
        kept.set(1, 1)
        copy.count += 1
        fresh().count += 1
        store.setState({ count: 2 })
        Array.prototype.push.call(runs, 2)
        return { runs, copy }
      }
    `
    expect(checkModuleScope(filesOf(source))).toBeNull()
  })
})

describe('module-level literals handed to a library', () => {
  const libraryImport = "import { computed, Cell } from 'library-core'"
  const packages = ['library-core']

  function literalFailure(code: string, files = filesOf(`${libraryImport}\n${code}`)) {
    return checkModuleLiteralArguments(files, packages)
  }

  it.each([
    [
      'an object passed by its const',
      'const kept = { equals: Object.is }\nexport const make = (read: () => number) => computed(read, kept)',
      'hands the module-level object kept to computed()',
    ],
    [
      'an array inside an option object created per call',
      "const keys = ['name', 'score']\nexport const make = (read: () => number) => computed(read, { keys })",
      'hands the module-level array keys to computed()',
    ],
    [
      'a const reached through a local alias',
      'const kept = { equals: Object.is }\nexport function make(read: () => number) { const options = kept; return computed(read, options) }',
      'hands the module-level object kept to computed()',
    ],
    [
      'a literal nested in a frozen one',
      'const kept = Object.freeze({ memo: { equals: Object.is } })\nexport const make = (read: () => number) => computed(read, kept)',
      'hands the module-level object kept to computed()',
    ],
    [
      'a literal nested in a spread copy',
      'const kept = { memo: { equals: Object.is } }\nexport const make = (read: () => number) => computed(read, { ...kept })',
      'hands the module-level object kept to computed()',
    ],
    [
      'an argument of a constructor a package exports',
      'const kept = { size: 1 }\nexport const make = () => new Cell(kept)',
      'hands the module-level object kept to Cell()',
    ],
    [
      'a literal of a module-level library definition',
      'const kept = { equals: Object.is }\nexport const total = computed(() => 1, kept)',
      'hands the module-level object kept to computed()',
    ],
  ])('flags %s', (_, code, actual) => {
    expect(literalFailure(code)).toMatchObject({
      code: 'E-MODULE-SCOPE',
      where: expect.stringMatching(/^store\.ts:2:\d+$/),
      actual,
    })
  })

  it('follows an import of a const from another file of the folder', () => {
    const options = filesOf('export const kept = { equals: Object.is }', 'options.ts')
    const store = filesOf(
      `${libraryImport}\nimport { kept } from './options.ts'\nexport const make = (read: () => number) => computed(read, kept)`,
    )
    expect(literalFailure('', [...options, ...store])).toMatchObject({
      where: expect.stringMatching(/^options\.ts:1:\d+$/),
      actual: 'hands the module-level object kept to computed()',
    })
  })

  it.each([
    [
      'a frozen literal with frozen nested literals',
      'const kept = Object.freeze({ memo: Object.freeze({ equals: Object.is }) })\nexport const make = (read: () => number) => computed(read, kept)',
    ],
    [
      'a frozen array with a type assertion',
      "const keys = Object.freeze(['name', 'score']) as string[]\nexport const make = (read: () => number) => computed(read, { keys })",
    ],
    [
      'a literal created inside the function that passes it',
      'export function make(read: () => number) { const kept = { equals: Object.is }; return computed(read, kept) }',
    ],
    [
      'a literal written inline in a module-level library definition',
      'export const total = computed(() => 1, { equals: Object.is, keys: [1] })',
    ],
    [
      'a spread copy of a flat literal',
      'const kept = { equals: Object.is }\nexport const make = (read: () => number) => computed(read, { ...kept })',
    ],
    [
      'a module-level literal passed to a function of the folder',
      'const kept = { equals: Object.is }\nfunction own(options: object) { return options }\nexport const make = () => own(kept)',
    ],
    [
      'a module-level string or number',
      "const name = 'board'\nconst size = 2\nexport const make = (read: () => number) => computed(read, name, size)",
    ],
  ])('allows %s', (_, code) => {
    expect(literalFailure(code)).toBeNull()
  })

  it('ignores calls of packages that meta.packages does not list', () => {
    const files = filesOf(
      "import { computed } from 'other-core'\nconst kept = { equals: Object.is }\nexport const make = (read: () => number) => computed(read, kept)",
    )
    expect(checkModuleLiteralArguments(files, packages)).toBeNull()
  })

  it.each([
    [
      'a parameter of a folder function that passes it on',
      'const kept = { equals: Object.is }\nfunction cellOf(read: () => number, options: object) { return computed(read, options) }\nexport const make = (read: () => number) => cellOf(read, kept)',
      'hands the module-level object kept to computed()',
    ],
    [
      'the default value of a parameter',
      'const kept = { equals: Object.is }\nfunction cellOf(read: () => number, options = kept) { return computed(read, options) }\nexport const make = (read: () => number) => cellOf(read)',
      'hands the module-level object kept to computed()',
    ],
    [
      'the return value of a module-level helper',
      'const kept = { equals: Object.is }\nconst keptOptions = () => kept\nexport const make = (read: () => number) => computed(read, keptOptions())',
      'hands the module-level object kept to computed()',
    ],
    [
      'a property of a module-level object',
      'const options = Object.freeze({ shallow: { equals: Object.is } })\nexport const make = (read: () => number) => computed(read, options.shallow)',
      'hands the module-level object options.shallow to computed()',
    ],
    [
      'a function a package function returns',
      'const computedNumber = computed.withTypes<number>()\nconst kept = { equals: Object.is }\nexport const make = (read: () => number) => computedNumber(read, kept)',
      'hands the module-level object kept to computedNumber()',
    ],
  ])('flags %s', (_, code, actual) => {
    expect(literalFailure(code)).toMatchObject({ code: 'E-MODULE-SCOPE', actual })
  })

  it.each([
    [
      'a parameter that gets a literal created per call',
      'function cellOf(read: () => number, options: object) { return computed(read, options) }\nexport const make = (read: () => number) => cellOf(read, { equals: Object.is })',
    ],
    [
      'a helper that returns a new literal',
      'const keptOptions = () => ({ equals: Object.is })\nexport const make = (read: () => number) => computed(read, keptOptions())',
    ],
    [
      'a frozen property of a module-level object',
      'const options = { shallow: Object.freeze({ equals: Object.is }) }\nexport const make = (read: () => number) => computed(read, options.shallow)',
    ],
    [
      'a literal written inline in a call of a function a package function returns',
      'const computedNumber = computed.withTypes<number>()\nexport const make = (read: () => number) => computedNumber(read, { equals: Object.is })',
    ],
  ])('allows %s', (_, code) => {
    expect(literalFailure(code)).toBeNull()
  })

  describe('in the Redux Toolkit style', () => {
    const toolkitPackages = ['@reduxjs/toolkit', 'react-redux']
    const toolkitImports =
      "import { createSelector, createSelectorCreator, weakMapMemoize } from '@reduxjs/toolkit'\nimport { shallowEqual, useSelector } from 'react-redux'\ntype State = { ids: number[] }"

    function toolkitFailure(code: string) {
      return checkModuleLiteralArguments(filesOf(`${toolkitImports}\n${code}`), toolkitPackages)
    }

    it.each([
      [
        'createSelector.withTypes<State>()',
        'const keep = { memoizeOptions: { resultEqualityCheck: shallowEqual } }\nconst createAppSelector = createSelector.withTypes<State>()\nexport const make = () => createAppSelector([(state) => state.ids], (ids) => ids, keep)',
        'hands the module-level object keep to createAppSelector() from @reduxjs/toolkit',
      ],
      [
        'createSelectorCreator(...)',
        'const keep = { resultEqualityCheck: shallowEqual }\nconst createKeptSelector = createSelectorCreator({ memoize: weakMapMemoize })\nexport const make = () => createKeptSelector([(state: State) => state.ids], (ids) => ids, { memoizeOptions: keep })',
        'hands the module-level object keep to createKeptSelector() from @reduxjs/toolkit',
      ],
      [
        'useSelector.withTypes<State>()',
        'const options = { equalityFn: shallowEqual }\nconst useAppSelector = useSelector.withTypes<State>()\nexport const useIds = () => useAppSelector((state) => state.ids, options)',
        'hands the module-level object options to useAppSelector() from react-redux',
      ],
    ])('flags options handed to a function made by %s', (_, code, handed) => {
      expect(toolkitFailure(code)).toMatchObject({
        code: 'E-MODULE-SCOPE',
        message: expect.stringContaining(handed),
      })
    })

    it('allows the options written inline in that call', () => {
      const code =
        'const createAppSelector = createSelector.withTypes<State>()\nexport const make = () => createAppSelector([(state) => state.ids], (ids) => ids, { memoizeOptions: { resultEqualityCheck: shallowEqual } })'
      expect(toolkitFailure(code)).toBeNull()
    })
  })

  describe('across files of the folder', () => {
    const options = 'export const kept = { equals: Object.is }'

    function storeFailure(
      otherFiles: readonly (readonly [name: string, source: string])[],
      storeCode: string,
    ) {
      const files = [
        ...otherFiles.flatMap(([name, source]) => filesOf(source, name)),
        ...filesOf(`${libraryImport}\n${storeCode}`),
      ]
      return checkModuleLiteralArguments(files, packages)
    }

    it.each([
      [
        'a re-export',
        [
          ['options.ts', options],
          ['index.ts', "export { kept } from './options.ts'"],
        ],
        "import { kept } from './index.ts'\nexport const make = (read: () => number) => computed(read, kept)",
        'kept',
      ],
      [
        'an export of everything',
        [
          ['options.ts', options],
          ['index.ts', "export * from './options.ts'"],
        ],
        "import { kept } from './index.ts'\nexport const make = (read: () => number) => computed(read, kept)",
        'kept',
      ],
      [
        'a default export',
        [['options.ts', 'export default { equals: Object.is }']],
        "import kept from './options.ts'\nexport const make = (read: () => number) => computed(read, kept)",
        'kept',
      ],
      [
        'a namespace import',
        [['options.ts', options]],
        "import * as options from './options.ts'\nexport const make = (read: () => number) => computed(read, options.kept)",
        'options.kept',
      ],
      [
        'a folder function imported from another file',
        [
          [
            'cells.ts',
            "import { computed } from 'library-core'\nexport function cellOf(read: () => number, options: object) { return computed(read, options) }",
          ],
        ],
        "import { cellOf } from './cells.ts'\nconst kept = { equals: Object.is }\nexport const make = (read: () => number) => cellOf(read, kept)",
        'kept',
      ],
      [
        'a function made by a package function in another file',
        [
          [
            'cells.ts',
            "import { computed } from 'library-core'\nexport const computedNumber = computed.withTypes<number>()",
          ],
        ],
        "import { computedNumber } from './cells.ts'\nconst kept = { equals: Object.is }\nexport const make = (read: () => number) => computedNumber(read, kept)",
        'kept',
      ],
    ] as const)('follows %s', (_, otherFiles, storeCode, name) => {
      expect(storeFailure(otherFiles, storeCode)).toMatchObject({
        code: 'E-MODULE-SCOPE',
        actual: expect.stringMatching(new RegExp(`^hands the module-level object ${name} to `)),
      })
    })
  })
})

describe('globals and forbidden APIs', () => {
  it('finds timers and schedulers called as globals', () => {
    for (const name of [
      'setTimeout',
      'requestAnimationFrame',
      'queueMicrotask',
      'MessageChannel',
    ]) {
      expect(checkForbiddenApis(filesOf(`export const run = () => ${name}`)), name).toMatchObject({
        code: 'E-FORBIDDEN-API',
        actual: name,
        where: 'store.ts:1:26',
      })
    }
  })

  it('finds browser globals, the clock and randomness', () => {
    const cases = [
      ['window.innerWidth', 'window'],
      ['performance.now()', 'performance'],
      ['Date.now()', 'Date'],
      ['Math.random()', 'Math.random'],
      ['import.meta.env', 'import.meta'],
    ]
    for (const [expression, global] of cases) {
      expect(
        checkGlobals(filesOf(`export const read = () => ${expression}`)),
        global,
      ).toMatchObject({ code: 'E-GLOBALS', actual: global })
    }
  })

  it.each([
    ['Promise.resolve().then(notify)', 'Promise'],
    ['new Promise((resolve) => resolve(1))', 'Promise'],
    ['async () => notify()', 'an async function'],
    ['library.ready().then(notify)', '.then()'],
  ])('finds promises and other microtasks in %s', (expression, use) => {
    expect(checkForbiddenApis(filesOf(`export const run = () => ${expression}`))).toMatchObject({
      code: 'E-FORBIDDEN-API',
      actual: use,
    })
  })

  it('finds await inside a function', () => {
    const source = 'export async function run(load: () => number) { return await load() }'
    expect(checkForbiddenApis(filesOf(source))).toMatchObject({ code: 'E-FORBIDDEN-API' })
  })

  it.each([
    ["postMessage('x', '*')", 'postMessage'],
    ["addEventListener('message', notify)", 'addEventListener'],
    ['scheduler.postTask(notify)', 'scheduler'],
    ["eval('setTimeout')(notify)", 'eval'],
    ["new Function('notify', 'setTimeout(notify)')(notify)", 'Function'],
    ["[].constructor.constructor('return 1')()", '.constructor'],
    ['new FinalizationRegistry(notify)', 'FinalizationRegistry'],
    ['new WeakRef(notify)', 'WeakRef'],
    ['Atomics.load(new Int32Array(1), 0)', 'Atomics'],
    ['Array.fromAsync([1], notify)', 'Array.fromAsync'],
    ["import('./store.ts')", 'import()'],
    ['library.ready().catch(notify)', '.catch()'],
    ["library.ready()['finally'](notify)", '.finally()'],
    ["(() => 0)['constr' + 'uctor']('return 1')()", '.constructor'],
    ["Reflect.get(Object.getPrototypeOf(() => 0), 'constructor')", "the string 'constructor'"],
    [
      "Object.getOwnPropertyDescriptor(Object.getPrototypeOf(() => 0), `constr${'uctor'}`)",
      "the string 'constructor'",
    ],
    ['((key: string) => (() => 0)[key])(name)', 'a computed key of a function'],
    [
      '((key: string) => Reflect.get(Object.getPrototypeOf(notify), key))(name)',
      'Reflect.get() with a computed key of a function',
    ],
    ['(() => { const { constructor: make } = notify; return make })()', '{ constructor }'],
    ['library.ready().then', '.then'],
    ['(({ then }: PromiseLike<void>) => then)(library.ready())', '{ then }'],
    ["Reflect.get(library.ready(), 'th' + 'en')", "the string 'then'"],
    ['library.ready().then?.(notify)', '.then()'],
  ])('finds the scheduling or evaluating API in %s', (expression, use) => {
    expect(checkForbiddenApis(filesOf(`export const run = () => ${expression}`))).toMatchObject({
      code: 'E-FORBIDDEN-API',
      actual: use,
    })
  })

  it('finds a scheduling global that is assigned rather than read', () => {
    expect(
      checkForbiddenApis(
        filesOf('export const run = (notify: () => void) => { onmessage = notify }'),
      ),
    ).toMatchObject({
      code: 'E-FORBIDDEN-API',
      actual: 'onmessage',
    })
  })

  it.each([
    ["Math['random']()", 'Math.random'],
    ['Math[`random`]()', 'Math.random'],
    ['(() => { const { random } = Math; return random() })()', 'Math.random'],
    ["((key: 'random') => Math[key]())('random')", 'Math[…]'],
    ['(() => { const { max, ...rest } = Math; return [max, rest] })()', 'Math[…]'],
    ["Reflect.get(Math, 'random')", 'Math'],
    ['(() => { const numbers = Math; return numbers.random() })()', 'Math'],
    ['new Intl.NumberFormat()', 'Intl'],
    ['globalThis', 'globalThis'],
    ['structuredClone({})', 'structuredClone'],
    ['console.info(1)', 'console'],
  ])('allows only plain ECMAScript built-ins, so %s fails', (expression, global) => {
    expect(checkGlobals(filesOf(`export const read = () => ${expression}`))).toMatchObject({
      code: 'E-GLOBALS',
      actual: global,
    })
  })

  it('finds ambient declarations of globals', () => {
    const source =
      'declare const scheduler: { postTask(work: () => void): void }\nexport const run = () => scheduler'
    expect(checkGlobals(filesOf(source))).toMatchObject({ code: 'E-GLOBALS', actual: 'declare' })
  })

  it('allows the built-ins a store needs', () => {
    const source = `
      export function read(ids: readonly number[]) {
        const { max } = Math
        const byId = new Map(ids.map((id) => [id, { id }]))
        const seen = new Set(Object.keys(Object.fromEntries(byId)))
        if (!Number.isInteger(ids[0]) || Array.isArray(seen)) throw new TypeError('not an id')
        return JSON.stringify({ top: max(...ids, Math.min(0, Infinity)), size: seen.size, iterator: Symbol.iterator, id: parseInt('1', 10), none: undefined, nan: isNaN(NaN) })
      }
    `
    expect(checkGlobals(filesOf(source))).toBeNull()
    expect(checkForbiddenApis(filesOf(source))).toBeNull()
  })

  it('allows class constructors, then as a type and other computed keys', () => {
    const source = `
      type Continuation = 'then' | 'constructor'
      class Cell { constructor(readonly id: number) {} }
      export function read(cells: Record<string, Cell>, key: string, kind: Continuation) {
        return [cells[key], new Cell(1).id, kind]
      }
    `
    expect(checkForbiddenApis(filesOf(source))).toBeNull()
  })

  it('ignores local bindings, type positions and plain math', () => {
    const source = `
      type Size = typeof window.innerWidth
      export function read(window: { innerWidth: number }, setTimeout: () => void): Size {
        setTimeout()
        return Math.max(window.innerWidth, 0)
      }
    `
    expect(checkGlobals(filesOf(source))).toBeNull()
    expect(checkForbiddenApis(filesOf(source))).toBeNull()
  })
})

describe('imports', () => {
  it('allows the kit contract, the own folder, react and listed packages', () => {
    const source = `
      import { useSyncExternalStore } from 'react'
      import { atom } from 'library-core'
      import type { State } from '../../kit/tech.ts'
      import { helper } from './helper.ts'
      export type Lazy = typeof import('./types.ts')
    `
    const edges = importsOf(filesOf(source))
    expect(checkImports(folder, edges, ['library-core'])).toBeNull()
    expect([...importedPackages(edges)].sort()).toEqual(['library-core', 'react'])
  })

  it.each([
    ["import { createRoot } from 'react-dom/client'", 'react-dom/client'],
    ["import { shallow } from 'zustand/shallow'", 'zustand/shallow'],
    ["import { createSchedule } from '../../core/schedule.ts'", '../../core/schedule.ts'],
    ["import store from '../reference/store.ts'", '../reference/store.ts'],
    ["export * from '../../site/palette/slots.ts'", '../../site/palette/slots.ts'],
  ])('flags %s', (source, specifier) => {
    expect(checkImports(folder, importsOf(filesOf(source)), [])).toMatchObject({
      code: 'E-IMPORTS',
      actual: specifier,
    })
  })

  it('flags an import of a file of the folder that is not a TypeScript source', () => {
    const edges = importsOf(filesOf("import counts from './counts.json'"))
    expect(checkImports(folder, edges, [])).toMatchObject({
      code: 'E-IMPORTS',
      message: 'imports ./counts.json, which is not a TypeScript source of the folder',
    })
  })

  it('flags an import with a computed path', () => {
    const edges = importsOf(filesOf('export const load = (name: string) => import(name)'))
    expect(checkImports(folder, edges, [])).toMatchObject({ code: 'E-IMPORTS' })
  })
})

describe('the shared comparator', () => {
  const kitImport = "import { shallowEqual } from '../../kit/tech.ts'"
  const packages = ['jotai', 'library-core']

  function comparatorFailure(code: string) {
    return checkComparatorUse(filesOf(`${kitImport}\n${code}`), packages)
  }

  it.each([
    [
      'an argument of a library tool',
      "import { selectAtom } from 'jotai/utils'\nexport const pick = (base: Parameters<typeof selectAtom>[0]) => selectAtom(base, (ids) => ids, shallowEqual)",
    ],
    [
      'an argument of a member of a namespace import',
      "import * as utils from 'jotai/utils'\nexport const pick = (base: Parameters<typeof utils.selectAtom>[0]) => utils.selectAtom(base, (ids) => ids, shallowEqual)",
    ],
    [
      'an assignment to a store slot',
      'export function stabilize(store: { eq: unknown }) { store.eq = shallowEqual }',
    ],
    [
      'an option of a tool of a library that exports no comparator',
      "import { computed } from 'library-core'\nexport const pick = (read: () => number[]) => computed(read, { memo: { equals: shallowEqual } })",
    ],
    [
      'a shorthand option',
      "import { computed } from 'library-core'\nexport const pick = (read: () => number[]) => computed(read, { shallowEqual })",
    ],
    [
      'an argument of a constructor a package exports',
      "import { Cell } from 'library-core'\nexport const pick = () => new Cell(shallowEqual)",
    ],
    ['a type query', 'export type Comparator = typeof shallowEqual'],
  ])('allows it as %s', (_, code) => {
    expect(comparatorFailure(code)).toBeNull()
  })

  it.each([
    [
      'a call',
      'export const same = (left: unknown, right: unknown) => shallowEqual(left, right)',
      'calls',
    ],
    [
      'an alias',
      'export const isSame = shallowEqual',
      'keeps or reads instead of passing to a library tool',
    ],
    [
      'a borrowed call',
      'export const same = (a: unknown, b: unknown) => shallowEqual.call(null, a, b)',
      'keeps or reads instead of passing to a library tool',
    ],
    [
      'a variable assignment',
      'export function pick() { let eq; eq = shallowEqual; return eq }',
      'assigns to a variable',
    ],
    [
      'an option kept in a variable',
      'export const options = { isEqual: shallowEqual }',
      'keeps or reads instead of passing to a library tool',
    ],
    [
      'a function of the folder',
      'function compareWith(eq: unknown) { return eq }\nexport const pick = () => compareWith(shallowEqual)',
      'passes to compareWith(), a function of the folder,',
    ],
    [
      'a local re-export',
      'export { shallowEqual }',
      'keeps or reads instead of passing to a library tool',
    ],
    [
      'an argument of Reflect.apply',
      'export const same = (a: unknown, b: unknown) => Reflect.apply(shallowEqual, null, [a, b])',
      'passes to Reflect.apply(), which borrows a function instead of calling a library tool,',
    ],
    [
      'an argument of a function expression called in place',
      'export const same = (a: unknown, b: unknown) => ((eq: (x: unknown, y: unknown) => boolean) => eq(a, b))(shallowEqual)',
      'passes to a function expression',
    ],
    [
      'the reducer of an array method',
      'export const same = (lists: unknown[][]) => lists.reduce(shallowEqual)',
      'passes to lists.reduce(), which is not imported from a package in meta.packages,',
    ],
    [
      'an argument of a built-in',
      'export const later = () => Promise.resolve(shallowEqual)',
      'passes to Promise.resolve(), a global the folder does not import,',
    ],
    [
      'a value of a map',
      'export function keep(map: Map<string, unknown>) { map.set("eq", shallowEqual) }',
      'passes to map.set(), which is not imported from a package in meta.packages,',
    ],
    [
      'a bound argument',
      'export const bound = (fn: (eq: unknown) => boolean) => fn.bind(null, shallowEqual)',
      'passes to fn.bind(), which borrows a function instead of calling a library tool,',
    ],
    [
      'a bound argument of a library tool',
      "import { selectAtom } from 'jotai/utils'\nexport const bound = () => selectAtom.bind(null, shallowEqual)",
      'passes to selectAtom.bind(), which borrows a function instead of calling a library tool,',
    ],
    [
      'an option of a tool of a package meta.packages does not list',
      "import { createSelector } from 'reselect'\nexport const pick = (read: () => number[]) => createSelector([read], (ids) => ids, { memoizeOptions: { resultEqualityCheck: shallowEqual } })",
      'passes to createSelector(), which is not imported from a package in meta.packages,',
    ],
    [
      'an argument of a function a library tool returns',
      "import { computed } from 'library-core'\nexport const pick = (read: () => number[]) => computed.with()(read, shallowEqual)",
      'passes to a function an expression returns',
    ],
    [
      'an argument of a global the code does not import',
      'export const pick = (read: () => number[]) => computedEverywhere(read, shallowEqual)',
      'passes to computedEverywhere(), a global the folder does not import,',
    ],
  ])('flags %s', (_, code, actual) => {
    expect(comparatorFailure(code)).toMatchObject({ code: 'E-COMPARATOR', actual })
  })

  it('follows renamed and namespace imports and re-exports of the kit', () => {
    const renamed =
      "import { shallowEqual as same } from '../../kit/tech.ts'\nexport const eq = (a: unknown, b: unknown) => same(a, b)"
    const namespace =
      "import * as kit from '../../kit/tech.ts'\nexport const eq = (a: unknown, b: unknown) => kit.shallowEqual(a, b)"
    const picked =
      "import * as kit from '../../kit/tech.ts'\nconst { shallowEqual: same } = kit\nexport const eq = same"
    const reExported = "export { shallowEqual } from '../../kit/tech.ts'"
    expect(checkComparatorUse(filesOf(renamed), packages)).toMatchObject({
      actual: 'calls',
      where: 'store.ts:2:47',
    })
    expect(checkComparatorUse(filesOf(namespace), packages)).toMatchObject({ actual: 'calls' })
    expect(checkComparatorUse(filesOf(picked), packages)).toMatchObject({
      actual: 'destructures',
    })
    expect(checkComparatorUse(filesOf(reExported), packages)).toMatchObject({
      actual: 're-exports',
    })
  })

  it('ignores a library comparator of the same name and local bindings', () => {
    const library =
      "import { shallowEqual } from 'react-redux'\nexport const same = (a: unknown, b: unknown) => shallowEqual(a, b)"
    const shadowed = `${kitImport}\nexport const pick = (shallowEqual: (a: number, b: number) => boolean) => shallowEqual(1, 2)`
    expect(checkComparatorUse(filesOf(library), packages)).toBeNull()
    expect(checkComparatorUse(filesOf(shadowed), packages)).toBeNull()
  })
})

describe('not implemented pieces', () => {
  it('lists every notImplemented call with its location', () => {
    const files = [
      ...filesOf("export const createStore = () => notImplemented('createStore')"),
      ...filesOf(
        "function useCard() { return notImplemented('useCard') }\nfunction useClock() { return notImplemented('useClock') }",
        'bindings.tsx',
      ),
    ]
    expect(findNotImplemented(folder, files)).toMatchObject({
      code: 'E-NOT-IMPLEMENTED',
      message: '3 pieces still throw notImplemented(): createStore, useCard, useClock',
      details: [
        'store.ts:1:34 createStore',
        'bindings.tsx:1:29 useCard',
        'bindings.tsx:2:30 useClock',
      ],
    })
  })
})

describe('folder layout', () => {
  it('names every file verify:tech does not check', () => {
    const dir = mkdtempSync(join(tmpdir(), 'layout-'))
    mkdirSync(join(dir, 'parts'))
    for (const file of [
      'store.ts',
      'bindings.tsx',
      'parts/cells.ts',
      'derived-values.md',
      'counts.json',
      '.DS_Store',
      'helper.js',
      'helper.d.ts',
      'store.test.ts',
      'parts/notes.md',
    ]) {
      writeFileSync(join(dir, file), '')
    }
    expect(unexpectedFilesOf(dir)).toEqual([
      'helper.d.ts',
      'helper.js',
      join('parts', 'notes.md'),
      'store.test.ts',
    ])
    rmSync(dir, { recursive: true })
  })

  it.each(catalogIds())('holds only checked files in %s', (id) => {
    expect(unexpectedFilesOf(join(technologiesDir, id))).toEqual([])
  })
})
