import { existsSync, lstatSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'

export const passFile = 'pass.json'

export type StrayEntry = { path: string; problem: string }

const passesLayout = `results/passes holds only <id>/${passFile}`

function canonicalPathOf(path: string): string {
  const absolute = resolve(path)
  if (existsSync(absolute)) return realpathSync.native(absolute)
  const parent = dirname(absolute)
  return parent === absolute ? absolute : join(canonicalPathOf(parent), basename(absolute))
}

function segmentsOf(path: string) {
  return canonicalPathOf(path)
    .split(sep)
    .filter((segment) => segment !== '')
    .map((segment) => segment.toLowerCase())
}

export function isPublishedPassesDir(dir: string) {
  const segments = segmentsOf(dir)
  return segments.at(-2) === 'results' && segments.at(-1) === 'passes'
}

export function isPublishedPassFile(file: string) {
  return basename(file) === passFile && isPublishedPassesDir(dirname(dirname(resolve(file))))
}

export function passFolderNameOf(file: string) {
  return basename(dirname(resolve(file)))
}

function isSetAside(name: string) {
  return name.startsWith('.')
}

export function passFilesIn(target: string): string[] {
  const path = resolve(target)
  if (!existsSync(path)) throw new Error(`${target} does not exist`)
  if (statSync(path).isFile()) return [path]
  const own = join(path, passFile)
  if (existsSync(own)) return [own]
  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !isSetAside(entry.name))
    .map((entry) => join(path, entry.name, passFile))
    .filter((file) => existsSync(file))
    .sort()
}

export function publishedPassesDirAbove(path: string): string | null {
  for (let dir = dirname(resolve(path)); ; dir = dirname(dir)) {
    if (isPublishedPassesDir(dir)) return dir
    if (dirname(dir) === dir) return null
  }
}

function strayOf(path: string, what: string): StrayEntry {
  return { path, problem: `${what}: ${passesLayout}` }
}

function straysInPassFolder(folder: string): StrayEntry[] {
  const entries = readdirSync(folder, { withFileTypes: true }).filter(
    (entry) => !isSetAside(entry.name),
  )
  const others = entries
    .filter((entry) => entry.name !== passFile || !entry.isFile())
    .map((entry) => strayOf(join(folder, entry.name), `not ${passFile}`))
  const hasPassFile = others.length < entries.length
  return hasPassFile ? others : [strayOf(folder, `no ${passFile} in this folder`), ...others]
}

function straysInPassesDir(passesDir: string): StrayEntry[] {
  if (!existsSync(passesDir)) return []
  return readdirSync(passesDir, { withFileTypes: true })
    .filter((entry) => !isSetAside(entry.name))
    .toSorted((left, right) => left.name.localeCompare(right.name))
    .flatMap((entry) => {
      const path = join(passesDir, entry.name)
      return entry.isDirectory() ? straysInPassFolder(path) : [strayOf(path, 'not a pass folder')]
    })
}

export function strayEntriesOf(target: string): StrayEntry[] {
  const path = resolve(target)
  if (isPublishedPassesDir(path)) return straysInPassesDir(path)
  const passesDir = publishedPassesDirAbove(path)
  if (passesDir === null) return []
  const [folder = '', file, ...deeper] = relative(passesDir, path).split(sep)
  if (isSetAside(folder)) return []
  if (file === undefined) {
    return lstatSync(path).isDirectory()
      ? straysInPassFolder(path)
      : [strayOf(path, 'not a pass folder')]
  }
  if (deeper.length > 0) return [strayOf(path, 'nested too deep')]
  return file === passFile ? [] : [strayOf(path, `not ${passFile}`)]
}

export function isUnderStray(file: string, strays: readonly StrayEntry[]) {
  return strays.some(({ path }) => file === path || file.startsWith(`${path}${sep}`))
}
