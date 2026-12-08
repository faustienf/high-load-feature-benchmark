import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compilerProblemsOf } from '../compilerProblems.ts'
import type { ErrorCode, Failure } from './errorCodes.ts'
import type { MetaRecord } from './loadMetas.ts'
import { exceptionsOfMeta, packagesOfMeta } from './loadMetas.ts'
import {
  checkEqualityToolsListed,
  checkMeta,
  checkNotesNames,
  folderLayoutFailure,
} from './metaCheck.ts'
import { declaredApiOf } from './packageExports.ts'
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
  parseSources,
  sourceNamesOf,
} from './sourceChecks.ts'
import type { ImportEdge, SourceFile } from './sourceChecks.ts'
import { displayPath, readManifest, repoRoot, sourceFilesOf } from './technologyFolder.ts'
import type { Manifest, TechnologyFolder } from './technologyFolder.ts'

export const sharedPackages = new Set(['react', 'react-dom', 'scheduler'])

export const thirdPartyHelpers = new Set([
  'reselect',
  're-reselect',
  'proxy-memoize',
  'memoize-one',
  'micro-memoize',
  'moize',
  'memoizee',
  'fast-memoize',
  'nano-memoize',
  'fast-deep-equal',
  'fast-equals',
  'dequal',
  'deep-equal',
  'react-fast-compare',
  'shallowequal',
  'shallow-equal',
  'lodash',
  'lodash-es',
  'lodash.memoize',
  'lodash.isequal',
  'ramda',
  'immer',
  'use-sync-external-store',
])

export const usualPackageCount = 2
export const exactVersionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

export type StepContext = {
  folder: TechnologyFolder
  catalogMetas: ReadonlyMap<string, MetaRecord>
  manifest: Manifest
}

export type CheckedSources = {
  meta: MetaRecord
  packages: readonly string[]
  files: readonly SourceFile[]
  edges: readonly ImportEdge[]
  warnings: readonly string[]
}

export type SourceStepsResult = { failure: Failure } | CheckedSources

function installedVersion(name: string): string | null {
  const file = join(repoRoot, 'node_modules', name, 'package.json')
  if (!existsSync(file)) return null
  const version: unknown = Reflect.get(JSON.parse(readFileSync(file, 'utf8')) as object, 'version')
  return typeof version === 'string' ? version : null
}

function packageFailure(
  name: string,
  message: string,
  expected?: string,
  actual?: string,
): Failure {
  return { code: 'E-PACKAGES', where: `meta.ts: packages ${name}`, message, expected, actual }
}

export function checkPackages(
  packages: readonly string[],
  imported: ReadonlySet<string>,
  manifest: Manifest,
): Failure | null {
  for (const name of packages) {
    const pin = manifest.dependencies?.[name]
    if (
      sharedPackages.has(name) ||
      (pin === undefined && manifest.devDependencies?.[name] !== undefined)
    ) {
      return packageFailure(
        name,
        `${name} belongs to the app, not to a technology`,
        'a library package',
      )
    }
    if (pin === undefined) {
      return packageFailure(
        name,
        `${name} is not a dependency in package.json`,
        `pnpm add -E ${name}`,
      )
    }
    if (!exactVersionPattern.test(pin)) {
      return packageFailure(
        name,
        `${name} is not pinned to an exact version`,
        'an exact version like 1.2.3',
        pin,
      )
    }
    const installed = installedVersion(name)
    if (installed !== pin) {
      return packageFailure(
        name,
        `${name} is not installed at its pin; run pnpm install`,
        pin,
        installed ?? 'not installed',
      )
    }
    if (!imported.has(name)) {
      return packageFailure(
        name,
        `${name} is listed in meta.packages, but no file of the folder imports it`,
        `an import of ${name}`,
      )
    }
  }
  return null
}

export function packageWarnings(packages: readonly string[]): string[] {
  const helpers = packages
    .filter((name) => thirdPartyHelpers.has(name))
    .map(
      (name) =>
        `${name} is a known third-party memoization or equality helper; docs/fairness.md allows only the library's own tools`,
    )
  const count =
    packages.length > usualPackageCount
      ? [
          `meta.packages lists ${packages.length} packages, more than a core and a React binding; each must be part of the library`,
        ]
      : []
  return [...helpers, ...count]
}

export function checkMetaAndPackages(context: StepContext, meta: unknown): SourceStepsResult {
  const { folder } = context
  const metaFailure = folderLayoutFailure(folder) ?? checkMeta(meta, folder, context)
  if (metaFailure !== null) return { failure: metaFailure }
  const record = meta as MetaRecord
  const files = parseSources(folder, sourceFilesOf(folder.dir))
  if (!Array.isArray(files)) return { failure: files }
  const packages = packagesOfMeta(record)
  const edges = importsOf(files)
  const sourceNames = sourceNamesOf(files.filter(({ name }) => name !== 'meta.ts'))
  const failure =
    findNotImplemented(folder, files) ??
    checkPackages(packages, importedPackages(edges), context.manifest) ??
    checkEqualityToolsListed(record) ??
    checkNotesNames(record, { ...sourceNames, packages, apiOf: declaredApiOf })
  if (failure !== null) return { failure }
  return { meta: record, packages, files, edges, warnings: packageWarnings(packages) }
}

export function checkBoundaries(folder: TechnologyFolder, sources: CheckedSources): Failure | null {
  return (
    checkImports(folder, sources.edges, sources.packages) ??
    checkForbiddenApis(sources.files) ??
    checkGlobals(sources.files) ??
    checkModuleScope(sources.files) ??
    checkModuleLiteralArguments(sources.files, sources.packages) ??
    checkComparatorUse(sources.files, sources.packages)
  )
}

export function checkCompiler(meta: MetaRecord, files: readonly SourceFile[]): Failure | null {
  const allowsNoMemo = exceptionsOfMeta(meta).includes('no-memo')
  for (const { file, source } of files) {
    const [problem] = compilerProblemsOf(displayPath(file), source, allowsNoMemo)
    if (problem !== undefined) {
      return { code: 'E-COMPILER', where: displayPath(file), message: problem }
    }
  }
  return null
}

export type ContractProblemRecord = {
  check: string
  where: string
  message: string
  expected?: string
  actual?: string
}

const contractCodes: Readonly<Record<string, ErrorCode>> = {
  hooks: 'E-HOOKS',
  'not-implemented': 'E-NOT-IMPLEMENTED',
  runtime: 'E-RUNTIME',
  views: 'E-VIEWS',
  wasted: 'E-WASTED',
  kinds: 'E-CONTRACT-KINDS',
  'side-effects': 'E-SIDE-EFFECTS',
  recomputes: 'E-RECOMPUTES',
  leak: 'E-LEAK',
}

export function failureOfContractProblem(problem: ContractProblemRecord): Failure {
  const code = contractCodes[problem.check] ?? 'E-RUNTIME'
  const { where, message, expected, actual } = problem
  return { code, where, message, expected, actual }
}

export function defaultStepContext(
  folder: TechnologyFolder,
  catalogMetas: ReadonlyMap<string, MetaRecord>,
): StepContext {
  return { folder, catalogMetas, manifest: readManifest() }
}
