import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BuildFacts } from '../src/results/buildFacts.ts'
import { buildSourceOf } from './bench/source.ts'
import { workloadFingerprintOf } from './workloadFingerprint.ts'

type PackageJson = { dependencies?: Record<string, string> }

export const buildFactsName = '__STATE_BENCH_BUILD__'

export function pinnedVersionsOf(root: string): Record<string, string> {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as PackageJson
  return manifest.dependencies ?? {}
}

export function buildFactsOf(root: string): BuildFacts {
  return {
    source: buildSourceOf(root),
    workloadFingerprint: workloadFingerprintOf(root),
    packageVersions: pinnedVersionsOf(root),
  }
}
