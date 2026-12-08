import type { PackageVersions } from '../../../results/passTypes.ts'

export type PackageVersion = {
  name: string
  version: string
}

const npmPackagePage = 'https://www.npmjs.com/package/'

export function packagesOf(versions: PackageVersions): PackageVersion[] {
  return Object.entries(versions).map(([name, version]) => ({ name, version }))
}

export function npmPackageUrl(name: string, version: string) {
  return encodeURI(`${npmPackagePage}${name}/v/${version}`)
}
