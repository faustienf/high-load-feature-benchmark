import { relative } from 'node:path'

export const runnerPage = 'runner/index.html'

export const sitePages = ['index.html', 'methodology/index.html', 'run/index.html']

const technologyFolderFile = /^src\/technologies\/[^/]+\/(.+)$/

const outsideRunner = [
  { pattern: /\/src\/site\//, reason: 'site code' },
  { pattern: /\/src\/analysis\//, reason: 'analysis code' },
  { pattern: /\/src\/results\//, reason: 'results code' },
  { pattern: /\/node_modules\/.*chart\.js\//, reason: 'chart code' },
  { pattern: /\/node_modules\/.*react-chartjs-2\//, reason: 'chart code' },
  { pattern: /\/react[\w-]*\.development\.js$/, reason: 'a React development build' },
]

const reactPackages = ['react', 'react-dom', 'scheduler']
const runtimeLayers = ['src/kit/', 'src/harness/', 'src/core/']

export type BuiltChunk = {
  type: 'chunk'
  fileName: string
  facadeModuleId: string | null
  isDynamicEntry: boolean
  imports: readonly string[]
  dynamicImports: readonly string[]
  moduleIds: readonly string[]
  code: string
}

export type TechnologyChunks = {
  id: string
  packages: readonly string[]
  bundledDependencies: readonly string[]
  bytes: number
}

export type RunnerPageGraph = {
  problems: string[]
  chunkCount: number
  technologies: TechnologyChunks[]
}

export type RunnerPageInput = {
  chunks: readonly BuiltChunk[]
  packagesById: ReadonlyMap<string, readonly string[]>
  dependenciesById: ReadonlyMap<string, readonly string[]>
  selected: string | null
  root: string
}

export type SiteGraphInput = {
  chunks: readonly BuiltChunk[]
  packagesById: ReadonlyMap<string, readonly string[]>
  dependenciesById: ReadonlyMap<string, readonly string[]>
  root: string
}

export type SiteGraph = {
  problems: string[]
  chunkCount: number
  metaFiles: string[]
}

function packageOf(moduleId: string) {
  const match = /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)\//.exec(
    moduleId,
  )
  return match?.[1]
}

export function checkRunnerPageGraph({
  chunks: builtChunks,
  packagesById,
  dependenciesById,
  selected,
  root,
}: RunnerPageInput): RunnerPageGraph {
  const chunks = new Map(builtChunks.map((chunk) => [chunk.fileName, chunk]))
  const problems: string[] = []

  function chunkByFacade(suffix: string) {
    const chunk = [...chunks.values()].find((each) => each.facadeModuleId?.endsWith(suffix))
    if (chunk === undefined) throw new Error(`no chunk is built from ${suffix}`)
    return chunk
  }

  function graphFrom(start: BuiltChunk, followDynamic: boolean) {
    const graph = new Set<string>()
    const queue = [start.fileName]
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
      if (graph.has(file)) continue
      graph.add(file)
      const chunk = chunks.get(file)
      queue.push(...(chunk?.imports ?? []))
      if (followDynamic) queue.push(...(chunk?.dynamicImports ?? []))
    }
    return graph
  }

  function moduleIdsOf(files: Iterable<string>) {
    return [...files].flatMap((file) => chunks.get(file)?.moduleIds ?? [])
  }

  function packagesIn(files: Iterable<string>) {
    const names = moduleIdsOf(files).map(packageOf)
    return new Set(names.filter((name) => name !== undefined))
  }

  function sourceOf(moduleId: string) {
    const file = relative(root, moduleId)
    return file.startsWith('src/') ? file : undefined
  }

  const runnerEntry = chunkByFacade(`/${runnerPage}`)
  const runnerGraph = graphFrom(runnerEntry, true)
  for (const file of runnerGraph) {
    for (const id of chunks.get(file)?.moduleIds ?? []) {
      const outside = outsideRunner.find(({ pattern }) => pattern.test(id))
      if (outside !== undefined) {
        problems.push(
          `the runner page loads ${outside.reason}: ${relative(root, id)} through ${file}`,
        )
      }
    }
  }

  const sharedGraph = graphFrom(runnerEntry, false)
  for (const name of packagesIn(sharedGraph)) {
    if (!reactPackages.includes(name)) {
      problems.push(
        `the runner page loads ${name} for every technology, outside a technology chunk`,
      )
    }
  }

  function checkTechnology(id: string, packages: readonly string[]): TechnologyChunks {
    const chunk = chunkByFacade(`/src/technologies/${id}/bindings.tsx`)
    if (!runnerGraph.has(chunk.fileName))
      problems.push(`technology ${id} is not reachable from the runner page`)
    const ownFolder = `src/technologies/${id}/`
    const ownChunks = [...graphFrom(chunk, false)].filter((file) => !sharedGraph.has(file))
    const bundled = packagesIn(ownChunks)
    const dependencies = dependenciesById.get(id) ?? []
    const bundledDependencies = [...bundled].filter((name) => dependencies.includes(name)).sort()
    for (const name of bundled) {
      if (reactPackages.includes(name) || packages.includes(name)) continue
      if (dependencies.includes(name)) continue
      problems.push(
        `technology ${id} bundles ${name}, which is neither in its meta.packages nor a dependency of one`,
      )
    }
    for (const name of packages) {
      if (!bundled.has(name)) {
        problems.push(
          `technology ${id} lists ${name} in meta.packages, but its chunks do not load it`,
        )
      }
    }
    for (const source of moduleIdsOf(ownChunks).map(sourceOf)) {
      if (source === undefined || source.startsWith(ownFolder)) continue
      if (!runtimeLayers.some((layer) => source.startsWith(layer))) {
        problems.push(`technology ${id} bundles ${source}, which is not its own code or the kit`)
      }
    }
    const bytes = ownChunks.reduce((sum, file) => sum + (chunks.get(file)?.code.length ?? 0), 0)
    return { id, packages, bundledDependencies, bytes }
  }

  if (selected !== null && !packagesById.has(selected)) {
    problems.push(`technology ${selected} is not in src/technologies`)
  }
  const technologies = [...packagesById]
    .filter(([id]) => selected === null || id === selected)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([id, packages]) => checkTechnology(id, packages))
  return { problems, chunkCount: runnerGraph.size, technologies }
}

function ownersByPackage(
  packagesById: ReadonlyMap<string, readonly string[]>,
  dependenciesById: ReadonlyMap<string, readonly string[]>,
) {
  const owners = new Map<string, string>()
  for (const [id, packages] of packagesById) {
    for (const name of [...packages, ...(dependenciesById.get(id) ?? [])]) {
      if (!reactPackages.includes(name) && !owners.has(name)) owners.set(name, id)
    }
  }
  return owners
}

export function checkSiteGraph({
  chunks: builtChunks,
  packagesById,
  dependenciesById,
  root,
}: SiteGraphInput): SiteGraph {
  const chunks = new Map(builtChunks.map((chunk) => [chunk.fileName, chunk]))
  const owners = ownersByPackage(packagesById, dependenciesById)
  const problems = new Set<string>()
  const graph = new Set<string>()
  for (const page of sitePages) {
    const entry = builtChunks.find((chunk) => chunk.facadeModuleId === `${root}/${page}`)
    if (entry === undefined) throw new Error(`no chunk is built from ${page}`)
    const queue = [entry.fileName]
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
      if (graph.has(file)) continue
      graph.add(file)
      const chunk = chunks.get(file)
      queue.push(...(chunk?.imports ?? []), ...(chunk?.dynamicImports ?? []))
    }
  }
  const metaFiles = new Set<string>()
  for (const file of graph) {
    for (const id of chunks.get(file)?.moduleIds ?? []) {
      const source = relative(root, id)
      const inFolder = technologyFolderFile.exec(source)
      if (inFolder !== null && inFolder[1] === 'meta.ts') metaFiles.add(source)
      else if (inFolder !== null) {
        problems.add(`the site loads ${source} through ${file}; it may read only meta.ts`)
      }
      const name = packageOf(id)
      const owner = name === undefined ? undefined : owners.get(name)
      if (owner !== undefined) {
        problems.add(`the site loads ${name}, a package of technology ${owner}, through ${file}`)
      }
    }
  }
  return { problems: [...problems], chunkCount: graph.size, metaFiles: [...metaFiles].sort() }
}
