import { describe, expect, it } from 'vitest'
import { readBuildFacts } from './buildFacts.ts'

describe('build facts', () => {
  it('reads the source, the fingerprint and the pinned versions of a build', () => {
    const facts = {
      source: { commit: null, isDraft: true },
      workloadFingerprint: `sha256:${'0'.repeat(64)}`,
      packageVersions: { react: '19.3.1' },
    }
    expect(readBuildFacts(facts)).toEqual(facts)
  })

  it('rejects facts without a source', () => {
    expect(() => readBuildFacts({ workloadFingerprint: 'sha256:', packageVersions: {} })).toThrow(
      /build\.source: missing/,
    )
  })
})
