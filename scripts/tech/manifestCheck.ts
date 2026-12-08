import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Failure } from './errorCodes.ts'
import { displayPath, noteFile, readManifest, repoRoot } from './technologyFolder.ts'
import type { Manifest } from './technologyFolder.ts'

export const baselineFile = join(repoRoot, 'scripts/tech/manifest-baseline.json')
export const workspaceFile = 'pnpm-workspace.yaml'

const mainBranches = ['origin/HEAD', 'origin/main', 'main', 'origin/master', 'master']
const technologyPaths = ['package.json', 'pnpm-lock.yaml']

type Versions = Readonly<Record<string, string>>

export type ManifestSnapshot = { packageJson: Manifest; workspace: string }

export type ManifestBase = {
  label: string
  snapshot: ManifestSnapshot
  hasTechnologyPins: boolean
}

export type OtherTechnology = { id: string; packages: readonly string[]; note: string | null }

export type ManifestCheck = {
  ownPackages: ReadonlySet<string>
  technologyPackages: ReadonlySet<string>
  others: readonly OtherTechnology[]
}

function gitOutput(args: readonly string[]): string | null {
  try {
    return execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return null
  }
}

export function gitBase(): { commit: string; label: string } | null {
  if (gitOutput(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']) === null) return null
  for (const branch of mainBranches) {
    const commit = gitOutput(['merge-base', 'HEAD', branch])?.trim()
    if (commit !== undefined && commit.length > 0) {
      return { commit, label: `the merge base with ${branch}` }
    }
  }
  return { commit: 'HEAD', label: 'git HEAD' }
}

export function readWorkspace(): string {
  const file = join(repoRoot, workspaceFile)
  return existsSync(file) ? readFileSync(file, 'utf8') : ''
}

export function readBaseline(): ManifestSnapshot {
  return JSON.parse(readFileSync(baselineFile, 'utf8')) as ManifestSnapshot
}

function withoutPackages(versions: Versions | undefined, packages: ReadonlySet<string>): Versions {
  return Object.fromEntries(Object.entries(versions ?? {}).filter(([name]) => !packages.has(name)))
}

export function sharedManifestOf(
  manifest: Manifest,
  technologyPackages: ReadonlySet<string>,
): Manifest {
  return { ...manifest, dependencies: withoutPackages(manifest.dependencies, technologyPackages) }
}

export function manifestBase(): ManifestBase {
  const base = gitBase()
  const packageJson = base === null ? null : gitOutput(['show', `${base.commit}:package.json`])
  if (base === null || packageJson === null) {
    return {
      label: 'scripts/tech/manifest-baseline.json',
      snapshot: readBaseline(),
      hasTechnologyPins: false,
    }
  }
  return {
    label: base.label,
    snapshot: {
      packageJson: JSON.parse(packageJson) as Manifest,
      workspace: gitOutput(['show', `${base.commit}:${workspaceFile}`]) ?? '',
    },
    hasTechnologyPins: true,
  }
}

function changeFailure(where: string, message: string, before: unknown, after: unknown): Failure {
  return {
    code: 'E-MANIFEST',
    where,
    message,
    expected: JSON.stringify(before) ?? 'not present',
    actual: JSON.stringify(after) ?? 'removed',
  }
}

function firstVersionChange(before: Versions, after: Versions): Failure | null {
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()
  const name = names.find((each) => before[each] !== after[each])
  if (name === undefined) return null
  return {
    code: 'E-MANIFEST',
    where: `package.json: dependencies.${name}`,
    message: `${name} changed, and it is not a package of this technology`,
    expected: before[name] ?? 'not listed',
    actual: after[name] ?? 'removed',
  }
}

function compareManifests(before: Manifest, after: Manifest): Failure | null {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => key !== 'dependencies',
  )
  const changed = keys.find((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
  if (changed !== undefined) {
    return changeFailure(
      `package.json: ${changed}`,
      `${changed} changed; a technology changes only its own dependencies`,
      before[changed],
      after[changed],
    )
  }
  return firstVersionChange(before.dependencies ?? {}, after.dependencies ?? {})
}

export function notedPins(note: string): Map<string, string> {
  const line = note.split('\n').find((each) => each.startsWith('Packages:')) ?? ''
  return new Map(
    [...line.matchAll(/`(@?[^`@\s]+)@([^`\s]+)`/g)].map(([, name = '', version = '']) => [
      name,
      version,
    ]),
  )
}

function otherPinFailure(others: readonly OtherTechnology[], current: Manifest): Failure | null {
  for (const { id, packages, note } of others) {
    if (note === null) continue
    const pins = notedPins(note)
    for (const name of packages) {
      const noted = pins.get(name)
      const pinned = current.dependencies?.[name]
      if (noted === undefined || noted === pinned) continue
      return {
        code: 'E-MANIFEST',
        where: `package.json: dependencies.${name}`,
        message: `${name} belongs to ${id}, whose ${noteFile} measures ${name}@${noted}; a technology changes only its own packages`,
        expected: noted,
        actual: pinned ?? 'removed',
      }
    }
  }
  return null
}

export function checkManifest(
  check: ManifestCheck,
  base: ManifestBase = manifestBase(),
  current: ManifestSnapshot = { packageJson: readManifest(), workspace: readWorkspace() },
): Failure | null {
  const ignored = base.hasTechnologyPins ? check.ownPackages : check.technologyPackages
  const failure =
    compareManifests(
      sharedManifestOf(base.snapshot.packageJson, ignored),
      sharedManifestOf(current.packageJson, ignored),
    ) ??
    (base.snapshot.workspace === current.workspace
      ? null
      : changeFailure(
          workspaceFile,
          `${workspaceFile} changed; a technology keeps the release age and workspace settings`,
          base.snapshot.workspace,
          current.workspace,
        )) ??
    otherPinFailure(check.others, current.packageJson)
  return failure === null
    ? null
    : { ...failure, message: `${failure.message} (compared with ${base.label})` }
}

export function otherTechnologies(
  ownId: string,
  technologies: readonly { id: string; packages: readonly string[]; dir: string }[],
): OtherTechnology[] {
  return technologies
    .filter(({ id }) => id !== ownId)
    .map(({ id, packages, dir }) => {
      const file = join(dir, noteFile)
      return { id, packages, note: existsSync(file) ? readFileSync(file, 'utf8') : null }
    })
}

export function changedOutside(technologyDir: string): string[] | null {
  const base = gitBase()
  if (base === null) return null
  const tracked = gitOutput(['diff', '--name-only', base.commit]) ?? ''
  const untracked = gitOutput(['ls-files', '--others', '--exclude-standard']) ?? ''
  const prefix = `${displayPath(technologyDir)}/`
  return [...new Set([...tracked.split('\n'), ...untracked.split('\n')])]
    .filter((path) => path.length > 0)
    .filter((path) => !path.startsWith(prefix) && !technologyPaths.includes(path))
    .sort()
}
