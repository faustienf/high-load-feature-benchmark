import { describe, expect, it } from 'vitest'
import { soundPass } from '../../../test/fixtures/passes/soundPass.ts'
import { datasetFactsOf, runsText } from './datasetFacts.ts'

describe('dataset facts', () => {
  it('counts the runs and names the libraries, scenarios and build of a pass', () => {
    const facts = datasetFactsOf(soundPass())
    expect(facts).toEqual({
      runs: 6,
      failedRuns: 0,
      technologies: ['zustand', 'reference'],
      scenarios: [
        '400 users · CPU ×1 · scales 1–2 · 30 s per run',
        '400 users · CPU ×4 · scale 1 · 30 s per run',
      ],
      saved: 'Dec 1, 2026',
      build: 'React 19.3.1, production, commit 0123456',
    })
  })

  it('says when a pass was built from a dirty tree and counts failed runs', () => {
    const pass = { ...soundPass(), source: { commit: null, isDraft: true } }
    expect(datasetFactsOf(pass).build).toBe(
      'React 19.3.1, production, built from a dirty or commit-less tree',
    )
    expect(runsText({ runs: 1, failedRuns: 0 })).toBe('1 run')
    expect(runsText({ runs: 1200, failedRuns: 2 })).toBe('1,200 runs, 2 failed')
  })
})
