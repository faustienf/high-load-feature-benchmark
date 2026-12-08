import type { PassSource } from './passTypes.ts'
import { dictionary, flag, nullable, shape, text } from './shapeChecks.ts'
import type { Check } from './shapeChecks.ts'

export type BuildFacts = {
  source: PassSource
  workloadFingerprint: string
  packageVersions: Readonly<Record<string, string>>
}

function allowAnyPackageName() {}

const checkBuildFacts: Check<BuildFacts> = shape({
  source: shape({ commit: nullable(text), isDraft: flag }),
  workloadFingerprint: text,
  packageVersions: dictionary(allowAnyPackageName, text),
})

export function readBuildFacts(value: unknown): BuildFacts {
  return checkBuildFacts(value, 'build')
}
