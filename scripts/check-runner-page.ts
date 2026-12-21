import { globSync } from 'node:fs'
import { resolve } from 'node:path'
import { build, runnerImport } from 'vite'
import { checkRunnerPageGraph, checkSiteGraph } from './runnerPageGraph.ts'
import type { BuiltChunk } from './runnerPageGraph.ts'
import { runtimeDependenciesOf } from './runtimeDependencies.ts'

const root = process.cwd()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function outputItemsOf(result: unknown): unknown[] {
  const results = Array.isArray(result) ? result : [result]
  return results.flatMap((item) =>
    isRecord(item) && Array.isArray(item.output) ? (item.output as unknown[]) : [],
  )
}

function isChunk(item: unknown): item is BuiltChunk {
  return isRecord(item) && item.type === 'chunk'
}

async function readTechnologyPackages(): Promise<Map<string, readonly string[]>> {
  const packagesById = new Map<string, readonly string[]>()
  for (const file of globSync('src/technologies/*/meta.ts')) {
    const { module } = await runnerImport<unknown>(resolve(root, file), { logLevel: 'silent' })
    const meta: unknown = isRecord(module) ? module.default : undefined
    const id: unknown = isRecord(meta) ? meta.id : undefined
    const packages: unknown = isRecord(meta) ? meta.packages : undefined
    if (typeof id !== 'string' || !Array.isArray(packages)) {
      throw new Error(`${file} does not export a technology meta by default`)
    }
    packagesById.set(id, packages.map(String))
  }
  return packagesById
}

function selectedTechnology() {
  const index = process.argv.indexOf('--tech')
  return index === -1 ? null : (process.argv[index + 1] ?? null)
}

const items = outputItemsOf(await build({ logLevel: 'silent', build: { write: false } }))
const packagesById = await readTechnologyPackages()
const dependenciesById = new Map(
  [...packagesById].map(([id, packages]) => [id, runtimeDependenciesOf(packages, root)]),
)
const chunks = items.filter(isChunk)
const selected = selectedTechnology()
const { problems, chunkCount, technologies } = checkRunnerPageGraph({
  chunks,
  packagesById,
  dependenciesById,
  selected,
  root,
})
const site =
  selected === null ? checkSiteGraph({ chunks, packagesById, dependenciesById, root }) : null
const allProblems = [...problems, ...(site?.problems ?? [])]

if (allProblems.length > 0) {
  console.error(allProblems.join('\n'))
  process.exit(1)
}
console.log(
  `runner page: ${chunkCount} chunks, ${packagesById.size} technologies; no site, analysis, results, chart or React development code`,
)
for (const { id, packages, bundledDependencies, bytes } of technologies) {
  const loads = packages.length === 0 ? 'React only' : packages.join(', ')
  const dependencies =
    bundledDependencies.length === 0 ? '' : ` (dependencies: ${bundledDependencies.join(', ')})`
  console.log(`  ${id}: ${loads}${dependencies}; ${(bytes / 1024).toFixed(1)} kB of own chunks`)
}
if (site !== null) {
  console.log(
    `site pages: ${site.chunkCount} chunks; of the technologies they read only ${site.metaFiles.length} meta.ts files, no store, bindings or library package`,
  )
}
