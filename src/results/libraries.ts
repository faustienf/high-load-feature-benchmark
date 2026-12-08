import type { PackageVersions } from './passTypes.ts'

export function librariesOf(
  technologies: readonly string[],
  packagesOf: (technology: string) => readonly string[],
  pinnedVersions: Readonly<Record<string, string>>,
): Record<string, PackageVersions> {
  return Object.fromEntries(
    technologies.map((technology) => [
      technology,
      Object.fromEntries(
        packagesOf(technology).map((name) => [name, pinnedVersions[name] ?? 'unknown']),
      ),
    ]),
  )
}
