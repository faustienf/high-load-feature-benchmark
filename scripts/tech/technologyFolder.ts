import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import type { Failure } from './errorCodes.ts'

export const repoRoot = resolve(import.meta.dirname, '../..')
export const technologiesDir = join(repoRoot, 'src/technologies')
export const kitContractFile = join(repoRoot, 'src/kit/tech.ts')
export const technologyIdPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
export const maxTechnologyIdLength = 40
export const requiredFiles = ['meta.ts', 'store.ts', 'bindings.tsx'] as const
export const noteFile = 'derived-values.md'
export const countsFile = 'counts.json'
export const dataFiles: readonly string[] = [noteFile, countsFile]

const ignoredFiles = new Set(['.DS_Store'])

export type TechnologyFolder = { id: string; dir: string; isCatalog: boolean }

export type Manifest = {
  dependencies?: Readonly<Record<string, string>>
  devDependencies?: Readonly<Record<string, string>>
  [key: string]: unknown
}

export function catalogIds(): string[] {
  return readdirSync(technologiesDir, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(join(technologiesDir, entry.name, 'meta.ts')),
    )
    .map((entry) => entry.name)
    .sort()
}

function isDirectory(path: string) {
  return existsSync(path) && statSync(path).isDirectory()
}

export function resolveTechnologyFolder(argument: string): TechnologyFolder | Failure {
  const catalogDir = join(technologiesDir, argument)
  if (technologyIdPattern.test(argument) && isDirectory(catalogDir)) {
    return { id: argument, dir: catalogDir, isCatalog: true }
  }
  const dir = resolve(process.cwd(), argument)
  if (argument.includes('/') && isDirectory(dir)) {
    return { id: basename(dir), dir, isCatalog: dirname(dir) === technologiesDir }
  }
  return {
    code: 'E-USAGE',
    where: argument,
    message: `there is no technology ${JSON.stringify(argument)}`,
    expected: `one of ${catalogIds().join(', ')}, or a path to a folder with meta.ts`,
  }
}

export function displayPath(path: string) {
  return relative(repoRoot, path) || '.'
}

const fileOrder = ['store.ts', 'bindings.tsx']

function orderOf(file: string) {
  const index = fileOrder.indexOf(basename(file))
  return index === -1 ? fileOrder.length : index
}

export function isSourceFile(file: string) {
  return /\.tsx?$/.test(file) && !/\.(?:d|test)\.tsx?$/.test(file)
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
    (file) => !ignoredFiles.has(basename(file)) && statSync(join(dir, file)).isFile(),
  )
}

export function unexpectedFilesOf(dir: string): string[] {
  return filesUnder(dir)
    .filter((file) => !isSourceFile(file) && !dataFiles.includes(file))
    .sort()
}

export function sourceFilesOf(dir: string): string[] {
  const files = filesUnder(dir)
    .filter(isSourceFile)
    .map((file) => join(dir, file))
  return files.sort((left, right) => orderOf(left) - orderOf(right) || left.localeCompare(right))
}

export function readManifest(): Manifest {
  return JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as Manifest
}
