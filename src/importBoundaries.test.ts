import { describe, expect, it } from 'vitest'
import { findTechnology, technologyCatalog as catalogEntries } from './technologies/catalog.ts'

const sourcesByKey = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

type EdgeKind = 'static' | 'dynamic' | 'glob'

type ModuleEdge = {
  from: string
  specifier: string
  target: string
  isTypeOnly: boolean
  isPackage: boolean
  kind: EdgeKind
}

type SourceModule = { file: string; source: string; edges: readonly ModuleEdge[] }

const importStatement = /^import\s+(type\s+)?(?:[\w$*{}\s,]+?\s+from\s+)?'([^']+)'/gm
const reExportStatement =
  /^export\s+(type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{[\w$\s,]*\})\s+from\s+'([^']+)'/gm
const dynamicImport = /\bimport\(\s*'([^']+)'\s*\)/g
const globCall = /import\.meta\.glob(?:<[^>]*>)?\(\s*(\[[^\]]*\]|'[^']*')/g
const quoted = /'([^']*)'/g
const importLine = /^import[\s{'*]/gm
const sideEffectImport = /^import\s+'/gm
const fromClause = /\sfrom\s+'/g
const browserGlobals = /\b(window|document|requestAnimationFrame|MessageChannel|performance)\b/
const reactPackages = new Set(['react', 'react-dom'])
const chartPackages = new Set(['chart.js', 'react-chartjs-2'])
const passTypes = 'src/results/passTypes.ts'
const techContract = 'src/kit/tech.ts'
const technologyCatalog = 'src/technologies/catalog.ts'
const technologyMetas = 'src/technologies/metas.ts'

function resolveFrom(file: string, specifier: string) {
  const parts = file.split('/').slice(0, -1)
  for (const segment of specifier.split('/')) {
    if (segment === '..') parts.pop()
    else if (segment !== '.') parts.push(segment)
  }
  return parts.join('/')
}

function packageNameOf(specifier: string) {
  const [first = '', second = ''] = specifier.split('/')
  return first.startsWith('@') ? `${first}/${second}` : first
}

function edgeOf(from: string, specifier: string, kind: EdgeKind, isTypeOnly: boolean): ModuleEdge {
  const isPackage = !specifier.startsWith('.')
  return {
    from,
    specifier,
    target: isPackage ? packageNameOf(specifier) : resolveFrom(from, specifier),
    isTypeOnly,
    isPackage,
    kind,
  }
}

function staticEdgesOf(file: string, source: string, statement: RegExp) {
  return Array.from(source.matchAll(statement), (match) =>
    edgeOf(file, match[2] ?? '', 'static', match[1] !== undefined),
  )
}

function globEdgesOf(file: string, source: string) {
  return Array.from(source.matchAll(globCall)).flatMap((call) =>
    Array.from((call[1] ?? '').matchAll(quoted), (pattern) => pattern[1] ?? '')
      .filter((pattern) => !pattern.startsWith('!'))
      .map((pattern) => edgeOf(file, pattern, 'glob', false)),
  )
}

function edgesOf(file: string, source: string): ModuleEdge[] {
  return [
    ...staticEdgesOf(file, source, importStatement),
    ...staticEdgesOf(file, source, reExportStatement),
    ...Array.from(source.matchAll(dynamicImport), (match) =>
      edgeOf(file, match[1] ?? '', 'dynamic', false),
    ),
    ...globEdgesOf(file, source),
  ]
}

const modules: SourceModule[] = Object.entries(sourcesByKey).map(([key, source]) => {
  const file = `src/${key.replace(/^\.\//, '')}`
  return { file, source, edges: edgesOf(file, source) }
})

function modulesUnder(prefix: string) {
  return modules.filter(({ file }) => file.startsWith(prefix))
}

function isUnder(target: string, ...prefixes: string[]) {
  return prefixes.some((prefix) => target.startsWith(prefix))
}

function describeEdge({ from, specifier }: ModuleEdge) {
  return `${from} -> ${specifier}`
}

function edgesBreaking(prefix: string, isAllowed: (edge: ModuleEdge) => boolean) {
  return modulesUnder(prefix)
    .flatMap(({ edges }) => edges)
    .filter((edge) => !isAllowed(edge))
    .map(describeEdge)
}

function filesMatching(prefix: string, pattern: RegExp) {
  return modulesUnder(prefix)
    .filter(({ source }) => pattern.test(source))
    .map(({ file }) => file)
}

function isOwnLayerOrCore(layer: string) {
  return ({ target, isPackage }: ModuleEdge) =>
    !isPackage && isUnder(target, `src/${layer}/`, 'src/core/')
}

function isTypeOnlyPassTypes({ target, isTypeOnly }: ModuleEdge) {
  return isTypeOnly && target === passTypes
}

function isReactPackage({ target, isPackage }: ModuleEdge) {
  return isPackage && reactPackages.has(target)
}

function packagesOfTechnology(id: string): ReadonlySet<string> {
  const entry = findTechnology(id)
  if (entry === undefined) throw new Error(`technology ${id} is not in the catalog`)
  return new Set(entry.meta.packages)
}

function technologyFolders() {
  const folders = modules
    .map(({ file }) => /^src\/technologies\/([^/]+)\//.exec(file)?.[1])
    .filter((folder) => folder !== undefined)
  return [...new Set(folders)].sort()
}

describe('import boundaries', () => {
  it('reads every import, re-export, dynamic import and glob of every layer', () => {
    for (const layer of [
      'core',
      'results',
      'analysis',
      'harness',
      'kit',
      'technologies',
      'runner',
    ]) {
      expect(modulesUnder(`src/${layer}/`).length, layer).toBeGreaterThan(0)
    }
    for (const { file, source, edges } of modules) {
      const statics = edges.filter(({ kind }) => kind === 'static').length
      const sideEffects = source.match(sideEffectImport)?.length ?? 0
      expect(source.match(fromClause)?.length ?? 0, file).toBe(statics - sideEffects)
      const imports = staticEdgesOf(file, source, importStatement).length
      expect(source.match(importLine)?.length ?? 0, file).toBe(imports)
    }
    const globsOf = (path: string) =>
      modules
        .find(({ file }) => file === path)
        ?.edges.filter(({ kind }) => kind === 'glob')
        .map(({ target }) => target)
    expect(globsOf(technologyCatalog)).toEqual([
      'src/technologies/*/bindings.tsx',
      'src/technologies/*/counts.json',
    ])
    expect(globsOf(technologyMetas)).toEqual(['src/technologies/*/meta.ts'])
  })

  it('keeps core plain: core imports only core, no packages and no browser globals', () => {
    expect(edgesBreaking('src/core/', isOwnLayerOrCore('core'))).toEqual([])
    expect(filesMatching('src/core/', browserGlobals)).toEqual([])
  })

  it('lets results import only results and core, and analysis also results', () => {
    expect(edgesBreaking('src/results/', isOwnLayerOrCore('results'))).toEqual([])
    expect(
      edgesBreaking(
        'src/analysis/',
        (edge) =>
          isOwnLayerOrCore('analysis')(edge) ||
          (!edge.isPackage && isUnder(edge.target, 'src/results/')) ||
          (edge.from.startsWith('src/analysis/testing/') &&
            isUnder(edge.target, 'test/golden/', 'results/passes/')),
      ),
    ).toEqual([])
  })

  it('lets the harness import only core at runtime and the pass types as types', () => {
    expect(
      edgesBreaking(
        'src/harness/',
        (edge) => isOwnLayerOrCore('harness')(edge) || isTypeOnlyPassTypes(edge),
      ),
    ).toEqual([])
  })

  it('reads the bundler environment only in harness/environment.ts below the site', () => {
    const readers = modules
      .filter(({ file }) => !file.startsWith('src/site/'))
      .filter(({ source }) => source.includes('import.meta.env'))
      .map(({ file }) => file)
    expect(readers).toEqual(['src/harness/environment.ts'])
  })

  it('keeps the node-loadable harness fixtures free of browser globals and the environment', () => {
    expect(filesMatching('src/harness/testing/', browserGlobals)).toEqual([])
    expect(
      edgesBreaking(
        'src/harness/testing/',
        ({ target }) => target !== 'src/harness/environment.ts',
      ),
    ).toEqual([])
  })

  it('lets the kit import only the harness, core and React, and the pass types as types', () => {
    expect(
      edgesBreaking(
        'src/kit/',
        (edge) =>
          (!edge.isPackage && isUnder(edge.target, 'src/kit/', 'src/harness/', 'src/core/')) ||
          isReactPackage(edge) ||
          isTypeOnlyPassTypes(edge),
      ),
    ).toEqual([])
  })

  it('lets a technology import only kit/tech.ts, its own folder, React and its meta packages', () => {
    const folders = technologyFolders()
    expect(folders).toEqual(catalogEntries.map((entry) => entry.meta.id).toSorted())
    expect(folders.length).toBeGreaterThan(1)
    for (const id of folders) {
      const packages = packagesOfTechnology(id)
      const breaking = edgesBreaking(`src/technologies/${id}/`, ({ target, isPackage }) =>
        isPackage
          ? target === 'react' || packages.has(target)
          : target === techContract || target.startsWith(`src/technologies/${id}/`),
      )
      expect(breaking, id).toEqual([])
    }
  })

  it('imports a library package only from the technologies that list it', () => {
    const ownersByPackage = new Map<string, string[]>()
    for (const { meta } of catalogEntries) {
      for (const name of meta.packages) {
        ownersByPackage.set(name, [...(ownersByPackage.get(name) ?? []), meta.id])
      }
    }
    expect(ownersByPackage.size).toBeGreaterThan(0)
    const breaking = modules
      .flatMap(({ edges }) => edges)
      .filter(({ from, target, isPackage }) => {
        const owners = isPackage ? ownersByPackage.get(target) : undefined
        if (owners === undefined) return false
        return !owners.some((id) => from.startsWith(`src/technologies/${id}/`))
      })
    expect(breaking.map(describeEdge)).toEqual([])
  })

  it('lets the catalog and the metas only glob the technologies and import the kit contract as types', () => {
    const isKitTypes = (edge: ModuleEdge) => edge.isTypeOnly && edge.target === techContract
    const listing = [
      { file: technologyCatalog, globs: ['./*/bindings.tsx', './*/counts.json'] },
      { file: technologyMetas, globs: ['./*/meta.ts'] },
    ]
    for (const { file, globs } of listing) {
      const found = modules.filter((module) => module.file === file)
      expect(found, file).toHaveLength(1)
      const breaking = found
        .flatMap(({ edges }) => edges)
        .filter((edge) =>
          edge.kind === 'glob'
            ? !globs.includes(edge.specifier)
            : !isKitTypes(edge) && !(file === technologyCatalog && edge.target === technologyMetas),
        )
      expect(breaking.map(describeEdge), file).toEqual([])
    }
  })

  it('lets the site reach the technologies only through their meta files', () => {
    const siteModules = [...modulesUnder('src/site/'), ...modulesUnder('src/entries/')].filter(
      ({ file }) => file !== 'src/entries/runner.tsx',
    )
    expect(siteModules.length).toBeGreaterThan(0)
    const breaking = siteModules
      .flatMap(({ edges }) => edges)
      .filter(
        ({ target, isPackage }) =>
          !isPackage && isUnder(target, 'src/technologies/') && target !== technologyMetas,
      )
    expect(breaking.map(describeEdge)).toEqual([])
    expect(
      siteModules.some(({ edges }) => edges.some(({ target }) => target === technologyMetas)),
    ).toBe(true)
  })

  it('keeps the runner page off the site, analysis, runtime results and chart code', () => {
    const isAllowed = (edge: ModuleEdge) =>
      (!edge.isPackage &&
        (isUnder(edge.target, 'src/runner/', 'src/kit/', 'src/harness/', 'src/core/') ||
          edge.target === technologyCatalog)) ||
      isReactPackage(edge) ||
      isTypeOnlyPassTypes(edge)
    expect(edgesBreaking('src/runner/', isAllowed)).toEqual([])
    const chartEdges = modulesUnder('src/runner/')
      .flatMap(({ edges }) => edges)
      .filter(
        ({ target }) => chartPackages.has(target) || isUnder(target, 'src/site/', 'src/analysis/'),
      )
    expect(chartEdges.map(describeEdge)).toEqual([])
  })

  it('lets the runner entry import only the runner page and styles', () => {
    expect(
      edgesBreaking(
        'src/entries/runner.tsx',
        ({ target, isPackage }) => !isPackage && isUnder(target, 'src/runner/', 'src/styles/'),
      ),
    ).toEqual([])
  })

  it('never wraps a measured scene in StrictMode', () => {
    const scene = [
      ...filesMatching('src/runner/', /StrictMode/),
      ...filesMatching('src/kit/', /StrictMode/),
      ...filesMatching('src/technologies/', /StrictMode/),
      ...filesMatching('src/entries/runner.tsx', /StrictMode/),
    ]
    expect(scene).toEqual([])
  })
})
