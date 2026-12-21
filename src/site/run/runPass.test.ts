import { describe, expect, it } from 'vitest'
import { draftBuildFacts, runPassInputOf } from '../../../test/fixtures/passes/runPass.ts'
import { soundPass } from '../../../test/fixtures/passes/soundPass.ts'
import type { BuildFacts } from '../../results/buildFacts.ts'
import type { MeasuredPass, ScenarioResults } from '../../results/passTypes.ts'
import { validateRunPass, validatePass } from '../../results/validatePass.ts'
import { runPassHeaderOf, runPassNoteOf } from './runPass.ts'

function soundScenarioAt(index: number): ScenarioResults {
  const results = soundPass().scenarios[index]
  if (results === undefined) throw new Error(`the sound pass has no scenario ${index}`)
  return withoutBenchFlags(results)
}

function withoutBenchFlags(first: ScenarioResults): ScenarioResults {
  const resultsByScale = Object.fromEntries(
    Object.entries(first.resultsByScale).map(([scale, cells]) => [
      scale,
      Object.fromEntries(
        Object.entries(cells).map(([technology, cell]) => [
          technology,
          {
            ...cell,
            runs: cell.runs.map((run) =>
              run.details === null
                ? run
                : {
                    ...run,
                    details: {
                      ...run.details,
                      summary: {
                        ...run.details.summary,
                        environment: {
                          ...run.details.summary.environment,
                          isGcExposed: false,
                          isPreciseMemoryInfo: false,
                        },
                      },
                    },
                  },
            ),
          },
        ]),
      ),
    ]),
  )
  return { ...first, resultsByScale }
}

function runPassOf(facts: BuildFacts): MeasuredPass {
  return { ...runPassHeaderOf(runPassInputOf({ facts })), scenarios: [soundScenarioAt(0)] }
}

describe('Run page pass', () => {
  it('records the Run page harness id, the probed browser and no flags, processor or memory', () => {
    const header = runPassHeaderOf(runPassInputOf())
    expect(header).toMatchObject({
      schemaVersion: 2,
      id: 'run-2026-12-07-153012',
      label: 'This device: Chrome 158 on macOS 26.7.1',
      harness: 'lab',
      workloadFingerprint: draftBuildFacts.workloadFingerprint,
      source: { commit: null, isDraft: true },
      build: { mode: 'production', react: '19.3.1', reactCompiler: true },
      libraries: { reference: {}, zustand: { zustand: '5.1.0' } },
    })
    expect(header.environment).toEqual({
      browser: 'Chrome 158.0.7599.12',
      flags: [],
      os: 'macOS 26.7.1',
      cpuModel: null,
      memoryGb: null,
      viewport: { width: 1040, height: 760 },
      devicePixelRatio: 2,
      crossOriginIsolated: false,
      timerResolutionMs: 0.1,
      isGcExposed: false,
      isPreciseMemoryInfo: false,
      rafHz: 60,
      cpuRatios: {},
    })
  })

  it('passes the shared validator as a draft, and as a clean pass when the build had a commit', () => {
    expect(() => validateRunPass(runPassOf(draftBuildFacts))).not.toThrow()
    const strict = { allowDraft: false, isPublished: false }
    expect(() => validatePass(runPassOf(draftBuildFacts), strict)).toThrow(/draft/)
    const cleanFacts: BuildFacts = {
      ...draftBuildFacts,
      source: { commit: 'a'.repeat(40), isDraft: false },
    }
    expect(() => validatePass(runPassOf(cleanFacts), strict)).not.toThrow()
  })

  it('is never accepted in results/passes, even from a clean build', () => {
    const cleanFacts: BuildFacts = {
      ...draftBuildFacts,
      source: { commit: 'a'.repeat(40), isDraft: false },
    }
    expect(() =>
      validatePass(runPassOf(cleanFacts), { allowDraft: false, isPublished: true }),
    ).toThrow(/results\/passes takes only pnpm bench passes, not lab/)
  })

  it('is rejected with a slowed scenario, because the Run page runs at CPU ×1 only', () => {
    const pass = runPassOf(draftBuildFacts)
    expect(() =>
      validateRunPass({ ...pass, scenarios: [...pass.scenarios, soundScenarioAt(1)] }),
    ).toThrow(/a Run page pass runs at CPU ×1 only/)
  })

  it('records gc and precise memory as the environment probe found them', () => {
    const header = runPassHeaderOf(runPassInputOf())
    expect(header.environment).toMatchObject({ isGcExposed: false, isPreciseMemoryInfo: false })
    expect(header.environment.timerResolutionMs).toBe(0.1)
  })

  it('says in the note when the site was built from a dirty tree', () => {
    expect(runPassNoteOf(true)).toMatch(/dirty or commit-less tree/)
    expect(runPassNoteOf(false)).not.toMatch(/dirty/)
  })
})
