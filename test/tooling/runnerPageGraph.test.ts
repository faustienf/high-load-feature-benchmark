import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { chunkFailureOf } from '../../scripts/tech/toolSteps.ts'
import { checkRunnerPageGraph, checkSiteGraph } from '../../scripts/runnerPageGraph.ts'
import type { BuiltChunk } from '../../scripts/runnerPageGraph.ts'
import { runtimeDependenciesOf } from '../../scripts/runtimeDependencies.ts'

const root = '/repo'

function chunk(fileName: string, change: Partial<BuiltChunk>): BuiltChunk {
  return {
    type: 'chunk',
    fileName,
    facadeModuleId: null,
    isDynamicEntry: false,
    imports: [],
    dynamicImports: [],
    moduleIds: [],
    code: '',
    ...change,
  }
}

function packageModule(name: string) {
  return `${root}/node_modules/.pnpm/${name}@1.0.0/node_modules/${name}/index.js`
}

function manifestWith(libraryModules: readonly string[]): BuiltChunk[] {
  return [
    chunk('run.js', {
      facadeModuleId: `${root}/runner/index.html`,
      imports: ['react.js'],
      dynamicImports: ['library.js'],
      moduleIds: [`${root}/src/runner/RunApp.tsx`],
    }),
    chunk('react.js', { moduleIds: [packageModule('react')] }),
    chunk('library.js', {
      facadeModuleId: `${root}/src/technologies/library/bindings.tsx`,
      isDynamicEntry: true,
      imports: ['react.js'],
      moduleIds: [`${root}/src/technologies/library/bindings.tsx`, ...libraryModules],
      code: 'x'.repeat(2048),
    }),
  ]
}

function chunkFailure(
  libraryModules: readonly string[],
  packages: readonly string[],
  dependencies: readonly string[] = [],
) {
  const { problems } = checkRunnerPageGraph({
    chunks: manifestWith(libraryModules),
    packagesById: new Map([['library', packages]]),
    dependenciesById: new Map([['library', dependencies]]),
    selected: 'library',
    root,
  })
  return chunkFailureOf('library', problems)
}

describe('E-CHUNK from a synthetic build manifest', () => {
  it('passes a technology chunk that loads exactly its packages', () => {
    const graph = checkRunnerPageGraph({
      chunks: manifestWith([packageModule('library-core')]),
      packagesById: new Map([['library', ['library-core']]]),
      dependenciesById: new Map([['library', []]]),
      selected: 'library',
      root,
    })
    expect(graph).toEqual({
      problems: [],
      chunkCount: 3,
      technologies: [
        { id: 'library', packages: ['library-core'], bundledDependencies: [], bytes: 2048 },
      ],
    })
    expect(chunkFailureOf('library', graph.problems)).toBeNull()
  })

  it('passes a chunk that bundles a run-time dependency of a listed package', () => {
    const graph = checkRunnerPageGraph({
      chunks: manifestWith([packageModule('library-core'), packageModule('library-utils')]),
      packagesById: new Map([['library', ['library-core']]]),
      dependenciesById: new Map([['library', ['library-utils', 'library-unused']]]),
      selected: 'library',
      root,
    })
    expect(graph.problems).toEqual([])
    expect(graph.technologies).toEqual([
      {
        id: 'library',
        packages: ['library-core'],
        bundledDependencies: ['library-utils'],
        bytes: 2048,
      },
    ])
  })

  it('fails a chunk that bundles a package neither listed nor a dependency of a listed one', () => {
    expect(
      chunkFailure(
        [packageModule('library-core'), packageModule('reselect')],
        ['library-core'],
        ['library-utils'],
      ),
    ).toEqual({
      code: 'E-CHUNK',
      where: 'runner page chunk of library',
      message:
        'technology library bundles reselect, which is neither in its meta.packages nor a dependency of one',
      details: [],
    })
  })

  it('fails a listed package the chunks never load', () => {
    expect(
      chunkFailure([packageModule('library-core')], ['library-core', 'library-react']),
    ).toEqual(
      expect.objectContaining({
        code: 'E-CHUNK',
        message:
          'technology library lists library-react in meta.packages, but its chunks do not load it',
      }),
    )
  })

  it('fails a chunk that bundles repository code outside its folder and the kit', () => {
    const failure = chunkFailure(
      [packageModule('library-core'), `${root}/src/site/palette/slots.ts`],
      ['library-core'],
    )
    expect(failure).toMatchObject({
      code: 'E-CHUNK',
      message: 'the runner page loads site code: src/site/palette/slots.ts through library.js',
      details: [
        'technology library bundles src/site/palette/slots.ts, which is not its own code or the kit',
      ],
    })
  })
})

describe('the site chart code on the runner page', () => {
  const chart = `${root}/src/site/charts/DotChart.tsx`

  function problemsWith(runnerImports: Pick<BuiltChunk, 'imports' | 'dynamicImports'>) {
    return checkRunnerPageGraph({
      chunks: [
        chunk('run.js', { facadeModuleId: `${root}/runner/index.html`, ...runnerImports }),
        chunk('charts.js', { moduleIds: [chart] }),
      ],
      packagesById: new Map(),
      dependenciesById: new Map(),
      selected: null,
      root,
    }).problems
  }

  it('fails the page, loaded at once or lazily, and passes a page without it', () => {
    const problem =
      'the runner page loads chart code: src/site/charts/DotChart.tsx through charts.js'
    expect(problemsWith({ imports: ['charts.js'], dynamicImports: [] })).toEqual([problem])
    expect(problemsWith({ imports: [], dynamicImports: ['charts.js'] })).toEqual([problem])
    expect(problemsWith({ imports: [], dynamicImports: [] })).toEqual([])
  })
})

describe('the technology code the site pages load', () => {
  function siteManifest(sectionModules: readonly string[]): BuiltChunk[] {
    return [
      chunk('index.js', {
        facadeModuleId: `${root}/index.html`,
        imports: ['metas.js'],
        dynamicImports: ['key-metrics.js'],
        moduleIds: [`${root}/src/site/results/ResultsPage.tsx`],
      }),
      chunk('methodology.js', {
        facadeModuleId: `${root}/methodology/index.html`,
        imports: ['metas.js'],
      }),
      chunk('run.js', { facadeModuleId: `${root}/run/index.html` }),
      chunk('metas.js', {
        moduleIds: [
          `${root}/src/technologies/metas.ts`,
          `${root}/src/technologies/library/meta.ts`,
          `${root}/src/kit/tech.ts`,
        ],
      }),
      chunk('key-metrics.js', {
        isDynamicEntry: true,
        moduleIds: [`${root}/src/site/charts/DotChart.tsx`, ...sectionModules],
      }),
    ]
  }

  function siteGraphWith(sectionModules: readonly string[]) {
    return checkSiteGraph({
      chunks: siteManifest(sectionModules),
      packagesById: new Map([['library', ['library-core']]]),
      dependenciesById: new Map([['library', ['library-utils', 'react']]]),
      root,
    })
  }

  it('passes pages that read the technologies through meta.ts only', () => {
    expect(siteGraphWith([])).toEqual({
      problems: [],
      chunkCount: 5,
      metaFiles: ['src/technologies/library/meta.ts'],
    })
  })

  it('fails a page that loads the store or bindings of a technology, even in a lazy chunk', () => {
    expect(
      siteGraphWith([
        `${root}/src/technologies/library/store.ts`,
        `${root}/src/technologies/library/bindings.tsx`,
      ]).problems,
    ).toEqual([
      'the site loads src/technologies/library/store.ts through key-metrics.js; it may read only meta.ts',
      'the site loads src/technologies/library/bindings.tsx through key-metrics.js; it may read only meta.ts',
    ])
  })

  it('fails a page that loads a library package or a dependency of one, but not React', () => {
    expect(
      siteGraphWith([
        packageModule('library-core'),
        packageModule('library-utils'),
        packageModule('react'),
      ]).problems,
    ).toEqual([
      'the site loads library-core, a package of technology library, through key-metrics.js',
      'the site loads library-utils, a package of technology library, through key-metrics.js',
    ])
  })
})

describe('the run-time dependencies E-CHUNK accepts', () => {
  const root = mkdtempSync(join(tmpdir(), 'run-time-dependencies-'))

  function install(dir: string, manifest: Record<string, unknown>) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest))
  }

  const modules = join(root, 'node_modules')
  install(root, { name: 'app' })
  install(join(modules, 'library-core'), {
    name: 'library-core',
    dependencies: { 'library-utils': '1.0.0', shared: '1.0.0', missing: '1.0.0' },
    optionalDependencies: { 'library-extra': '1.0.0' },
    peerDependencies: { 'library-peer': '1.0.0' },
  })
  install(join(modules, '@scope/library-react'), {
    name: '@scope/library-react',
    dependencies: { '@scope/hooks': '1.0.0', 'library-core': '1.0.0' },
    peerDependencies: { 'library-core': '1.0.0', react: '19.0.0' },
  })
  install(join(modules, '@scope/hooks'), {
    name: '@scope/hooks',
    dependencies: { aliased: '1.0.0' },
  })
  install(join(modules, 'aliased'), { name: 'real-name' })
  install(join(modules, 'library-utils'), {
    name: 'library-utils',
    dependencies: { shared: '2.0.0' },
  })
  install(join(modules, 'library-utils/node_modules/shared'), {
    name: 'shared',
    dependencies: { 'only-in-shared-two': '1.0.0' },
  })
  install(join(modules, 'shared'), {
    name: 'shared',
    dependencies: { 'only-in-shared-one': '1.0.0' },
  })
  install(join(modules, 'only-in-shared-one'), { name: 'only-in-shared-one' })
  install(join(modules, 'only-in-shared-two'), { name: 'only-in-shared-two' })
  install(join(modules, 'library-extra'), { name: 'library-extra' })
  install(join(modules, 'library-peer'), { name: 'library-peer' })

  afterAll(() => rmSync(root, { recursive: true }))

  it('follows dependencies and optional dependencies of every version, by their scoped and installed names', () => {
    expect(runtimeDependenciesOf(['library-core', '@scope/library-react'], root)).toEqual([
      '@scope/hooks',
      'aliased',
      'library-extra',
      'library-utils',
      'only-in-shared-one',
      'only-in-shared-two',
      'real-name',
      'shared',
    ])
  })

  it('leaves out peer dependencies, which the technology lists itself, and packages never installed', () => {
    const accepted = runtimeDependenciesOf(['@scope/library-react'], root)
    expect(accepted).toContain('library-core')
    expect(accepted).not.toContain('library-peer')
    expect(accepted).not.toContain('react')
    expect(accepted).not.toContain('missing')
    expect(runtimeDependenciesOf(['library-core'], root)).not.toContain('library-peer')
  })
})
