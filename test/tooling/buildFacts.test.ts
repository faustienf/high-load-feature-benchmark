import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { buildSourceOf } from '../../scripts/bench/source.ts'
import { buildFactsOf } from '../../scripts/buildFacts.ts'
import { workloadFingerprintOf } from '../../scripts/workloadFingerprint.ts'

const repoRoot = resolve(import.meta.dirname, '..', '..')
const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

describe('build facts of the site', () => {
  it('marks a build outside a git tree as a draft without a commit', () => {
    const folder = mkdtempSync(join(tmpdir(), 'state-bench-build-'))
    folders.push(folder)
    expect(buildSourceOf(folder)).toEqual({ commit: null, isDraft: true })
  })

  it('carries the workload fingerprint and the pinned versions of the checkout', () => {
    const facts = buildFactsOf(repoRoot)
    const manifest = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(facts.workloadFingerprint).toBe(workloadFingerprintOf(repoRoot))
    expect(facts.packageVersions).toEqual(manifest.dependencies)
    expect(facts.source.isDraft).toBe(facts.source.commit === null || facts.source.isDraft)
  })
})
