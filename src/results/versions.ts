import type { PassVersions } from './passTypes.ts'

export const legacySchemaVersion = 1
export const measuredSchemaVersion = 2

export const legacyPassId = 'legacy-poc'
export const legacyHarness = 'legacy-poc'

export const currentVersions: Readonly<PassVersions> = {
  workload: 1,
  harness: 1,
  analysis: 1,
}

export const measuredHarnesses = ['bench', 'bench-iframe', 'lab'] as const
export type MeasuredHarness = (typeof measuredHarnesses)[number]

export const benchHarness: MeasuredHarness = 'bench'
export const iframeBenchHarness: MeasuredHarness = 'bench-iframe'
export const labHarness: MeasuredHarness = 'lab'
