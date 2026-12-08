import type { PageProbe } from '../../../src/harness/environmentProbe.ts'
import type { BuildFacts } from '../../../src/results/buildFacts.ts'
import type { MeasuredPass } from '../../../src/results/passTypes.ts'
import { labHeaderOf } from '../../../src/site/lab/labPass.ts'
import type { LabHeaderInput } from '../../../src/site/lab/labPass.ts'
import { technologyMetas } from '../../../src/technologies/metas.ts'
import { soundTechnologies } from './soundPass.ts'

export const draftBuildFacts: BuildFacts = {
  source: { commit: null, isDraft: true },
  workloadFingerprint: `sha256:${'1'.repeat(64)}`,
  packageVersions: { react: '19.3.1', zustand: '5.1.0' },
}

export const labProbe: PageProbe = {
  timeReadings: [0, 0.1, 0.2, 0.3],
  frameTimes: Array.from({ length: 61 }, (_, index) => (index * 1000) / 60),
  devicePixelRatio: 2,
  viewport: { width: 1280, height: 800 },
  crossOriginIsolated: false,
  isGcExposed: false,
  isPreciseMemoryInfo: false,
}

export function labInputOf(overrides: Partial<LabHeaderInput> = {}): LabHeaderInput {
  return {
    facts: draftBuildFacts,
    buildMode: 'production',
    browser: 'Chrome 158.0.7599.12',
    os: 'macOS 26.7.1',
    probe: labProbe,
    frame: { width: 1040, height: 760 },
    technologies: soundTechnologies,
    packagesOf: (technology) =>
      technologyMetas.find((meta) => meta.id === technology)?.packages ?? [],
    startedAt: new Date('2026-12-07T15:30:12.345Z'),
    ...overrides,
  }
}

export function emptyLabPassOf(overrides: Partial<LabHeaderInput> = {}): MeasuredPass {
  return { ...labHeaderOf(labInputOf(overrides)), scenarios: [] }
}
