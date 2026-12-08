import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

export const runtimeDependencyFields = ['dependencies', 'optionalDependencies'] as const

type PackageManifest = { name: string | null; runtimeDependencies: string[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function installedPackageDir(name: string, fromDir: string) {
  const lookup = createRequire(join(fromDir, 'package.json')).resolve.paths(name) ?? []
  const found = lookup
    .map((dir) => join(dir, name))
    .find((dir) => existsSync(join(dir, 'package.json')))
  return found === undefined ? undefined : realpathSync(found)
}

function readPackageManifest(packageDir: string): PackageManifest {
  const manifest: unknown = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'))
  const record = isRecord(manifest) ? manifest : {}
  const runtimeDependencies = runtimeDependencyFields.flatMap((field) => {
    const dependencies = record[field]
    return isRecord(dependencies) ? Object.keys(dependencies) : []
  })
  return {
    name: typeof record.name === 'string' ? record.name : null,
    runtimeDependencies: [...new Set(runtimeDependencies)],
  }
}

export function runtimeDependenciesOf(packages: readonly string[], root: string): string[] {
  const accepted = new Set<string>()
  const visited = new Set<string>()
  const queue = packages.map((name) => ({ name, fromDir: root }))
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const packageDir = installedPackageDir(next.name, next.fromDir)
    if (packageDir === undefined || visited.has(packageDir)) continue
    visited.add(packageDir)
    const manifest = readPackageManifest(packageDir)
    for (const name of [next.name, manifest.name]) {
      if (name !== null && !packages.includes(name)) accepted.add(name)
    }
    for (const name of manifest.runtimeDependencies) queue.push({ name, fromDir: packageDir })
  }
  return [...accepted].sort()
}
