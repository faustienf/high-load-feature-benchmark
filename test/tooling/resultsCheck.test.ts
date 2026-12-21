import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import legacyJson from '../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { legacyPassSha256, staleWorkloadProblem } from '../../scripts/results/checkPassFiles.ts'
import { isPublishedPassesDir, passFilesIn } from '../../scripts/results/passLocations.ts'
import { repoRoot } from '../../scripts/tech/technologyFolder.ts'
import { workloadFiles, workloadFingerprintOf } from '../../scripts/workloadFingerprint.ts'
import { loadPass } from '../../src/results/loadPass.ts'
import type { Pass } from '../../src/results/passTypes.ts'
import { machineWordsOf, requireNoMachineWords } from '../../src/results/privateText.ts'
import { PassFormatError } from '../../src/results/shapeChecks.ts'
import { validateRunPass, validatePass } from '../../src/results/validatePass.ts'
import type { ValidationOptions } from '../../src/results/validatePass.ts'
import { publishPasses } from '../../src/site/data/publishPasses.ts'
import { passDefects, publishedPlaceDefects } from '../fixtures/passes/defects.ts'
import { soundPass, soundPassJson } from '../fixtures/passes/soundPass.ts'
import {
  keptPassFolder,
  placeSetAsideEntries,
  strayEntryFixtures,
} from '../fixtures/passes/strayEntries.ts'

const legacyText = JSON.stringify(legacyJson)
const strict: ValidationOptions = { allowDraft: false, isPublished: false }
const published: ValidationOptions = { allowDraft: false, isPublished: true }
const partialWords = ['max', 'sam', 'tim', 'eve', 'dev', 'ted', 'art', 'mac', 'ubuntu']
const workDir = mkdtempSync(join(tmpdir(), 'results-check-'))
const checkScript = join(repoRoot, 'scripts/results-check.ts')
const passesLayout = 'results/passes holds only <id>/pass.json'

afterAll(() => rmSync(workDir, { recursive: true, force: true }))

function errorOf(check: () => unknown) {
  try {
    check()
  } catch (error) {
    if (error instanceof PassFormatError) return { path: error.path, message: error.message }
    throw error
  }
  throw new Error('the pass was accepted')
}

function validationErrorOf(json: unknown, options: ValidationOptions = strict) {
  return errorOf(() => validatePass(json, options))
}

function legacyCopy(change: (json: Record<string, unknown>) => void) {
  const json = JSON.parse(legacyText) as Record<string, unknown>
  change(json)
  return json
}

function writePass(dir: string, json: unknown) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'pass.json')
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`)
  return file
}

function runCheck(...args: string[]) {
  const result = spawnSync(process.execPath, [checkScript, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

const currentFingerprint = workloadFingerprintOf(repoRoot)

function currentSoundJson(change: (json: Record<string, unknown>) => void = () => {}) {
  const json = soundPassJson(currentFingerprint) as Record<string, unknown>
  change(json)
  return json
}

describe('validatePass', () => {
  it('accepts the legacy pass unchanged, also as a published pass', () => {
    expect(JSON.stringify(validatePass(JSON.parse(legacyText), published))).toBe(legacyText)
  })

  it('accepts the sound measured pass unchanged, also as a published pass', () => {
    const json = soundPassJson()
    expect(JSON.stringify(validatePass(json, published))).toBe(JSON.stringify(json))
  })

  it('accepts the full commit of a SHA-256 repository', () => {
    const json = soundPassJson() as { source: { commit: string } }
    json.source.commit = '0123456789abcdef'.repeat(4)
    expect(validatePass(json, published)).toMatchObject({ source: json.source })
  })

  it('accepts a draft only when drafts are allowed, and never as a published pass', () => {
    const draft = soundPassJson() as { source: { isDraft: boolean } }
    draft.source.isDraft = true
    expect(validatePass(draft, { allowDraft: true, isPublished: false }).id).toBe(soundPass().id)
    expect(validationErrorOf(draft).path).toBe('pass.source.isDraft')
    expect(validationErrorOf(draft, { allowDraft: true, isPublished: true }).message).toContain(
      'is never accepted in results/passes',
    )
  })

  it('takes schema 1 only for the legacy pass', () => {
    const forged = legacyCopy((json) => {
      json.id = 'forged-schema-1'
      json.harness = 'bench'
      json.environment = { browser: 'Chrome 158', os: 'macOS 26', machine: 'from a dirty tree' }
    })
    const message =
      'pass.schemaVersion: schema 1 is only the migrated legacy pass (legacy-poc); every other pass is schema 2'
    expect(validationErrorOf(forged).message).toBe(message)
    const renamed = legacyCopy((json) => {
      json.id = 'legacy-poc-2'
    })
    expect(validationErrorOf(renamed).message).toBe(message)
  })

  it('gives every injected defect its own message', () => {
    const messages = [...passDefects, ...publishedPlaceDefects].map(
      ({ path, message }) => `${path}: ${message}`,
    )
    expect(new Set(messages).size).toBe(messages.length)
  })

  it.each(passDefects)('rejects $defect', ({ inject, path, message }) => {
    const json = soundPassJson()
    inject(json)
    expect(validationErrorOf(json)).toEqual({ path, message: `${path}: ${message}` })
  })

  it.each(publishedPlaceDefects)(
    'rejects $defect in results/passes and nowhere else',
    ({ inject, path, message }) => {
      const json = soundPassJson()
      inject(json)
      expect(() => validatePass(json, strict)).not.toThrow()
      expect(validationErrorOf(json, published)).toEqual({ path, message: `${path}: ${message}` })
    },
  )

  it('publishes a measured pass whose header and scenarios read back', () => {
    const pass = loadPass(soundPassJson())
    const [publishedPass] = publishPasses([pass]).index.passes
    if (publishedPass === undefined) throw new Error('nothing published')
    expect(publishedPass.header).not.toHaveProperty('scenarios')
    for (const results of pass.scenarios) {
      expect(loadPass({ ...publishedPass.header, scenarios: [results] })).toEqual({
        ...pass,
        scenarios: [results],
      })
    }
  })
})

describe('machine words', () => {
  const legacy = validatePass(JSON.parse(legacyText), strict)
  const sound = soundPass()

  it('ignores keys and parts of words, so short names of a machine accept sound passes', () => {
    expect(() => requireNoMachineWords(legacy, partialWords)).not.toThrow()
    expect(() => requireNoMachineWords(sound, partialWords)).not.toThrow()
  })

  it('accepts names that are words of the machine facts, as pnpm bench drops them', () => {
    const legacyFacts = Object.values(legacyJson.environment)
    const soundFacts = [sound.environment.browser, sound.environment.os, 'Apple M2 Pro']
    expect(machineWordsOf(['pro', 'max'], legacyFacts)).toEqual(['max'])
    expect(() =>
      requireNoMachineWords(legacy, machineWordsOf(['pro', ...partialWords], legacyFacts)),
    ).not.toThrow()
    expect(machineWordsOf(['pro', 'ubuntu'], soundFacts)).toEqual(['ubuntu'])
  })

  it('rejects a whole word in a free-text field', () => {
    const labelled: Pass = { ...sound, label: 'Chrome 143 on Sam-Laptop' }
    expect(
      errorOf(() => requireNoMachineWords(labelled, machineWordsOf(['sam-laptop'], []))),
    ).toEqual({
      path: 'pass.label',
      message: 'pass.label: contains the user or host name of this machine',
    })
    expect(errorOf(() => requireNoMachineWords(labelled, ['sam']))).toMatchObject({
      path: 'pass.label',
    })
  })

  it('drops a name that is a word of the machine facts, such as a user named after the system', () => {
    const facts = ['Chrome 158.0.8127.108', 'Ubuntu 24.04.1 LTS', 'AMD Ryzen 7 7840U']
    const words = machineWordsOf(['ubuntu', 'ubuntu-box.lan', 'ubuntu-box', 'me'], facts)
    expect(words).toEqual(['ubuntu-box.lan', 'ubuntu-box'])
    const onUbuntu: Pass = {
      ...sound,
      label: 'Chrome 158 on AMD Ryzen 7 7840U',
      environment: { ...sound.environment, os: 'Ubuntu 24.04.1 LTS' },
    }
    expect(() => requireNoMachineWords(onUbuntu, words)).not.toThrow()
  })
})

describe('validateRunPass', () => {
  it('rejects the published legacy pass and a bench pass, each with its own message', () => {
    expect(errorOf(() => validateRunPass(JSON.parse(legacyText)))).toEqual({
      path: 'pass',
      message:
        'pass: this is the published legacy pass; This device takes only results measured on the Run page',
    })
    expect(errorOf(() => validateRunPass(soundPassJson()))).toEqual({
      path: 'pass.harness',
      message:
        'pass.harness: this is a bench pass of pnpm bench; This device takes only results measured on the Run page',
    })
  })

  it('refuses a bench pass by its harness before it checks the runs against their scenario', () => {
    const json = soundPassJson()
    const runOfOtherScale = passDefects.find(({ defect }) => defect === 'a run of another scale')
    if (runOfOtherScale === undefined) throw new Error('the defects have no run of another scale')
    runOfOtherScale.inject(json)
    expect(errorOf(() => validateRunPass(json)).path).toBe('pass.harness')
  })
})

describe('published passes folder', () => {
  const base = mkdtempSync(join(tmpdir(), 'results-place-'))
  const passes = join(base, 'results', 'passes')
  mkdirSync(passes, { recursive: true })

  afterAll(() => rmSync(base, { recursive: true, force: true }))

  it('is found whatever the case of its name, through a link and before it exists', () => {
    expect(isPublishedPassesDir(passes)).toBe(true)
    expect(isPublishedPassesDir(join(base, 'Results', 'Passes'))).toBe(true)
    const link = join(base, 'out')
    symlinkSync(passes, link)
    expect(isPublishedPassesDir(link)).toBe(true)
    expect(isPublishedPassesDir(join(base, 'fresh', 'results', 'passes'))).toBe(true)
    expect(isPublishedPassesDir(join(base, 'results'))).toBe(false)
  })

  it('skips staging and rejected folders that start with a dot', () => {
    writePass(join(passes, '.staging-x'), soundPassJson())
    writePass(join(passes, 'kept'), soundPassJson())
    expect(passFilesIn(passes)).toEqual([join(passes, 'kept', 'pass.json')])
  })
})

describe('workload fingerprint', () => {
  it('covers the runner page, its entry, its HTML, its stylesheets, the theme boot script and the build config', () => {
    const files = workloadFiles(repoRoot)
    for (const file of [
      'src/runner/StatusBar.tsx',
      'src/runner/BoardScaler.tsx',
      'src/runner/runSession.ts',
      'src/runner/progressStore.ts',
      'src/entries/runner.tsx',
      'runner/index.html',
      'scripts/vite-theme-boot.ts',
      'vite.config.ts',
      'scripts/react-compiler-options.ts',
      'src/styles/runner.css',
      'src/styles/tokens.css',
      'src/styles/meters.css',
      'src/harness/runner/createRunner.ts',
    ]) {
      expect(files).toContain(file)
    }
    expect(files.some((file) => file.endsWith('.test.ts'))).toBe(false)
  })
})

describe('pnpm results:check', () => {
  const publishedCopy = join(workDir, 'copy', 'results', 'passes')
  const sound = currentSoundJson()
  const soundId = soundPass().id
  cpSync(join(repoRoot, 'results/passes'), publishedCopy, { recursive: true })
  writePass(join(publishedCopy, soundId), sound)

  function publishedCopyWith(name: string, folder: string, json: unknown) {
    const passes = join(workDir, name, 'results', 'passes')
    cpSync(join(repoRoot, 'results/passes'), passes, { recursive: true })
    writePass(join(passes, folder), json)
    return passes
  }

  it('accepts the published passes and a sound measured pass', () => {
    const { status, output } = runCheck(publishedCopy)
    expect(output).toContain('legacy-poc/pass.json OK (schema 1, 4 scenarios, 210 runs)')
    expect(output).toContain(`${soundId}/pass.json OK (schema 2, 2 scenarios, 6 runs)`)
    expect(status).toBe(0)
  })

  it('rejects a forged schema 1 pass in results/passes', () => {
    const forged = legacyCopy((json) => {
      json.id = 'forged-schema-1'
      json.harness = 'bench'
    })
    const { status, output } = runCheck(publishedCopyWith('forged', 'forged-schema-1', forged))
    expect(output).toContain('schema 1 is only the migrated legacy pass (legacy-poc)')
    expect(status).toBe(1)
  })

  it('rejects an edited legacy pass by its sha256', () => {
    const passes = join(workDir, 'edited', 'results', 'passes')
    cpSync(join(repoRoot, 'results/passes'), passes, { recursive: true })
    writeFileSync(join(passes, 'legacy-poc', 'pass.json'), `${JSON.stringify(legacyJson)}\n`)
    const { status, output } = runCheck(passes)
    expect(output).toContain(
      `the legacy pass (legacy-poc) is frozen: its sha256 is ${legacyPassSha256}`,
    )
    expect(status).toBe(1)
  })

  it('rejects a Run page pass and an experiment in results/passes', () => {
    const runPagePass = currentSoundJson((json) => {
      json.harness = 'lab'
      json.environment = { ...(json.environment as object), flags: [], cpuRatios: {} }
      json.scenarios = (json.scenarios as unknown[]).slice(0, 1)
    })
    const runPageCheck = runCheck(publishedCopyWith('run-page', soundId, runPagePass))
    expect(runPageCheck.output).toContain('results/passes takes only pnpm bench passes, not lab')
    expect(runPageCheck.status).toBe(1)
    const phone = currentSoundJson((json) => {
      json.environment = { ...(json.environment as object), viewport: { width: 390, height: 844 } }
    })
    const phoneCheck = runCheck(publishedCopyWith('phone', soundId, phone))
    expect(phoneCheck.output).toContain('390x844 is an experiment')
    expect(phoneCheck.status).toBe(1)
  })

  it('accepts a draft outside results/passes with --allow-draft and nowhere else', () => {
    const draft = currentSoundJson((json) => {
      json.source = { commit: null, isDraft: true }
    })
    const loose = writePass(join(workDir, 'scratch', 'draft-pass'), draft)
    expect(runCheck(loose).status).toBe(1)
    const accepted = runCheck('--allow-draft', loose)
    expect(accepted.output).toContain('OK (schema 2, draft, 2 scenarios, 6 runs)')
    expect(accepted.status).toBe(0)
    const draftCopy = join(workDir, 'draft-copy', 'results', 'passes')
    cpSync(publishedCopy, draftCopy, { recursive: true })
    rmSync(join(draftCopy, soundId), { recursive: true })
    writePass(join(draftCopy, 'draft-pass'), { ...draft, id: 'draft-pass' })
    const rejected = runCheck('--allow-draft', draftCopy)
    expect(rejected.output).toContain('legacy-poc/pass.json OK')
    expect(rejected.output).toContain('is never accepted in results/passes')
    expect(rejected.status).toBe(1)
  })

  function publishedCopyNamed(name: string) {
    const passes = join(workDir, name, 'results', 'passes')
    cpSync(join(repoRoot, 'results/passes'), passes, { recursive: true })
    return passes
  }

  strayEntryFixtures.forEach((fixture, index) => {
    it(`rejects ${fixture.entry} in results/passes and still checks the passes`, () => {
      const passes = publishedCopyNamed(`stray-${index}`)
      const stray = fixture.place(passes)
      const { status, output } = runCheck(passes)
      expect(output).toContain(`${stray}: ${fixture.problem}: ${passesLayout}`)
      expect(output).toContain(`${keptPassFolder}/pass.json OK`)
      expect(status).toBe(1)
    })
  })

  it('reads nothing that starts with a dot in results/passes', () => {
    const passes = publishedCopyNamed('set-aside')
    placeSetAsideEntries(passes)
    const { status, output } = runCheck(passes)
    expect(output).toContain(`${keptPassFolder}/pass.json OK`)
    expect(output).not.toContain(passesLayout)
    expect(status).toBe(0)
  })

  it('rejects a pass file named on the command line deeper than <id>/pass.json', () => {
    const deep = writePass(join(workDir, 'deep', 'results', 'passes', 'sub', soundId), sound)
    const { status, output } = runCheck(deep)
    expect(output).toContain(`${deep}: nested too deep: ${passesLayout}`)
    expect(output).not.toContain(' OK ')
    expect(status).toBe(1)
  })

  it('rejects a pass in a folder named after another id', () => {
    const passes = join(workDir, 'renamed', 'results', 'passes')
    writePass(join(passes, 'another-name'), sound)
    const { status, output } = runCheck(passes)
    expect(output).toContain(`the folder another-name differs from the pass id ${soundId}`)
    expect(status).toBe(1)
  })

  it('rejects a pass whose workload changed without a version bump', () => {
    const stale = writePass(join(workDir, 'stale'), soundPassJson())
    const { status, output } = runCheck(stale)
    expect(output).toContain(staleWorkloadProblem)
    expect(status).toBe(1)
  })

  it('rejects two passes with one id', () => {
    const first = writePass(join(workDir, 'twice', 'first'), sound)
    const second = writePass(join(workDir, 'twice', 'second'), sound)
    const { status, output } = runCheck(first, second)
    expect(output).toContain(`repeats the pass id ${soundId}`)
    expect(status).toBe(1)
  })

  it('rejects every injected defect from the command line', () => {
    const defectsDir = join(workDir, 'defects')
    const files = passDefects.map((defect, index) => {
      const json = currentSoundJson()
      defect.inject(json)
      return { defect, file: writePass(join(defectsDir, String(index)), json) }
    })
    const { status, output } = runCheck(defectsDir)
    expect(status).toBe(1)
    for (const { defect } of files) expect(output).toContain(`${defect.path}: ${defect.message}`)
    expect(output).not.toContain(' OK ')
  })

  it('leaves the legacy pass file byte for byte as it was', () => {
    expect(readFileSync(join(repoRoot, 'results/passes/legacy-poc/pass.json'), 'utf8')).toBe(
      readFileSync(join(publishedCopy, 'legacy-poc', 'pass.json'), 'utf8'),
    )
  })
})
